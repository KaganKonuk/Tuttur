import type { PlayerId, RoomState, SlotIndex, TeamCount, TeamId } from './game';

export type ErrorCode =
  | 'INVALID_INPUT'
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'NICKNAME_TAKEN'
  | 'SLOT_TAKEN'
  | 'NOT_HOST'
  | 'TEAMS_INCOMPLETE'
  | 'WRONG_PHASE'
  | 'ALREADY_SUBMITTED'
  | 'WORD_ALREADY_USED'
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
  'room:create': (p: { nickname: string; teamCount: TeamCount }, ack: Ack<Session>) => void;
  'room:join': (p: { nickname: string; code: string }, ack: Ack<Session>) => void;
  'room:rejoin': (p: Session, ack: Ack<Session>) => void;
  'room:leave': (ack: Ack) => void;
  'team:switch': (p: { teamId: TeamId; slot: SlotIndex }, ack: Ack) => void;
  'game:start': (ack: Ack) => void;
  'word:submit': (p: { word: string }, ack: Ack) => void;
}

export interface ServerToClientEvents {
  'room:state': (state: RoomState) => void;
}

/** Server-side per-socket data. */
export interface SocketData {
  code?: string;
  playerId?: PlayerId;
}