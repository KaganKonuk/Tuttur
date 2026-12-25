import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { RoomApi } from '../App';
import { AVATAR_IDS, GO_MS, READY_MS, type AvatarId, type RoomState, type TeamCount } from '../types/game';
import { Avatar } from './Avatar';
import { Bench } from './Bench';
import { CoopBoard } from './CoopBoard';
import { GameScreen } from './GameScreen';
import { JoinScreen } from './JoinScreen';
import { LobbyScreen } from './LobbyScreen';
import { ReadyOverlay } from './ReadyOverlay';

const size = 'size-20 sm:size-24';
/** React's string renderer puts image preload links in front of the markup; they are not part of it. */
const markup = (node: ReactNode) => renderToStaticMarkup(node).replace(/<link[^>]*>/g, '');

function room(a: AvatarId, b: AvatarId, extra: Partial<RoomState> = {}): RoomState {
  return {
    code: 'ABCDE',
    hostId: 'a',
    phase: 'playing',
    teamCount: 1,
    players: {
      a: { id: 'a', nickname: 'Selin', avatar: a, connected: true },
      b: { id: 'b', nickname: 'Ahmet', avatar: b, connected: true },
    },
    teams: [{ id: 0, slots: ['a', 'b'], place: null, matchedTurn: null, sent: 0, answerMs: 0 }],
    rounds: [{ number: 1, turns: [] }],
    turn: 1,
    submitted: [],
    current: [],
    typing: [],
    chat: [],
    ...extra,
  };
}

const matched: Partial<RoomState> = {
  phase: 'finished',
  rounds: [{ number: 1, turns: [{ number: 1, results: [{ teamId: 0, words: ['kedi', 'Kedi'], matched: true }] }] }],
};

const lobby = (state: RoomState) =>
  markup(<LobbyScreen api={{ connected: true } as RoomApi} room={state} playerId="a" run={async () => true} />);

describe('Serbest screens', () => {
  it.each(AVATAR_IDS)('shows "%s" with the shared avatar for both players, in play and in the summary', (id) => {
    const mine = markup(<Avatar avatar={id} size={size} active />);
    const other = markup(<Avatar avatar={id} size={size} />);
    for (const state of [room(id, id), room(id, id, matched)]) {
      const html = markup(<CoopBoard room={state} playerId="a" />);
      expect([html.split(mine).length - 1, html.split(other).length - 1]).toEqual([1, 1]);
    }
  });

  it('shows each player their own choice', () => {
    const html = markup(<CoopBoard room={room('male', 'custom')} playerId="a" />);
    const at = (id: AvatarId) => html.indexOf(markup(<Avatar avatar={id} size={size} active={id === 'male'} />));
    expect(at('male')).toBeGreaterThan(-1);
    expect(at('custom')).toBeGreaterThan(at('male'));
  });

  it('ends on a clean matched view: players, no code, no log line, nothing to type', () => {
    const html = markup(<GameScreen api={{ connected: true } as RoomApi} room={room('male', 'custom', matched)} playerId="a" run={async () => true} />);
    expect(html).toContain('eşleşti!');
    expect(html.replace(/<[^>]+>/g, '').split('Selin (sen)').length - 1).toBe(1);
    expect(html).toContain('BİTTİ');
    expect(html).not.toMatch(/Takım|Eşleşme bulundu|Oda kodu|ABCDE|<input|role="timer"/);
  });

  it('lets benched players sit down after a mode change, and the host deal them out', () => {
    const state = room('male', 'custom', { phase: 'lobby', rounds: [], teams: [{ id: 0, slots: [null, 'b', null, null], place: null, matchedTurn: null, sent: 0, answerMs: 0 }] });
    expect(lobby(state).match(/>Geç</g)).toHaveLength(3);
    expect(lobby(state)).toContain('Rastgele dağıt');
  });

  it('has a waiting room with four places but no team label and nothing to move to', () => {
    const state = room('male', 'custom', { phase: 'lobby', rounds: [], teams: [{ id: 0, slots: ['a', null], place: null, matchedTurn: null, sent: 0, answerMs: 0 }] });
    const html = lobby(state);
    expect(html).not.toContain('Takım');
    expect(html).not.toContain('Geç');
    expect(html.split('Boş koltuk').length - 1).toBe(1);
  });

  it('waits for the host once two players are there', () => {
    const state = room('male', 'custom', { phase: 'lobby', rounds: [] });
    expect(lobby(state)).toContain('2 oyuncu hazır');
    expect(lobby(state)).toContain('Oyunu başlat');
    expect(lobby({ ...state, hostId: 'b' })).toContain('Oyunu oda sahibi başlatır.');
    expect(lobby({ ...state, hostId: 'b' })).not.toContain('Oyunu başlat<');
  });

  it('keeps team labels in multi-team lobbies', () => {
    const teams = ([0, 1] as const).map((id) => ({ id, slots: [id ? null : 'a', id ? null : 'b'] as [string | null, string | null], place: null, matchedTurn: null, sent: 0, answerMs: 0 }));
    const html = lobby(room('male', 'custom', { phase: 'lobby', rounds: [], teamCount: 2 as TeamCount, teams }));
    expect(html).toContain('Takım 1');
    expect(html).toContain('Takım 2');
  });
});

/** Four players in Serbest, with `turns` unmatched turns behind them. */
function four(turns: number, extra: Partial<RoomState> = {}): RoomState {
  const ids = ['a', 'b', 'c', 'd'];
  return room('male', 'custom', {
    players: Object.fromEntries(ids.map((id) => [id, { id, nickname: `oyuncu-${id}`, avatar: 'male' as const, connected: true }])),
    teams: [{ id: 0, slots: ids, place: null, matchedTurn: null, sent: 0, answerMs: 0 }],
    rounds: [{
      number: 1,
      turns: Array.from({ length: turns }, (_, i) => ({ number: i + 1, results: [{ teamId: 0 as const, words: ids.map((id) => `${id}${i}`), matched: false }] })),
    }],
    turn: turns + 1,
    msLeft: 20_000,
    ...extra,
  });
}

describe('Serbest match screen', () => {
  const screen = (state: RoomState) => markup(<GameScreen api={{ connected: true } as RoomApi} room={state} playerId="a" run={async () => true} />);

  it('is offered as "Serbest" for 2-4 players', () => {
    const html = markup(<JoinScreen api={{ connected: true } as RoomApi} run={async () => true} />);
    expect(html).toContain('Serbest (2–4 oyuncu)');
    expect(html).not.toContain('Birebir');
  });

  it('shows every player and word column, a turn clock and no leaderboard', () => {
    const html = screen(four(2));
    for (const id of ['a', 'b', 'c', 'd']) expect(html).toContain(`oyuncu-${id}`);
    expect(html.match(/<th[ >]/g)).toHaveLength(4);
    expect(html).toContain('d1');
    expect(html).toContain('role="timer"');
    expect(html).not.toContain('SIRALAMA');
    expect(html).not.toContain('Boş koltuk');
  });

  it('keeps a long word history inside its own scroll box', () => {
    const html = screen(four(40));
    const box = /<div[^>]*aria-label="Kelime geçmişi"[^>]*>/.exec(html)?.[0] ?? '';
    expect(box).toContain('overflow-y-auto');
    expect(box).toMatch(/max-h-/);
    expect(html.indexOf('a39')).toBeGreaterThan(html.indexOf(box));
  });

  it('counts down from 5 before the match', () => {
    const html = markup(<ReadyOverlay room={four(0, { phase: 'countdown', msLeft: READY_MS + GO_MS })} />);
    expect(html).toContain('>5</p>');
  });
});

describe('spectators', () => {
  const api = { connected: true } as RoomApi;
  /** Player d watches. */
  const watched = (seats: (string | null)[], extra: Partial<RoomState> = {}) =>
    four(1, { teams: [{ id: 0, slots: seats, place: null, matchedTurn: null, sent: 0, answerMs: 0 }], ...extra });
  const screen = (state: RoomState, id = 'd') => markup(<GameScreen api={api} room={state} playerId={id} run={async () => true} />);

  it('see a read-only match with a clear note', () => {
    const html = screen(watched(['a', 'b', 'c', null]));
    expect(html).toContain('İzleyicisin');
    expect(html).not.toMatch(/<input|Kelimen gönderildi/);
    expect(html).toContain('role="timer"');
    expect(screen(watched(['a', 'b', 'c', null]), 'a')).toContain('aria-label="Kelimen"');
    expect(screen(watched(['a', 'b', 'c', null]), 'a')).not.toContain('İzleyicisin');
  });

  it('are asked to join a running Serbest match while there is room', () => {
    const html = screen(watched(['a', 'b', 'c', null]));
    expect(html).toMatch(/<dialog/);
    expect(html).toContain('Maça katılmak ister misin?');
    expect(html).toMatch(/>Katıl</);
    expect(html).toMatch(/>İzlemeye devam et</);
    const ids = ['a', 'b', 'c', 'e'];
    const quiet = [
      watched(ids), // full
      watched(['a', 'b', 'c', null], { joining: ['e'] }), // the last place is promised
      watched(['a', 'b', 'c', null], { joining: ['d'] }), // already accepted
      watched(['a', 'b', 'c', null], { phase: 'finished' }),
    ];
    for (const state of quiet) expect(screen(state)).not.toContain('<dialog');
    expect(screen(quiet[2]!)).toContain('Sıradaki turda maça katılacaksın.');
    expect(screen(watched(['a', 'b', 'c', null]), 'a')).not.toContain('<dialog');
  });

  it('watch team matches without a word box or an offer to join', () => {
    const teams = ([0, 1] as const).map((id) => ({ id, slots: id ? ['c', null] : ['a', 'b'], place: null, matchedTurn: null, sent: 0, answerMs: 0 }));
    const html = screen(four(0, { teamCount: 2, teams }));
    expect(html).toContain('İzleyicisin');
    expect(html).toContain('aria-label="İzleyiciler"');
    expect(html).toContain('oyuncu-d (sen)');
    expect(html).not.toMatch(/<input|<dialog|herkes için biter/);
    expect(screen(four(0, { teamCount: 2, teams }), 'a')).toContain('herkes için biter');
  });

  it('are called İzleyiciler during a match and Yedekler otherwise', () => {
    const bench = (phase: RoomState['phase']) => markup(<Bench room={watched(['a', 'b', 'c', null], { phase })} playerId="a" />);
    for (const phase of ['countdown', 'playing', 'transition'] as const) expect(bench(phase)).toContain('>İzleyiciler<');
    for (const phase of ['lobby', 'finished'] as const) expect(bench(phase)).toContain('>Yedekler<');
  });

  it('leave the word table with a column for everyone who played, departed players included', () => {
    const who = (id: string) => ({ id, nickname: `oyuncu-${id}`, avatar: 'male' as const });
    const state = watched(['a', null, 'c', 'd'], { roster: [who('a'), { ...who('x'), nickname: 'giden' }, who('c'), who('d')] });
    const table = screen(state, 'a').split('<table')[1]!;
    expect(table).toContain('giden');
    expect(table).toContain('b0'); // the word written from that seat
  });

  it('are told in the lobby when there are more players than seats', () => {
    const players = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { id, nickname: id, avatar: 'male' as const, connected: true }]));
    expect(lobby(four(0, { phase: 'lobby', players }))).toContain('Koltuk bulamayanlar maçı izler.');
    expect(lobby(four(0, { phase: 'lobby' }))).not.toContain('izler');
  });
});
