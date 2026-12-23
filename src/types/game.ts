export const TEAM_SIZE = 2;
export const WINNING_SCORE = 5;

export type TeamCount = 1 | 2 | 3 | 4; // 1 = co-op
export type TeamId = 0 | 1 | 2 | 3;
export type SlotIndex = 0 | 1;
export type PlayerId = string;
export type Phase = 'lobby' | 'playing' | 'finished';

export interface Player {
  id: PlayerId;
  nickname: string;
  connected: boolean;
}

export interface Team {
  id: TeamId;
  slots: [PlayerId | null, PlayerId | null];
  score: number;
}

/** A team's two words for one turn, indexed like Team.slots. */
export interface TeamTurn {
  teamId: TeamId;
  words: [string, string]; // as typed, for display
  matched: boolean;
}

/** A turn is revealed only after every team has submitted both words. */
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
  submitted: PlayerId[]; // who has submitted this turn (no words)
  winnerTeamIds: TeamId[]; // 2+ entries means co-winners
  lastMatch?: { word: string; turns: number }; // co-op result, shown in the lobby
}