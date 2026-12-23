/** No 0/O or 1/I/L, so codes are easy to read aloud and retype. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 5;
const VALID_CODE = new RegExp(`^[${ALPHABET}]{4,6}$`);

export function generateRoomCode(isTaken: (code: string) => boolean = () => false): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
    // The slight modulo bias does not matter for room codes.
    const code = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
    if (!isTaken(code)) return code;
  }
  throw new Error('Could not generate a free room code');
}

/** Uses locale-independent uppercasing on purpose: codes are ASCII, not Turkish words. */
export function parseRoomCode(input: string): string | null {
  const code = input.trim().toUpperCase();
  return VALID_CODE.test(code) ? code : null;
}