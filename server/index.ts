import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server, type Socket } from 'socket.io';
import type { Ack, ClientToServerEvents, ErrorCode, ServerToClientEvents, Session, SocketData } from '../src/types/events';
import { onDeadline, setTyping, startCountdown, submitWord, viewFor } from './game';
import { createRoom, joinRoom, removePlayer, rooms, switchTeam, type Room } from './rooms';

const PORT = Number(process.env.PORT) || 3001;
const LOBBY_GRACE_MS = 30_000;
const EMPTY_ROOM_MS = 5 * 60_000;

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

const http = createServer((req, res) => void serve(req, res));
const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(http, {
  maxHttpBufferSize: 4096,
});

/** playerId -> the one socket that currently speaks for that player. */
const active = new Map<string, GameSocket>();

/** Keeps exactly one timer per room, aimed at the countdown's or the running turn's deadline. */
function syncTimer(room: Room) {
  const { code, deadline } = room.state;
  if (deadline === room.timerDeadline) return;
  clearTimeout(room.timer);
  room.timerDeadline = deadline;
  if (deadline === undefined) return;
  room.timer = setTimeout(() => {
    if (rooms.get(code) !== room) return;
    onDeadline(room.state, room.pending);
    broadcast(room);
  }, Math.max(0, deadline - Date.now()));
  room.timer.unref();
}

function broadcast(room: Room) {
  syncTimer(room);
  for (const playerId of Object.keys(room.state.players)) {
    active.get(playerId)?.emit('room:state', viewFor(room.state, playerId));
  }
}

function attach(socket: GameSocket, { code, playerId }: Session) {
  const previous = active.get(playerId);
  active.set(playerId, socket);
  socket.data = { code, playerId };
  if (previous && previous !== socket) previous.disconnect(true);
}

function enter(socket: GameSocket, ack: Ack<Session>, make: () => Session | ErrorCode) {
  if (typeof ack !== 'function') return;
  if (socket.data.code) return ack({ ok: false, error: 'WRONG_PHASE' });
  const session = make();
  if (typeof session === 'string') return ack({ ok: false, error: session });
  attach(socket, session);
  ack({ ok: true, data: session });
  broadcast(rooms.get(session.code)!);
}

function act(socket: GameSocket, ack: Ack, run: (room: Room, playerId: string) => ErrorCode | null) {
  if (typeof ack !== 'function') return;
  const { code, playerId } = socket.data;
  const room = code ? rooms.get(code) : undefined;
  if (!room || !playerId) return ack({ ok: false, error: 'SESSION_EXPIRED' });
  const error = run(room, playerId);
  if (error) return ack({ ok: false, error });
  ack({ ok: true, data: undefined });
  broadcast(room);
}

function freeSeatLater(room: Room, playerId: string) {
  setTimeout(() => {
    const { state } = room;
    if (rooms.get(state.code) === room && state.phase === 'lobby' && !active.has(playerId) && state.players[playerId]) {
      removePlayer(room, playerId);
      broadcast(room);
    }
  }, LOBBY_GRACE_MS).unref();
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

  // In the lobby the seat is freed soon; during a match it is held.
  freeSeatLater(room, playerId);

  setTimeout(() => {
    const abandoned = Object.keys(room.state.players).every((id) => !active.has(id));
    if (rooms.get(code) === room && abandoned) rooms.delete(code);
  }, EMPTY_ROOM_MS).unref();
}

io.on('connection', (socket) => {
  socket.on('room:create', (p, ack) => enter(socket, ack, () => createRoom(p?.nickname, p?.teamCount, p?.avatar)));
  socket.on('room:join', (p, ack) =>
    enter(socket, ack, () => {
      const session = joinRoom(p?.nickname, p?.code, p?.avatar);
      const room = typeof session === 'string' ? undefined : rooms.get(session.code);
      // Taking the last seat starts the game, unless someone seated is offline.
      if (room && room.state.teams.every((t) => t.slots.every((id) => id && room.state.players[id]?.connected))) {
        startCountdown(room.state, room.pending);
      }
      return session;
    }),
  );
  socket.on('room:rejoin', (p, ack) =>
    enter(socket, ack, () => {
      const room = rooms.get(p?.code);
      const player = room?.state.players[p?.playerId];
      if (!room || !player || room.tokens.get(p.playerId) !== p.token) return 'SESSION_EXPIRED';
      player.connected = true;
      return { code: p.code, playerId: p.playerId, token: p.token };
    }),
  );

  socket.on('room:leave', (ack) =>
    act(socket, ack, (room, playerId) => {
      removePlayer(room, playerId);
      active.delete(playerId);
      socket.data = {};
      // Back in the lobby, players who are still offline must not block their seats.
      for (const p of Object.values(room.state.players)) if (!p.connected) freeSeatLater(room, p.id);
      return null;
    }),
  );
  socket.on('team:switch', (p, ack) => act(socket, ack, (room, id) => switchTeam(room, id, p?.teamId, p?.slot)));
  socket.on('game:start', (ack) =>
    act(socket, ack, ({ state, pending }, playerId) => {
      if (state.hostId !== playerId) return 'NOT_HOST';
      if (state.phase !== 'lobby' && state.phase !== 'finished') return 'WRONG_PHASE';
      // Empty seats are fine, but a seated offline player would block every turn.
      const ready = state.teams.every((t) => t.slots.every((id) => !id || state.players[id]?.connected));
      if (!ready) return 'TEAMS_INCOMPLETE';
      startCountdown(state, pending);
      return null;
    }),
  );
  socket.on('word:submit', (p, ack) =>
    act(socket, ack, (room, playerId) => {
      const error = submitWord(room.state, room.pending, playerId, p?.word, p?.turn);
      // A co-op match can end in the lobby while a partner is offline: free that seat too.
      if (!error && room.state.phase === 'lobby') {
        for (const pl of Object.values(room.state.players)) if (!pl.connected) freeSeatLater(room, pl.id);
      }
      return error;
    }),
  );

  socket.on('word:typing', (p) => {
    const { code, playerId } = socket.data;
    const room = code ? rooms.get(code) : undefined;
    if (room && playerId && setTyping(room.state, playerId, p?.typing === true)) broadcast(room);
  });

  socket.on('disconnect', () => onDisconnect(socket));
});

http.listen(PORT, () => console.log(`TUTTUR server on :${PORT}`));