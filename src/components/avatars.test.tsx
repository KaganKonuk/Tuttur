import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AVATAR_IDS, DEFAULT_AVATAR } from '../types/game';
import { Avatar } from './Avatar';
import { AVATARS } from './avatars';

// Only the file names are used; nothing is imported from public/.
const files = Object.keys(import.meta.glob('../../public/avatars/*')).map((path) => path.replace('../../public', ''));
const count = (html: string, text: string) => html.split(text).length - 1;

describe('avatar registry', () => {
  it('defines exactly the selectable avatars, with unique names', () => {
    expect(Object.keys(AVATARS).sort()).toEqual([...AVATAR_IDS].sort());
    expect(new Set(AVATAR_IDS.map((id) => AVATARS[id].label)).size).toBe(AVATAR_IDS.length);
  });

  it('defaults to a drawing, which cannot fail to load', () => {
    expect(AVATARS[DEFAULT_AVATAR].kind).toBe('svg');
  });

  it('has the custom portrait as an image', () => {
    expect(AVATARS.custom).toMatchObject({ kind: 'image', src: '/avatars/custom-user.webp' });
  });
});

describe.each(AVATAR_IDS)('avatar "%s"', (id) => {
  const look = AVATARS[id];
  const html = renderToStaticMarkup(<Avatar avatar={id} />);

  it(`renders its ${look.kind} inside a single round frame`, () => {
    expect(count(html, 'rounded-full')).toBe(1);
    expect(count(html, '<svg')).toBe(look.kind === 'svg' ? 1 : 0);
    expect(count(html, '<img')).toBe(look.kind === 'image' ? 1 : 0);
  });

  if (look.kind === 'image') {
    it('points to an existing local file and has a drawing to fall back on', () => {
      expect(html).toContain(`src="${look.src}"`);
      expect(files).toContain(look.src);
      expect(renderToStaticMarkup(<svg><look.Fallback /></svg>)).toContain('<path');
    });
  }
});

it('draws every svg avatar differently', () => {
  const drawings = AVATAR_IDS.filter((id) => AVATARS[id].kind === 'svg').map((id) => renderToStaticMarkup(<Avatar avatar={id} />));
  expect(new Set(drawings).size).toBe(drawings.length);
});

it('shows a placeholder for an empty seat', () => {
  const html = renderToStaticMarkup(<Avatar />);
  expect(html).toContain('?');
  expect(html).not.toMatch(/<svg|<img/);
});
