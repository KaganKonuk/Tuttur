import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type Server as HttpServer, type ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import type { Ack, ClientToServerEvents, ErrorCode, ServerToClientEvents, Session, SocketData } from '../src/types/events';
import { parseRoomCode } from '../src/lib/roomCode';
import { onDeadline, setTyping, submitWord, viewFor } from './game';
import { addChat, createRoom, joinMatch, joinRoom, hostKeepsWaiting, kickPlayer, leaveMatch, mayRemoveOffline, passHost, rejoinRoom, removePlayer, returnToLobby, rooms, setMode, shuffleTeams, startGame, startWhenFull, switchTeam, vacateSeat, watchMatch, type Room } from './rooms';

/** Waiting times, which tests shorten, and what depends on the host. */
export interface Options {
  /** How long an offline player keeps their place, where they may be removed at all. */
  graceMs: number;
  /** How long a room lives with nobody connected. */
  emptyRoomMs: number;
  /** How long a host may stay on the result while others wait in the lobby. */
  hostIdleMs: number;
  /** Request header in which the proxy in front of the server puts the player's address. Without a proxy players could forge it, so leave it out. */
  clientIpHeader: string | undefined;
}

/** The player's address: from the trusted header if there is one, otherwise that of the connection. */
function addressOf({ handshake }: GameSocket, header: string | undefined) {
  const value = header ? handshake.headers[header.toLowerCase()] : undefined;
  // Only the last entry of a list was added by the nearest proxy; the ones before it may be made up.
  const address = String(value ?? '').split(',').at(-1)!.trim();
  return isIP(address) ? address : handshake.address;
}

/** Lets `size` through at once, and then `perSecond`. */
function limiter(size: number, perSecond: number) {
  let left = size;
  let at = Date.now();
  return () => {
    const now = Date.now();
    left = Math.min(size, left + ((now - at) / 1000) * perSecond);
    at = now;
    if (left < 1) return false;
    left--;
    return true;
  };
}

/** New rooms and failed joins allowed per address, so that nobody can try out room codes or fill the memory. */
const TRIES = 20;
const TRIES_MS = 30_000;

type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
};

/** Serves the Vite build from dist/. */
async function serve(req: IncomingMessage, res: ServerResponse) {
  try {
    const { pathname } = new URL(`http://localhost${req.url}`);
    if (pathname === '/health') return res.writeHead(200).end('ok');
    const file = join(DIST, pathname === '/' ? 'index.html' : decodeURIComponent(pathname));
    if (!file.startsWith(DIST)) return res.writeHead(404).end();
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Bulunamadı');
  }
}

/** The whole server, not listening yet. */
export function createApp({ graceMs = 30_000, emptyRoomMs = 5 * 60_000, hostIdleMs = 60_000, clientIpHeader }: Partial<Options> = {}): HttpServer {
  const http = createServer((req, res) => void serve(req, res));
  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(http, {
    maxHttpBufferSize: 4096,
  });

  /** playerId -> the one socket that currently speaks for that player. */
  const active = new Map<string, GameSocket>();
  /** playerId -> the timer that will remove them, while they are offline. */
  const grace = new Map<string, NodeJS.Timeout>();
  const someoneHere = (room: Room) => Object.keys(room.state.players).some((id) => active.has(id));

  /** address -> new rooms and failed joins in the current time window. Behind a proxy, all players share one address unless clientIpHeader is set. */
  const tries = new Map<string, { count: number; until: number }>();
  function triesOf(address: string) {
    const now = Date.now();
    for (const [key, entry] of tries) if (entry.until <= now) tries.delete(key);
    let entry = tries.get(address);
    if (!entry) tries.set(address, (entry = { count: 0, until: now + TRIES_MS }));
    return entry;
  }

  /** Keeps exactly one timer per room, aimed at the deadline of the countdown, transition, running turn or final screen. */
  function syncTimer(room: Room) {
    const { code, deadline } = room.state;
    if (deadline === room.timerDeadline) return;
    clearTimeout(room.timer);
    room.timerDeadline = deadline;
    if (deadline === undefined) return;
    room.timer = setTimeout(() => {
      if (rooms.get(code) !== room) return;
      onDeadline(room.state, room.pending);
      if (room.state.phase === 'lobby') freeOfflineSeats(room);
      broadcast(room);
    }, Math.max(0, deadline - Date.now()));
    room.timer.unref();
  }

  /** Starts or stops the timers that depend on who is here. */
  function syncWaiting(room: Room) {
    if (someoneHere(room)) {
      clearTimeout(room.emptyTimer);
      delete room.emptyTimer;
    } else {
      room.emptyTimer ??= setTimeout(() => {
        if (rooms.get(room.state.code) === room) rooms.delete(room.state.code);
      }, emptyRoomMs).unref();
    }
    if (!hostKeepsWaiting(room)) {
      clearTimeout(room.hostTimer);
      delete room.hostTimer;
    } else {
      room.hostTimer ??= setTimeout(() => {
        delete room.hostTimer;
        if (rooms.get(room.state.code) !== room || !hostKeepsWaiting(room)) return;
        passHost(room);
        broadcast(room);
      }, hostIdleMs).unref();
    }
  }

  function broadcast(room: Room) {
    syncTimer(room);
    syncWaiting(room);
    for (const playerId of Object.keys(room.state.players)) {
      active.get(playerId)?.emit('room:state', viewFor(room.state, playerId));
    }
  }

  function attach(socket: GameSocket, { code, playerId }: Session) {
    const previous = active.get(playerId);
    active.set(playerId, socket);
    socket.data = { code, playerId };
    clearTimeout(grace.get(playerId));
    grace.delete(playerId);
    if (previous && previous !== socket) previous.disconnect(true);
  }

  /** An unexpected error must not take every room down with it. */
  function safely<T>(run: () => T): T | ErrorCode {
    try {
      return run();
    } catch (error) {
      console.error(error);
      return 'INVALID_INPUT';
    }
  }

  function enter(socket: GameSocket, ack: Ack<Session>, make: () => Session | ErrorCode, counts: 'always' | 'failures' | 'never') {
    if (typeof ack !== 'function') return;
    if (socket.data.code) return ack({ ok: false, error: 'WRONG_PHASE' });
    const spent = counts === 'never' ? null : triesOf(addressOf(socket, clientIpHeader));
    if (spent && spent.count >= TRIES) return ack({ ok: false, error: 'RATE_LIMITED' });
    const session = safely(make);
    if (spent && (counts === 'always' || typeof session === 'string')) spent.count++;
    if (typeof session === 'string') return ack({ ok: false, error: session });
    attach(socket, session);
    ack({ ok: true, data: session });
    const room = rooms.get(session.code)!;
    freeOfflineSeats(room); // those who dropped while nobody was here
    broadcast(room);
  }

  function act(socket: GameSocket, ack: Ack, run: (room: Room, playerId: string) => ErrorCode | null) {
    if (typeof ack !== 'function') return;
    const { code, playerId } = socket.data;
    const room = code ? rooms.get(code) : undefined;
    if (!room || !playerId) return ack({ ok: false, error: 'SESSION_EXPIRED' });
    const wasLobby = room.state.phase === 'lobby';
    const error = safely(() => run(room, playerId));
    if (error) return ack({ ok: false, error });
    if (!wasLobby && room.state.phase === 'lobby') freeOfflineSeats(room);
    ack({ ok: true, data: undefined });
    broadcast(room);
  }

  function freeSeatLater(room: Room, playerId: string) {
    if (grace.has(playerId)) return;
    grace.set(playerId, setTimeout(() => {
      grace.delete(playerId);
      const { state } = room;
      if (rooms.get(state.code) !== room || !state.players[playerId]) return;
      // With nobody else here the room just waits, e.g. for a host who is sending the code to friends.
      if (!someoneHere(room)) return;
      if (mayRemoveOffline(state, playerId)) {
        const wasLobby = state.phase === 'lobby';
        removePlayer(room, playerId);
        if (!wasLobby && state.phase === 'lobby') freeOfflineSeats(room);
      } else if (state.hostId === playerId) passHost(room);
      broadcast(room);
    }, graceMs).unref());
  }

  /** Back in the lobby, players who are still offline must not block their seats. */
  function freeOfflineSeats(room: Room) {
    for (const p of Object.values(room.state.players)) if (!p.connected) freeSeatLater(room, p.id);
  }

  function onDisconnect(socket: GameSocket) {
    const { code, playerId } = socket.data;
    // A replaced socket must not mark the reconnected player offline.
    if (!code || !playerId || active.get(playerId) !== socket) return;
    active.delete(playerId);
    const room = rooms.get(code);
    const player = room?.state.players[playerId];
    if (!room || !player) return;
    player.connected = false;
    setTyping(room.state, playerId, false);
    broadcast(room);

    // The seat is freed soon, except during a team match, which holds it.
    freeSeatLater(room, playerId);
  }

  io.on('connection', (socket) => {
    const mayAct = limiter(40, 20);
    const mayChat = limiter(5, 1);
    socket.use(([event, ...args], next) => {
      if (mayAct() && (event !== 'chat:send' || mayChat())) return next();
      const ack: unknown = args.at(-1);
      if (typeof ack === 'function') ack({ ok: false, error: 'RATE_LIMITED' });
    });

    socket.on('room:create', (p, ack) => enter(socket, ack, () => createRoom(p?.nickname, p?.teamCount, p?.avatar), 'always'));
    socket.on('room:join', (p, ack) =>
      enter(socket, ack, () => {
        const code = typeof p?.code === 'string' ? parseRoomCode(p.code) : null;
        const wasOver = code ? rooms.get(code)?.state.phase === 'finished' : false;
        const session = joinRoom(p?.nickname, p?.code, p?.avatar);
        const room = typeof session === 'string' ? undefined : rooms.get(session.code);
        if (room) startWhenFull(room);
        if (room && wasOver && room.state.phase === 'lobby') freeOfflineSeats(room);
        return session;
      }, 'failures'),
    );
    socket.on('room:rejoin', (p, ack) => enter(socket, ack, () => rejoinRoom(p?.code, p?.playerId, p?.token), 'never'));

    socket.on('room:leave', (ack) =>
      act(socket, ack, (room, playerId) => {
        removePlayer(room, playerId);
        active.delete(playerId);
        socket.data = {};
        return null;
      }),
    );
    socket.on('room:kick', (p, ack) =>
      act(socket, ack, (room, id) => {
        const error = kickPlayer(room, id, p?.playerId);
        if (error) return error;
        const target = active.get(p.playerId);
        active.delete(p.playerId);
        if (target) {
          target.data = {};
          target.emit('room:kicked');
        }
        return null;
      }),
    );
    socket.on('match:continue', (ack) => act(socket, ack, (room, id) => returnToLobby(room, id)));
    socket.on('match:leave', (ack) => act(socket, ack, (room, id) => leaveMatch(room, id)));
    socket.on('match:watch', (ack) => act(socket, ack, (room, id) => watchMatch(room, id)));
    socket.on('match:join', (ack) => act(socket, ack, (room, id) => joinMatch(room, id)));
    socket.on('team:switch', (p, ack) => act(socket, ack, (room, id) => switchTeam(room, id, p?.teamId, p?.slot)));
    socket.on('team:shuffle', (ack) => act(socket, ack, (room, id) => shuffleTeams(room, id)));
    socket.on('team:leave', (ack) => act(socket, ack, (room, id) => vacateSeat(room, id)));
    socket.on('room:mode', (p, ack) => act(socket, ack, (room, id) => setMode(room, id, p?.teamCount)));
    socket.on('game:start', (ack) => act(socket, ack, (room, id) => startGame(room, id)));
    socket.on('word:submit', (p, ack) => act(socket, ack, (room, id) => submitWord(room.state, room.pending, id, p?.word, p?.turn)));

    socket.on('chat:send', (p, ack) => act(socket, ack, (room, playerId) => addChat(room, playerId, p?.text)));

    socket.on('word:typing', (p) => {
      const { code, playerId } = socket.data;
      const room = code ? rooms.get(code) : undefined;
      if (room && playerId && setTyping(room.state, playerId, p?.typing === true)) broadcast(room);
    });

    socket.on('disconnect', () => onDisconnect(socket));
  });

  return http;
}
