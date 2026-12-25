import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Result, Session } from '../src/types/events';
import type { RoomState } from '../src/types/game';
import { createApp, type Options } from './app';
import { rooms } from './rooms';

// Real sockets and real timers, with the waiting times shortened.
type Client = Socket & { room?: RoomState };
let app: Server | undefined;
let clients: Client[] = [];

function listen(options: Partial<Options> = {}) {
  app = createApp(options);
  return new Promise<void>((resolve) => app!.listen(0, resolve));
}

afterEach(async () => {
  for (const c of clients) c.disconnect();
  clients = [];
  rooms.clear();
  app?.closeAllConnections();
  await new Promise((resolve) => (app ? app.close(resolve) : resolve(null)));
  app = undefined;
});

async function connect(extraHeaders: Record<string, string> = {}): Promise<Client> {
  const { port } = app!.address() as AddressInfo;
  const socket: Client = io(`http://localhost:${port}`, { transports: ['websocket'], reconnection: false, forceNew: true, extraHeaders });
  clients.push(socket);
  socket.on('room:state', (state: RoomState) => (socket.room = state));
  await new Promise((resolve, reject) => socket.on('connect', () => resolve(null)).on('connect_error', reject));
  return socket;
}

const ask = <T = undefined>(socket: Client, event: string, ...payload: unknown[]): Promise<Result<T>> =>
  socket.timeout(2000).emitWithAck(event, ...payload);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function enter(event: 'room:create' | 'room:join' | 'room:rejoin', payload: object) {
  const socket = await connect();
  const result = await ask<Session>(socket, event, payload);
  if (!result.ok) throw new Error(result.error);
  return { socket, session: result.data };
}
const create = (nickname: string, teamCount = 2) => enter('room:create', { nickname, teamCount });
const join = (nickname: string, code: string) => enter('room:join', { nickname, code });

describe('claiming a place again', () => {
  it('works with the token only', async () => {
    await listen();
    const { session } = await create('Selin');
    const other = await connect();
    for (const token of ['wrong', undefined, null, {}]) {
      expect(await ask(other, 'room:rejoin', { ...session, token })).toEqual({ ok: false, error: 'SESSION_EXPIRED' });
    }
    expect(await ask(other, 'room:rejoin', session)).toEqual({ ok: true, data: session });
  });

  it.each([['constructor'], ['__proto__'], ['toString'], [''], [null], [7], [[]], [{ toString: null, valueOf: null }]])(
    'refuses the made-up player id %j and survives it',
    async (playerId: unknown) => {
      await listen();
      const { session } = await create('Selin');
      const other = await connect();
      expect(await ask(other, 'room:rejoin', { code: session.code, playerId })).toEqual({ ok: false, error: 'SESSION_EXPIRED' });
      expect(await ask(other, 'team:switch', { teamId: 1, slot: 0 })).toEqual({ ok: false, error: 'SESSION_EXPIRED' });
      expect(({} as { connected?: boolean }).connected).toBeUndefined();
    },
  );

  it('answers junk instead of crashing, whatever the event', async () => {
    await listen();
    const { socket } = await create('Selin');
    const junk = { toString: null, valueOf: null };
    for (const event of ['team:switch', 'room:mode', 'room:kick', 'word:submit', 'chat:send', 'room:join', 'room:create', 'room:rejoin']) {
      for (const payload of [junk, null, 5, 'x', { teamId: junk, slot: junk, teamCount: junk, playerId: junk, word: junk, text: junk, code: junk, nickname: junk }]) {
        expect((await ask(socket, event, payload)).ok).toBe(false);
      }
      await sleep(350); // stay below the rate limit
    }
    socket.emit('word:typing', junk);
    expect((await ask(socket, 'chat:send', { text: 'hâlâ burada' })).ok).toBe(true);
  }, 10_000);

  it('disconnects the older tab', async () => {
    await listen();
    const { socket, session } = await create('Selin');
    const reason = new Promise((resolve) => socket.on('disconnect', resolve));
    await enter('room:rejoin', session);
    expect(await reason).toBe('io server disconnect');
  });
});

describe('offline players', () => {
  it('get the full grace period on every drop', async () => {
    await listen({ graceMs: 600 });
    const { socket: host, session } = await create('Selin');
    const first = await join('Mert', session.code);
    first.socket.disconnect();
    await sleep(400);
    const second = await enter('room:rejoin', first.session);
    second.socket.disconnect();
    await sleep(400); // 800 ms after the first drop, 400 ms after the second
    expect(Object.keys(host.room!.players)).toHaveLength(2);
    await vi.waitFor(() => expect(Object.keys(host.room!.players)).toHaveLength(1), 1000);
  });

  it('do not lose a room in which nobody else is connected', async () => {
    await listen({ graceMs: 150 });
    const { socket, session } = await create('Selin');
    socket.disconnect();
    await sleep(500);
    const guest = await join('Mert', session.code);
    expect(Object.keys(rooms.get(session.code)!.state.players)).toHaveLength(2);
    const back = await enter('room:rejoin', session);
    await sleep(400);
    expect(back.socket.room!.hostId).toBe(session.playerId);
    expect(Object.keys(guest.socket.room!.players)).toHaveLength(2);
  });

  it('are let go once someone else is there and they stay away', async () => {
    await listen({ graceMs: 150 });
    const { socket, session } = await create('Selin');
    socket.disconnect();
    await sleep(400);
    const guest = await join('Mert', session.code);
    await vi.waitFor(() => expect(Object.keys(guest.socket.room!.players)).toEqual([guest.session.playerId]), 1000);
    expect(guest.socket.room!.hostId).toBe(guest.session.playerId);
  });

  it('leave a room that is deleted after a while, counted from the last drop', async () => {
    await listen({ graceMs: 50, emptyRoomMs: 600 });
    const { socket, session } = await create('Selin');
    socket.disconnect();
    await sleep(400);
    const back = await enter('room:rejoin', session);
    back.socket.disconnect();
    await sleep(400);
    expect(rooms.has(session.code)).toBe(true);
    await vi.waitFor(() => expect(rooms.has(session.code)).toBe(false), 1000);
  });

  it('do not keep the host role in a running team match', async () => {
    await listen({ graceMs: 150 });
    const { socket, session } = await create('p0');
    const others: Awaited<ReturnType<typeof join>>[] = [];
    for (const name of ['p1', 'p2', 'p3']) others.push(await join(name, session.code));
    socket.disconnect();
    const { state } = rooms.get(session.code)!;
    await vi.waitFor(() => expect(state.hostId).toBe(others[0]!.session.playerId), 1000);
    expect(state.players[session.playerId]).toBeDefined(); // the match still holds the seat
  });
});

describe('a host who stays on the result', () => {
  const finish = async (hostIdleMs: number) => {
    await listen({ hostIdleMs });
    const all = [await create('p0')];
    for (const name of ['p1', 'p2', 'p3']) all.push(await join(name, all[0]!.session.code));
    const { state } = rooms.get(all[0]!.session.code)!;
    state.phase = 'finished';
    delete state.deadline;
    state.viewing = Object.keys(state.players);
    return { all, state };
  };

  it('hands the role to someone in the lobby after a while', async () => {
    const { all, state } = await finish(200);
    await sleep(400);
    expect(state.hostId).toBe(all[0]!.session.playerId); // nobody is waiting yet
    await ask(all[2]!.socket, 'match:continue');
    expect(state.hostId).toBe(all[0]!.session.playerId);
    await vi.waitFor(() => expect(state.hostId).toBe(all[2]!.session.playerId), 1000);
    expect((await ask(all[2]!.socket, 'room:kick', { playerId: all[0]!.session.playerId })).ok).toBe(true);
  });

  it('keeps it by moving on in time', async () => {
    const { all, state } = await finish(300);
    await ask(all[2]!.socket, 'match:continue');
    await ask(all[0]!.socket, 'match:continue');
    await sleep(500);
    expect(state.hostId).toBe(all[0]!.session.playerId);
  });
});

describe('rate limits', () => {
  it('stop a flood of chat messages but not a conversation', async () => {
    await listen();
    const { socket } = await create('Selin');
    const flood = await Promise.all(Array.from({ length: 30 }, (_, i) => ask(socket, 'chat:send', { text: `m${i}` })));
    expect(flood.slice(0, 5).every((r) => r.ok)).toBe(true);
    expect(flood.filter((r) => r.ok).length).toBeLessThan(8);
    expect(flood.at(-1)).toEqual({ ok: false, error: 'RATE_LIMITED' });
    await sleep(1200);
    expect((await ask(socket, 'chat:send', { text: 'sakin' })).ok).toBe(true);
  });

  it('stop guessing room codes, also with a new connection each time', async () => {
    await listen();
    const { session } = await create('Selin');
    const guess = async (socket: Client) => (await ask(socket, 'room:join', { nickname: 'x', code: 'ZZZZZ' })) as { error?: string };
    const first = await connect();
    const answers = [];
    for (let i = 0; i < 25; i++) answers.push((await guess(first)).error);
    expect(answers.slice(0, 15)).toEqual(Array(15).fill('ROOM_NOT_FOUND'));
    expect(answers.at(-1)).toBe('RATE_LIMITED');
    expect((await guess(await connect())).error).toBe('RATE_LIMITED');
    // Whoever has a place gets it back all the same.
    expect((await enter('room:rejoin', session)).session).toEqual(session);
  });

  // One player uses up their tries; then a second connection makes one more.
  const afterFlood = async (first: Record<string, string>, second: Record<string, string>) => {
    const guess = async (socket: Client) => (await ask(socket, 'room:join', { nickname: 'x', code: 'ZZZZZ' })) as { error?: string };
    const flooder = await connect(first);
    for (let i = 0; i < 20; i++) await guess(flooder);
    expect((await guess(flooder)).error).toBe('RATE_LIMITED');
    return (await guess(await connect(second))).error;
  };

  it('count each player on their own behind a trusted proxy', async () => {
    await listen({ clientIpHeader: 'X-Real-IP' });
    expect(await afterFlood({ 'x-real-ip': '203.0.113.1' }, { 'x-real-ip': '203.0.113.2' })).toBe('ROOM_NOT_FOUND');
  });

  it('ignore address headers unless told to trust one', async () => {
    await listen();
    expect(await afterFlood({ 'x-real-ip': '203.0.113.1' }, { 'x-real-ip': '203.0.113.2' })).toBe('RATE_LIMITED');
  });

  it('do not fall for junk or made-up entries in the trusted header', async () => {
    await listen({ clientIpHeader: 'x-forwarded-for' });
    expect(await afterFlood({ 'x-forwarded-for': '1.1.1.1, 203.0.113.1' }, { 'x-forwarded-for': '2.2.2.2, 203.0.113.1' })).toBe('RATE_LIMITED');
    expect(await afterFlood({ 'x-forwarded-for': 'a' }, { 'x-forwarded-for': 'b' })).toBe('RATE_LIMITED');
  });
});
