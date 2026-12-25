import type { ErrorCode } from '../types/events';

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  INVALID_INPUT: 'Girdiğini kontrol et. Kelime tek sözcük olmalı ve en fazla 30 harf veya rakam içermeli.',
  INVALID_NICKNAME: 'Görünür karakterlerden oluşan, en fazla 20 karakterlik bir takma ad yaz.',
  INVALID_CODE: 'Oda kodu geçersiz. Kodlarda 0, O, 1, I ve L kullanılmaz; karışmış olabilir.',
  RATE_LIMITED: 'Çok hızlı gidiyorsun. Biraz bekleyip tekrar dene.',
  ROOM_NOT_FOUND: 'Bu koda ait bir oda yok. Kodu kontrol edip tekrar dene.',
  ROOM_FULL: 'Bu oda dolu.',
  NICKNAME_TAKEN: 'Bu takma ad alınmış. Başka bir tane seç.',
  SLOT_TAKEN: 'Bu koltuğu az önce biri aldı.',
  NOT_HOST: 'Bunu yalnızca oda sahibi yapabilir.',
  TEAMS_INCOMPLETE: 'Başlamak için odadaki tüm oyuncular bağlı olmalı.',
  WRONG_PHASE: 'Bunu şu anda yapamazsın.',
  ALREADY_SUBMITTED: 'Bu tur için zaten bir kelime gönderdin.',
  WORD_ALREADY_USED: 'Takımın bu kelimeyi bu oyunda zaten kullandı. Başka bir kelime dene.',
  TURN_OVER: 'Süre doldu, kelimen bu tura yetişmedi. Yeni turda tekrar dene.',
  MODE_TOO_SMALL: 'Odadaki oyuncular bu moda sığmıyor.',
  SEATS_EMPTY: 'Başlamak için tüm takımlar dolmalı.',
  MATCH_FULL: 'Maçta boş yer kalmadı. İzlemeye devam edebilirsin.',
  PLAYERS_VIEWING: 'Bazı oyuncular hâlâ sonuç ekranında.',
  SESSION_EXPIRED: 'Odadaki yerin artık yok: oda kapanmış veya uzun süre bağlantısız kalmış olabilirsin. Oda kodu hâlâ geçerliyse yeniden katılabilirsin.',
  OFFLINE: 'Sunucuya ulaşılamıyor. Bağlantını kontrol edip tekrar dene.',
};