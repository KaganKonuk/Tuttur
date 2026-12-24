export const TEAM_SIZE = 2;
/** Turn length in the multi-team race. Co-op (1 team) has no clock. */
export const TURN_MS = 20_000;
/** The multi-team race ends after this many turns, even if nobody matched. */
export const MAX_TURNS = 10;
/** Pre-game countdown ("Hazır ol"), followed by a short "Başla!". */
export const READY_MS = 7000;
export const GO_MS = 800;

export type TeamCount = 1 | 2 | 3 | 4; // 1 = co-op
export type TeamId = 0 | 1 | 2 | 3;
export type SlotIndex = 0 | 1;
export type PlayerId = string;
export type Phase = 'lobby' | 'countdown' | 'playing' | 'finished';

/**
 * Every avatar a player may pick. Only the id is sent: what it looks like (drawing or image file)
 * is defined in components/avatars.tsx, so nobody can make other players load an arbitrary URL.
 */
export const AVATAR_IDS = ['female', 'male', 'curly', 'bun', 'beanie', 'bob', 'wavy', 'buzz', 'freckles', 'custom'] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];
export const DEFAULT_AVATAR: AvatarId = 'female';

export interface Player {
  id: PlayerId;
  nickname: string;
  avatar: AvatarId;
  connected: boolean;
}

export interface Team {
  id: TeamId;
  slots: [PlayerId | null, PlayerId | null];
  /** Multi-team: finish order, locked on a match. At the end, unmatched full teams are ranked after those. */
  place: number | null;
  sent: number; // multi-team tie-break 1: words sent this match
  answerMs: number; // multi-team tie-break 2: total time taken to send them
}

/** A team's two words for one turn, indexed like Team.slots. */
export interface TeamTurn {
  teamId: TeamId;
  words: [string | null, string | null]; // as typed, for display; null = empty seat
  matched: boolean;
}

/** A turn is revealed only after every seated player has submitted. Teams with no players are left out. */
export interface Turn {
  number: number;
  results: TeamTurn[];
}

export interface Round {
  number: number;
  turns: Turn[];
}

/** Public room state: safe to send to every player. Never holds pending words. */
export interface RoomState {
  code: string;
  hostId: PlayerId;
  phase: Phase;
  teamCount: TeamCount;
  players: Record<PlayerId, Player>;
  teams: Team[];
  rounds: Round[]; // whole match history; the last one is current
  turn: number; // running turn, from 1; also counts turns nobody played
  submitted: PlayerId[]; // who has submitted this turn (no words)
  current: TeamTurn[]; // multi-team: teams that already completed the running turn
  typing: PlayerId[]; // multi-team: who has text in the input (never the text itself)
  deadline?: number; // end of the countdown or the running turn, on the server's clock
  msLeft?: number; // time to the deadline when sent, so client clocks do not matter
  lastMatch?: { word: string; turns: number }; // co-op result, shown in the lobby
}