import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ranked } from '../src/lib/ranking';
import type { Session } from '../src/types/events';
import { GO_MS, MAX_TURNS, READY_MS, TURN_MS, type TeamCount } from '../src/types/game';
import { onDeadline, startCountdown, startMatch, submitWord, viewFor } from './game';
import { createRoom, joinRoom, rooms, type Room } from './rooms';

// The clock only moves when a test moves it, so timing never depends on the machine.
beforeEach(() => vi.useFakeTimers({ now: 1_000_000, toFake: ['Date'] }));
afterEach(() => {
  vi.useRealTimers();
  rooms.clear();
});

const wait = (ms: number) => vi.setSystemTime(Date.now() + ms);

/** A started game with every seat taken. Players 0 and 1 are team 0, 2 and 3 are team 1, and so on. */
function game(teamCount: TeamCount) {
  const host = createRoom('p0', teamCount, 'custom') as Session;
  const ids = [host.playerId];
  for (let i = 1; i < teamCount * 2; i++) ids.push((joinRoom(`p${i}`, host.code) as Session).playerId);
  const { state, pending } = rooms.get(host.code) as Room;
  startMatch(state, pending);
  return {
    state,
    pending,
    ids,
    say: (player: number, word: string, turn?: number) => submitWord(state, pending, ids[player]!, word, turn),
    timeout: () => {
      vi.setSystemTime(state.deadline!);
      onDeadline(state, pending);
    },
    places: () => state.teams.map((t) => t.place),
  };
}

describe('tr-TR matching', () => {
  it.each([
    ['IŞIK', 'ışık'],
    ['İĞNE', 'iğne'],
    ['ÇÖĞÜŞ', 'çöğüş'],
    ['I\u0307zmir', 'izmir'], // I + combining dot
    ['  Elma! ', 'elma'],
    ["Ankara'da", 'ankarada'],
  ])('%j matches %j', (a, b) => {
    const { say, places } = game(2);
    say(0, a);
    say(1, b);
    expect(places()).toEqual([1, null]);
  });

  it.each([
    ['ISIR', 'isir'], // I is ı, not i
    ['İLİK', 'ılık'],
    ['kâr', 'kar'],
    ['şans', 'sans'],
  ])('%j does not match %j', (a, b) => {
    const { say, places } = game(2);
    say(0, a);
    say(1, b);
    expect(places()).toEqual([null, null]);
  });

  it('compares used words by the same rules', () => {
    const { say, timeout } = game(2);
    say(0, 'ILIK');
    timeout();
    expect(say(1, 'ılık')).toBe('WORD_ALREADY_USED');
    expect(say(1, 'ilik')).toBeNull();
  });

  it('lets a player try again after invalid input', () => {
    const { state, say } = game(2);
    expect(say(0, 'iki kelime')).toBe('INVALID_INPUT');
    expect(state.teams[0]!.sent).toBe(0);
    expect(say(0, 'kelime')).toBeNull();
    expect(say(0, 'başka')).toBe('ALREADY_SUBMITTED');
  });
});

describe('20-second clock', () => {
  it('is configured to 20 seconds and 10 turns after a 7-second countdown', () => {
    expect([TURN_MS, MAX_TURNS, READY_MS]).toEqual([20_000, 10, 7000]);
  });

  it('starts the full turn only after the countdown', () => {
    const { state, pending, ids } = game(2);
    startCountdown(state, pending);
    expect(state.deadline).toBe(Date.now() + READY_MS + GO_MS);
    wait(READY_MS + GO_MS);
    onDeadline(state, pending);
    expect(state.phase).toBe('playing');
    expect(viewFor(state, ids[0]!).msLeft).toBe(20_000);
  });

  it('tells every player the same remaining time, never below zero', () => {
    const { state, ids } = game(3);
    wait(12_500);
    expect(ids.map((id) => viewFor(state, id).msLeft)).toEqual(ids.map(() => 7500));
    wait(60_000);
    expect(viewFor(state, ids[0]!).msLeft).toBe(0);
  });

  it('gives a new full turn on timeout and refuses words from the old one', () => {
    const { state, say, timeout } = game(2);
    say(0, 'elma');
    timeout();
    expect(state.turn).toBe(2);
    expect(state.deadline).toBe(Date.now() + 20_000);
    expect(state.rounds[0]!.turns[0]!.results[0]).toEqual({ teamId: 0, words: ['elma', null], matched: false });
    expect(say(1, 'elma', 1)).toBe('TURN_OVER');
    expect(state.submitted).toEqual([]);
  });

  it('restarts early once everyone has answered', () => {
    const { state, say } = game(2);
    wait(3000);
    ['a', 'b', 'c', 'd'].forEach((w, i) => say(i, w));
    expect(state.turn).toBe(2);
    expect(state.deadline).toBe(Date.now() + 20_000);
  });

  it('never runs in 1v1', () => {
    const { state, ids, say } = game(1);
    expect(state.deadline).toBeUndefined();
    expect(viewFor(state, ids[0]!).msLeft).toBeUndefined();
    for (let i = 0; i <= MAX_TURNS; i++) [0, 1].forEach((p) => say(p, `x${i}y${p}`));
    expect(state.phase).toBe('playing');
  });
});

describe('10-turn limit and final standings', () => {
  it('plays turn 10 in full and then stops', () => {
    const { state, timeout, say } = game(2);
    for (let i = 1; i < 10; i++) timeout();
    expect([state.phase, state.turn]).toEqual(['playing', 10]);
    timeout();
    expect(state.phase).toBe('finished');
    expect(state.deadline).toBeUndefined();
    expect(say(0, 'elma')).toBe('WRONG_PHASE');
  });

  it('ends before the limit once every team has matched', () => {
    const { state, say, places } = game(3);
    for (const i of [4, 5, 0, 1, 2, 3]) say(i, 'elma');
    expect([state.phase, state.turn]).toEqual(['finished', 1]);
    expect(places()).toEqual([2, 3, 1]);
  });

  it('puts a team that matched above busier and faster teams that did not', () => {
    const { state, say, timeout, places } = game(2);
    for (let turn = 1; turn <= 10; turn++) {
      say(0, `a${turn}`);
      say(1, `b${turn}`);
      wait(19_000);
      if (turn === 10) [2, 3].forEach((p) => say(p, 'kedi'));
      else timeout();
    }
    timeout();
    expect(state.teams.map((t) => t.sent)).toEqual([20, 2]);
    expect(places()).toEqual([2, 1]);
  });

  it('breaks ties by words sent before speed', () => {
    const { say, timeout, places } = game(2);
    say(0, 'a'); // one instant word
    wait(15_000);
    say(2, 'a'); // two slow words
    say(3, 'b');
    for (let i = 0; i < 10; i++) timeout();
    expect(places()).toEqual([2, 1]);
  });

  it('breaks equal word counts by total answer time', () => {
    const { state, say, timeout, places } = game(2);
    wait(2000);
    say(2, 'a');
    wait(3000);
    say(0, 'a');
    for (let i = 0; i < 10; i++) timeout();
    expect(state.teams.map((t) => t.answerMs)).toEqual([5000, 2000]);
    expect(places()).toEqual([2, 1]);
  });

  it('shares a place on an exact tie and skips the next one', () => {
    const { say, timeout, places } = game(4);
    [2, 3].forEach((p) => say(p, 'kedi')); // team 1 matches
    [0, 4].forEach((p) => say(p, 'elma')); // teams 0 and 2: one word each, same moment
    for (let i = 0; i < 10; i++) timeout();
    expect(places()).toEqual([2, 1, 2, 4]);
  });

  it('shows the live leaderboard in the order the final one uses', () => {
    const { state, say, timeout } = game(4);
    [6, 7].forEach((p) => say(p, 'kedi'));
    say(4, 'a');
    say(5, 'b');
    say(2, 'a');
    const live = ranked(state.teams).map((t) => t.id);
    expect(live).toEqual([3, 2, 1, 0]);
    for (let i = 0; i < 10; i++) timeout();
    expect(ranked(state.teams).map((t) => t.id)).toEqual(live);
  });
});

describe('Tekrar Oyna', () => {
  it('resets everything about the match but keeps players, seats and avatars', () => {
    const { state, pending, ids, say, timeout } = game(2);
    const fresh = structuredClone(state);
    [0, 1].forEach((p) => say(p, 'kedi'));
    say(2, 'elma');
    for (let i = 0; i < 10; i++) timeout();
    expect(state.phase).toBe('finished');

    startCountdown(state, pending);
    expect(say(0, 'kedi')).toBe('WRONG_PHASE');
    wait(READY_MS + GO_MS);
    onDeadline(state, pending);
    expect(state).toEqual({ ...fresh, deadline: Date.now() + TURN_MS });
    expect(pending.size).toBe(0);
    expect(state.players[ids[0]!]!.avatar).toBe('custom');
    expect(say(0, 'kedi')).toBeNull(); // last match's words are free again
  });
});
