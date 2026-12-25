import { expect, it } from 'vitest';
import { codeFromLink, inviteLink } from './invite';

it('makes a link that carries the room code, and reads it back', () => {
  const link = inviteLink('https://ornek.com', 'ABCDE');
  expect(link).toBe('https://ornek.com/?oda=ABCDE');
  expect(codeFromLink(new URL(link).search)).toBe('ABCDE');
});

it.each(['', '?oda=', '?oda=ABCD0', '?oda=<script>', '?baska=ABCDE'])('ignores %j', (search) => {
  expect(codeFromLink(search)).toBe('');
});
