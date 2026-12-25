import type { AvatarId, PlayerId, RoomState, SlotIndex, TeamCount, TeamId } from './game';

export type ErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_NICKNAME'
  | 'INVALID_CODE'
  | 'RATE_LIMITED'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'NICKNAME_TAKEN'
  | 'SLOT_TAKEN'
  | 'NOT_HOST'
  | 'TEAMS_INCOMPLETE'
  | 'WRONG_PHASE'
  | 'MODE_TOO_SMALL'
  | 'PLAYERS_VIEWING'
  | 'MATCH_FULL'
  | 'SEATS_EMPTY'
  | 'ALREADY_SUBMITTED'
  | 'WORD_ALREADY_USED'
  | 'TURN_OVER'
  | 'SESSION_EXPIRED'
  | 'OFFLINE';

export type Result<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: ErrorCode };

export type Ack<T = undefined> = (result: Result<T>) => void;

/** Sent only to the joining player. The token lets a refresh reclaim the seat. */
export interface Session {
  code: string;
  playerId: PlayerId;
  token: string;
}

export interface ClientToServerEvents {
  'room:create': (p: { nickname: string; teamCount: TeamCount; avatar?: AvatarId }, ack: Ack<Session>) => void;
  'room:join': (p: { nickname: string; code: string; avatar?: AvatarId }, ack: Ack<Session>) => void;
  'room:rejoin': (p: Session, ack: Ack<Session>) => void;
  'room:leave': (ack: Ack) => void;
  'team:switch': (p: { teamId: TeamId; slot: SlotIndex }, ack: Ack) => void;
  /** Multi-team: stand up without leaving the room. */
  'team:leave': (ack: Ack) => void;
  /** Host only: spreads the connected players over the teams at random. */
  'team:shuffle': (ack: Ack) => void;
  /** Host only, in the lobby: changes the mode and puts everyone on the bench. */
  'room:mode': (p: { teamCount: TeamCount }, ack: Ack) => void;
  /** Host only, between matches: removes another player from the room. */
  'room:kick': (p: { playerId: PlayerId }, ack: Ack) => void;
  /** Multi-team: this player is done with the result screen. */
  'match:continue': (ack: Ack) => void;
  /** Serbest, spectators only: play along from the next turn on. */
  'match:join': (ack: Ack) => void;
  /** Back to the lobby during a match, without leaving the room. */
  'match:leave': (ack: Ack) => void;
  /** From the lobby back to the running match, as a spectator (or, once their team has finished, as before). */
  'match:watch': (ack: Ack) => void;
  'game:start': (ack: Ack) => void;
  /** `turn` is the turn the word was typed for, so a late word never slips into the next one. */
  'word:submit': (p: { word: string; turn?: number }, ack: Ack) => void;
  'chat:send': (p: { text: string }, ack: Ack) => void;
  'word:typing': (p: { typing: boolean }) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomState) => void;
  /** Sent only to a player the host removed. */
  'room:kicked': () => void;
}

/** Server-side per-socket data. */
export interface SocketData {
  code?: string;
  playerId?: PlayerId;
}