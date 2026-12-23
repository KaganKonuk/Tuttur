import type { ErrorCode } from '../types/events';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  INVALID_INPUT: 'Check your input. Words must be a single word of up to 30 letters or numbers.',
  ROOM_NOT_FOUND: 'No room has that code. Check it and try again.',
  ROOM_FULL: 'That room is full.',
  NICKNAME_TAKEN: 'That nickname is taken. Pick another.',
  SLOT_TAKEN: 'Someone just took that seat.',
  NOT_HOST: 'Only the host can start the game.',
  TEAMS_INCOMPLETE: 'Every seat needs a connected player before you can start.',
  WRONG_PHASE: 'You can’t do that right now.',
  ALREADY_SUBMITTED: 'You already sent a word this turn.',
  WORD_ALREADY_USED: 'Your team already used that word in this match. Try another.',
  SESSION_EXPIRED: 'Your seat has expired. Refresh the page and join again.',
  OFFLINE: 'Can’t reach the server. Check your connection and try again.',
};