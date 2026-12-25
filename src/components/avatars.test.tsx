import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AVATAR_IDS, DEFAULT_AVATAR, type AvatarId } from '../types/game';
import { Avatar } from './Avatar';
import { AvatarPicker } from './AvatarPicker';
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

  it('has the friend in the Fenerbahçe shirt as an image', () => {
    expect(AVATARS['friend-fener']).toMatchObject({ kind: 'image', label: 'Fenerli Dost', src: '/avatars/friend-fener.webp' });
  });

  it('has the curly-haired friend as an image', () => {
    expect(AVATARS['friend-curly']).toMatchObject({ kind: 'image', label: 'Kıvırcık Dost', src: '/avatars/friend-curly.webp' });
  });

  it('has the friend with glasses as an image', () => {
    expect(AVATARS['friend-glasses']).toMatchObject({ kind: 'image', label: 'Gözlüklü Dost', src: '/avatars/friend-glasses.webp' });
  });

  it('has Claude as an image', () => {
    expect(AVATARS['claude-ai']).toMatchObject({ kind: 'image', label: 'Claude AI', src: '/avatars/claude-ai.webp' });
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

it('shows the default avatar for an id it does not know', () => {
  const unknown = 'from-a-newer-server' as AvatarId;
  expect(renderToStaticMarkup(<Avatar avatar={unknown} />)).toBe(renderToStaticMarkup(<Avatar avatar={DEFAULT_AVATAR} />));
});

it.each(AVATAR_IDS)('rings "%s" in gold when active and in pale grey otherwise, 2px both times', (id) => {
  const active = renderToStaticMarkup(<Avatar avatar={id} active />);
  const idle = renderToStaticMarkup(<Avatar avatar={id} />);
  expect(active).toContain('border-2 border-accent');
  expect(idle).toContain('border-2 border-idle');
  expect(active.replace('border-accent', 'border-idle')).toBe(idle); // nothing but the color differs
  if (AVATARS[id].kind === 'image') expect(idle).toContain('object-cover object-top');
});

it('shows a placeholder for an empty seat', () => {
  const html = renderToStaticMarkup(<Avatar />);
  expect(html).toContain('?');
  expect(html).not.toMatch(/<svg|<img/);
});

it('offers every avatar in the picker and centers an incomplete last row', () => {
  const html = renderToStaticMarkup(<AvatarPicker value="friend-curly" onChange={() => {}} />);
  expect(count(html, 'type="radio"')).toBe(AVATAR_IDS.length);
  expect(html).toMatch(/aria-label="Kıvırcık Dost"[^>]*checked/);
  // 14 avatars: 5, 5 and 4, so the eleventh starts half a place in.
  expect(count(html, 'grid-column-start')).toBe(1);
  expect(html).toContain('grid-column-start:2');
});
