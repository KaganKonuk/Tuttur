import { describe, expect, it } from 'vitest';
import { MAX_WORD_LENGTH, normalizeWord } from './normalize';

describe('Turkish casing', () => {
  it.each([
    ['İstanbul', 'istanbul'],
    ['İSTANBUL', 'istanbul'],
    ['IŞIK', 'ışık'],
    ['ÇĞÖŞÜ', 'çğöşü'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeWord(input)).toBe(expected);
  });

  it('keeps I/ı and İ/i apart', () => {
    expect(normalizeWord('ISTANBUL')).toBe('ıstanbul');
    expect(normalizeWord('ISTANBUL')).not.toBe(normalizeWord('istanbul'));
    expect(normalizeWord('kır')).not.toBe(normalizeWord('kir'));
  });

  it('handles decomposed input', () => {
    expect(normalizeWord('I\u0307zmir')).toBe('izmir');
    expect(normalizeWord('i\u0307zmir')).toBe('izmir');
    expect(normalizeWord('s\u0327eker')).toBe('şeker');
  });

  it('keeps circumflexes', () => {
    expect(normalizeWord('hâlâ')).not.toBe(normalizeWord('hala'));
  });
});

describe('whitespace and punctuation', () => {
  it.each(['  elma  ', '\telma\n', '\u00a0elma', 'el\u200bma', 'elma!', '"elma"', 'elma . . .', '¿elma?'])(
    'cleans %j',
    (input) => {
      expect(normalizeWord(input)).toBe('elma');
    },
  );

  it('ignores apostrophes and hyphens inside a word', () => {
    expect(normalizeWord("Ankara'da")).toBe('ankarada');
    expect(normalizeWord('Ankara’da')).toBe('ankarada');
    expect(normalizeWord('e-posta')).toBe('eposta');
  });

  it.each(['', '   ', '?!', 'iki kelime', 'iki\nkelime', 'elma 🍎', 'a+b'])('rejects %j', (input) => {
    expect(normalizeWord(input)).toBeNull();
  });

  it('enforces the length limit', () => {
    expect(normalizeWord('a'.repeat(MAX_WORD_LENGTH))).not.toBeNull();
    expect(normalizeWord('a'.repeat(MAX_WORD_LENGTH + 1))).toBeNull();
  });
});