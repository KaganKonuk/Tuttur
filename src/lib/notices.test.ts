import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomState, TeamCount } from '../types/game';
import { createToaster, noticeFor, NOTICE_MS } from './notices';

const names: Record<string, string> = { a: 'Selin', b: 'Ahmet', c: 'Işıl' };

function room(ids: string[], extra: Partial<RoomState> = {}): RoomState {
  return {
    code: 'ABCDE',
    hostId: 'a',
    phase: 'lobby',
    teamCount: 1 as TeamCount,
    players: Object.fromEntries(ids.map((id) => [id, { id, nickname: names[id]!, avatar: 'female', connected: true }])),
    teams: [],
    rounds: [],
    turn: 0,
    submitted: [],
    current: [],
    typing: [],
    chat: [],
    ...extra,
  };
}

describe('noticeFor', () => {
  it('announces who joined and who left', () => {
    expect(noticeFor(room(['a']), room(['a', 'b']), 'a')).toBe('Ahmet odaya katıldı.');
    expect(noticeFor(room(['a', 'b']), room(['a']), 'a')).toBe('Ahmet odadan ayrıldı.');
    expect(noticeFor(room(['a']), room(['a', 'b', 'c']), 'a')).toBe('Ahmet, Işıl odaya katıldı.');
  });

  it('announces a new host, to the new host as "you"', () => {
    const after = room(['b', 'c'], { hostId: 'b' });
    expect(noticeFor(room(['a', 'b', 'c']), after, 'c')).toBe('Selin odadan ayrıldı. Yeni oda sahibi: Ahmet.');
    expect(noticeFor(room(['a', 'b', 'c']), after, 'b')).toBe('Selin odadan ayrıldı. Oda sahibi artık sensin.');
  });

  it.each(['countdown', 'playing', 'transition'] as const)('says that a departure ended the match (%s)', (phase) => {
    expect(noticeFor(room(['a', 'b'], { phase }), room(['a']), 'a'))
      .toBe('Ahmet odadan ayrıldı. Yeterli oyuncu kalmadı, maç sona erdi.');
    expect(noticeFor(room(['a', 'b', 'c'], { phase, teamCount: 2 }), room(['a', 'b'], { teamCount: 2 }), 'a'))
      .toBe('Işıl odadan ayrıldı. Oyuncu eksildiği için maç sona erdi.');
  });

  it('announces the start of a match after the countdown, and a restart', () => {
    const before = room(['a', 'b'], { phase: 'countdown' });
    expect(noticeFor(before, room(['a', 'b'], { phase: 'playing', matches: 1 }), 'a')).toBe('Maç başladı. Bol şans!');
    expect(noticeFor(before, room(['a', 'b'], { phase: 'playing', matches: 2 }), 'a')).toBe('Yeni maç başladı. Bol şans!');
  });

  it('says when someone was kicked instead of leaving', () => {
    expect(noticeFor(room(['a', 'b']), room(['a'], { kicked: 'b' }), 'a')).toBe('Ahmet odadan çıkarıldı.');
    expect(noticeFor(room(['a', 'c'], { kicked: 'b' }), room(['a'], { kicked: 'b' }), 'a')).toBe('Işıl odadan ayrıldı.');
  });

  it('tells spectators, players who join in and departures apart during a match', () => {
    const team = (...slots: string[]) => [{ id: 0 as const, slots, place: null, matchedTurn: null, sent: 0, answerMs: 0 }];
    const on = (ids: string[], ...slots: string[]) => room(ids, { phase: 'playing', teams: team(...slots) });
    expect(noticeFor(on(['a', 'b'], 'a', 'b'), on(['a', 'b', 'c'], 'a', 'b'), 'a')).toBe('Işıl izleyici olarak katıldı.');
    expect(noticeFor(on(['a', 'b', 'c'], 'a', 'b'), on(['a', 'b', 'c'], 'a', 'b', 'c'), 'a')).toBe('Işıl maça katıldı.');
    expect(noticeFor(on(['a', 'b', 'c'], 'a', 'b'), on(['a', 'b', 'c'], 'a', 'b', 'c'), 'c')).toBe('Maça katıldın. Bol şans!');
    expect(noticeFor(on(['a', 'b', 'c'], 'a', 'b', 'c'), on(['a', 'b'], 'a', 'b'), 'a')).toBe('Işıl odadan ayrıldı. Maç devam ediyor.');
    expect(noticeFor(on(['a', 'b', 'c'], 'a', 'b'), on(['a', 'b'], 'a', 'b'), 'a')).toBe('Işıl odadan ayrıldı.');
    expect(noticeFor(on(['a', 'b', 'c'], 'a', 'b'), room(['a', 'c']), 'a')).toBe('Ahmet odadan ayrıldı. Yeterli oyuncu kalmadı, maç sona erdi.');
  });

  it('tells the others when someone returns to the lobby', () => {
    const at = (phase: RoomState['phase'], teamCount: TeamCount, ...teams: (string | null)[][]) =>
      room(['a', 'b', 'c'], { phase, teamCount, teams: teams.map((slots, id) => ({ id: id as 0 | 1, slots, place: null, matchedTurn: null, sent: 0, answerMs: 0 })) });
    expect(noticeFor(at('playing', 1, ['a', 'b', 'c']), at('playing', 1, ['a', 'b', null]), 'a')).toBe('Işıl lobiye döndü. Maç devam ediyor.');
    expect(noticeFor(at('playing', 1, ['a', 'b', 'c']), at('playing', 1, ['a', 'b', null]), 'c')).toBeNull();
    expect(noticeFor(at('playing', 1, ['a', 'c']), at('lobby', 1, ['a', null]), 'a')).toBe('Işıl lobiye döndü. Yeterli oyuncu kalmadı, maç sona erdi.');
    expect(noticeFor(at('playing', 2, ['a', 'b'], ['c', null]), at('lobby', 2, ['a', 'b'], [null, null]), 'c')).toBe('Yeterli takım kalmadı, maç sona erdi.');
  });

  it('announces a dice roll', () => {
    expect(noticeFor(room(['a', 'b'], { teamCount: 2 }), room(['a', 'b'], { shuffles: 1, teamCount: 2 }), 'b')).toBe('Takımlar karıştırıldı.');
  });

  it('announces a mode change', () => {
    expect(noticeFor(room(['a', 'b']), room(['a', 'b'], { teamCount: 3 }), 'b')).toBe('Yeni mod: 3 takım. Koltuklar boşaltıldı.');
    expect(noticeFor(room(['a', 'b'], { teamCount: 3 }), room(['a', 'b']), 'b')).toBe('Yeni mod: Serbest. Koltuklar boşaltıldı.');
  });

  it('stays quiet otherwise', () => {
    const same = room(['a', 'b']);
    expect(noticeFor(null, same, 'a')).toBeNull(); // just arrived
    expect(noticeFor(same, null, 'a')).toBeNull(); // left
    expect(noticeFor(same, { ...same }, 'a')).toBeNull();
    expect(noticeFor(same, room(['a', 'b', 'c'], { code: 'OTHER' }), 'a')).toBeNull();
    // The countdown overlay is already a popup: nothing is stacked on it.
    expect(noticeFor(room(['a']), room(['a', 'b'], { phase: 'countdown' }), 'a')).toBeNull();
    expect(noticeFor(room(['a', 'b'], { phase: 'transition' }), room(['a', 'b'], { phase: 'playing', matches: 1 }), 'a')).toBeNull();
  });
});

describe('toaster', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const setup = () => {
    const shown: (string | null)[] = [];
    return { shown, toaster: createToaster((text) => shown.push(text)) };
  };

  it('dismisses itself after 3 seconds', () => {
    const { shown, toaster } = setup();
    expect(NOTICE_MS).toBe(3000);
    toaster.show('bir');
    vi.advanceTimersByTime(2999);
    expect(shown).toEqual(['bir']);
    vi.advanceTimersByTime(1);
    expect(shown).toEqual(['bir', null]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('replaces the current notice instead of stacking, with a fresh 3 seconds', () => {
    const { shown, toaster } = setup();
    toaster.show('bir');
    vi.advanceTimersByTime(2000);
    toaster.show('iki');
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(2999);
    expect(shown).toEqual(['bir', 'iki']);
    vi.advanceTimersByTime(1);
    expect(shown).toEqual(['bir', 'iki', null]);
  });

  it('leaves no timer behind when cleared', () => {
    const { shown, toaster } = setup();
    toaster.show('bir');
    toaster.clear();
    expect(shown).toEqual(['bir', null]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
