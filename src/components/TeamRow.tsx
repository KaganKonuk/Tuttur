import type { PlayerId, RoomState, SlotIndex, Team } from '../types/game';
import { Avatar } from './Avatar';
import { playersOf } from './RaceScreen';

interface Bubble {
  text: string;
  tone: 'match' | 'word' | 'idle';
}

function bubbleFor(room: RoomState, team: Team, slot: SlotIndex): Bubble {
  const player = playersOf(room, team)[slot];
  if (!player) return { text: 'Boş koltuk', tone: 'idle' };

  // The server only sends words this viewer may see.
  const now = room.current.find((r) => r.teamId === team.id);
  if (team.place !== null) {
    const past = room.rounds.flatMap((r) => r.turns.flatMap((t) => t.results));
    const match = [...past, ...room.current].find((r) => r.teamId === team.id && r.matched);
    return { text: match?.words[slot] ?? 'Eşleşti!', tone: 'match' };
  }
  if (!player.connected) return { text: 'Bağlantı yok...', tone: 'idle' };
  const word = now?.words[slot];
  if (word) return { text: word, tone: 'word' };
  if (room.submitted.includes(player.id)) return { text: 'Hazır ✓', tone: 'word' };

  return { text: room.typing.includes(player.id) ? 'Yazıyor... ✏️' : 'Düşünüyor...', tone: 'idle' };
}

const TONES = {
  match: { box: 'border-green-600 bg-green-100 font-extrabold text-green-800', tail: 'border-green-600 bg-green-100' },
  word: { box: 'border-[#c58a68] bg-white font-extrabold', tail: 'border-[#c58a68] bg-white' },
  idle: { box: 'border-orange-200 bg-[#fff3e4] text-stone-700', tail: 'border-orange-200 bg-[#fff3e4]' },
};

export function TeamRow({ room, team, playerId }: { room: RoomState; team: Team; playerId: PlayerId }) {
  const players = playersOf(room, team);
  const done = team.place !== null;
  const mine = team.slots.includes(playerId);

  const nameOf = (slot: SlotIndex) => {
    const player = players[slot];
    return player ? `${player.nickname}${player.id === playerId ? ' (sen)' : ''}` : 'Boş koltuk';
  };

  const side = (slot: SlotIndex) => {
    const bubble = bubbleFor(room, team, slot);
    const left = slot === 0;
    const tone = TONES[bubble.tone];
    return (
      <div className={`flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3 ${left ? '' : 'flex-row-reverse'}`}>
        <div className="w-14 shrink-0 sm:w-20">
          <div className="flex justify-center"><Avatar avatar={players[slot]?.avatar} dimmed={!players[slot]?.connected} /></div>
          <p className="mt-1 truncate text-center text-xs font-bold lg:hidden">{nameOf(slot)}</p>
        </div>
        <div className={`relative mt-1 min-w-0 rounded-xl border-2 px-1.5 py-1.5 shadow-sm sm:px-4 ${tone.box}`}>
          <span
            className={`absolute top-5 size-3 rotate-45 ${left ? '-left-[7px] border-b-2 border-l-2' : '-right-[7px] border-t-2 border-r-2'} ${tone.tail}`}
            aria-hidden="true"
          />
          <p className={`wrap-anywhere ${bubble.tone === 'idle' ? 'text-xs leading-5 sm:text-base' : 'sm:text-xl'}`}>{bubble.text}</p>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label={`Takım ${team.id + 1}`}
      className={`grid grid-cols-[minmax(0,1fr)] items-center gap-3 lg:grid-cols-[7rem_1fr_7rem] ${mine ? 'max-lg:order-first' : ''}`}
    >
      <p className="hidden truncate text-right font-bold lg:block">{nameOf(0)}</p>
      <div className={`race-card relative px-3 pt-3 pb-9 ${done ? 'border-green-600/60 bg-green-50' : mine ? 'border-orange-500' : ''}`}>
        <div className="flex justify-between gap-2 sm:gap-6">
          {side(0)}
          {side(1)}
        </div>
        <p className={`absolute bottom-0 left-1/2 -translate-x-1/2 rounded-t-lg border-2 border-b-0 px-3 py-0.5 text-sm font-bold whitespace-nowrap ${done ? 'border-green-600/60 bg-amber-200' : 'border-orange-200 bg-orange-100'}`}>
          Takım {team.id + 1}{done && ' · Eşleşti! 🎉'}
        </p>
      </div>
      <p className="hidden truncate font-bold lg:block">{nameOf(1)}</p>
    </section>
  );
}
