export const MAX_WORD_LENGTH = 30;
/** Longest input as typed. Leaves room for punctuation, which does not count towards the word. */
export const MAX_RAW_LENGTH = MAX_WORD_LENGTH + 10;

/** Punctuation and invisible characters (e.g. zero-width space) are ignored. */
const IGNORED = /[\p{P}\p{Cf}]/gu;
const WORD = /^[\p{L}\p{M}\p{N}]+$/u;

/**
 * Turns player input into the key used for matching and repeat checks.
 * Returns null if the input is not a single, valid word.
 * Strict Turkish casing: I -> ı and İ -> i.
 */
export function normalizeWord(input: string): string | null {
  const key = input
    .normalize('NFC') // "I" + combining dot becomes "İ" before lowercasing
    .toLocaleLowerCase('tr-TR')
    .replaceAll('i\u0307', 'i') // left over from non-Turkish lowercasing of "İ"
    .replace(IGNORED, '')
    .trim();

  // Inner whitespace fails WORD, so two words are never silently merged.
  if (!WORD.test(key) || [...key].length > MAX_WORD_LENGTH) return null;
  return key;
}