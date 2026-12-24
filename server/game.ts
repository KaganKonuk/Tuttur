import { normalizeWord } from '../src/lib/normalize';
import type { ErrorCode } from '../src/types/events';
import { compareUnmatched, isFull } from '../src/lib/ranking';
import { GO_MS, MAX_TURNS, READY_MS, TURN_MS, type PlayerId, type RoomState, type Team, type TeamTurn } from '../src/types/game';

export type Pending = Map<PlayerId, string>;

function resetMatch(state: RoomState, pending: Pending) {
  pending.clear();
  state.turn = 1;
  state.rounds = [{ number: 1, turns: [] }];
  state.submitted = [];
  state.current = [];
  state.typing = [];
  delete state.lastMatch;
  for (const team of state.teams) Object.assign(team, { place: null, sent: 0, answerMs: 0 });
}

/** Shows "get ready" to everyone; the server calls startMatch when it runs out. */
export function startCountdown(state: RoomState, pending: Pending) {
  resetMatch(state, pending);
  state.phase = 'countdown';
  state.deadline = Date.now() + READY_MS + GO_MS;
}

export function startMatch(state: RoomState, pending: Pending) {
  resetMatch(state, pending);
  state.phase = 'playing';
  restartClock(state);
}

/** Runs when state.deadline passes. */
export function onDeadline(state: RoomState, pending: Pending) {
  if (state.phase === 'countdown') startMatch(state, pending);
  else resolveTurn(state, pending);
}

function restartClock(state: RoomState) {
  if (state.teamCount > 1) state.deadline = Date.now() + TURN_MS;
  else delete state.deadline;
}

/** Missing words (empty seat, or time ran out) are null and never match. */
function teamTurn(team: Team, pending: Pending): TeamTurn {
  const wordOf = (id: PlayerId | null) => (id ? (pending.get(id) ?? null) : null);
  const words: TeamTurn['words'] = [wordOf(team.slots[0]), wordOf(team.slots[1])];
  const [a, b] = words;
  return { teamId: team.id, words, matched: a !== null && b !== null && normalizeWord(a) === normalizeWord(b) };
}

/** The race is over once every team that can match (both seats taken) has finished. */
function raceOver(state: RoomState) {
  const full = state.teams.filter(isFull);
  return full.length > 0 && full.every((t) => t.place !== null);
}

/** Ranks full teams that never matched behind those that did. Exact ties share a place. */
function rankUnmatched(state: RoomState) {
  const placed = state.teams.filter((t) => t.place !== null).length;
  const rest = state.teams.filter((t) => t.place === null && isFull(t)).sort(compareUnmatched);
  for (const team of rest) team.place = placed + rest.findIndex((t) => compareUnmatched(t, team) === 0) + 1;
}

/** Records a word and resolves the turn once every seated player still in the race has submitted. */
export function submitWord(
  state: RoomState,
  pending: Pending,
  playerId: PlayerId,
  input: unknown,
  turn: unknown = state.turn,
): ErrorCode | null {
  const team = state.teams.find((t) => t.slots.includes(playerId));
  if (state.phase !== 'playing' || !team || team.place !== null) return 'WRONG_PHASE';
  if (turn !== state.turn) return 'TURN_OVER';
  if (pending.has(playerId)) return 'ALREADY_SUBMITTED';

  const key = typeof input === 'string' ? normalizeWord(input) : null;
  if (typeof input !== 'string' || key === null) return 'INVALID_INPUT';
  const used = state.rounds.some((r) =>
    r.turns.some((turn) =>
      turn.results.some((res) => res.teamId === team.id && res.words.some((w) => w !== null && normalizeWord(w) === key)),
    ),
  );
  if (used) return 'WORD_ALREADY_USED';

  pending.set(playerId, input.trim());
  state.submitted.push(playerId);
  state.typing = state.typing.filter((id) => id !== playerId);

  if (state.deadline !== undefined) {
    team.sent++;
    team.answerMs += Math.min(TURN_MS, Math.max(0, TURN_MS - (state.deadline - Date.now())));
  }

  const done = (t: Team) => t.slots.every((id) => !id || pending.has(id));
  if (state.teamCount > 1 && done(team)) {
    // Placement is locked the moment a team matches, so finish order decides even within a turn.
    const result = teamTurn(team, pending);
    state.current.push(result);
    if (result.matched) team.place = state.teams.filter((t) => t.place !== null).length + 1;
  }

  // Empty seats and finished teams are never waited for.
  if (raceOver(state) || state.teams.every((t) => t.place !== null || done(t))) resolveTurn(state, pending);
  return null;
}

/** Closes the running turn. Also called by the server when the clock runs out. */
export function resolveTurn(state: RoomState, pending: Pending) {
  const round = state.rounds.at(-1);
  if (state.phase !== 'playing' || !round) return;

  const results = state.teams.flatMap((t) => {
    const early = state.current.find((r) => r.teamId === t.id);
    if (early) return [early];
    return t.place === null && t.slots.some((id) => id) ? [teamTurn(t, pending)] : [];
  });
  // A turn nobody played counts towards the limit but leaves nothing in the history.
  if (pending.size > 0) round.turns.push({ number: state.turn, results });
  pending.clear();
  state.submitted = [];
  state.current = [];
  state.typing = [];

  if (state.teamCount === 1) {
    // Co-op: the first match ends the game and returns the room to the lobby.
    const [first] = results;
    if (first?.matched) {
      state.lastMatch = { word: normalizeWord(first.words[0]!)!, turns: round.turns.length };
      state.phase = 'lobby'; // turns are kept for the result view until the next start
    } else {
      state.turn++;
    }
  } else if (raceOver(state) || state.turn >= MAX_TURNS) {
    rankUnmatched(state);
    state.phase = 'finished';
    delete state.deadline;
  } else {
    state.turn++;
    restartClock(state);
  }
}

/** Updates the typing indicator. Returns whether anything changed. */
export function setTyping(state: RoomState, playerId: PlayerId, typing: boolean): boolean {
  const was = state.typing.includes(playerId);
  if (was === typing) return false;
  if (typing) {
    const team = state.teams.find((t) => t.slots.includes(playerId));
    if (state.phase !== 'playing' || state.teamCount === 1 || !team || team.place !== null) return false;
    if (state.submitted.includes(playerId)) return false;
    state.typing.push(playerId);
  } else {
    state.typing = state.typing.filter((id) => id !== playerId);
  }
  return true;
}

/** Hides other teams' words until the viewer's own team has finished or the match is over. */
export function viewFor(state: RoomState, playerId: PlayerId): RoomState {
  if (state.phase !== 'playing' && state.phase !== 'countdown') return state;
  const view: RoomState = { ...state };
  if (state.deadline !== undefined) view.msLeft = Math.max(0, state.deadline - Date.now());

  const team = state.teams.find((t) => t.slots.includes(playerId));
  if (team && team.place !== null) return view;
  const own = (results: TeamTurn[]) => results.filter((r) => r.teamId === team?.id);
  view.current = own(state.current);
  view.rounds = state.rounds.map((round) => ({ ...round, turns: round.turns.map((t) => ({ ...t, results: own(t.results) })) }));
  return view;
}
