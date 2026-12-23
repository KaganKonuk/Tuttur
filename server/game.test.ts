import { expect, it } from 'vitest';
import { startMatch, submitWord, viewFor } from './game';
import { createRoom, joinRoom, rooms, type Room } from './rooms';
import type { Session } from '../src/types/events';

function setup() {
  const host = createRoom('a', 2) as Session;
  const ids = [host.playerId, ...['b', 'c', 'd'].map((n) => (joinRoom(n, host.code) as Session).playerId)];
  const room = rooms.get(host.code) as Room;
  startMatch(room.state, room.pending);
  const play = (words: string[]) => words.map((w, i) => submitWord(room.state, room.pending, ids[i]!, w));
  return { room, ids, play };
}

it('scores a match and rejects that word for the rest of the match', () => {
  const { room, ids, play } = setup();
  play(['İzmir', 'izmir', 'elma', 'armut']);
  expect(room.state.teams.map((t) => t.score)).toEqual([1, 0]);
  expect(room.state.rounds).toHaveLength(2);
  expect(submitWord(room.state, room.pending, ids[0]!, 'İZMİR')).toBe('WORD_ALREADY_USED');
  expect(submitWord(room.state, room.pending, ids[2]!, 'izmir')).toBeNull();
});

it("hides other teams' words until the round ends", () => {
  const { room, ids, play } = setup();
  play(['bir', 'iki', 'elma', 'armut']);
  expect(viewFor(room.state, ids[0]!).rounds[0]!.turns[0]!.results.map((r) => r.teamId)).toEqual([0]);
});

it('declares co-winners', () => {
  const { room, play } = setup();
  for (let i = 0; i < 5; i++) play([`x${i}`, `x${i}`, `y${i}`, `y${i}`]);
  expect(room.state.phase).toBe('finished');
  expect(room.state.winnerTeamIds).toEqual([0, 1]);
});

it('ends co-op on the first match and allows a restart', () => {
  const host = createRoom('a', 1) as Session;
  const partner = joinRoom('b', host.code) as Session;
  expect(joinRoom('c', host.code)).toBe('ROOM_FULL');
  const { state, pending } = rooms.get(host.code) as Room;
  const play = (a: string, b: string) => [
    submitWord(state, pending, host.playerId, a),
    submitWord(state, pending, partner.playerId, b),
  ];

  startMatch(state, pending);
  play('elma', 'armut');
  expect(state.phase).toBe('playing');
  expect(submitWord(state, pending, host.playerId, 'armut')).toBe('WORD_ALREADY_USED');
  play('İncir', 'incir');
  expect(state.phase).toBe('lobby');
  expect(state.lastMatch).toEqual({ word: 'incir', turns: 2 });

  startMatch(state, pending);
  expect(state.lastMatch).toBeUndefined();
  expect(play('incir', 'kiraz')).toEqual([null, null]);
});