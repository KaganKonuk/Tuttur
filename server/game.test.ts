import { expect, it } from 'vitest';
import { AVATAR_IDS, MAX_TURNS, TURN_MS } from '../src/types/game';
import { onDeadline, resolveTurn, setTyping, startCountdown, startMatch, submitWord, viewFor } from './game';
import { createRoom, joinRoom, rooms, type Room } from './rooms';
import type { Session } from '../src/types/events';

/** Runs out the popup between two turns, if there is one. */
function skipPopup({ state, pending }: Pick<Room, 'state' | 'pending'>) {
  if (state.phase === 'transition') onDeadline(state, pending);
}

function setup() {
  const host = createRoom('a', 2) as Session;
  const ids = [host.playerId, ...['b', 'c', 'd'].map((n) => (joinRoom(n, host.code) as Session).playerId)];
  const room = rooms.get(host.code) as Room;
  startMatch(room.state, room.pending);
  const play = (words: string[]) => words.map((w, i) => submitWord(room.state, room.pending, ids[i]!, w));
  return { room, ids, play };
}

it('locks first place on a match and lets the other team play on', () => {
  const { room, ids, play } = setup();
  play(['İzmir', 'izmir', 'elma', 'armut']);
  expect(room.state.teams.map((t) => t.place)).toEqual([1, null]);
  skipPopup(room);
  expect(room.state.phase).toBe('playing');
  expect(submitWord(room.state, room.pending, ids[0]!, 'kiraz')).toBe('WRONG_PHASE');
  expect(submitWord(room.state, room.pending, ids[2]!, 'ELMA')).toBe('WORD_ALREADY_USED');
  expect(submitWord(room.state, room.pending, ids[2]!, 'izmir')).toBeNull();
  expect(submitWord(room.state, room.pending, ids[3]!, 'İZMİR')).toBeNull();
  expect(room.state.teams.map((t) => t.place)).toEqual([1, 2]);
  expect(room.state.phase).toBe('finished');
  expect(room.state.deadline).toBeUndefined(); // the result stays until the players move on
});

it("hides other teams' words until the viewer's team has finished", () => {
  const { room, ids, play } = setup();
  play(['bir', 'iki', 'elma', 'armut']);
  skipPopup(room);
  expect(viewFor(room.state, ids[0]!).rounds[0]!.turns[0]!.results.map((r) => r.teamId)).toEqual([0]);
  play(['kedi']);
  submitWord(room.state, room.pending, ids[1]!, 'kedi');
  expect(viewFor(room.state, ids[2]!).current).toEqual([]);
  expect(viewFor(room.state, ids[2]!).teams[0]!.place).toBe(1);
  expect(viewFor(room.state, ids[0]!).rounds[0]!.turns[0]!.results).toHaveLength(2);
});

it('ranks teams that match in the same turn by who finished first', () => {
  const { room, ids } = setup();
  const say = (i: number, w: string) => submitWord(room.state, room.pending, ids[i]!, w);
  say(0, 'elma');
  say(2, 'kedi');
  say(3, 'kedi');
  expect(room.state.teams.map((t) => t.place)).toEqual([null, 1]);
  say(1, 'elma');
  expect(room.state.teams.map((t) => t.place)).toEqual([2, 1]);
  expect(room.state.phase).toBe('finished');
});

it('closes a timed-out turn with missing words and restarts the clock', () => {
  const { room, ids, play } = setup();
  const { state, pending } = room;
  play(['elma']);
  state.deadline = 0;
  resolveTurn(state, pending);
  expect(state.rounds[0]!.turns[0]!.results.map((r) => r.words)).toEqual([['elma', null], [null, null]]);
  expect(state.submitted).toEqual([]);
  skipPopup(room);
  expect(viewFor(state, ids[0]!).msLeft).toBeGreaterThan(TURN_MS - 1000);
  resolveTurn(state, pending); // nobody played: the turn is repeated, not recorded
  expect(state.rounds[0]!.turns).toHaveLength(1);
});

it('replays from the final standings with a clean slate', () => {
  const { room, play } = setup();
  play(['a', 'a', 'b', 'b']);
  expect(room.state.phase).toBe('finished');
  startMatch(room.state, room.pending);
  expect(room.state.teams.map((t) => t.place)).toEqual([null, null]);
  expect(room.state.rounds).toEqual([{ number: 1, turns: [] }]);
  expect(play(['a', 'c', 'b', 'd'])).toEqual([null, null, null, null]);
});

it('tracks typing only for players who can still submit', () => {
  const { room, ids } = setup();
  expect(setTyping(room.state, ids[0]!, true)).toBe(true);
  expect(setTyping(room.state, ids[0]!, true)).toBe(false);
  submitWord(room.state, room.pending, ids[0]!, 'elma');
  expect(room.state.typing).toEqual([]);
  expect(setTyping(room.state, ids[0]!, true)).toBe(false);
});

it('ends co-op on the first match and allows a restart', () => {
  const host = createRoom('a', 1) as Session;
  const partner = joinRoom('b', host.code) as Session;
  const { state, pending } = rooms.get(host.code) as Room;
  const play = (a: string, b: string) => [
    submitWord(state, pending, host.playerId, a),
    submitWord(state, pending, partner.playerId, b),
  ];

  startMatch(state, pending);
  expect(state.deadline).toBeDefined();
  play('elma', 'armut');
  expect(state.phase).toBe('playing');
  expect(submitWord(state, pending, host.playerId, 'armut')).toBe('WORD_ALREADY_USED');
  play('İncir', 'incir');
  expect(state.phase).toBe('finished');
  expect(state.teams[0]!.matchedTurn).toBe(2);

  startMatch(state, pending);
  expect(state.teams[0]!.matchedTurn).toBeNull();
  expect(play('incir', 'kiraz')).toEqual([null, null]);
});

it.each([1, 2] as const)('lets a solo player advance turns without matching (%i team room)', (teamCount) => {
  const host = createRoom('a', teamCount) as Session;
  const { state, pending } = rooms.get(host.code) as Room;
  startMatch(state, pending);
  expect(submitWord(state, pending, host.playerId, 'elma')).toBeNull();
  skipPopup({ state, pending });
  expect(submitWord(state, pending, host.playerId, 'ELMA')).toBe('WORD_ALREADY_USED');
  expect(submitWord(state, pending, host.playerId, 'armut')).toBeNull();
  skipPopup({ state, pending });
  expect(state.phase).toBe('playing');
  expect(state.submitted).toEqual([]);
  expect(state.rounds[0]!.turns.map((t) => t.results)).toEqual([
    [{ teamId: 0, words: ['elma', ...Array(state.teams[0]!.slots.length - 1).fill(null)], matched: false }],
    [{ teamId: 0, words: ['armut', ...Array(state.teams[0]!.slots.length - 1).fill(null)], matched: false }],
  ]);
});

it('waits for seated players only and ends once every full team has finished', () => {
  const host = createRoom('a', 3) as Session;
  const [b, c] = ['b', 'c'].map((n) => joinRoom(n, host.code) as Session);
  const { state, pending } = rooms.get(host.code) as Room;
  startMatch(state, pending);
  submitWord(state, pending, host.playerId, 'elma');
  submitWord(state, pending, b!.playerId, 'armut');
  expect(state.rounds[0]!.turns).toHaveLength(0);
  submitWord(state, pending, c!.playerId, 'elma');
  expect(state.rounds[0]!.turns[0]!.results.map((r) => r.teamId)).toEqual([0, 1]);
  skipPopup({ state, pending });
  submitWord(state, pending, host.playerId, 'kedi');
  submitWord(state, pending, b!.playerId, 'kedi');
  expect(state.phase).toBe('finished');
  expect(state.teams.map((t) => t.place)).toEqual([1, null, null]);
});

it('ends after the last turn and ranks unmatched teams by words sent, then speed', () => {
  const host = createRoom('a', 4) as Session;
  const ids = [host.playerId, ...'bcdefgh'.split('').map((n) => (joinRoom(n, host.code) as Session).playerId)];
  const { state, pending } = rooms.get(host.code) as Room;
  startMatch(state, pending);
  const say = (i: number, w: string, secondsLeft: number) => {
    state.deadline = Date.now() + secondsLeft * 1000;
    expect(submitWord(state, pending, ids[i]!, w)).toBeNull();
  };
  const w = (n: number) => 'x'.repeat(n);
  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    expect(state.phase).toBe('playing');
    expect(state.turn).toBe(turn);
    say(0, `a${w(turn)}`, 5); // team 0: all words, slow
    say(1, `b${w(turn)}`, 5);
    say(2, `a${w(turn)}`, 15); // team 1: all words, fast
    say(3, `b${w(turn)}`, 15);
    say(4, `a${w(turn)}`, 19); // team 2: fastest, but half the words
    if (turn === MAX_TURNS) for (const i of [6, 7]) say(i, 'kedi', 1); // team 3: matches last
    resolveTurn(state, pending);
    skipPopup({ state, pending });
  }
  expect(state.phase).toBe('finished');
  expect(state.teams.map((t) => t.place)).toEqual([3, 2, 4, 1]);
});

it('counts idle turns towards the limit and lets exact ties share a place', () => {
  const { room } = setup();
  for (let i = 0; i < MAX_TURNS; i++) {
    resolveTurn(room.state, room.pending);
    skipPopup(room);
  }
  expect(room.state.phase).toBe('finished');
  expect(room.state.rounds[0]!.turns).toHaveLength(0);
  expect(room.state.teams.map((t) => t.place)).toEqual([1, 1]);
});

it('does not limit co-op turns', () => {
  const host = createRoom('a', 1) as Session;
  const { state, pending } = rooms.get(host.code) as Room;
  startMatch(state, pending);
  for (let i = 1; i <= MAX_TURNS + 2; i++) submitWord(state, pending, host.playerId, 'x'.repeat(i));
  expect(state.phase).toBe('playing');
  expect(state.turn).toBe(MAX_TURNS + 3);
});

it('rejects a word meant for an earlier turn', () => {
  const { room, ids } = setup();
  resolveTurn(room.state, room.pending);
  skipPopup(room);
  expect(submitWord(room.state, room.pending, ids[0]!, 'elma', 1)).toBe('TURN_OVER');
  expect(submitWord(room.state, room.pending, ids[0]!, 'elma', 2)).toBeNull();
});

it.each([1, 2] as const)('counts down before play begins (%i team room)', (teamCount) => {
  const host = createRoom('a', teamCount) as Session;
  const { state, pending } = rooms.get(host.code) as Room;
  startCountdown(state, pending);
  expect(submitWord(state, pending, host.playerId, 'elma')).toBe('WRONG_PHASE');
  expect(joinRoom('b', host.code)).toMatchObject({ code: host.code }); // comes in as a spectator
  expect(viewFor(state, host.playerId).msLeft).toBeGreaterThan(5000);
  expect(viewFor(state, host.playerId).msLeft).toBeLessThan(6000);
  onDeadline(state, pending);
  expect(state.phase).toBe('playing');
  expect(state.deadline).toBeDefined();
});

it('keeps the chosen avatar and falls back to the default', () => {
  const host = createRoom('a', 2, 'male') as Session;
  const b = joinRoom('b', host.code, 'dragon') as Session;
  const { players } = (rooms.get(host.code) as Room).state;
  expect(players[host.playerId]!.avatar).toBe('male');
  expect(players[b.playerId]!.avatar).toBe('female');
});

it('accepts every listed avatar, but never a URL or definition from a client', () => {
  for (const id of AVATAR_IDS) {
    const host = createRoom('a', 2, id) as Session;
    expect(rooms.get(host.code)!.state.players[host.playerId]!.avatar).toBe(id);
  }
  for (const bad of ['https://example.com/x.webp', { kind: 'image', src: '/x.webp' }, 7, null]) {
    const host = createRoom('a', 2, bad) as Session;
    expect(rooms.get(host.code)!.state.players[host.playerId]!.avatar).toBe('female');
  }
});
