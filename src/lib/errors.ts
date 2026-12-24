import type { ErrorCode } from '../types/events';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  INVALID_INPUT: 'Girdiğini kontrol et. Kelime tek sözcük olmalı ve en fazla 30 harf veya rakam içermeli.',
  ROOM_NOT_FOUND: 'Bu koda ait bir oda yok. Kodu kontrol edip tekrar dene.',
  ROOM_FULL: 'Bu oda dolu.',
  NICKNAME_TAKEN: 'Bu takma ad alınmış. Başka bir tane seç.',
  SLOT_TAKEN: 'Bu koltuğu az önce biri aldı.',
  NOT_HOST: 'Oyunu yalnızca oda sahibi başlatabilir.',
  TEAMS_INCOMPLETE: 'Başlamak için koltuktaki tüm oyuncular bağlı olmalı.',
  WRONG_PHASE: 'Bunu şu anda yapamazsın.',
  ALREADY_SUBMITTED: 'Bu tur için zaten bir kelime gönderdin.',
  WORD_ALREADY_USED: 'Takımın bu kelimeyi bu oyunda zaten kullandı. Başka bir kelime dene.',
  TURN_OVER: 'Süre doldu, kelimen bu tura yetişmedi. Yeni turda tekrar dene.',
  SESSION_EXPIRED: 'Koltuğunun süresi doldu. Sayfayı yenileyip tekrar katıl.',
  OFFLINE: 'Sunucuya ulaşılamıyor. Bağlantını kontrol edip tekrar dene.',
};