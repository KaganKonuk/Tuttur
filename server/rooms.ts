import { randomUUID } from 'node:crypto';
import { generateRoomCode, parseRoomCode } from '../src/lib/roomCode';
import type { ErrorCode, Session } from '../src/types/events';
import type { PlayerId, RoomState, SlotIndex, Team, TeamId } from '../src/types/game';
import type { Pending } from './game';

export interface Room {
  state: RoomState;
  pending: Pending;
  tokens: Map<PlayerId, string>;
}

export const rooms = new Map<string, Room>();

function parseNickname(input: unknown): string | null {
  const name = typeof input === 'string' ? input.trim() : '';
  return name.length >= 1 && name.length <= 20 ? name : null;
}

function addPlayer(room: Room, nickname: string): Session | ErrorCode {
  const { state } = room;
  if (state.phase !== 'lobby') return 'WRONG_PHASE';
  const lower = nickname.toLocaleLowerCase('tr-TR');
  if (Object.values(state.players).some((p) => p.nickname.toLocaleLowerCase('tr-TR') === lower)) return 'NICKNAME_TAKEN';
  const team = state.teams.find((t) => t.slots.includes(null));
  if (!team) return 'ROOM_FULL';

  const playerId = randomUUID();
  const token = randomUUID();
  team.slots[team.slots[0] === null ? 0 : 1] = playerId;
  state.players[playerId] = { id: playerId, nickname, connected: true };
  state.hostId ||= playerId;
  room.tokens.set(playerId, token);
  return { code: state.code, playerId, token };
}

export function createRoom(nickname: unknown, teamCount: unknown): Session | ErrorCode {
  const name = parseNickname(nickname);
  if (!name || (teamCount !== 1 && teamCount !== 2 && teamCount !== 3 && teamCount !== 4)) return 'INVALID_INPUT';
  const code = generateRoomCode((c) => rooms.has(c));
  const teams: Team[] = Array.from({ length: teamCount }, (_, i) => ({ id: i as TeamId, slots: [null, null], score: 0 }));
  const room: Room = {
    state: { code, hostId: '', phase: 'lobby', teamCount, players: {}, teams, rounds: [], submitted: [], winnerTeamIds: [] },
    pending: new Map(),
    tokens: new Map(),
  };
  rooms.set(code, room);
  return addPlayer(room, name);
}

export function joinRoom(nickname: unknown, codeInput: unknown): Session | ErrorCode {
  const name = parseNickname(nickname);
  const code = typeof codeInput === 'string' ? parseRoomCode(codeInput) : null;
  if (!name || !code) return 'INVALID_INPUT';
  const room = rooms.get(code);
  return room ? addPlayer(room, name) : 'ROOM_NOT_FOUND';
}

export function switchTeam(room: Room, playerId: PlayerId, teamId: unknown, slot: unknown): ErrorCode | null {
  const { state } = room;
  if (state.phase !== 'lobby') return 'WRONG_PHASE';
  const target = state.teams.find((t) => t.id === teamId);
  if (!target || (slot !== 0 && slot !== 1)) return 'INVALID_INPUT';
  if (target.slots[slot as SlotIndex] !== null) return 'SLOT_TAKEN';
  clearSlot(state, playerId);
  target.slots[slot as SlotIndex] = playerId;
  return null;
}

function clearSlot(state: RoomState, playerId: PlayerId) {
  for (const team of state.teams) {
    team.slots = team.slots.map((id) => (id === playerId ? null : id)) as Team['slots'];
  }
}

/** Removes a player for good. A running or finished match returns to the lobby. */
export function removePlayer(room: Room, playerId: PlayerId) {
  const { state } = room;
  clearSlot(state, playerId);
  delete state.players[playerId];
  room.tokens.delete(playerId);
  room.pending.clear();
  Object.assign(state, { phase: 'lobby', rounds: [], submitted: [], winnerTeamIds: [] });
  for (const team of state.teams) team.score = 0;

  const remaining = Object.keys(state.players);
  if (state.hostId === playerId) state.hostId = remaining[0] ?? '';
  if (remaining.length === 0) rooms.delete(state.code);
}