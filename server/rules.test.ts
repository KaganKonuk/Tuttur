import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ranked } from '../src/lib/ranking';
import type { Session } from '../src/types/events';
import { GO_MS, MAX_CHAT_LENGTH, MAX_CHAT_MESSAGES, MAX_PLAYERS, MAX_SENT_TURNS, MAX_TURNS, READY_MS, RETURN_MS, TRANSITION_MS, TURN_MS, type TeamCount } from '../src/types/game';
import { onDeadline, setTyping, startCountdown, startMatch, submitWord, viewFor } from './game';
import { addChat, createRoom, joinMatch, joinRoom, kickPlayer, leaveMatch, watchMatch, mayRemoveOffline, passHost, removePlayer, returnToLobby, rooms, setMode, shuffleTeams, startGame, startWhenFull, switchTeam, vacateSeat, type Room } from './rooms';

// The clock only moves when a test moves it, so timing never depends on the machine.
beforeEach(() => vi.useFakeTimers({ now: 1_000_000, toFake: ['Date'] }));
afterEach(() => {
  vi.useRealTimers();
  rooms.clear();
});

const wait = (ms: number) => vi.setSystemTime(Date.now() + ms);

/** A started game with every seat taken. Players 0 and 1 are team 0, 2 and 3 are team 1, and so on. */
function game(teamCount: TeamCount) {
  const host = createRoom('p0', teamCount, 'custom') as Session;
  const ids = [host.playerId];
  for (let i = 1; i < teamCount * 2; i++) ids.push((joinRoom(`p${i}`, host.code) as Session).playerId);
  const { state, pending } = rooms.get(host.code) as Room;
  startMatch(state, pending);
  const runOut = () => {
    vi.setSystemTime(state.deadline!);
    onDeadline(state, pending);
  };
  const skipPopup = () => {
    if (state.phase === 'transition') runOut();
  };
  return {
    state,
    pending,
    ids,
    say: (player: number, word: string, turn?: number) => submitWord(state, pending, ids[player]!, word, turn),
    /** Lets the running deadline pass, whatever it is for. */
    runOut,
    skipPopup,
    /** Lets the turn time out and goes on to the next one. */
    timeout: () => {
      runOut();
      skipPopup();
    },
    places: () => state.teams.map((t) => t.place),
  };
}

describe('tr-TR matching', () => {
  it.each([
    ['IŞIK', 'ışık'],
    ['İĞNE', 'iğne'],
    ['ÇÖĞÜŞ', 'çöğüş'],
    ['I\u0307zmir', 'izmir'], // I + combining dot
    ['  Elma! ', 'elma'],
    ["Ankara'da", 'ankarada'],
  ])('%j matches %j', (a, b) => {
    const { say, places } = game(2);
    say(0, a);
    say(1, b);
    expect(places()).toEqual([1, null]);
  });

  it.each([
    ['ISIR', 'isir'], // I is ı, not i
    ['İLİK', 'ılık'],
    ['kâr', 'kar'],
    ['şans', 'sans'],
  ])('%j does not match %j', (a, b) => {
    const { say, places } = game(2);
    say(0, a);
    say(1, b);
    expect(places()).toEqual([null, null]);
  });

  it('compares used words by the same rules', () => {
    const { say, timeout } = game(2);
    say(0, 'ILIK');
    timeout();
    expect(say(1, 'ılık')).toBe('WORD_ALREADY_USED');
    expect(say(1, 'ilik')).toBeNull();
  });

  it('lets a player try again after invalid input', () => {
    const { state, say } = game(2);
    expect(say(0, 'iki kelime')).toBe('INVALID_INPUT');
    expect(state.teams[0]!.sent).toBe(0);
    expect(say(0, 'kelime')).toBeNull();
    expect(say(0, 'başka')).toBe('ALREADY_SUBMITTED');
  });
});

describe('20-second clock', () => {
  it('is configured to 20 seconds and 10 turns after a 5-second countdown', () => {
    expect([TURN_MS, MAX_TURNS, READY_MS]).toEqual([20_000, 10, 5000]);
  });

  it('starts the full turn only after the countdown', () => {
    const { state, pending, ids } = game(2);
    startCountdown(state, pending);
    expect(state.deadline).toBe(Date.now() + READY_MS + GO_MS);
    wait(READY_MS + GO_MS);
    onDeadline(state, pending);
    expect(state.phase).toBe('playing');
    expect(viewFor(state, ids[0]!).msLeft).toBe(20_000);
  });

  it('tells every player the same remaining time, never below zero', () => {
    const { state, ids } = game(3);
    wait(12_500);
    expect(ids.map((id) => viewFor(state, id).msLeft)).toEqual(ids.map(() => 7500));
    wait(60_000);
    expect(viewFor(state, ids[0]!).msLeft).toBe(0);
  });

  it('gives a new full turn on timeout and refuses words from the old one', () => {
    const { state, say, timeout } = game(2);
    say(0, 'elma');
    timeout();
    expect(state.turn).toBe(2);
    expect(state.deadline).toBe(Date.now() + 20_000);
    expect(state.rounds[0]!.turns[0]!.results[0]).toEqual({ teamId: 0, words: ['elma', null], matched: false });
    expect(say(1, 'elma', 1)).toBe('TURN_OVER');
    expect(state.submitted).toEqual([]);
  });

  it('restarts early once everyone has answered', () => {
    const { state, say, skipPopup } = game(2);
    wait(3000);
    ['a', 'b', 'c', 'd'].forEach((w, i) => say(i, w));
    skipPopup();
    expect(state.turn).toBe(2);
    expect(state.deadline).toBe(Date.now() + 20_000);
  });

  it('runs in Serbest too, with no turn limit', () => {
    const { state, ids, say } = game(1);
    expect(viewFor(state, ids[0]!).msLeft).toBe(20_000);
    for (let i = 0; i <= MAX_TURNS; i++) [0, 1].forEach((p) => say(p, `x${i}y${p}`));
    expect(state.phase).toBe('playing');
  });
});

describe('10-turn limit and final standings', () => {
  it('plays turn 10 in full and then stops', () => {
    const { state, timeout, say } = game(2);
    for (let i = 1; i < 10; i++) timeout();
    expect([state.phase, state.turn]).toEqual(['playing', 10]);
    timeout();
    expect(state.phase).toBe('finished');
    expect(state.deadline).toBeUndefined();
    expect(say(0, 'elma')).toBe('WRONG_PHASE');
  });

  it('ends before the limit once every team has matched', () => {
    const { state, say, places } = game(3);
    for (const i of [4, 5, 0, 1, 2, 3]) say(i, 'elma');
    expect([state.phase, state.turn]).toEqual(['finished', 1]);
    expect(places()).toEqual([2, 3, 1]);
  });

  it('puts a team that matched above busier and faster teams that did not', () => {
    const { state, say, timeout, places } = game(2);
    for (let turn = 1; turn <= 10; turn++) {
      say(0, `a${turn}`);
      say(1, `b${turn}`);
      wait(19_000);
      if (turn === 10) [2, 3].forEach((p) => say(p, 'kedi'));
      else timeout();
    }
    expect(state.phase).toBe('finished'); // everyone had answered
    expect(state.teams.map((t) => t.sent)).toEqual([20, 2]);
    expect(places()).toEqual([2, 1]);
  });

  it('breaks ties by words sent before speed', () => {
    const { say, timeout, places } = game(2);
    say(0, 'a'); // one instant word
    wait(15_000);
    say(2, 'a'); // two slow words
    say(3, 'b');
    for (let i = 0; i < 10; i++) timeout();
    expect(places()).toEqual([2, 1]);
  });

  it('breaks equal word counts by total answer time', () => {
    const { state, say, timeout, places } = game(2);
    wait(2000);
    say(2, 'a');
    wait(3000);
    say(0, 'a');
    for (let i = 0; i < 10; i++) timeout();
    expect(state.teams.map((t) => t.answerMs)).toEqual([5000, 2000]);
    expect(places()).toEqual([2, 1]);
  });

  it('shares a place on an exact tie and skips the next one', () => {
    const { say, timeout, places } = game(4);
    [2, 3].forEach((p) => say(p, 'kedi')); // team 1 matches
    [0, 4].forEach((p) => say(p, 'elma')); // teams 0 and 2: one word each, same moment
    for (let i = 0; i < 10; i++) timeout();
    expect(places()).toEqual([2, 1, 2, 4]);
  });

  it('shows the live leaderboard in the order the final one uses', () => {
    const { state, say, timeout } = game(4);
    [6, 7].forEach((p) => say(p, 'kedi'));
    say(4, 'a');
    say(5, 'b');
    say(2, 'a');
    const live = ranked(state.teams).map((t) => t.id);
    expect(live).toEqual([3, 2, 1, 0]);
    for (let i = 0; i < 10; i++) timeout();
    expect(ranked(state.teams).map((t) => t.id)).toEqual(live);
  });
});

describe('Tekrar Oyna', () => {
  it('resets everything about the match but keeps players, seats and avatars', () => {
    const { state, pending, ids, say, timeout } = game(2);
    const fresh = structuredClone(state);
    [0, 1].forEach((p) => say(p, 'kedi'));
    say(2, 'elma');
    for (let i = 0; i < 10; i++) timeout();
    expect(state.phase).toBe('finished');

    startCountdown(state, pending);
    expect(say(0, 'kedi')).toBe('WRONG_PHASE');
    wait(READY_MS + GO_MS);
    onDeadline(state, pending);
    expect(state).toEqual({ ...fresh, matches: 2, lastMatchSummary: expect.any(Object), deadline: Date.now() + TURN_MS });
    expect(pending.size).toBe(0);
    expect(state.players[ids[0]!]!.avatar).toBe('custom');
    expect(say(0, 'kedi')).toBeNull(); // last match's words are free again
  });
});

describe('popup between turns', () => {
  it('lasts 2.5 seconds, locks words, and then gives the full 20 seconds', () => {
    expect(TRANSITION_MS).toBe(2500);
    const { state, ids, say, runOut } = game(2);
    say(0, 'elma');
    runOut();
    expect([state.phase, state.turn]).toEqual(['transition', 2]);
    expect(viewFor(state, ids[0]!).msLeft).toBe(2500);
    expect(say(1, 'elma', 1)).toBe('TURN_OVER');
    expect(say(1, 'elma', 2)).toBe('TURN_OVER');
    expect(setTyping(state, ids[1]!, true)).toBe(false);
    expect(state.teams.map((t) => t.sent)).toEqual([1, 0]);

    wait(2500);
    onDeadline(state, rooms.get(state.code)!.pending);
    expect(state.phase).toBe('playing');
    expect(state.outcome).toBeUndefined();
    expect(viewFor(state, ids[0]!).msLeft).toBe(20_000);
    expect(say(1, 'elma', 2)).toBe('WORD_ALREADY_USED');
    expect(say(1, 'armut', 2)).toBeNull();
  });

  it('says whether the turn timed out, had no match, or had one', () => {
    const { state, say, runOut, skipPopup } = game(3);
    say(0, 'a');
    runOut();
    expect(state.outcome).toEqual({ matched: [], timedOut: true });
    skipPopup();
    ['b', 'c', 'd', 'e', 'f', 'g'].forEach((w, i) => say(i, w));
    expect(state.outcome).toEqual({ matched: [], timedOut: false });
    skipPopup();
    [2, 3].forEach((p) => say(p, 'kedi'));
    runOut();
    expect(state.outcome).toEqual({ matched: [1], timedOut: true });
    skipPopup();
    // A finished team is neither waited for nor announced again.
    ['h', 'i'].forEach((w, i) => { say(i, w); say(i + 4, w + w); });
    expect(state.outcome).toEqual({ matched: [], timedOut: false });
  });

  it("keeps other teams' words hidden", () => {
    const { state, ids, say, runOut } = game(2);
    say(2, 'gizli');
    runOut();
    expect(state.phase).toBe('transition');
    expect(JSON.stringify(viewFor(state, ids[0]!))).not.toContain('gizli');
    expect(JSON.stringify(viewFor(state, ids[2]!))).toContain('gizli');
  });

  it('is skipped after the last turn, after the last match, and in 1v1', () => {
    const capped = game(2);
    for (let i = 0; i < 9; i++) capped.timeout();
    capped.runOut();
    expect([capped.state.phase, capped.state.outcome]).toEqual(['finished', undefined]);

    const matched = game(2);
    [0, 1, 2, 3].forEach((p) => matched.say(p, 'kedi'));
    expect(matched.state.phase).toBe('finished');

    const duo = game(1);
    ['elma', 'armut'].forEach((w, i) => duo.say(i, w));
    expect([duo.state.phase, duo.state.turn, duo.state.deadline]).toEqual(['playing', 2, Date.now() + TURN_MS]);
  });

  it('leaves nothing behind when a player leaves or a new match starts', () => {
    const { state, pending, ids, runOut } = game(2);
    runOut();
    removePlayer(rooms.get(state.code)!, ids[3]!);
    expect([state.phase, state.outcome, state.deadline]).toEqual(['lobby', undefined, undefined]);

    const other = game(2);
    other.runOut();
    startCountdown(other.state, other.pending);
    expect([other.state.phase, other.state.outcome]).toEqual(['countdown', undefined]);
    expect(pending.size).toBe(0);
  });
});

describe('room chat', () => {
  const texts = (state: Room['state']) => state.chat.map((m) => m.text);

  it.each([1, 2] as const)('is open only between matches, and survives them (%i team room)', (teamCount) => {
    const { state, pending, ids, say, skipPopup } = game(teamCount);
    const room = rooms.get(state.code)!;
    const chat = (text: string) => addChat(room, ids[0]!, text);
    state.phase = 'lobby';
    expect(chat('maçtan önce')).toBeNull();
    startCountdown(state, pending);
    expect(chat('geri sayımda')).toBe('WRONG_PHASE');
    startMatch(state, pending);
    expect(chat('oyunda')).toBe('WRONG_PHASE');
    ids.forEach((_, i) => say(i, `x${i}`));
    expect(chat('turlar arasında')).toBe('WRONG_PHASE');
    skipPopup();
    ids.forEach((_, i) => say(i, 'kedi'));
    expect(state.phase).toBe('finished');
    expect(chat('maçtan sonra')).toBeNull();
    startCountdown(state, pending);
    expect(chat('tekrar')).toBe('WRONG_PHASE');
    startMatch(state, pending);
    expect(texts(state)).toEqual(['maçtan önce', 'maçtan sonra']);
    expect(viewFor(state, ids[1]!).chat).toEqual(state.chat);
  });

  it('keeps the name and avatar of a sender who left, and ends with the room', () => {
    const { state, ids } = game(1);
    const room = rooms.get(state.code)!;
    state.phase = 'lobby';
    addChat(room, ids[0]!, 'hoşça kal');
    removePlayer(room, ids[0]!);
    expect(state.chat).toEqual([{ id: 1, playerId: ids[0], nickname: 'p0', avatar: 'custom', text: 'hoşça kal' }]);
    expect(addChat(room, ids[0]!, 'hayalet')).toBe('INVALID_INPUT');
    removePlayer(room, ids[1]!);
    expect(rooms.has(state.code)).toBe(false);
  });

  it('accepts only visible text of a sensible length', () => {
    const { state, ids } = game(1);
    const room = rooms.get(state.code)!;
    state.phase = 'lobby';
    for (const bad of ['', '   ', '\u200b', 'x'.repeat(MAX_CHAT_LENGTH + 1), null, 7, { text: 'x' }]) {
      expect(addChat(room, ids[0]!, bad)).toBe('INVALID_INPUT');
    }
    for (const good of ['  iki\n kelime ', '👍', 'x'.repeat(MAX_CHAT_LENGTH)]) expect(addChat(room, ids[0]!, good)).toBeNull();
    expect(texts(state).slice(0, 2)).toEqual(['iki kelime', '👍']);
  });

  it('keeps only the newest messages, with ids that never repeat', () => {
    const { state, ids } = game(1);
    const room = rooms.get(state.code)!;
    state.phase = 'lobby';
    for (let i = 1; i <= MAX_CHAT_MESSAGES + 5; i++) addChat(room, ids[0]!, `m${i}`);
    expect(state.chat).toHaveLength(MAX_CHAT_MESSAGES);
    expect([state.chat[0]!.id, state.chat.at(-1)!.id]).toEqual([6, MAX_CHAT_MESSAGES + 5]);
  });
});

describe('turn-based ranking', () => {
  it('counts silent turns, so a match in turn 4 stays behind one in turn 2', () => {
    const { state, say, timeout, places } = game(2);
    say(2, 'a');
    timeout(); // team 0 is silent for three turns; team 1 matches in the second
    [2, 3].forEach((p) => say(p, 'kedi'));
    timeout();
    timeout();
    [0, 1].forEach((p) => say(p, 'su')); // first and only word, sent instantly
    expect(state.phase).toBe('finished');
    expect(state.teams.map((t) => t.matchedTurn)).toEqual([4, 2]);
    expect(state.teams.map((t) => t.sent)).toEqual([2, 3]);
    expect(places()).toEqual([2, 1]);
    expect(ranked(state.standings!).map((t) => t.id)).toEqual([1, 0]);
    expect(state.deadline).toBeUndefined();
  });

  it('orders by turn first, then by finish order within the turn', () => {
    const { state, say, timeout } = game(4);
    [6, 7].forEach((p) => say(p, 'kedi'));
    timeout();
    [4, 5, 0, 1].forEach((p) => say(p, 'kedi'));
    timeout();
    expect(state.teams.map((t) => t.matchedTurn)).toEqual([2, null, 2, 1]);
    expect(ranked(state.teams).map((t) => t.id)).toEqual([3, 2, 0, 1]);
  });

  it('leaves teams that never matched without a turn', () => {
    const { state, timeout } = game(2);
    for (let i = 0; i < 10; i++) timeout();
    expect(state.standings!.map((t) => t.matchedTurn)).toEqual([null, null]);
  });
});

/** Which players share a team, ignoring which team and seat it is. */
const pairs = (state: Room['state']) => state.teams.map((t) => t.slots.filter((id) => id !== null));

describe('seats after a match', () => {
  it('can be changed, leave the result alone, and carry over to the replay', () => {
    const host = createRoom('p0', 3) as Session;
    const ids = [host, ...[1, 2, 3].map((i) => joinRoom(`p${i}`, host.code) as Session)].map((s) => s.playerId);
    const room = rooms.get(host.code)!;
    const { state, pending } = room;
    startMatch(state, pending);
    expect(switchTeam(room, ids[3]!, 2, 0)).toBe('WRONG_PHASE');
    ids.forEach((id) => submitWord(state, pending, id, 'kedi'));
    expect(state.phase).toBe('finished');
    const result = structuredClone(state.standings);
    addChat(room, ids[0]!, 'yer değiştirelim');

    expect(switchTeam(room, ids[3]!, 0, 0)).toBe('SLOT_TAKEN');
    expect(switchTeam(room, ids[3]!, 2, 0)).toBeNull();
    expect(switchTeam(room, ids[1]!, 2, 1)).toBeNull();
    expect(state.standings).toEqual(result);

    startCountdown(state, pending);
    expect(switchTeam(room, ids[3]!, 1, 1)).toBe('WRONG_PHASE');
    onDeadline(state, pending);
    expect(state.teams.map((t) => t.slots)).toEqual([[ids[0], null], [ids[2], null], [ids[3], ids[1]]]);
    expect(state.teams.every((t) => t.place === null && t.matchedTurn === null && t.sent === 0 && t.answerMs === 0)).toBe(true);
    expect([state.standings, state.turn, state.rounds]).toEqual([undefined, 1, [{ number: 1, turns: [] }]]);
    expect(state.chat).toHaveLength(1);
    // New teammates may match, with a word from the last match.
    [ids[3]!, ids[1]!].forEach((id) => expect(submitWord(state, pending, id, 'kedi')).toBeNull());
    expect(state.teams[2]!.place).toBe(1);
  });
});

describe('dice', () => {
  function lobby(teamCount: TeamCount, players: number) {
    const host = createRoom('p0', teamCount) as Session;
    const ids = [host.playerId];
    for (let i = 1; i < players; i++) ids.push((joinRoom(`p${i}`, host.code) as Session).playerId);
    return { room: rooms.get(host.code)!, ids };
  }
  /** Repeatable random numbers (mulberry32). */
  const seeded = (seed: number) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };

  it.each([[2, 4], [2, 3], [3, 4], [4, 8], [4, 5]] as const)('seats everyone once and fills teams first (%i teams, %i players)', (teamCount, players) => {
    const { room, ids } = lobby(teamCount, players);
    for (let seed = 0; seed < 50; seed++) {
      const before = JSON.stringify(pairs(room.state).map((t) => t.sort()));
      expect(shuffleTeams(room, ids[0]!, seeded(seed))).toBeNull();
      expect(pairs(room.state).flat().sort()).toEqual([...ids].sort());
      expect(pairs(room.state).filter((t) => t.length === 2)).toHaveLength(Math.floor(players / 2));
      expect(JSON.stringify(pairs(room.state).map((t) => t.sort()))).not.toBe(before);
    }
  });

  it('can give a player every possible teammate', () => {
    const { room, ids } = lobby(2, 4);
    const mates = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      shuffleTeams(room, ids[0]!, seeded(seed));
      mates.add(pairs(room.state).find((t) => t.includes(ids[0]!))!.find((id) => id !== ids[0])!);
    }
    expect([...mates].sort()).toEqual(ids.slice(1).sort());
  });

  it('leaves offline players in their seats', () => {
    const { room, ids } = lobby(3, 5);
    room.state.players[ids[2]!]!.connected = false;
    for (let seed = 0; seed < 20; seed++) {
      shuffleTeams(room, ids[0]!, seeded(seed));
      expect(room.state.teams[1]!.slots[0]).toBe(ids[2]);
      expect(pairs(room.state).flat().sort()).toEqual([...ids].sort());
    }
  });

  it('is for the host, between matches, and never in 1v1', () => {
    const { state, pending, ids, say } = game(2);
    const room = rooms.get(state.code)!;
    expect(shuffleTeams(room, ids[0]!)).toBe('WRONG_PHASE');
    ids.forEach((_, i) => say(i, 'kedi'));
    const result = structuredClone(state.standings);
    expect(shuffleTeams(room, ids[1]!)).toBe('NOT_HOST');
    expect(shuffleTeams(room, ids[0]!)).toBeNull();
    expect(state.standings).toEqual(result);
    const seats = structuredClone(state.teams.map((t) => t.slots));
    startCountdown(state, pending);
    expect(state.teams.map((t) => t.slots)).toEqual(seats);
    expect(shuffleTeams(room, ids[0]!)).toBe('WRONG_PHASE');

    const duo = lobby(1, 2);
    expect(shuffleTeams(duo.room, duo.ids[0]!)).toBe('WRONG_PHASE');
  });
});

/** A room in the lobby, with everyone connected. */
function waiting(teamCount: TeamCount, players: number) {
  const host = createRoom('p0', teamCount) as Session;
  const ids = [host.playerId];
  for (let i = 1; i < players; i++) ids.push((joinRoom(`p${i}`, host.code) as Session).playerId);
  const room = rooms.get(host.code)!;
  return { room, ids, state: room.state };
}

describe('starting a match', () => {
  it('waits for the host in 1v1, even with both players there', () => {
    const { room, ids, state } = waiting(1, 2);
    startWhenFull(room);
    expect([state.phase, state.deadline]).toEqual(['lobby', undefined]);
    expect(startGame(room, ids[1]!)).toBe('NOT_HOST');
    expect(startGame(room, ids[0]!)).toBeNull();
    expect(state.phase).toBe('countdown');
    expect(state.deadline).toBe(Date.now() + READY_MS + GO_MS);
    expect(startGame(room, ids[0]!)).toBe('WRONG_PHASE');
  });

  it('starts by itself when the last seat of a multi-team room is taken', () => {
    const { room, state, ids } = waiting(2, 3);
    startWhenFull(room);
    expect(state.phase).toBe('lobby');
    ids.push((joinRoom('p3', state.code) as Session).playerId);
    startWhenFull(room);
    expect(state.phase).toBe('countdown');
  });

  it('waits for offline players, seated or not', () => {
    const { room, ids, state } = waiting(2, 4);
    state.players[ids[2]!]!.connected = false;
    expect(startGame(room, ids[0]!)).toBe('TEAMS_INCOMPLETE');
    vacateSeat(room, ids[2]!);
    expect(startGame(room, ids[0]!)).toBe('TEAMS_INCOMPLETE');
    state.players[ids[2]!]!.connected = true;
    switchTeam(room, ids[2]!, 1, 0);
    expect(startGame(room, ids[0]!)).toBeNull();
  });
});

describe('standing up', () => {
  it('lets two players of full teams trade seats', () => {
    const { room, ids, state } = waiting(2, 4);
    const [a, b, c, d] = ids as [string, string, string, string];
    expect(switchTeam(room, a, 1, 0)).toBe('SLOT_TAKEN');
    expect(vacateSeat(room, a)).toBeNull();
    expect(switchTeam(room, c, 0, 0)).toBeNull();
    expect(switchTeam(room, a, 1, 0)).toBeNull();
    expect(state.teams.map((t) => t.slots)).toEqual([[c, b], [a, d]]);
  });

  it('works for every player, host or not, in the lobby and after a match', () => {
    const lobby = waiting(2, 4);
    const over = game(2);
    while (over.state.phase !== 'finished') over.timeout();
    for (const { state, ids } of [lobby, over]) {
      const room = rooms.get(state.code)!;
      // Not the host first; then everyone else, so no seat depends on who asks.
      for (const id of [...ids].reverse()) {
        expect(vacateSeat(room, id)).toBeNull();
        expect(state.teams.some((t) => t.slots.includes(id))).toBe(false);
        expect(state.players[id]?.connected).toBe(true);
      }
      expect(state.hostId).toBe(ids[0]);
    }
  });

  it('lets two guests trade seats without the host, after a match with full teams', () => {
    const { state, ids, timeout } = game(2);
    const room = rooms.get(state.code)!;
    while (state.phase !== 'finished') timeout();
    const [a, b, c, d] = ids as [string, string, string, string];
    expect(vacateSeat(room, b)).toBeNull();
    expect(switchTeam(room, d, 0, 1)).toBeNull();
    expect(switchTeam(room, b, 1, 1)).toBeNull();
    expect(state.teams.map((t) => t.slots)).toEqual([[a, d], [c, b]]);
  });

  it('keeps a place in the room for whoever stands', () => {
    const { room, ids, state } = waiting(2, 4);
    vacateSeat(room, ids[1]!);
    expect(joinRoom('yeni', state.code)).toBe('ROOM_FULL');
    expect(vacateSeat(room, ids[1]!)).toBeNull(); // again: harmless
    expect(Object.keys(state.players)).toHaveLength(4);
  });

  it('seats everyone who still stands when the game starts', () => {
    const { room, ids, state } = waiting(3, 4);
    setMode(room, ids[0]!, 1); // only Serbest starts without everyone seated
    expect(state.teams.every((t) => t.slots.every((id) => id === null))).toBe(true);
    expect(startGame(room, ids[0]!)).toBeNull();
    expect(state.teams.flatMap((t) => t.slots).filter((id) => id !== null).sort()).toEqual([...ids].sort());
  });

  it('is closed during a match and in 1v1', () => {
    const { state, ids } = game(2);
    expect(vacateSeat(rooms.get(state.code)!, ids[0]!)).toBe('WRONG_PHASE');
    const duo = waiting(1, 2);
    expect(vacateSeat(duo.room, duo.ids[0]!)).toBe('WRONG_PHASE');
  });
});

it('never changes the final result, whatever happens to the seats', () => {
  const { state, ids, say, timeout } = game(3);
  const room = rooms.get(state.code)!;
  [2, 3].forEach((p) => say(p, 'kedi'));
  timeout();
  [0, 1].forEach((p) => say(p, 'su'));
  say(4, 'a');
  while (state.phase !== 'finished') timeout();
  const result = structuredClone({ standings: state.standings, rounds: state.rounds, turn: state.turn });
  expect(result.standings!.map((t) => [t.place, t.matchedTurn])).toEqual([[2, 2], [1, 1], [3, null]]);

  const unchanged = () => expect({ standings: state.standings, rounds: state.rounds, turn: state.turn }).toEqual(result);
  vacateSeat(room, ids[0]!);
  unchanged();
  switchTeam(room, ids[2]!, 0, 0);
  switchTeam(room, ids[0]!, 1, 0);
  unchanged();
  for (let i = 0; i < 5; i++) shuffleTeams(room, ids[0]!);
  unchanged();
});

it('rolls new teams on every click of the dice, and seats those who stand', () => {
  const { room, ids, state } = waiting(4, 8);
  vacateSeat(room, ids[0]!);
  vacateSeat(room, ids[5]!);
  let last = '';
  for (let i = 0; i < 30; i++) {
    expect(shuffleTeams(room, ids[0]!)).toBeNull(); // real random numbers
    const now = JSON.stringify(state.teams.map((t) => [...t.slots].sort()));
    expect(now).not.toBe(last);
    last = now;
    expect(state.teams.flatMap((t) => t.slots).sort()).toEqual([...ids].sort());
  }
});

/** A started Serbest match with `players` players. */
function serbest(players: number) {
  const { room, ids, state } = waiting(1, players);
  const { pending } = room;
  startMatch(state, pending);
  return {
    room,
    ids,
    state,
    pending,
    say: (player: number, word: string, turn?: number) => submitWord(state, pending, ids[player]!, word, turn),
    timeout: () => {
      vi.setSystemTime(state.deadline!);
      onDeadline(state, pending);
    },
  };
}

describe('Serbest (2-4 players, unanimous)', () => {
  it('holds four players, and only the host starts it', () => {
    const { room, ids, state } = waiting(1, 4);
    expect(Object.keys(state.players)).toHaveLength(4);
    expect([...state.teams[0]!.slots]).toEqual(ids);
    expect(joinRoom('p4', state.code)).toBe('ROOM_FULL');
    startWhenFull(room);
    expect(state.phase).toBe('lobby');
    expect(startGame(room, ids[1]!)).toBe('NOT_HOST');
    expect(startGame(room, ids[0]!)).toBeNull();
  });

  it.each([2, 3, 4])('matches when all %i words are the same under tr-TR rules', (n) => {
    const { state, say } = serbest(n);
    const spellings = ['IŞIK', 'ışık', ' Işık! ', 'ışIk'];
    for (let p = 0; p < n; p++) {
      expect(state.phase).toBe('playing');
      expect(say(p, spellings[p]!)).toBeNull();
    }
    expect(state.phase).toBe('finished');
    expect(state.teams[0]!.matchedTurn).toBe(1);
    expect(state.deadline).toBe(Date.now() + RETURN_MS);
  });

  it.each([2, 3, 4])('does not match if any one of %i words differs', (n) => {
    for (let odd = 0; odd < n; odd++) {
      const { state, say } = serbest(n);
      for (let p = 0; p < n; p++) say(p, p === odd ? 'armut' : 'elma');
      expect([state.phase, state.turn, state.teams[0]!.matchedTurn]).toEqual(['playing', 2, null]);
      expect(state.rounds[0]!.turns[0]!.results[0]!.matched).toBe(false);
      expect(state.deadline).toBe(Date.now() + TURN_MS);
      rooms.clear();
    }
  });

  it.each([2, 3, 4])('does not match when one of %i players never answers', (n) => {
    const { state, say, timeout } = serbest(n);
    for (let p = 1; p < n; p++) say(p, 'elma');
    expect(state.turn).toBe(1); // still waiting for the last one
    timeout();
    expect([state.phase, state.turn, state.teams[0]!.matchedTurn]).toEqual(['playing', 2, null]);
    expect(say(0, 'elma', 1)).toBe('TURN_OVER');
    expect(state.submitted).toEqual([]);
  });

  it('keeps waiting for a player who is offline', () => {
    const { state, ids, say, timeout } = serbest(3);
    state.players[ids[2]!]!.connected = false;
    say(0, 'elma');
    say(1, 'elma');
    timeout();
    expect(state.phase).toBe('playing');
    expect(state.teams[0]!.matchedTurn).toBeNull();
  });

  it('reports the turn it matched in, silent turns included', () => {
    const { state, say, timeout } = serbest(3);
    timeout();
    timeout();
    [0, 1, 2].forEach((p) => say(p, 'kedi'));
    expect(state.teams[0]!.matchedTurn).toBe(3);
  });
});

describe('what notices are built from', () => {
  it('counts started matches and dice rolls', () => {
    const { room, ids, state } = waiting(2, 3);
    expect([state.matches ?? 0, state.shuffles ?? 0]).toEqual([0, 0]);
    shuffleTeams(room, ids[0]!);
    shuffleTeams(room, ids[0]!);
    startCountdown(state, room.pending);
    expect(state.matches ?? 0).toBe(0); // still counting down
    onDeadline(state, room.pending);
    expect([state.matches, state.shuffles]).toEqual([1, 2]);
    removePlayer(room, ids[2]!);
    expect([state.matches, state.shuffles]).toEqual([1, 2]);
  });
});

describe('back to the lobby after a match', () => {
  it('shows the end of a Serbest match for 2.5 seconds, then opens the lobby with everyone seated', () => {
    const { state, pending, ids, say } = game(1);
    const seats = state.teams.map((t) => [...t.slots]);
    ids.forEach((_, p) => say(p, 'kedi'));
    expect(RETURN_MS).toBe(2500);
    expect([state.phase, state.deadline]).toEqual(['finished', Date.now() + 2500]);
    expect(say(0, 'elma')).not.toBeNull();
    wait(2500);
    onDeadline(state, pending);
    expect([state.phase, state.deadline, state.turn, state.rounds, state.standings]).toEqual(['lobby', undefined, 0, [], undefined]);
    expect(state.teams.map((t) => t.slots)).toEqual(seats);
    expect(state.teams.every((t) => t.place === null && t.matchedTurn === null)).toBe(true);
    expect(startGame(rooms.get(state.code)!, ids[0]!)).toBeNull();
  });

  it('drops the pending return when someone leaves first', () => {
    const { state, ids, say } = game(1);
    [0, 1].forEach((p) => say(p, 'kedi'));
    removePlayer(rooms.get(state.code)!, ids[1]!);
    expect([state.phase, state.deadline]).toEqual(['lobby', undefined]);
    expect(state.lastMatchSummary).toBeDefined();
  });

  it('keeps every word per round and the final ranking, whatever happens afterwards', () => {
    const { state, ids, say, skipPopup } = game(2);
    ['elma', 'armut', 'ev', 'EV'].forEach((w, p) => say(p, w));
    skipPopup();
    ['su', 'Su'].forEach((w, p) => say(p, w));
    const summary = structuredClone(state.lastMatchSummary)!;
    expect([summary.teamCount, summary.turns]).toEqual([2, 2]);
    expect(summary.teams.map((t) => [t.id, t.place, t.matchedTurn, t.players.map((p) => p?.nickname)])).toEqual([
      [1, 1, 1, ['p2', 'p3']],
      [0, 2, 2, ['p0', 'p1']],
    ]);
    expect(summary.rounds.map((r) => r.results.map((x) => [x.teamId, x.words, x.matched]))).toEqual([
      [[0, ['elma', 'armut'], false], [1, ['ev', 'EV'], true]],
      [[0, ['su', 'Su'], true]],
    ]);
    const room = rooms.get(state.code)!;
    returnToLobby(room, ids[0]!);
    shuffleTeams(room, ids[0]!);
    removePlayer(room, ids[3]!);
    setMode(room, ids[0]!, 3);
    expect(state.lastMatchSummary).toEqual(summary);
  });

  it('records a match nobody won, and the winning round in Serbest', () => {
    const lost = game(2);
    lost.say(0, 'elma');
    while (lost.state.phase !== 'finished') lost.timeout();
    expect(lost.state.lastMatchSummary!.teams.every((t) => t.matchedTurn === null)).toBe(true);
    expect(lost.state.lastMatchSummary!.rounds).toHaveLength(1);

    const free = serbest(3);
    [0, 1, 2].forEach((p) => free.say(p, `x${p}`));
    [0, 1, 2].forEach((p) => free.say(p, 'kedi'));
    expect(free.state.lastMatchSummary).toMatchObject({ teamCount: 1, turns: 2, teams: [{ matchedTurn: 2, players: [{ nickname: 'p0' }, { nickname: 'p1' }, { nickname: 'p2' }, null] }] });
  });
});

describe('changing the mode in the lobby', () => {
  const standing = (state: Room['state']) => state.teams.every((t) => t.slots.every((id) => id === null));

  it('puts everyone on the bench, from where they sit down or are dealt out', () => {
    const { room, ids, state } = waiting(2, 3);
    expect(setMode(room, ids[0]!, 4)).toBeNull();
    expect([state.teamCount, state.teams.length, state.phase]).toEqual([4, 4, 'lobby']);
    expect(standing(state)).toBe(true);
    expect(Object.keys(state.players)).toEqual(ids);
    expect(switchTeam(room, ids[1]!, 3, 0)).toBeNull();
    expect(shuffleTeams(room, ids[0]!)).toBeNull();
    expect(state.teams.flatMap((t) => t.slots).filter((id) => id !== null).sort()).toEqual([...ids].sort());
  });

  it('works to and from Serbest, dice included', () => {
    const { room, ids, state } = waiting(2, 4);
    expect(setMode(room, ids[0]!, 1)).toBeNull();
    expect(state.teams.map((t) => t.slots)).toEqual([[null, null, null, null]]);
    expect(switchTeam(room, ids[3]!, 0, 2)).toBeNull();
    expect(shuffleTeams(room, ids[0]!)).toBeNull();
    expect([...state.teams[0]!.slots].sort()).toEqual([...ids].sort());
    expect(setMode(room, ids[0]!, 3)).toBeNull();
    expect(state.teams.map((t) => t.slots.length)).toEqual([2, 2, 2]);
    expect(startGame(room, ids[0]!)).toBe('SEATS_EMPTY');
    expect(shuffleTeams(room, ids[0]!)).toBeNull();
    expect(standing(state)).toBe(false);
  });

  it.each([
    [4, 8, 3], [4, 8, 1], [4, 7, 3], [3, 5, 2], [3, 6, 1],
  ] as const)('refuses a mode too small for the room (%i teams, %i players, to %i)', (from, players, to) => {
    const { room, ids, state } = waiting(from, players);
    const before = structuredClone(state);
    expect(setMode(room, ids[0]!, to)).toBe('MODE_TOO_SMALL');
    expect(state).toEqual(before);
  });

  it('allows a mode that fits exactly', () => {
    const { room, ids, state } = waiting(4, 6);
    expect(setMode(room, ids[0]!, 3)).toBeNull();
    expect(state.teamCount).toBe(3);
  });

  it('is for the host, in the lobby, with a real mode; choosing the same one changes nothing', () => {
    const { room, ids, state } = waiting(2, 2);
    expect(setMode(room, ids[1]!, 3)).toBe('NOT_HOST');
    for (const bad of [0, 5, '3', null, 2.5]) expect(setMode(room, ids[0]!, bad)).toBe('INVALID_INPUT');
    expect(setMode(room, ids[0]!, 2)).toBeNull();
    expect(state.teams[0]!.slots).toEqual(ids);
    startCountdown(state, room.pending);
    expect(setMode(room, ids[0]!, 3)).toBe('WRONG_PHASE');
  });
});

describe('team results stay until each player moves on', () => {
  const over = () => {
    const g = game(2);
    [0, 1, 2, 3].forEach((p) => g.say(p, 'kedi'));
    return { ...g, room: rooms.get(g.state.code)! };
  };

  it('has no timer, however long it takes', () => {
    const { state, ids } = over();
    expect([state.phase, state.deadline, state.viewing]).toEqual(['finished', undefined, ids]);
    wait(60 * 60_000);
    expect([state.phase, state.viewing]).toEqual(['finished', ids]);
  });

  it('"Devam et" moves only that player, and keeps seats and summary', () => {
    const { state, ids, room } = over();
    const summary = structuredClone(state.lastMatchSummary);
    const seats = state.teams.map((t) => [...t.slots]);
    expect(returnToLobby(room, ids[1]!)).toBeNull();
    expect([state.phase, state.viewing]).toEqual(['lobby', [ids[0], ids[2], ids[3]]]);
    expect(state.teams.map((t) => t.slots)).toEqual(seats);
    expect(state.lastMatchSummary).toEqual(summary);
    expect(returnToLobby(room, ids[1]!)).toBe('WRONG_PHASE'); // already there
  });

  it('"Odadan ayrıl" removes that player and leaves the others on the result', () => {
    const { state, ids, room } = over();
    removePlayer(room, ids[0]!);
    expect(state.viewing).toEqual(ids.slice(1));
    expect(state.hostId).toBe(ids[1]);
    expect(state.lastMatchSummary!.teams[0]!.players.map((p) => p?.nickname)).toEqual(['p0', 'p1']);
  });

  it('holds the next match back until nobody is reading the result', () => {
    const { state, ids, room } = over();
    returnToLobby(room, ids[0]!);
    expect(startGame(room, ids[0]!)).toBe('PLAYERS_VIEWING');
    startWhenFull(room);
    expect(state.phase).toBe('lobby');
    returnToLobby(room, ids[1]!);
    returnToLobby(room, ids[2]!);
    expect(kickPlayer(room, ids[0]!, ids[3]!)).toBeNull(); // the way out if someone is away
    expect(startGame(room, ids[0]!)).toBe('SEATS_EMPTY');
    late(room, 'yeni');
    expect(startGame(room, ids[0]!)).toBeNull();
    expect(state.viewing).toBeUndefined();
  });

  it('is not used in Serbest', () => {
    const { state, say } = game(1);
    [0, 1].forEach((p) => say(p, 'kedi'));
    expect(state.viewing).toBeUndefined();
  });
});

describe('kicking a player', () => {
  it('frees the seat, or the bench, and ends the session', () => {
    const { room, ids, state } = waiting(2, 4);
    vacateSeat(room, ids[2]!);
    for (const id of [ids[1]!, ids[2]!]) {
      expect(kickPlayer(room, ids[0]!, id)).toBeNull();
      expect(state.players[id]).toBeUndefined();
      expect(state.teams.some((t) => t.slots.includes(id))).toBe(false);
      expect(room.tokens.has(id)).toBe(false);
      expect(state.kicked).toBe(id);
    }
    expect(state.hostId).toBe(ids[0]);
    expect(typeof joinRoom('yeni', state.code)).toBe('object');
  });

  it('is refused to guests, for oneself and for strangers', () => {
    const { room, ids, state } = waiting(2, 3);
    const before = structuredClone(state);
    expect(kickPlayer(room, ids[1]!, ids[2]!)).toBe('NOT_HOST');
    expect(kickPlayer(room, ids[1]!, ids[0]!)).toBe('NOT_HOST');
    for (const bad of [ids[0], 'nobody', 'toString', null, 7]) expect(kickPlayer(room, ids[0]!, bad)).toBe('INVALID_INPUT');
    expect(state).toEqual(before);
  });

  it('follows the host role when it moves', () => {
    const { room, ids } = waiting(2, 3);
    removePlayer(room, ids[0]!);
    expect(kickPlayer(room, ids[0]!, ids[2]!)).toBe('NOT_HOST');
    expect(kickPlayer(room, ids[1]!, ids[2]!)).toBeNull();
  });

  it('works between matches only, and leaves the others on the result', () => {
    const { state, ids, say } = game(2);
    const room = rooms.get(state.code)!;
    expect(kickPlayer(room, ids[0]!, ids[3]!)).toBe('WRONG_PHASE');
    [0, 1, 2, 3].forEach((p) => say(p, 'kedi'));
    expect(kickPlayer(room, ids[0]!, ids[3]!)).toBeNull();
    expect(state.viewing).toEqual(ids.slice(0, 3));
  });
});

const late = (room: Room, name = 'geç') => (joinRoom(name, room.state.code) as Session).playerId;
const isSeated = (state: Room['state'], id: string) => state.teams.some((t) => t.slots.includes(id));

describe('joining during a match', () => {
  it.each([1, 2] as const)('lets a newcomer in as a spectator, seats full or not, and leaves the match alone (mode %i)', (teamCount) => {
    const { state, pending, ids, say } = game(teamCount);
    const room = rooms.get(state.code)!;
    say(0, 'elma');
    const before = structuredClone({ ...state, players: null });
    const id = late(room);
    expect({ ...state, players: null }).toEqual(before);
    expect(state.players[id]).toMatchObject({ nickname: 'geç', connected: true });
    expect(isSeated(state, id)).toBe(false);
    expect([...pending.keys()]).toEqual([ids[0]]);
  });

  it('works in the countdown and between turns too', () => {
    const { state, pending, timeout, runOut } = game(2);
    const room = rooms.get(state.code)!;
    runOut();
    expect(state.phase).toBe('transition');
    expect(isSeated(state, late(room, 'x'))).toBe(false);
    timeout();
    startCountdown(state, pending);
    expect(isSeated(state, late(room, 'y'))).toBe(false);
    expect(state.phase).toBe('countdown');
  });

  it('keeps nicknames unique and has an upper limit', () => {
    const { state } = game(1);
    const room = rooms.get(state.code)!;
    expect(joinRoom('P0', state.code)).toBe('NICKNAME_TAKEN');
    for (let i = 2; i < MAX_PLAYERS; i++) late(room, `s${i}`);
    expect(joinRoom('fazla', state.code)).toBe('ROOM_FULL');
  });

  it('gives spectators nothing to do but watch', () => {
    const { state, pending, say } = game(2);
    const room = rooms.get(state.code)!;
    const id = late(room);
    expect(submitWord(state, pending, id, 'elma')).toBe('WRONG_PHASE');
    expect(addChat(room, id, 'selam')).toBe('WRONG_PHASE');
    expect(switchTeam(room, id, 0, 0)).toBe('WRONG_PHASE');
    expect(joinMatch(room, id)).toBe('WRONG_PHASE'); // Serbest only
    expect(setTyping(state, id, true)).toBe(false);
    [2, 3].forEach((p) => say(p, 'kedi'));
    expect(viewFor(state, id).current).toHaveLength(1); // sees what finished teams see
    expect(pending.size).toBe(2);
  });

  it('does not end or change the match when a spectator leaves', () => {
    for (const mode of [1, 2] as const) {
      const { state, say } = game(mode);
      const room = rooms.get(state.code)!;
      const id = late(room);
      say(0, 'elma');
      const deadline = state.deadline;
      removePlayer(room, id);
      expect([state.phase, state.deadline, state.submitted.length]).toEqual(['playing', deadline, 1]);
    }
  });

  it('opens the lobby for someone who arrives while a team result is up', () => {
    const { state, ids } = waiting(2, 3);
    startMatch(state, rooms.get(state.code)!.pending);
    [0, 1].forEach((p) => submitWord(state, rooms.get(state.code)!.pending, ids[p]!, 'kedi'));
    expect(state.phase).toBe('finished');
    const id = late(rooms.get(state.code)!);
    expect([state.phase, state.viewing]).toEqual(['lobby', ids]);
    expect(isSeated(state, id)).toBe(true);
    expect(joinRoom('beşinci', state.code)).toBe('ROOM_FULL');
  });

  it('copes with more players than seats in the lobby afterwards', () => {
    const { room, ids, state, say, timeout } = serbest(4);
    const extra = late(room);
    [0, 1, 2, 3].forEach((p) => say(p, 'kedi'));
    timeout();
    expect([state.phase, isSeated(state, extra)]).toEqual(['lobby', false]);
    expect(shuffleTeams(room, ids[0]!)).toBeNull();
    expect(state.teams[0]!.slots.filter(Boolean)).toHaveLength(4);
    expect(new Set(state.teams[0]!.slots).size).toBe(4);
    expect(startGame(room, ids[0]!)).toBeNull();
    expect(state.teams[0]!.slots).toHaveLength(4);
    expect(Object.keys(state.players)).toHaveLength(5);
  });
});

describe('leaving a running Serbest match', () => {
  it('lets the others play on and win without the one who left', () => {
    const { room, ids, state, say } = serbest(3);
    say(0, 'kedi');
    const deadline = state.deadline;
    removePlayer(room, ids[2]!);
    expect([state.phase, state.turn, state.deadline, state.submitted]).toEqual(['playing', 1, deadline, [ids[0]]]);
    say(1, 'KEDİ');
    expect([state.phase, state.teams[0]!.matchedTurn]).toEqual(['finished', 1]);
  });

  it('closes the turn at once if everyone else had answered', () => {
    const { room, ids, state, say } = serbest(3);
    say(0, 'elma');
    say(1, 'armut');
    removePlayer(room, ids[2]!);
    expect([state.phase, state.turn, state.submitted]).toEqual(['playing', 2, []]);
  });

  it('forgets the word the leaver had sent this turn', () => {
    const { room, ids, state, say } = serbest(3);
    say(2, 'armut');
    removePlayer(room, ids[2]!);
    [0, 1].forEach((p) => say(p, 'kedi'));
    expect(state.phase).toBe('finished');
  });

  it('keeps counting down, and hands the host role on', () => {
    const { room, ids, state } = waiting(1, 3);
    startGame(room, ids[0]!);
    removePlayer(room, ids[0]!);
    expect([state.phase, state.hostId]).toEqual(['countdown', ids[1]]);
  });

  it('ends once a single player is left', () => {
    const { room, ids, state } = serbest(3);
    removePlayer(room, ids[2]!);
    removePlayer(room, ids[1]!);
    expect([state.phase, state.deadline]).toEqual(['lobby', undefined]);
  });

  it('still ends a team match', () => {
    const { state, ids } = game(2);
    removePlayer(rooms.get(state.code)!, ids[3]!);
    expect(state.phase).toBe('lobby');
  });

  it('drops players who stay offline from Serbest and from the spectators, but not from a team match', () => {
    const free = serbest(3);
    expect(mayRemoveOffline(free.state, free.ids[2]!)).toBe(true);
    const team = game(2);
    expect(mayRemoveOffline(team.state, team.ids[2]!)).toBe(false);
    expect(mayRemoveOffline(team.state, late(rooms.get(team.state.code)!))).toBe(true);
  });
});

describe('spectators joining a Serbest match', () => {
  it('takes them in with the next turn, not in the middle of this one', () => {
    const { room, state, pending, say, timeout } = serbest(2);
    const id = late(room);
    expect(joinMatch(room, id)).toBeNull();
    expect(joinMatch(room, id)).toBeNull(); // twice: harmless
    expect([state.joining, isSeated(state, id)]).toEqual([[id], false]);
    expect(submitWord(state, pending, id, 'kedi')).toBe('WRONG_PHASE');
    timeout();
    expect([state.joining, isSeated(state, id), state.turn]).toEqual([undefined, true, 2]);
    [0, 1].forEach((p) => say(p, 'kedi'));
    expect(state.phase).toBe('playing'); // the newcomer counts now
    submitWord(state, pending, id, 'Kedi');
    expect(state.phase).toBe('finished');
  });

  it('never exceeds four, counting those who are waiting', () => {
    const { room, state, timeout } = serbest(3);
    const [a, b] = [late(room, 'a'), late(room, 'b')];
    expect(joinMatch(room, a)).toBeNull();
    expect(joinMatch(room, b)).toBe('MATCH_FULL');
    timeout();
    expect(joinMatch(room, b)).toBe('MATCH_FULL');
    expect(state.teams[0]!.slots.filter(Boolean)).toHaveLength(4);
  });

  it('is for spectators of a running match only', () => {
    const { room, ids, state } = serbest(2);
    expect(joinMatch(room, ids[0]!)).toBe('WRONG_PHASE');
    const id = late(room);
    removePlayer(room, ids[1]!);
    expect(state.phase).toBe('lobby');
    expect(joinMatch(room, id)).toBe('WRONG_PHASE');
  });

  it('skips someone who went offline or left while waiting', () => {
    const { room, state, timeout } = serbest(2);
    const [a, b] = [late(room, 'a'), late(room, 'b')];
    joinMatch(room, a);
    joinMatch(room, b);
    state.players[a]!.connected = false;
    removePlayer(room, b);
    timeout();
    expect([isSeated(state, a), state.phase, state.joining]).toEqual([false, 'playing', undefined]);
  });

  it('plays on when the last opponent leaves but someone is about to join', () => {
    const { room, ids, state, timeout } = serbest(2);
    const id = late(room);
    joinMatch(room, id);
    removePlayer(room, ids[1]!);
    expect(state.phase).toBe('playing');
    timeout();
    expect(state.teams[0]!.slots.filter(Boolean)).toEqual([ids[0], id]);
  });

  it("never files a newcomer's words under someone who left", () => {
    const { room, ids, state, pending, say, timeout } = serbest(4);
    [0, 1, 2, 3].forEach((p) => say(p, `x${p}`));
    removePlayer(room, ids[1]!);
    const id = late(room);
    joinMatch(room, id);
    timeout();
    for (const p of [ids[0]!, ids[2]!, ids[3]!, id]) submitWord(state, pending, p, 'kedi');
    expect(state.phase).toBe('finished');
    const { teams, rounds } = state.lastMatchSummary!;
    expect(teams[0]!.players.map((p) => p?.nickname)).toEqual(['p0', 'p1', 'p2', 'p3', 'geç']);
    expect(rounds.map((r) => r.results[0]!.words)).toEqual([['x0', 'x1', 'x2', 'x3'], ['kedi', null, 'kedi', 'kedi', 'kedi']]);
    timeout();
    expect([state.phase, state.teams[0]!.slots]).toEqual(['lobby', [ids[0], ids[2], ids[3], id]]);
  });
});

describe('full teams to start', () => {
  it.each([2, 3, 4] as const)('needs every seat of %i teams taken', (teams) => {
    const { room, ids, state } = waiting(teams, teams * 2);
    for (const id of ids.slice(1)) {
      vacateSeat(room, id); // standing players do not count as seated
      expect(startGame(room, ids[0]!)).toBe('SEATS_EMPTY');
      expect(state.phase).toBe('lobby');
      const team = state.teams.find((t) => t.slots.includes(null))!;
      switchTeam(room, id, team.id, team.slots.indexOf(null));
    }
    expect(startGame(room, ids[0]!)).toBeNull();
  });

  it('does not apply to Serbest', () => {
    const { room, ids } = waiting(1, 2);
    expect(startGame(room, ids[0]!)).toBeNull();
  });
});

describe('returning to the lobby during a match', () => {
  it('takes a Serbest player out while the others play on', () => {
    const { room, ids, state, say } = serbest(3);
    say(2, 'armut');
    say(0, 'kedi');
    expect(leaveMatch(room, ids[2]!)).toBeNull();
    expect([state.phase, state.away, isSeated(state, ids[2]!), state.submitted]).toEqual(['playing', [ids[2]], false, [ids[0]]]);
    expect(state.players[ids[2]!]).toBeDefined();
    expect(submitWord(state, room.pending, ids[2]!, 'kedi')).toBe('WRONG_PHASE');
    expect(addChat(room, ids[2]!, 'selam')).toBe('WRONG_PHASE');
    say(1, 'kedi');
    expect(state.phase).toBe('finished');
    expect(state.lastMatchSummary!.teams[0]!.players.map((p) => p?.nickname)).toEqual(['p0', 'p1', 'p2', undefined]);
  });

  it('ends a Serbest match with one player left, and clears everything about it', () => {
    const { room, ids, state } = serbest(2);
    leaveMatch(room, ids[1]!);
    expect([state.phase, state.deadline, state.away, Object.keys(state.players).length]).toEqual(['lobby', undefined, undefined, 2]);
  });

  it('lets the other teams go on, and never waits for or ranks the broken team', () => {
    const { state, ids, say, timeout } = game(3);
    const room = rooms.get(state.code)!;
    say(0, 'elma');
    expect(leaveMatch(room, ids[1]!)).toBeNull();
    expect([state.phase, isSeated(state, ids[1]!)]).toEqual(['playing', false]);
    [2, 3].forEach((p) => say(p, 'kedi'));
    timeout();
    [4, 5].forEach((p) => say(p, 'kedi'));
    // The one who went to the lobby is not called back to the result; the others are.
    expect(state.viewing).toEqual(ids.filter((id) => id !== ids[1]));
    expect([state.phase, state.away]).toEqual(['lobby', undefined]);
    const { teams } = state.lastMatchSummary!;
    expect(teams.map((t) => [t.id, t.place])).toEqual([[1, 1], [2, 2], [0, null]]);
    expect(teams[2]!.players.map((p) => p?.nickname)).toEqual(['p0', 'p1']); // still on record
  });

  it('ends a match in which no two teams can compete any more', () => {
    const { state, ids } = game(2);
    leaveMatch(rooms.get(state.code)!, ids[3]!);
    expect([state.phase, state.deadline, state.viewing]).toEqual(['lobby', undefined, undefined]);
    expect(Object.keys(state.players)).toHaveLength(4);
  });

  it('finishes with a result if a team had already matched, between turns as well', () => {
    const during = game(2);
    [0, 1].forEach((p) => during.say(p, 'kedi'));
    leaveMatch(rooms.get(during.state.code)!, during.ids[3]!);
    expect(during.state.lastMatchSummary!.teams.map((t) => [t.id, t.place])).toEqual([[0, 1], [1, null]]);
    expect(during.state.viewing).toEqual(during.ids.slice(0, 3));

    const between = game(2);
    [0, 1].forEach((p) => between.say(p, 'kedi'));
    between.runOut();
    expect(between.state.phase).toBe('transition');
    leaveMatch(rooms.get(between.state.code)!, between.ids[3]!);
    between.runOut();
    expect(between.state.viewing).toEqual(between.ids.slice(0, 3));
    expect(between.state.phase).toBe('lobby');
  });

  it('keeps the place of a player whose team has finished', () => {
    const { state, ids, say } = game(3);
    [0, 1].forEach((p) => say(p, 'kedi'));
    leaveMatch(rooms.get(state.code)!, ids[0]!);
    expect([state.phase, isSeated(state, ids[0]!), state.teams[0]!.place, state.away]).toEqual(['playing', true, 1, [ids[0]]]);
  });

  it('works for spectators, who may come back to watch or join', () => {
    const { room, ids, state, timeout } = serbest(2);
    const id = late(room);
    joinMatch(room, id);
    expect(leaveMatch(room, id)).toBeNull();
    expect(leaveMatch(room, id)).toBeNull(); // twice: harmless
    expect([state.joining, state.away]).toEqual([[], [id]]);
    timeout();
    expect(isSeated(state, id)).toBe(false);
    expect(watchMatch(room, id)).toBeNull();
    expect(state.away).toEqual([]);
    expect(watchMatch(room, ids[0]!)).toBe('WRONG_PHASE');
  });

  it('gives a player who comes back their old column', () => {
    const { room, ids, state, timeout } = serbest(3);
    leaveMatch(room, ids[1]!);
    watchMatch(room, ids[1]!);
    joinMatch(room, ids[1]!);
    timeout();
    expect(state.teams[0]!.slots).toEqual([ids[0], ids[1], ids[2], null]);
    expect(state.roster!.filter(Boolean)).toHaveLength(3);
  });

  it('is for a running match, and forgotten when the player leaves the room', () => {
    const { room, ids, state } = waiting(1, 3);
    expect(leaveMatch(room, ids[0]!)).toBe('WRONG_PHASE');
    startCountdown(state, room.pending);
    expect(leaveMatch(room, ids[0]!)).toBe('WRONG_PHASE');
    onDeadline(state, room.pending);
    leaveMatch(room, ids[2]!);
    removePlayer(room, ids[2]!);
    expect([state.phase, state.away]).toEqual(['playing', []]);
  });
});

describe('what players may type', () => {
  it('limits the raw word too, not only what is left without punctuation', () => {
    const { say, state } = game(1);
    expect(say(0, 'kedi' + '!'.repeat(3000))).toBe('INVALID_INPUT');
    expect(state.submitted).toEqual([]);
    expect(say(0, '  "kedi"!..  ')).toBeNull();
  });

  it.each(['\u200b', '\u2800', '\u3164', ' \u200b\u2060 ', '\u202e'])('refuses the blank-looking nickname %j', (name) => {
    expect(createRoom(name, 1)).toBe('INVALID_NICKNAME');
  });

  it('drops invisible characters from nicknames, so nobody can pose as someone else', () => {
    const host = createRoom('Se\u200blin', 1) as Session;
    expect(rooms.get(host.code)!.state.players[host.playerId]!.nickname).toBe('Selin');
    for (const name of ['Selin\u200b', 'SELİN', 'Se\u00adlin', '\uff33elin']) expect(joinRoom(name, host.code)).toBe('NICKNAME_TAKEN');
    expect(typeof joinRoom('Şükrü 🎲', host.code)).toBe('object');
  });

  it('says what is wrong with a room code or a nickname', () => {
    expect(joinRoom('Selin', 'ABCD0')).toBe('INVALID_CODE');
    expect(joinRoom('', 'ABCDE')).toBe('INVALID_NICKNAME');
    expect(joinRoom('Selin', 'ABCDE')).toBe('ROOM_NOT_FOUND');
  });
});

describe('passing on the host role', () => {
  it('prefers a connected player when the host leaves', () => {
    const { room, ids, state } = waiting(2, 3);
    state.players[ids[1]!]!.connected = false;
    removePlayer(room, ids[0]!);
    expect(state.hostId).toBe(ids[2]);
  });

  it('goes to someone who is connected and in the lobby, or stays', () => {
    const { room, ids, state } = waiting(2, 3);
    state.viewing = [ids[0]!, ids[1]!];
    passHost(room);
    expect(state.hostId).toBe(ids[2]);
    for (const p of Object.values(state.players)) p.connected = p.id === ids[2];
    passHost(room);
    expect(state.hostId).toBe(ids[2]);
  });
});

it('sends only the newest turns of an endless Serbest match, and keeps all for the rules and the summary', () => {
  const { state, ids, say, runOut } = game(1);
  for (let i = 0; i < 60; i++) {
    say(0, `w${i}`);
    runOut();
  }
  const seen = viewFor(state, ids[0]!).rounds[0]!.turns;
  expect([seen.length, seen.at(-1)!.number]).toEqual([MAX_SENT_TURNS, 60]);
  expect(say(1, 'w0')).toBe('WORD_ALREADY_USED');
  say(0, 'son');
  say(1, 'son');
  expect(state.lastMatchSummary!.rounds).toHaveLength(61);
});
