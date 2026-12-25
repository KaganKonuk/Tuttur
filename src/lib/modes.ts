import { FREE_SIZE, TEAM_SIZE, type TeamCount } from '../types/game';

export const MODES: TeamCount[] = [1, 2, 3, 4];

export const modeName = (mode: TeamCount) => (mode === 1 ? 'Serbest' : `${mode} takım`);
export const capacityOf = (mode: TeamCount) => (mode === 1 ? FREE_SIZE : mode * TEAM_SIZE);

/** Why this many players cannot switch to a mode, or null if they fit. */
export function modeTooSmall(mode: TeamCount, players: number): string | null {
  if (players <= capacityOf(mode)) return null;
  return `${mode === 1 ? 'Serbest' : `${modeName(mode)} modu`} en fazla ${capacityOf(mode)} kişilik, odada ${players} oyuncu var.`;
}
