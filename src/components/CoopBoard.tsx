import { useEffect, useRef } from 'react';
import type { PlayerId, RoomState } from '../types/game';
import { Avatar } from './Avatar';
import { PlayerName } from './PlayerName';

type Mood = 'waiting' | 'thinking' | 'offline' | 'matched' | 'empty';

const LABELS: Record<Mood, string> = { waiting: 'bekliyor', thinking: 'düşünüyor', offline: 'çevrimdışı', matched: 'eşleşti!', empty: 'boş' };

/** Serbest view: each player's avatar and speech bubble, and the word table. */
export function CoopBoard({ room, playerId }: { room: RoomState; playerId: PlayerId }) {
  const slots = room.teams[0]?.slots ?? [null, null];
  const turns = room.rounds.flatMap((r) => r.turns);
  const last = turns.at(-1)?.results[0];
  // Seats of the players in the room; a lone player also gets one empty place, to show who is missing.
  const seats = slots.flatMap((id, i) => (id ? [i] : []));
  for (let i = 0; seats.length < 2 && i < slots.length; i++) if (!slots[i]) seats.push(i);
  seats.sort((a, b) => a - b);
  const nameOf = (i: number) => room.players[slots[i] ?? '']?.nickname ?? 'Boş koltuk';
  // The table also keeps those who have left, so every word stays under its writer.
  const { roster } = room;
  const columns = roster ? roster.flatMap((p, i) => (p ? [{ seat: i, name: p.nickname, gone: slots[i] !== p.id }] : [])) : seats.map((i) => ({ seat: i, name: nameOf(i), gone: false }));
  const history = useRef<HTMLDivElement>(null);

  // The newest turn is at the bottom of the box.
  useEffect(() => {
    if (history.current) history.current.scrollTop = history.current.scrollHeight;
  }, [turns.length]);

  return (
    <div className="space-y-4">
      <div className={seats.length > 2 ? 'grid gap-3 lg:grid-cols-2' : 'space-y-3'}>
        {seats.map((i, n) => {
          const id = slots[i];
          const player = id ? room.players[id] : undefined;
          const mood: Mood = !player
            ? 'empty'
            : !player.connected
              ? 'offline'
              : last?.matched
                ? 'matched'
                : room.submitted.includes(player.id)
                  ? 'waiting'
                  : 'thinking';
          // Bubbles start fresh each turn; earlier words stay in the table below.
          const word = last?.matched ? last.words[i] : undefined;
          const bubble =
            mood === 'empty' ? 'Oyuncu yok' : mood === 'waiting' ? 'Hazır!' : mood === 'offline' ? 'Bağlantı yok…' : (word ?? 'Düşünüyorum…');
          return (
            <div key={i} className={`flex min-w-0 items-center gap-3 ${n % 2 === 1 ? 'flex-row-reverse' : ''}`}>
              <div className="flex flex-col items-center">
                <Avatar avatar={player?.avatar} dimmed={mood === 'offline'} active={id === playerId} size={seats.length > 2 ? 'size-14' : 'size-20 sm:size-24'} />
                <p className="max-w-24 text-sm font-bold"><PlayerName name={nameOf(i)} isMe={id === playerId} className="gap-1" /></p>
                <p className="text-xs">{LABELS[mood]}</p>
              </div>
              <div className="card relative min-w-0 flex-1">
                <span className={`absolute top-1/2 size-4 -translate-y-1/2 rotate-45 bg-card ${n % 2 === 0 ? '-left-2' : '-right-2'}`} style={{ clipPath: n % 2 === 0 ? 'polygon(0 0, 0 100%, 100% 100%)' : 'polygon(0 0, 100% 0, 100% 100%)' }} />
                <p className="text-center text-lg font-bold break-words">{bubble}</p>
              </div>
            </div>
          );
        })}
      </div>

      {turns.length > 0 && (
        <div
          ref={history}
          tabIndex={0}
          role="region"
          aria-label="Kelime geçmişi"
          className="card max-h-[clamp(7rem,calc(100dvh-38rem),16rem)] overflow-y-auto overscroll-contain py-0!"
        >
          <table className="w-full table-fixed text-center">
            <thead className="sticky top-0 bg-card">
              <tr className="text-accent-hover">
                {columns.map((c) => <th key={c.seat} className={`truncate p-2 ${c.gone ? 'text-muted line-through' : ''}`}>{c.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {turns.map((turn) => {
                const result = turn.results[0];
                return (
                  <tr key={turn.number} className={`border-t border-line ${result?.matched ? 'bg-success-soft font-black' : ''}`}>
                    {columns.map((c) => <td key={c.seat} className="p-2 break-words">{result?.words[c.seat] ?? '—'}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}