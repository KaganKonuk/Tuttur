import { normalizeWord } from '../src/lib/normalize';
import type { ErrorCode } from '../src/types/events';
import { WINNING_SCORE, type PlayerId, type RoomState, type TeamTurn } from '../src/types/game';

export type Pending = Map<PlayerId, string>;

export function startMatch(state: RoomState, pending: Pending) {
  pending.clear();
  state.phase = 'playing';
  state.rounds = [{ number: 1, turns: [] }];
  state.submitted = [];
  state.winnerTeamIds = [];
  delete state.lastMatch;
  for (const team of state.teams) team.score = 0;
}

/** Records a word and resolves the turn once everyone has submitted. */
export function submitWord(state: RoomState, pending: Pending, playerId: PlayerId, input: unknown): ErrorCode | null {
  const team = state.teams.find((t) => t.slots.includes(playerId));
  const round = state.rounds.at(-1);
  if (state.phase !== 'playing' || !team || !round) return 'WRONG_PHASE';
  if (pending.has(playerId)) return 'ALREADY_SUBMITTED';

  const key = typeof input === 'string' ? normalizeWord(input) : null;
  if (typeof input !== 'string' || key === null) return 'INVALID_INPUT';
  const used = state.rounds.some((r) =>
    r.turns.some((turn) =>
      turn.results.some((res) => res.teamId === team.id && res.words.some((w) => normalizeWord(w) === key)),
    ),
  );
  if (used) return 'WORD_ALREADY_USED';

  pending.set(playerId, input.trim());
  state.submitted.push(playerId);
  if (pending.size < state.teams.length * 2) return null;

  const results: TeamTurn[] = state.teams.map((t) => {
    const words: [string, string] = [pending.get(t.slots[0]!)!, pending.get(t.slots[1]!)!];
    const matched = normalizeWord(words[0]) === normalizeWord(words[1]);
    if (matched) t.score++;
    return { teamId: t.id, words, matched };
  });
  round.turns.push({ number: round.turns.length + 1, results });
  pending.clear();
  state.submitted = [];

  // Co-op: the first match ends the game and returns the room to the lobby.
  const [first] = results;
  if (state.teams.length === 1 && first?.matched) {
    state.lastMatch = { word: normalizeWord(first.words[0])!, turns: round.turns.length };
    state.phase = 'lobby';
    state.rounds = [];
    team.score = 0;
    return null;
  }

  state.winnerTeamIds = state.teams.filter((t) => t.score >= WINNING_SCORE).map((t) => t.id);
  if (state.winnerTeamIds.length > 0) state.phase = 'finished';
  else if (results.some((r) => r.matched)) state.rounds.push({ number: round.number + 1, turns: [] });
  return null;
}

/** Hides other teams' words until their round has ended. */
export function viewFor(state: RoomState, playerId: PlayerId): RoomState {
  if (state.phase !== 'playing') return state;
  const teamId = state.teams.find((t) => t.slots.includes(playerId))?.id;
  const rounds = state.rounds.map((round, i) =>
    i < state.rounds.length - 1
      ? round
      : { ...round, turns: round.turns.map((t) => ({ ...t, results: t.results.filter((r) => r.teamId === teamId) })) },
  );
  return { ...state, rounds };
}