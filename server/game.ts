import { MAX_RAW_LENGTH, normalizeWord } from '../src/lib/normalize';
import type { ErrorCode } from '../src/types/events';
import { compareUnmatched, isFull, ranked } from '../src/lib/ranking';
import { FREE_SIZE, GO_MS, MAX_SENT_TURNS, MAX_TURNS, READY_MS, RETURN_MS, TEAM_SIZE, TRANSITION_MS, TURN_MS, type PlayerId, type RoomState, type SeatPlayer, type Team, type TeamTurn, type TurnOutcome } from '../src/types/game';

/** A team's result before it has played. */
export const NO_RESULT = { place: null, matchedTurn: null, sent: 0, answerMs: 0 } satisfies Partial<Team>;

export type Pending = Map<PlayerId, string>;

function resetMatch(state: RoomState, pending: Pending) {
  pending.clear();
  state.turn = 1;
  state.rounds = [{ number: 1, turns: [] }];
  state.submitted = [];
  state.current = [];
  state.typing = [];
  delete state.outcome;
  delete state.standings;
  delete state.roster;
  delete state.joining;
  delete state.away;
  for (const team of state.teams) {
    Object.assign(team, NO_RESULT);
    // Serbest may have grown extra seats for newcomers. At most FREE_SIZE of them are taken.
    if (state.teamCount === 1 && team.slots.length > FREE_SIZE) {
      const taken = team.slots.filter((id) => id !== null);
      team.slots = Array.from({ length: FREE_SIZE }, (_, i) => taken[i] ?? null);
    }
  }
}

/** Shows "get ready" to everyone; the server calls startMatch when it runs out. */
export function startCountdown(state: RoomState, pending: Pending) {
  resetMatch(state, pending);
  delete state.viewing;
  state.phase = 'countdown';
  state.deadline = Date.now() + READY_MS + GO_MS;
}

export function startMatch(state: RoomState, pending: Pending) {
  resetMatch(state, pending);
  state.phase = 'playing';
  state.roster = state.teams.flatMap((t) => t.slots.map((id) => seatPlayer(state, id)));
  state.matches = (state.matches ?? 0) + 1;
  restartClock(state);
}

function seatPlayer(state: RoomState, id: PlayerId | null): SeatPlayer | null {
  const player = id ? state.players[id] : undefined;
  return player ? { id: player.id, nickname: player.nickname, avatar: player.avatar } : null;
}

/** Who has played for a team in this match, by seat, including those who are gone. */
function rosterOf(state: RoomState, teamId: number): (SeatPlayer | null)[] {
  const roster = state.roster ?? state.teams.flatMap((t) => t.slots.map((id) => seatPlayer(state, id)));
  return state.teamCount === 1 ? roster : roster.slice(teamId * TEAM_SIZE, (teamId + 1) * TEAM_SIZE);
}

/** Serbest: seats the spectators who asked to play, each in a seat nobody else has used in this match. */
function seatJoiners(state: RoomState) {
  const { slots } = state.teams[0]!;
  const roster = (state.roster ??= slots.map((id) => seatPlayer(state, id)));
  for (const id of state.joining ?? []) {
    if (!state.players[id]?.connected) continue;
    const own = roster.findIndex((p) => p?.id === id);
    const unused = roster.findIndex((p) => p === null);
    const seat = own !== -1 ? own : unused !== -1 ? unused : roster.length;
    slots[seat] = id;
    roster[seat] = seatPlayer(state, id);
  }
  delete state.joining;
}

/** Runs when state.deadline passes. */
export function onDeadline(state: RoomState, pending: Pending) {
  if (state.phase === 'countdown') startMatch(state, pending);
  else if (state.phase === 'transition') {
    openTurn(state);
    if (raceOver(state)) resolveTurn(state, pending); // the last rival went back to the lobby between the turns
  }
  else if (state.phase === 'finished') toLobby(state, pending);
  else resolveTurn(state, pending);
}

/** Ends whatever is running and opens the lobby. Players, seats, chat and the last summary stay. */
export function toLobby(state: RoomState, pending: Pending) {
  resetMatch(state, pending);
  Object.assign(state, { phase: 'lobby', turn: 0, rounds: [] });
  delete state.deadline;
}

/** Shows the final screen and records the match. Serbest goes on to the lobby by itself; a team result waits for each player. */
function finish(state: RoomState, pending: Pending) {
  state.phase = 'finished';
  if (state.teamCount === 1) state.deadline = Date.now() + RETURN_MS;
  else {
    delete state.deadline;
    state.viewing = Object.keys(state.players).filter((id) => !state.away?.includes(id));
  }
  state.lastMatchSummary = structuredClone({
    teamCount: state.teamCount,
    turns: state.turn,
    teams: ranked(state.teams)
      .map(({ id, place, matchedTurn }) => ({ id, place, matchedTurn, players: rosterOf(state, id) }))
      .filter((t) => t.players.some((p) => p)),
    rounds: state.rounds.flatMap((r) => r.turns),
  });
  // Someone is in the lobby already, so it opens for real. The others stay on the result until they move on.
  if (state.teamCount > 1 && state.away?.length) toLobby(state, pending);
}

/** Announces the next turn. Words stay locked until the server calls openTurn. */
function startTransition(state: RoomState, outcome: TurnOutcome) {
  state.turn++;
  state.phase = 'transition';
  state.outcome = outcome;
  state.deadline = Date.now() + TRANSITION_MS;
}

function openTurn(state: RoomState) {
  state.phase = 'playing';
  delete state.outcome;
  restartClock(state);
}

function restartClock(state: RoomState) {
  state.deadline = Date.now() + TURN_MS;
}

/**
 * Every seated player must have answered with the same word, and there must be at least two of them.
 * Missing words (empty seat, or time ran out) are null. In a team, an empty seat therefore never matches;
 * in Serbest it is simply nobody, so only the players in the room count.
 */
function teamTurn(team: Team, pending: Pending): TeamTurn {
  const wordOf = (id: PlayerId | null) => (id ? (pending.get(id) ?? null) : null);
  const words = team.slots.map(wordOf);
  const keys = words.filter((_, i) => team.slots[i] !== null).map((w) => (w === null ? null : normalizeWord(w)));
  return { teamId: team.id, words, matched: keys.length >= 2 && keys.every((key) => key !== null && key === keys[0]) };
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
  const between = state.phase === 'transition';
  if ((state.phase !== 'playing' && !between) || !team || team.place !== null) return 'WRONG_PHASE';
  if (between || turn !== state.turn) return 'TURN_OVER';
  if (pending.has(playerId)) return 'ALREADY_SUBMITTED';

  const key = typeof input === 'string' ? normalizeWord(input) : null;
  if (typeof input !== 'string' || key === null || input.trim().length > MAX_RAW_LENGTH) return 'INVALID_INPUT';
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

  if (state.teamCount > 1 && answered(team, pending)) {
    // Placement is locked the moment a team matches, so finish order decides even within a turn.
    const result = teamTurn(team, pending);
    state.current.push(result);
    if (result.matched) {
      team.place = state.teams.filter((t) => t.place !== null).length + 1;
      team.matchedTurn = state.turn;
    }
  }

  closeTurnIfDone(state, pending);
  return null;
}

const answered = (team: Team, pending: Pending) => team.slots.every((id) => !id || pending.has(id));

/** Resolves the turn when nobody is left to wait for. Empty seats and finished teams are never waited for. */
export function closeTurnIfDone(state: RoomState, pending: Pending) {
  if (raceOver(state) || state.teams.every((t) => t.place !== null || answered(t, pending))) resolveTurn(state, pending);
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
  const outcome: TurnOutcome = {
    matched: results.filter((r) => r.matched).map((r) => r.teamId),
    timedOut: state.teams.some((t) => t.place === null && t.slots.some((id) => id && !pending.has(id))),
  };
  // A turn nobody played counts towards the limit but leaves nothing in the history.
  if (pending.size > 0) round.turns.push({ number: state.turn, results });
  pending.clear();
  state.submitted = [];
  state.current = [];
  state.typing = [];

  if (state.teamCount === 1) {
    // Serbest: the first match ends the game. There is no turn limit.
    if (results[0]?.matched) {
      state.teams[0]!.matchedTurn = state.turn;
      finish(state, pending);
    } else {
      state.turn++;
      seatJoiners(state);
      restartClock(state);
    }
  } else if (raceOver(state) || state.turn >= MAX_TURNS) {
    rankUnmatched(state);
    state.standings = structuredClone(state.teams);
    finish(state, pending);
  } else {
    startTransition(state, outcome);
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

/** Hides other teams' words until the viewer's own team has finished or the match is over. Spectators see everything. */
export function viewFor(state: RoomState, playerId: PlayerId): RoomState {
  if (state.phase === 'lobby' || state.phase === 'finished') return state;
  const view: RoomState = { ...state };
  if (state.deadline !== undefined) view.msLeft = Math.max(0, state.deadline - Date.now());

  if (state.teamCount === 1) view.rounds = state.rounds.map((round) => ({ ...round, turns: round.turns.slice(-MAX_SENT_TURNS) }));

  const team = state.teams.find((t) => t.slots.includes(playerId));
  if (!team || team.place !== null) return view;
  const own = (results: TeamTurn[]) => results.filter((r) => r.teamId === team.id);
  view.current = own(state.current);
  view.rounds = view.rounds.map((round) => ({ ...round, turns: round.turns.map((t) => ({ ...t, results: own(t.results) })) }));
  return view;
}
