import { FREE_SIZE, type PlayerId, type RoomState } from '../types/game';
import { isFull } from './ranking';

/** A match is on, from the countdown to the last turn. */
export const isRunning = ({ phase }: RoomState) => phase === 'countdown' || phase === 'playing' || phase === 'transition';

export const isSeated = (state: RoomState, id: PlayerId) => state.teams.some((t) => t.slots.includes(id));

/** In the room without a seat while a match is on: may watch, and nothing else. */
export const isSpectator = (state: RoomState, id: PlayerId) => isRunning(state) && !isSeated(state, id);

export const seatedCount = (state: RoomState) => state.teams.reduce((n, t) => n + t.slots.filter((id) => id !== null).length, 0);

/** Teams still in the race: finished, or complete and therefore able to match. */
const competing = (state: RoomState) => state.teams.filter((t) => t.place !== null || isFull(t));

/**
 * Whether the running match has enough left, once someone has given up their seat. Serbest needs two players, and
 * someone about to join counts if a player is there to keep the turn going. A race needs two teams, or a finished one to rank.
 */
export function canGoOn(state: RoomState): boolean {
  if (state.teamCount > 1) return competing(state).length >= 2 || state.teams.some((t) => t.place !== null);
  const joining = (state.joining ?? []).filter((id) => state.players[id]?.connected).length;
  return seatedCount(state) >= 1 && seatedCount(state) + joining >= 2;
}

/** Whether the match ends for everyone if this player goes back to the lobby now. */
export function endsWithout(state: RoomState, id: PlayerId): boolean {
  const team = state.teams.find((t) => t.slots.includes(id));
  if (!team || team.place !== null) return false;
  const teams = state.teams.map((t) => (t === team ? { ...t, slots: t.slots.map((s) => (s === id ? null : s)) } : t));
  return state.teamCount > 1 ? competing({ ...state, teams }).length < 2 : !canGoOn({ ...state, teams });
}

/** Seats of a team mode that still have to be taken before a match can start. */
export const emptySeats = (state: RoomState) => (state.teamCount === 1 ? 0 : state.teams.flatMap((t) => t.slots).filter((id) => id === null).length);

/** Places left in a running Serbest match. Those already waiting to join have taken theirs. */
export function openPlaces(state: RoomState): number {
  if (state.teamCount !== 1 || state.phase !== 'playing') return 0;
  return Math.max(0, FREE_SIZE - seatedCount(state) - (state.joining?.length ?? 0));
}
