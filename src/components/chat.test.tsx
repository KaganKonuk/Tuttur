import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { RoomApi } from '../App';
import { modeTooSmall } from '../lib/modes';
import type { ChatMessage, MatchSummary as Summary, RoomState, Team, TurnOutcome } from '../types/game';
import { Avatar } from './Avatar';
import { Bench } from './Bench';
import { Chat } from './Chat';
import { GameScreen } from './GameScreen';
import { LobbyScreen } from './LobbyScreen';
import { MatchSummary } from './MatchSummary';
import { RaceScreen } from './RaceScreen';
import { ResultScreen } from './ResultScreen';
import { Toast } from './Toast';

const markup = (node: ReactNode) => renderToStaticMarkup(node).replace(/<link[^>]*>/g, '');
const api = { connected: true } as RoomApi;

function room(extra: Partial<RoomState> = {}): RoomState {
  return {
    code: 'ABCDE',
    hostId: 'a',
    phase: 'playing',
    teamCount: 2,
    players: { a: { id: 'a', nickname: 'Selin', avatar: 'female', connected: true } },
    teams: [
      { id: 0, slots: ['a', null], place: null, matchedTurn: null, sent: 0, answerMs: 0 },
      { id: 1, slots: [null, null], place: null, matchedTurn: null, sent: 0, answerMs: 0 },
    ],
    rounds: [{ number: 1, turns: [{ number: 1, results: [{ teamId: 0, words: ['eskikelime', null], matched: false }] }] }],
    turn: 2,
    submitted: [],
    current: [],
    typing: [],
    chat: [],
    msLeft: 2500,
    ...extra,
  };
}

describe('chat panel', () => {
  const chat = (messages: ChatMessage[], draft = '', phase: RoomState['phase'] = 'lobby') =>
    markup(<Chat api={api} room={room({ chat: messages, phase })} playerId="a" draft={draft} onDraft={() => {}} className="" />);

  it('shows name, avatar and text, even for a sender who has left', () => {
    const html = chat([{ id: 1, playerId: 'gone', nickname: 'Işıl', avatar: 'custom', text: 'görüşürüz' }]);
    expect(html).toContain('Işıl');
    expect(html).toContain('görüşürüz');
    expect(html).toContain(markup(<Avatar avatar="custom" size="size-7" />));
  });

  it('escapes HTML in messages and names', () => {
    const html = chat([{ id: 1, playerId: 'b', nickname: '<b>x</b>', avatar: 'male', text: '<img src=x onerror=alert(1)>' }]);
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>');
  });

  it('sends with a form, so Enter works, and not while empty', () => {
    expect(chat([])).toMatch(/<form.*<input.*<button[^>]* disabled=""/);
    expect(chat([], 'selam')).not.toContain('disabled=""');
  });
});

describe('chat phases', () => {
  const html = (phase: RoomState['phase'], teamCount: 1 | 2) =>
    markup(
      <Chat
        api={api}
        room={room({ phase, teamCount, chat: [{ id: 1, playerId: 'a', nickname: 'Selin', avatar: 'female', text: 'selam' }] })}
        playerId="a"
        draft="yarım"
        onDraft={() => {}}
        className=""
      />,
    );

  it.each(['countdown', 'playing', 'transition'] as const)('can only be read during "%s"', (phase) => {
    for (const teams of [1, 2] as const) {
      expect(html(phase, teams)).toContain('selam');
      expect(html(phase, teams)).toContain('Sohbet oyun bitince açılır.');
      expect(html(phase, teams)).not.toMatch(/<(input|button|form)/);
    }
  });

  it.each(['lobby', 'finished'] as const)('is open in "%s"', (phase) => {
    for (const teams of [1, 2] as const) expect(html(phase, teams)).toContain('<input');
  });
});

describe('leaderboards and seats', () => {
  const teams: Team[] = [
    { id: 0, slots: ['a', 'b'], place: 1, matchedTurn: 4, sent: 2, answerMs: 900 },
    { id: 1, slots: ['c', 'd'], place: 2, matchedTurn: null, sent: 17, answerMs: 5000 },
  ];
  const players = Object.fromEntries(
    ['a', 'b', 'c', 'd'].map((id) => [id, { id, nickname: `oyuncu-${id}`, avatar: 'male' as const, connected: true }]),
  );
  const screen = (extra: Partial<RoomState>, playerId = 'a') =>
    markup(<GameScreen api={api} room={room({ teams, players, turn: 10, ...extra })} playerId={playerId} run={async () => true} />);

  it('count turns instead of words while playing', () => {
    const html = screen({ teams: [teams[0]!, { ...teams[1]!, place: null }], turn: 6 });
    expect(html).toContain('4. turda tutturdu');
    expect(html).toContain('6 tur');
    expect(html).not.toMatch(/\d+(\s|&nbsp;|\u00a0)kelime/);
  });

  const seat = (id: string) => ({ id, nickname: `oyuncu-${id}`, avatar: 'male' as const });
  const summary: Summary = {
    teamCount: 2,
    turns: 10,
    teams: [
      { id: 0, place: 1, matchedTurn: 4, players: [seat('a'), seat('b')] },
      { id: 1, place: 2, matchedTurn: null, players: [seat('c'), seat('d')] },
    ],
    rounds: [
      { number: 3, results: [{ teamId: 0, words: ['su', 'çay'], matched: false }, { teamId: 1, words: ['dağ', null], matched: false }] },
      { number: 4, results: [{ teamId: 0, words: ['kedi', 'Kedi'], matched: true }, { teamId: 1, words: [null, null], matched: false }] },
    ],
  };
  const result = (extra: Partial<RoomState> = {}, playerId = 'a') =>
    markup(<ResultScreen api={api} room={room({ teams, players, phase: 'finished', viewing: ['a', 'b', 'c', 'd'], lastMatchSummary: summary, ...extra })} playerId={playerId} run={async () => true} />);

  it('show winners, outcome and a full table after a match', () => {
    const html = result();
    expect(html).toContain('Takım 1 kazandı!');
    expect(html).toContain('4. turda tutturdular.');
    for (const head of ['Sıra', 'Takım', 'Oyuncular', 'Tur', 'Son kelime', 'Puan']) expect(html).toMatch(new RegExp(`<th[^>]*>${head}</th>`));
    const rows = html.split('<tbody')[1]!.split('</tr>').map((r) => r.replace(/<[^>]+>/g, '|'));
    expect(rows[0]).toMatch(/Takım 1.*oyuncu-a.*oyuncu-b.*4\. tur.*kedi.*7/);
    expect(rows[1]).toMatch(/Takım 2.*oyuncu-c.*oyuncu-d.*Tutturamadı.*dağ \/ —.*0/);
  });

  it('offer exactly "Devam et" and "Odadan ayrıl" there, and no automatic return', () => {
    const html = result();
    expect(html).toMatch(/<button[^>]*>Devam et<\/button>/);
    expect(html).toMatch(/<button[^>]*>Odadan ayrıl<\/button>/);
    expect(html).not.toMatch(/Oyundan Çık|Tekrar oyna|lobiye dönülüyor/);
  });

  it('draw the same result after seat changes, a new mode or a player leaving', () => {
    const table = (extra: Partial<RoomState>) => result(extra).split('<table')[1]!.split('</table>')[0]!;
    const before = table({});
    expect(table({ phase: 'lobby', teams: [{ ...teams[0]!, slots: ['d', null] }, { ...teams[1]!, slots: ['c', 'b'] }] })).toBe(before);
    expect(table({ phase: 'lobby', teamCount: 1, teams: [{ ...teams[0]!, slots: [null, null, null, null] }], players: { a: players.a! } })).toBe(before);
  });

  it('let only the host kick, and never themselves', () => {
    const benched: Team[] = [{ ...teams[0]!, slots: ['a', null] }, teams[1]!];
    const kicks = (html: string) => [...html.matchAll(/aria-label="(\S+) adlı oyuncuyu odadan çıkar"/g)].map((m) => m[1]);
    expect(kicks(lobby({}))).toEqual(['oyuncu-b', 'oyuncu-c', 'oyuncu-d']);
    expect(kicks(lobby({}, 'b'))).toEqual([]);
    expect(kicks(lobby({ teamCount: 1, teams: [teams[0]!] }))).toEqual(['oyuncu-b']);
    const bench = (id: string) => markup(<Bench room={room({ teams: benched, players })} playerId={id} onKick={() => {}} />);
    expect(kicks(bench('a'))).toEqual(['oyuncu-b']);
    expect(kicks(bench('c'))).toEqual([]);
  });

  it('hold the start while someone still reads the result, and say who', () => {
    const html = lobby({ viewing: ['b', 'd'] });
    expect(html).toContain('Sonuç ekranındakiler bekleniyor: oyuncu-b, oyuncu-d.');
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(Oyunu başlat|Tekrar oyna)/);
    expect(lobby({ viewing: [] })).not.toContain('Sonuç ekranındakiler');
  });

  const lobby = (extra: Partial<RoomState>, playerId = 'a') =>
    markup(<LobbyScreen api={api} room={room({ teams, players, phase: 'lobby', ...extra })} playerId={playerId} run={async () => true} />);

  it.each(['a', 'b', 'c', 'd'])('let player %s stand up from their own seat, host or not', (id) => {
    const html = lobby({}, id);
    expect(html.split('Koltuktan kalk').length - 1).toBe(1);
    expect(html).toMatch(new RegExp(`oyuncu-${id}</span> <span[^>]*>\\(sen\\)</span></span><button[^>]*aria-label="Koltuktan kalk"`));
  });

  it('have no stand-up button in 1v1 or once you stand', () => {
    expect(lobby({ teamCount: 1, teams: [teams[0]!] })).not.toContain('Koltuktan kalk');
    expect(lobby({ teams: [{ ...teams[0]!, slots: [null, 'b'] }, teams[1]!] })).not.toContain('Koltuktan kalk');
  });

  it('name the host in bold in every lobby and after a match, but not during one', () => {
    const host = /<strong[^>]*>Host: oyuncu-c<\/strong>/;
    for (const id of ['a', 'c']) {
      expect(lobby({ hostId: 'c' }, id)).toMatch(host);
      expect(result({ hostId: 'c' }, id)).toMatch(host);
    }
    expect(lobby({ hostId: 'b', teamCount: 1, teams: [teams[0]!] })).toContain('Host: oyuncu-b');
    expect(screen({ hostId: 'c' })).not.toContain('Host:');
  });

  describe('bench', () => {
    const benched: Team[] = [{ ...teams[0]!, slots: [null, 'b'] }, { ...teams[1]!, slots: ['c', null] }];
    const bench = (now: Team[], playerId = 'a') => markup(<Bench room={room({ teams: now, players })} playerId={playerId} />);

    it('shows avatar and name of everyone without a seat, and marks yourself', () => {
      const html = bench(benched);
      expect(html).toContain(markup(<Avatar avatar="male" size="size-10" active />)); // yourself
      expect(html).toContain(markup(<Avatar avatar="male" size="size-10" />));
      expect(html).toContain('oyuncu-a (sen)');
      expect(html).toContain('oyuncu-d');
      expect(html).not.toContain('oyuncu-d (sen)');
      expect(html).not.toMatch(/oyuncu-[bc]/);
      expect(bench(benched, 'd')).toContain('oyuncu-d (sen)');
    });

    it('says so when everyone is seated', () => {
      expect(bench(teams)).toContain('Herkes koltukta.');
      expect(bench(teams)).not.toContain('oyuncu-');
    });

    it('is on the final screen, not in the running game, and replaces the old line under the teams', () => {
      expect(result({ teams: benched })).toContain('aria-label="Yedekler"');
      expect(screen({ teams: benched })).not.toContain('Yedekler');
      for (const html of [lobby({ teams: benched }), result({ teams: benched })]) {
        expect(html).not.toContain('Ayakta');
        expect(html).not.toContain('boş koltuğa oturur');
      }
    });
  });

  it('offer the dice to the host only, and never in 1v1', () => {
    const lobby = (extra: Partial<RoomState>, playerId: string) =>
      markup(<LobbyScreen api={api} room={room({ teams, players, phase: 'lobby', ...extra })} playerId={playerId} run={async () => true} />);
    expect(lobby({}, 'a')).toContain('Takımları karıştır');
    expect(lobby({}, 'b')).not.toContain('Takımları karıştır');
    expect(lobby({ teamCount: 1, teams: [teams[0]!] }, 'a')).not.toContain('Takımları karıştır');
  });
});

describe('end of a match and the lobby after it', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const players = Object.fromEntries(ids.map((id) => [id, { id, nickname: `oyuncu-${id}`, avatar: 'male' as const, connected: true }]));
  const seat = (id: string) => ({ id, nickname: `oyuncu-${id}`, avatar: 'male' as const });
  const summary: Summary = {
    teamCount: 2,
    turns: 2,
    teams: [
      { id: 1, place: 1, matchedTurn: 1, players: [seat('c'), seat('d')] },
      { id: 0, place: 2, matchedTurn: null, players: [seat('a'), seat('b')] },
    ],
    rounds: [
      { number: 1, results: [{ teamId: 0, words: ['elma', null], matched: false }, { teamId: 1, words: ['ev', 'EV'], matched: true }] },
      { number: 2, results: [{ teamId: 0, words: ['<b>su</b>', 'çay'], matched: false }] },
    ],
  };
  const seated = room().teams.map((t, i) => ({ ...t, slots: i ? ['c', 'd'] : ['a', 'b'] }));
  const lobby = (extra: Partial<RoomState> = {}, playerId = 'a') =>
    markup(<LobbyScreen api={api} room={room({ phase: 'lobby', players, teams: seated, ...extra })} playerId={playerId} run={async () => true} />);

  it('shows the room code in the lobby only', () => {
    expect(lobby()).toContain('Oda kodu');
    expect(lobby()).toContain('ABCDE');
    for (const teamCount of [1, 2] as const) {
      for (const phase of ['countdown', 'playing', 'transition', 'finished'] as const) {
        const html = markup(<GameScreen api={api} room={room({ phase, teamCount, players, teams: teamCount === 1 ? [seated[0]!] : seated })} playerId="a" run={async () => true} />);
        expect(html).not.toMatch(/Oda kodu|ABCDE/);
      }
    }
  });

  it('has no match-word banner in the lobby', () => {
    expect(lobby({ lastMatchSummary: summary })).not.toMatch(/Eşleşme bulundu|“/);
    expect(lobby({ lastMatchSummary: summary })).toContain('Tekrar oyna');
    expect(lobby()).toContain('Oyunu başlat');
  });

  it('announces the return at the end of a Serbest match only', () => {
    const toast = (phase: RoomState['phase'], teamCount: 1 | 2 = 1) => markup(<Toast room={room({ phase, teamCount })} playerId="a" />);
    expect(toast('finished', 2)).not.toContain('lobiye');
    expect(toast('finished')).toContain('Oyun bitti, lobiye dönülüyor...');
    expect(toast('finished')).toContain('pointer-events-none');
    for (const phase of ['lobby', 'playing'] as const) expect(toast(phase)).not.toContain('lobiye');
  });

  it('shows the match as a matrix: players across, rounds down, in a box that scrolls both ways', () => {
    const html = markup(<MatchSummary summary={summary} />);
    expect(html).toContain('aria-label="Önceki maç"');
    expect(/<div[^>]*aria-label="Turlar ve kelimeler"[^>]*>/.exec(html)![0]).toMatch(/max-h-.*overflow-auto|overflow-auto.*max-h-/);
    expect(html.match(/<table/g)).toHaveLength(1);
    const [head, body] = html.split('</thead>') as [string, string];
    const cells = (part: string) => part.split('</tr>').slice(0, -1).map((row) => row.split(/<\/t[hd]>/).slice(0, -1).map((c) => c.replace(/<[^>]+>/g, '')));
    expect(cells(head).at(-1)).toEqual(['oyuncu-c', 'oyuncu-d', 'oyuncu-a', 'oyuncu-b']); // best team first
    expect(cells(head)[0]!.join('|')).toMatch(/Tur\|1\. Takım 2.*1\. turda tutturdu\|2\. Takım 1.*Tutturamadı/);
    expect(cells(body)).toEqual([['1', 'ev', 'EV', 'elma', '—'], ['2', '', '', '&lt;b&gt;su&lt;/b&gt;', 'çay']]);
    expect(body.match(/<td[^>]*bg-success-soft/g)).toHaveLength(2); // the matched words only
    expect(html).toMatch(/<table[^>]*font-semibold/);
    expect(body).toMatch(/<th[^>]*tabular-nums/);
  });

  it('numbers every round, also those in which nobody wrote', () => {
    const html = markup(<MatchSummary summary={{ ...summary, turns: 4 }} />);
    expect([...html.matchAll(/<th scope="row"[^>]*>(\d+)</g)].map((m) => m[1])).toEqual(['1', '2', '3', '4']);
  });

  it('describes a Serbest match without team labels, late players included', () => {
    const html = markup(<MatchSummary summary={{ teamCount: 1, turns: 2, teams: [{ id: 0, place: null, matchedTurn: 2, players: [seat('a'), seat('b'), null, null, seat('c')] }], rounds: [{ number: 1, results: [{ teamId: 0, words: ['ev', 'su'], matched: false }] }, { number: 2, results: [{ teamId: 0, words: ['ay', null, null, null, 'ay'], matched: true }] }] }} />);
    expect(html).toContain('2. turda eşleşti');
    expect(html).not.toMatch(/Takım|Sıralama/);
    expect(html.match(/<th scope="col"/g)).toHaveLength(4); // Tur and three players
    expect(html.match(/<td[^>]*bg-success-soft/g)).toHaveLength(2); // not the player who had left
  });

  it('offers the modes to the host only, with the current one pressed', () => {
    const html = lobby();
    expect(html).toContain('aria-label="Oyun modu"');
    expect(html).toMatch(/aria-pressed="true"[^>]*>2 takım</);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(3);
    expect(lobby({}, 'b')).not.toContain('Oyun modu');
  });

  it('explains why a mode is too small', () => {
    expect(modeTooSmall(1, 6)).toBe('Serbest en fazla 4 kişilik, odada 6 oyuncu var.');
    expect(modeTooSmall(3, 8)).toBe('3 takım modu en fazla 6 kişilik, odada 8 oyuncu var.');
    expect(modeTooSmall(3, 6)).toBeNull();
  });
});

describe('turn popup', () => {
  const screen = (extra: Partial<RoomState>) =>
    markup(<GameScreen api={api} room={room(extra)} playerId="a" run={async () => true} chat={<i>sohbet</i>} />);
  /** The popup is the only fixed layer that lets clicks through. */
  const popup = (outcome: TurnOutcome) => /<div class="pointer-events-none.*?<\/div><\/div>/.exec(screen({ phase: 'transition', outcome }))?.[0];

  it.each([
    [{ matched: [], timedOut: true }, 'Süre doldu, eşleşme olmadı.'],
    [{ matched: [], timedOut: false }, 'Eşleşme olmadı.'],
    [{ matched: [1], timedOut: true }, 'Takım 2 eşleşti!'],
    [{ matched: [0, 1], timedOut: false }, 'Takımın ve Takım 2 eşleşti!'],
  ] as [TurnOutcome, string][])('announces the new turn and %j', (outcome, text) => {
    const html = popup(outcome);
    expect(html).toContain('Tur 2/10');
    expect(html).toContain(text);
    expect(html).not.toContain('eskikelime');
  });

  it('is only there between turns, while the chat always is', () => {
    expect(screen({ phase: 'transition', outcome: { matched: [], timedOut: true } })).toContain('Yeni tur başlıyor');
    for (const phase of ['playing', 'finished', 'countdown'] as const) {
      expect(screen({ phase })).not.toContain('Yeni tur başlıyor');
      expect(screen({ phase })).toContain('sohbet');
    }
  });
});

describe('team match screen', () => {
  const ids = ['a', 'b', 'c', 'd'];
  const players = Object.fromEntries(ids.map((id) => [id, { id, nickname: `oyuncu-${id}`, avatar: 'male' as const, connected: true }]));
  const teams: Team[] = [
    { id: 0, slots: ['a', 'b'], place: null, matchedTurn: null, sent: 0, answerMs: 0 },
    { id: 1, slots: ['c', 'd'], place: null, matchedTurn: null, sent: 0, answerMs: 0 },
  ];
  /** Turns 1-4: a wrote a1..a4, b wrote b1..b4 except in turn 3. */
  const rounds = [{ number: 1, turns: [1, 2, 3, 4].map((n) => ({ number: n, results: [{ teamId: 0 as const, words: [`a${n}`, n === 3 ? null : `b${n}`], matched: false }] })) }];
  const screen = (extra: Partial<RoomState> = {}, id = 'a') =>
    markup(<GameScreen api={api} room={room({ players, teams, rounds, turn: 5, ...extra })} playerId={id} run={async () => true} />);
  const stacks = (html: string) =>
    [...html.matchAll(/<ol aria-label="Önceki turlar"[^>]*>(.*?)<\/ol>/g)].map((m) =>
      [...m[1]!.matchAll(/<li style="opacity:([\d.]+)"[^>]*>(.*?)<\/li>/g)].map((li) => [li[2]!.replace(/<[^>]+>/g, ''), Number(li[1])]));

  it('stacks the last three rounds in each bubble, newest on top and fading', () => {
    expect(stacks(screen())).toEqual([
      [['4. a4', 0.9], ['3. a3', 0.62], ['2. a2', 0.36]],
      [['4. b4', 0.9], ['3. —', 0.62], ['2. b2', 0.36]],
    ]);
  });

  it('keeps the current status first and at full strength', () => {
    const html = screen({ submitted: ['a'] });
    expect(html.indexOf('Hazır ✓')).toBeLessThan(html.indexOf('Önceki turlar'));
    expect(html.indexOf('Hazır ✓')).toBeGreaterThan(-1);
  });

  it('has shorter stacks early on, none in round 1 and none for the matched word itself', () => {
    const upTo = (n: number) => [{ number: 1, turns: rounds[0]!.turns.slice(0, n) }];
    expect(stacks(screen({ turn: 1, rounds: upTo(0) }))).toEqual([]);
    expect(stacks(screen({ turn: 3, rounds: upTo(2) }))[0]).toEqual([['2. a2', 0.9], ['1. a1', 0.62]]);
    const won = [{ number: 1, turns: [...upTo(1)[0]!.turns, { number: 2, results: [{ teamId: 0 as const, words: ['kedi', 'kedi'], matched: true }] }] }];
    const html = screen({ turn: 3, rounds: won, teams: [{ ...teams[0]!, place: 1, matchedTurn: 2 }, teams[1]!] });
    expect(stacks(html)[0]).toEqual([['1. a1', 0.9]]);
  });

  it('no longer lists old words at the bottom', () => {
    expect(screen()).not.toMatch(/Geçen tur|Denediğiniz/);
  });

  it('scrolls the team rows by themselves, with the word box in a dock below and never on top of them', () => {
    const html = screen();
    const list = /<div[^>]*aria-label="Takımlar"[^>]*>/.exec(html)![0];
    expect(list).toContain('overflow-y-auto');
    expect(list).toContain('min-h-');
    const dock = /<section[^>]*aria-label="Kelime gönder"[^>]*>/.exec(html)![0];
    expect(dock).toContain('shrink-0');
    expect(dock).not.toMatch(/sticky|fixed|absolute/);
    expect(html.indexOf(dock)).toBeGreaterThan(html.lastIndexOf('aria-label="Takım 2"'));
    expect(html.indexOf('aria-label="Kelimen"')).toBeGreaterThan(html.indexOf(dock));
  });

  it('offers the way back to the lobby beside leaving the room, in every mode and to spectators', () => {
    const free = { teamCount: 1 as const, teams: [{ ...teams[0]!, slots: ['a', 'b', 'c', null] }], rounds: [{ number: 1, turns: [] }] };
    for (const html of [screen(), screen(free), screen(free, 'd')]) expect(html).toMatch(/>Lobiye dön</);
    expect(screen()).toMatch(/>Oyundan Çık</);
    expect(screen(free)).toMatch(/>Odadan ayrıl</);
    expect(screen({ ...free, phase: 'finished' })).not.toContain('Lobiye dön<');
  });

  it('shows a player who went back a lobby that waits for the match', () => {
    const html = markup(<LobbyScreen api={api} room={room({ players, teams: [{ ...teams[0]!, slots: ['a', null] }, teams[1]!], away: ['b'] })} playerId="b" run={async () => true} />);
    expect(html).toContain('Maç sürüyor');
    expect(html).toMatch(/>Maçı izle</);
    expect(html).toMatch(/>Odadan ayrıl</);
    expect(html).toContain('Oda kodu');
    expect(html).not.toMatch(/Oyunu başlat|Geç<|Kalk|Oyun modu|karıştır/);
  });

  it('allows the start only with full teams, and says what is missing', () => {
    const lobby = (t: Team[], id = 'a') => markup(<LobbyScreen api={api} room={room({ phase: 'lobby', players, teams: t })} playerId={id} run={async () => true} />);
    const start = /<button[^>]*disabled=""[^>]*>Oyunu başlat/;
    const gaps = [{ ...teams[0]!, slots: ['a', null] }, { ...teams[1]!, slots: [null, 'd'] }];
    expect(lobby(gaps)).toMatch(start);
    expect(lobby(gaps)).toContain('Başlamak için tüm takımlar dolmalı: 2 boş koltuk var.');
    expect(lobby(gaps, 'd')).toContain('Başlamak için tüm takımlar dolmalı: 2 boş koltuk var.');
    expect(lobby(teams)).not.toMatch(start);
    expect(lobby(teams)).not.toContain('boş koltuk var');
  });
});

describe('errors during a match', () => {
  const run = async () => true;
  const dock = /<section aria-label="Kelime gönder".*?<\/section>/s;

  it('appear in the dock of a team match, where they cannot push it out of the window', () => {
    const html = markup(<RaceScreen api={api} room={room()} playerId="a" run={run} error="Bu olmadı." />);
    expect(html.match(dock)![0]).toMatch(/role="alert"[^>]*>Bu olmadı\./);
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(markup(<RaceScreen api={api} room={room()} playerId="a" run={run} />)).not.toContain('role="alert"');
  });

  it('appear under the word box in Serbest', () => {
    const html = markup(<GameScreen api={api} room={room({ teamCount: 1 })} playerId="a" run={run} error="Bu olmadı." />);
    expect(html.indexOf('role="alert"')).toBeGreaterThan(html.indexOf('aria-label="Kelimen"'));
  });
});

it('offers the invitation link next to the room code', () => {
  const html = markup(<LobbyScreen api={api} room={room({ phase: 'lobby' })} playerId="a" run={async () => true} />);
  expect(html).toContain('Davet bağlantısını kopyala');
});
