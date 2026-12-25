export const TEAM_SIZE = 2;
/** "Serbest": one group of 2 to this many players, who all have to write the same word. */
export const FREE_SIZE = 4;
/** Everyone in a room, spectators included. Only a running match lets in more players than there are seats. */
export const MAX_PLAYERS = 16;
/** Turn length, in the multi-team race and in Serbest. */
export const TURN_MS = 20_000;
/** The multi-team race ends after this many turns, even if nobody matched. */
export const MAX_TURNS = 10;
/** Pre-game countdown ("Hazır ol"), followed by a short "Başla!". */
export const READY_MS = 5000;
export const GO_MS = 800;
/** Multi-team: popup between two turns. Words are locked and the turn clock has not started yet. */
export const TRANSITION_MS = 2500;

/** Serbest: the final screen stays this long before the room returns to the lobby. Team results wait for each player. */
export const RETURN_MS = 2500;

/** Serbest has no turn limit, so a running match sends only this many past turns. The summary has them all. */
export const MAX_SENT_TURNS = 30;

export const MAX_CHAT_LENGTH = 200;
/** Only the newest messages are kept, because the whole history is part of the room state. */
export const MAX_CHAT_MESSAGES = 100;

export type TeamCount = 1 | 2 | 3 | 4; // 1 = Serbest (co-op)
export type TeamId = 0 | 1 | 2 | 3;
export type SlotIndex = 0 | 1 | 2 | 3; // teams use 0 and 1, Serbest all four
export type PlayerId = string;
export type Phase = 'lobby' | 'countdown' | 'playing' | 'transition' | 'finished';

/**
 * Every avatar a player may pick. Only the id is sent: what it looks like (drawing or image file)
 * is defined in components/avatars.tsx, so nobody can make other players load an arbitrary URL.
 */
export const AVATAR_IDS = ['female', 'male', 'curly', 'bun', 'beanie', 'bob', 'wavy', 'buzz', 'freckles', 'custom', 'friend-fener', 'claude-ai', 'friend-curly', 'friend-glasses'] as const;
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
  slots: (PlayerId | null)[]; // TEAM_SIZE long, or FREE_SIZE in Serbest (longer while a match has newcomers after departures)
  /** Multi-team: finish order, locked on a match. At the end, unmatched full teams are ranked after those. */
  place: number | null;
  matchedTurn: number | null; // the turn in which the team matched, counting silent turns
  sent: number; // multi-team tie-break 1: words sent this match
  answerMs: number; // multi-team tie-break 2: total time taken to send them
}

/** A team's words for one turn, indexed like Team.slots. */
export interface TeamTurn {
  teamId: TeamId;
  words: (string | null)[]; // as typed, for display; null = empty seat or no answer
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

/** How the previous turn ended. Holds no words, so everyone may see it. */
export interface TurnOutcome {
  matched: TeamId[];
  timedOut: boolean; // someone still in the race had not answered
}

/** Someone who played, copied so that it survives them leaving. */
export type SeatPlayer = Pick<Player, 'id' | 'nickname' | 'avatar'>;

/** The last finished match, for the lobby. A copy: seats, players and the mode may change afterwards. */
export interface MatchSummary {
  teamCount: TeamCount;
  turns: number;
  /** Best first. Seats are in the order of TeamTurn.words; null = empty. Teams without players are left out. */
  teams: { id: TeamId; place: number | null; matchedTurn: number | null; players: (SeatPlayer | null)[] }[];
  rounds: Turn[]; // turns in which nobody wrote anything are missing
}

/** Name and avatar are copied, so a message survives its sender leaving. */
export interface ChatMessage {
  id: number;
  playerId: PlayerId;
  nickname: string;
  avatar: AvatarId;
  text: string; // plain text, never HTML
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
  standings?: Team[]; // multi-team: the final result, frozen so that changing seats afterwards does not alter it
  outcome?: TurnOutcome; // multi-team: only set during a transition
  chat: ChatMessage[]; // open in the lobby and after a match; kept across matches, for as long as the room exists
  deadline?: number; // end of the countdown, transition, running turn or final screen, on the server's clock
  msLeft?: number; // time to the deadline when sent, so client clocks do not matter
  lastMatchSummary?: MatchSummary; // kept until the next match is finished
  roster?: (SeatPlayer | null)[]; // who has played this match, by seat, team after team. A seat is never passed on, so words keep their writer
  away?: PlayerId[]; // who went back to the lobby during this match
  joining?: PlayerId[]; // Serbest: spectators who get a seat when the next turn starts
  viewing?: PlayerId[]; // multi-team: who is still on the result screen, while others may be in the lobby already
  kicked?: PlayerId; // the last player the host removed, so clients can tell it from leaving
  matches?: number; // matches started in this room, so clients can tell a restart from a first start
  shuffles?: number; // dice rolls in this room, so clients can announce them
}