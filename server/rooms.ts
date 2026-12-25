import { randomUUID } from 'node:crypto';
import { generateRoomCode, parseRoomCode } from '../src/lib/roomCode';
import { canGoOn, emptySeats, isRunning, isSeated, openPlaces } from '../src/lib/match';
import { capacityOf, MODES } from '../src/lib/modes';
import type { ErrorCode, Session } from '../src/types/events';
import { AVATAR_IDS, DEFAULT_AVATAR, MAX_CHAT_LENGTH, MAX_CHAT_MESSAGES, MAX_PLAYERS, type AvatarId, type PlayerId, type RoomState, type SlotIndex, type Team, type TeamCount, type TeamId } from '../src/types/game';
import { closeTurnIfDone, NO_RESULT, startCountdown, toLobby, type Pending } from './game';

export interface Room {
  state: RoomState;
  pending: Pending;
  tokens: Map<PlayerId, string>;
  /** Fires at timerDeadline to close the running turn, a transition or the pre-game countdown. */
  timer?: NodeJS.Timeout;
  timerDeadline?: number;
  /** Deletes the room; only set while nobody is connected. */
  emptyTimer?: NodeJS.Timeout;
  /** Hands the host role on; only set while others wait in the lobby for a host who is still on the result. */
  hostTimer?: NodeJS.Timeout;
}

export const rooms = new Map<string, Room>();

/** Control and formatting characters, and letters that are drawn as nothing. */
const INVISIBLE = /[\p{Cc}\p{Cf}\u115F\u1160\u2800\u3164\uFFA0]/gu;
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

function parseNickname(input: unknown): string | null {
  const name = typeof input === 'string' ? input.replace(/\s+/g, ' ').replace(INVISIBLE, '').trim() : '';
  return name.length <= 20 && VISIBLE.test(name) ? name : null;
}

/** Equal for names that look the same, e.g. in other letter case or in full-width letters. */
const nameKey = (name: string) => name.normalize('NFKC').toLocaleLowerCase('tr-TR');

/** Unknown or missing avatars fall back to the default, so older clients keep working. */
function parseAvatar(input: unknown): AvatarId {
  return AVATAR_IDS.find((id) => id === input) ?? DEFAULT_AVATAR;
}

/** Seats a newcomer in the lobby. During a match they come in without a seat, as a spectator, and nothing else changes. */
function addPlayer(room: Room, nickname: string, avatar: AvatarId): Session | ErrorCode {
  const { state } = room;
  if (Object.values(state.players).some((p) => nameKey(p.nickname) === nameKey(nickname))) return 'NICKNAME_TAKEN';
  const watch = isRunning(state) || (state.phase === 'finished' && state.teamCount === 1);
  // A free seat may belong to someone who stood up, so players are counted, not seats.
  if (Object.keys(state.players).length >= (watch ? MAX_PLAYERS : capacityOf(state.teamCount))) return 'ROOM_FULL';
  // A team result has no end of its own. Those reading it keep it when the lobby opens.
  if (!watch && state.phase === 'finished') toLobby(state, room.pending);

  const playerId = randomUUID();
  const token = randomUUID();
  const team = watch ? undefined : state.teams.find((t) => t.slots.includes(null));
  if (team) team.slots[team.slots.indexOf(null)] = playerId;
  state.players[playerId] = { id: playerId, nickname, avatar, connected: true };
  state.hostId ||= playerId;
  room.tokens.set(playerId, token);
  return { code: state.code, playerId, token };
}

const isMode = (input: unknown): input is TeamCount => MODES.some((mode) => mode === input);

function emptyTeams(mode: TeamCount): Team[] {
  const seats = capacityOf(mode) / mode;
  return Array.from({ length: mode }, (_, i) => ({ id: i as TeamId, slots: Array<null>(seats).fill(null), ...NO_RESULT }));
}

export function createRoom(nickname: unknown, teamCount: unknown, avatar?: unknown): Session | ErrorCode {
  const name = parseNickname(nickname);
  if (!name) return 'INVALID_NICKNAME';
  if (!isMode(teamCount)) return 'INVALID_INPUT';
  const code = generateRoomCode((c) => rooms.has(c));
  const room: Room = {
    state: { code, hostId: '', phase: 'lobby', teamCount, players: {}, teams: emptyTeams(teamCount), rounds: [], turn: 0, submitted: [], current: [], typing: [], chat: [] },
    pending: new Map(),
    tokens: new Map(),
  };
  rooms.set(code, room);
  return addPlayer(room, name, parseAvatar(avatar));
}

export function joinRoom(nickname: unknown, codeInput: unknown, avatar?: unknown): Session | ErrorCode {
  const name = parseNickname(nickname);
  const code = typeof codeInput === 'string' ? parseRoomCode(codeInput) : null;
  if (!name) return 'INVALID_NICKNAME';
  if (!code) return 'INVALID_CODE';
  const room = rooms.get(code);
  return room ? addPlayer(room, name, parseAvatar(avatar)) : 'ROOM_NOT_FOUND';
}

/** Gives a player their place back after a refresh or a lost connection. Only the token proves who they are. */
export function rejoinRoom(code: unknown, playerId: unknown, token: unknown): Session | ErrorCode {
  if (typeof code !== 'string' || typeof playerId !== 'string' || typeof token !== 'string') return 'SESSION_EXPIRED';
  const room = rooms.get(code);
  // tokens is a Map of real players, so names like "constructor" find nothing.
  if (!room || room.tokens.get(playerId) !== token) return 'SESSION_EXPIRED';
  room.state.players[playerId]!.connected = true;
  return { code, playerId, token };
}

/** Seats and chat are open before and after a match, never during one. */
const betweenMatches = (state: RoomState) => state.phase === 'lobby' || state.phase === 'finished';

export function switchTeam(room: Room, playerId: PlayerId, teamId: unknown, slot: unknown): ErrorCode | null {
  const { state } = room;
  if (!betweenMatches(state)) return 'WRONG_PHASE';
  const target = state.teams.find((t) => t.id === teamId);
  const seat = typeof slot === 'number' && Number.isInteger(slot) && target ? target.slots[slot] : undefined;
  if (!target || seat === undefined) return 'INVALID_INPUT';
  if (seat !== null) return 'SLOT_TAKEN';
  clearSlot(state, playerId);
  target.slots[slot as SlotIndex] = playerId;
  return null;
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/**
 * Deals the connected players out at random. Teams are filled one by one, so as many as possible are complete
 * and can play. Offline players keep their seats, and players beyond the last seat stand. Serbest has one team, so there it only seats those who stand.
 */
export function shuffleTeams({ state }: Room, playerId: PlayerId, random: () => number = Math.random): ErrorCode | null {
  if (state.hostId !== playerId) return 'NOT_HOST';
  const standing = Object.keys(state.players).some((id) => !state.teams.some((t) => t.slots.includes(id)));
  if (!betweenMatches(state) || (state.teamCount === 1 && !standing)) return 'WRONG_PHASE';
  const connected = Object.values(state.players).filter((p) => p.connected).map((p) => p.id);
  const teamsNow = () => JSON.stringify(state.teams.map((t) => [...t.slots].sort()));
  const before = teamsNow();
  // A roll that changes nobody's team looks like a dead button, so roll again (a few times at most).
  for (let roll = 0; roll < 20 && teamsNow() === before; roll++) {
    for (const id of connected) clearSlot(state, id);
    const seats = shuffled(state.teams, random).flatMap((team) =>
      shuffled(team.slots.map((_, i) => i), random).filter((slot) => team.slots[slot] === null).map((slot) => ({ team, slot })),
    );
    shuffled(connected, random).forEach((id, i) => {
      const seat = seats[i];
      if (seat) seat.team.slots[seat.slot] = id;
    });
  }
  state.shuffles = (state.shuffles ?? 0) + 1;
  return null;
}

/** Adds a chat message. The text is stored as typed; React escapes it when shown. */
export function addChat({ state }: Room, playerId: PlayerId, input: unknown): ErrorCode | null {
  if (!betweenMatches(state)) return 'WRONG_PHASE';
  const player = state.players[playerId];
  const text = typeof input === 'string' ? input.replace(/\s+/g, ' ').trim() : '';
  // At least one visible character, so nobody can send blank-looking messages.
  if (!player || text.length > MAX_CHAT_LENGTH || !/[\p{L}\p{N}\p{P}\p{S}]/u.test(text)) return 'INVALID_INPUT';
  const id = (state.chat.at(-1)?.id ?? 0) + 1;
  state.chat = [...state.chat, { id, playerId, nickname: player.nickname, avatar: player.avatar, text }].slice(-MAX_CHAT_MESSAGES);
  return null;
}

/** Gives up a seat, so others can move into a full team. Not for Serbest, where there is nowhere else to go. */
export function vacateSeat({ state }: Room, playerId: PlayerId): ErrorCode | null {
  if (!betweenMatches(state) || state.teamCount === 1) return 'WRONG_PHASE';
  clearSlot(state, playerId);
  return null;
}

/**
 * Host only, in the lobby. Everyone moves to the bench, to sit down again or be dealt out with the dice.
 * Refused if the players in the room, offline ones included, would not fit.
 */
export function setMode({ state }: Room, playerId: PlayerId, mode: unknown): ErrorCode | null {
  if (state.hostId !== playerId) return 'NOT_HOST';
  if (state.phase !== 'lobby') return 'WRONG_PHASE';
  if (!isMode(mode)) return 'INVALID_INPUT';
  if (mode === state.teamCount) return null;
  if (Object.keys(state.players).length > capacityOf(mode)) return 'MODE_TOO_SMALL';
  state.teamCount = mode;
  state.teams = emptyTeams(mode);
  return null;
}

/** Host only. Teams must be full, and an offline player would block every turn. */
export function startGame({ state, pending }: Room, playerId: PlayerId): ErrorCode | null {
  if (state.hostId !== playerId) return 'NOT_HOST';
  if (!betweenMatches(state)) return 'WRONG_PHASE';
  if (Object.values(state.players).some((p) => !p.connected)) return 'TEAMS_INCOMPLETE';
  if (state.viewing?.length) return 'PLAYERS_VIEWING';
  if (emptySeats(state) > 0) return 'SEATS_EMPTY';
  // Serbest: anyone still standing takes a free seat. If there are more players than seats, the rest watch.
  for (const id of Object.keys(state.players)) {
    if (state.teams.some((t) => t.slots.includes(id))) continue;
    const team = state.teams.find((t) => t.slots.includes(null));
    if (!team) break;
    team.slots[team.slots.indexOf(null)] = id;
  }
  startCountdown(state, pending);
  return null;
}

/** Multi-team: taking the last seat starts the game, unless someone is offline. Serbest waits for the host. */
export function startWhenFull({ state, pending }: Room) {
  if (state.teamCount === 1 || state.phase !== 'lobby' || state.viewing?.length) return;
  if (state.teams.every((t) => t.slots.every((id) => id && state.players[id]?.connected))) startCountdown(state, pending);
}

function clearSlot(state: RoomState, playerId: PlayerId) {
  for (const team of state.teams) {
    team.slots = team.slots.map((id) => (id === playerId ? null : id));
  }
}

/** "Devam et": takes one player from the team result to the lobby. The room opens it for the first; the rest stay on the result. */
export function returnToLobby({ state, pending }: Room, playerId: PlayerId): ErrorCode | null {
  if (!state.viewing?.includes(playerId)) return 'WRONG_PHASE';
  state.viewing = state.viewing.filter((id) => id !== playerId);
  if (state.phase === 'finished') toLobby(state, pending);
  return null;
}

/** Serbest: a spectator asks to play. They are seated when the next turn starts, so nobody has to answer in half a turn. */
export function joinMatch({ state }: Room, playerId: PlayerId): ErrorCode | null {
  if (state.teamCount !== 1 || state.phase !== 'playing' || !state.players[playerId] || isSeated(state, playerId)) return 'WRONG_PHASE';
  if (state.joining?.includes(playerId)) return null;
  if (openPlaces(state) === 0) return 'MATCH_FULL';
  state.joining = [...(state.joining ?? []), playerId];
  return null;
}

/** Whether a player who has been offline for a while may be removed. A running team match holds the seats of its players. */
export function mayRemoveOffline(state: RoomState, playerId: PlayerId): boolean {
  if (state.phase === 'lobby') return true;
  return isRunning(state) && (state.teamCount === 1 || !isSeated(state, playerId));
}

/** Host only, between matches, and never the host. The player may come back with the room code. */
export function kickPlayer(room: Room, playerId: PlayerId, target: unknown): ErrorCode | null {
  const { state } = room;
  if (state.hostId !== playerId) return 'NOT_HOST';
  if (!betweenMatches(state)) return 'WRONG_PHASE';
  if (typeof target !== 'string' || target === playerId || !Object.hasOwn(state.players, target)) return 'INVALID_INPUT';
  removePlayer(room, target);
  state.kicked = target;
  return null;
}

/** Drops what a player has going in the running turn. */
function forgetTurn({ state, pending }: Room, playerId: PlayerId) {
  pending.delete(playerId);
  state.submitted = state.submitted.filter((id) => id !== playerId);
  state.typing = state.typing.filter((id) => id !== playerId);
  if (state.joining) state.joining = state.joining.filter((id) => id !== playerId);
}

/** After a player has given up their seat in a running match. */
function goOnOrEnd({ state, pending }: Room) {
  if (!canGoOn(state)) toLobby(state, pending);
  else if (state.phase === 'playing') closeTurnIfDone(state, pending); // the others may all have answered
}

/**
 * Back to the lobby during a match, without leaving the room. The others play on while enough are left.
 * A player whose team has finished keeps the seat, and with it their place in the result.
 */
export function leaveMatch(room: Room, playerId: PlayerId): ErrorCode | null {
  const { state } = room;
  if (!isRunning(state) || state.phase === 'countdown' || !state.players[playerId]) return 'WRONG_PHASE';
  if (state.away?.includes(playerId)) return null;
  state.away = [...(state.away ?? []), playerId];
  const team = state.teams.find((t) => t.slots.includes(playerId));
  forgetTurn(room, playerId);
  if (!team || team.place !== null) return null;
  clearSlot(state, playerId);
  goOnOrEnd(room);
  return null;
}

/** From the lobby back to the running match, to watch it. */
export function watchMatch({ state }: Room, playerId: PlayerId): ErrorCode | null {
  if (!isRunning(state) || !state.away?.includes(playerId)) return 'WRONG_PHASE';
  state.away = state.away.filter((id) => id !== playerId);
  return null;
}

/**
 * Removes a player for good; the chat stays. A spectator leaving changes nothing. Serbest goes on without a player
 * while enough are left; a team match, or a result on screen, returns to the lobby.
 */
export function removePlayer(room: Room, playerId: PlayerId) {
  const { state, pending } = room;
  const seated = isSeated(state, playerId);
  clearSlot(state, playerId);
  delete state.players[playerId];
  if (state.viewing) state.viewing = state.viewing.filter((id) => id !== playerId);
  room.tokens.delete(playerId);
  forgetTurn(room, playerId);
  if (state.away) state.away = state.away.filter((id) => id !== playerId);

  if (isRunning(state) && seated) {
    if (state.teamCount > 1) toLobby(state, pending);
    else goOnOrEnd(room);
  } else if (state.phase === 'finished' && (seated || state.teamCount > 1)) toLobby(state, pending);

  const remaining = Object.keys(state.players);
  if (state.hostId === playerId) {
    state.hostId = remaining[0] ?? '';
    passHost(room);
  }
  if (remaining.length === 0) rooms.delete(state.code);
}

/** Makes a connected player the host, if possible one who is not still on a result. With nobody connected, nothing changes. */
export function passHost({ state }: Room) {
  const connected = Object.values(state.players).filter((p) => p.connected);
  const next = connected.find((p) => !state.viewing?.includes(p.id)) ?? connected[0];
  if (next) state.hostId = next.id;
}

/** The others wait in the lobby, while the only one who can start or kick is still on the result. */
export const hostKeepsWaiting = ({ state }: Room) =>
  state.phase === 'lobby' && !!state.viewing?.includes(state.hostId) &&
  Object.values(state.players).some((p) => p.connected && !state.viewing!.includes(p.id));