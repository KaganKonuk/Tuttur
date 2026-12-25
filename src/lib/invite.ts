import { parseRoomCode } from './roomCode';

const PARAM = 'oda';

/** Opens the join screen with the room code filled in. */
export const inviteLink = (origin: string, code: string) => `${origin}/?${PARAM}=${code}`;

/** The code from an invitation link, or '' if there is no valid one. */
export const codeFromLink = (search: string) => parseRoomCode(new URLSearchParams(search).get(PARAM) ?? '') ?? '';
