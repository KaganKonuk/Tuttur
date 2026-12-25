import type { PlayerId, RoomState, SlotIndex, Team } from '../types/game';
import { Avatar } from './Avatar';
import { PlayerName } from './PlayerName';
import { playersOf } from './RaceScreen';

interface Bubble {
  text: string;
  tone: 'match' | 'word' | 'idle';
}

function bubbleFor(room: RoomState, team: Team, slot: SlotIndex): Bubble {
  const player = playersOf(room, team)[slot];
  if (!player) return { text: '', tone: 'idle' }; // the seat label already says it is empty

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

/** Opacity of the last rounds' words, newest first. */
const FADE = [0.9, 0.62, 0.36];

/** What this seat wrote in the last rounds before the current one, newest first. The matched word is in the bubble already. */
function pastWords(room: RoomState, team: Team, slot: SlotIndex) {
  return room.rounds
    .flatMap((r) => r.turns)
    .flatMap(({ number, results }) => {
      const result = results.find((r) => r.teamId === team.id);
      return result && !result.matched && number < room.turn ? [{ number, word: result.words[slot] ?? '—' }] : [];
    })
    .slice(-FADE.length)
    .reverse();
}

const TONES = {
  match: { box: 'border-success bg-success-soft font-extrabold text-success-text', tail: 'border-success bg-success-soft' },
  word: { box: 'border-idle bg-card font-extrabold', tail: 'border-idle bg-card' },
  idle: { box: 'border-line bg-rail text-muted', tail: 'border-line bg-rail' },
};

/** Sizes follow the row's own width (container queries), because the panels beside it vary. */
export function TeamRow({ room, team, playerId }: { room: RoomState; team: Team; playerId: PlayerId }) {
  const players = playersOf(room, team);
  const done = team.place !== null;
  const mine = team.slots.includes(playerId);

  const side = (slot: SlotIndex) => {
    const bubble = bubbleFor(room, team, slot);
    const left = slot === 0;
    const tone = TONES[bubble.tone];
    const past = players[slot] ? pastWords(room, team, slot) : [];
    return (
      <div className={`flex min-w-0 flex-1 items-start gap-2.5 @xl:gap-3 ${left ? '' : 'flex-row-reverse'}`}>
        <div className="w-14 shrink-0 @xl:w-20">
          <div className="flex justify-center"><Avatar avatar={players[slot]?.avatar} dimmed={!players[slot]?.connected} active={players[slot]?.id === playerId} size="size-14 @xl:size-20" /></div>
          {/* One label per seat: under the avatar on small screens, beside the card on large ones. */}
          <p
            className={`mt-1 text-center text-xs font-bold @2xl:absolute @2xl:top-1/2 @2xl:mt-0 @2xl:w-28 @2xl:-translate-y-1/2 @2xl:text-base ${left ? '@2xl:right-full @2xl:mr-3 @2xl:text-right' : '@2xl:left-full @2xl:ml-3 @2xl:text-left'} ${players[slot] ? '' : 'leading-tight text-muted'}`}
          >
            {players[slot]
              ? <PlayerName name={players[slot].nickname} isMe={players[slot].id === playerId} className={`flex-col items-center gap-x-1 @2xl:flex-row ${left ? '@2xl:justify-end' : ''}`} />
              : 'Boş koltuk'}
          </p>
        </div>
        <div className={`relative mt-1 min-w-0 min-h-9 min-w-12 rounded-xl border-2 px-1.5 py-1.5 shadow-sm @xl:px-4 @2xl:px-2 @4xl:px-4 ${tone.box}`}>
          <span
            className={`absolute top-5 size-3 rotate-45 ${left ? '-left-[7px] border-b-2 border-l-2' : '-right-[7px] border-t-2 border-r-2'} ${tone.tail}`}
            aria-hidden="true"
          />
          <p className={`wrap-anywhere ${bubble.tone === 'idle' ? 'text-xs leading-5 @xl:text-base @2xl:text-sm @4xl:text-base' : '@xl:text-xl'}`}>{bubble.text}</p>
          {past.length > 0 && (
            <ol aria-label="Önceki turlar" className="mt-1 border-t border-current/20 pt-1 text-xs leading-5 font-semibold text-fg @xl:text-sm">
              {past.map(({ number, word }, i) => (
                <li key={number} style={{ opacity: FADE[i] }} className="flex gap-1"><span className="shrink-0 tabular-nums">{number}.</span> <span className="min-w-0 wrap-anywhere">{word}</span></li>
              ))}
            </ol>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label={`Takım ${team.id + 1}`}
      className={`@container shrink-0 ${mine ? 'order-first' : ''}`}
    >
      <div className={`race-card relative px-3 @2xl:mx-31 pt-3 pb-9 ${done ? 'border-success/60' : mine ? 'border-accent' : ''}`}>
        <div className="flex justify-between gap-2 @xl:gap-6 @2xl:gap-2 @4xl:gap-6">
          {side(0)}
          {side(1)}
        </div>
        <p className={`absolute bottom-0 left-1/2 -translate-x-1/2 rounded-t-lg border-2 border-b-0 px-3 py-0.5 text-sm font-bold whitespace-nowrap ${done ? 'border-success/60 bg-success-soft' : 'border-line bg-rail'}`}>
          Takım {team.id + 1}{done && ' · Eşleşti! 🎉'}
        </p>
      </div>
    </section>
  );
}
