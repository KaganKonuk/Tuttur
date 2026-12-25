import { MAX_TURNS, type Team } from '../types/game';

/** Only a team with both seats taken can match, so only those are ranked. */
export const isFull = (team: Team) => team.slots.every((id) => id !== null);

/**
 * Order of teams that have not matched. They all played the same number of turns, so the tie-break is
 * more words sent first, then the faster answers. 0 = tie.
 */
export function compareUnmatched(a: Team, b: Team): number {
  return Number(isFull(b)) - Number(isFull(a)) || b.sent - a.sent || a.answerMs - b.answerMs;
}

/** Points for the result table only: 10 for a match in turn 1, down to 1 in turn 10. They restate the ranking and never decide it. */
export const scoreOf = (matchedTurn: number | null) => (matchedTurn === null ? 0 : MAX_TURNS + 1 - matchedTurn);

/** Leaderboard order: matched teams first, by the turn they matched in and then by finish order within it. */
export function ranked(teams: Team[]): Team[] {
  return [...teams].sort((a, b) => (a.matchedTurn ?? 99) - (b.matchedTurn ?? 99) || (a.place ?? 99) - (b.place ?? 99) || compareUnmatched(a, b) || a.id - b.id);
}
