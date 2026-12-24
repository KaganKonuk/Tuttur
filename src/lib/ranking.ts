import type { Team } from '../types/game';

/** Only a team with both seats taken can match, so only those are ranked. */
export const isFull = (team: Team) => team.slots.every((id) => id !== null);

/** Order of teams that have not matched: more words sent first, then the faster answers. 0 = tie. */
export function compareUnmatched(a: Team, b: Team): number {
  return Number(isFull(b)) - Number(isFull(a)) || b.sent - a.sent || a.answerMs - b.answerMs;
}

/** Leaderboard order: placed teams first, by place. */
export function ranked(teams: Team[]): Team[] {
  return [...teams].sort((a, b) => (a.place ?? 99) - (b.place ?? 99) || compareUnmatched(a, b) || a.id - b.id);
}
