import type { AvatarId, PlayerId, RoomState } from '../types/game';
import { Avatar } from './Avatar';

type Mood = 'waiting' | 'thinking' | 'offline' | 'matched' | 'empty';

const LABELS: Record<Mood, string> = { waiting: 'bekliyor', thinking: 'düşünüyor', offline: 'çevrimdışı', matched: 'eşleşti!', empty: 'boş' };
const MOUTHS: Record<Mood, string> = {
  waiting: 'M38 62 Q50 70 62 62',
  thinking: 'M42 65 L58 63',
  offline: 'M39 68 Q50 59 61 68',
  matched: 'M34 58 Q50 82 66 58 Z',
  empty: 'M40 64 H60',
};

/** The two prototypes appear as characters with moods; every other avatar is shown as its portrait. */
const HAIR: Partial<Record<AvatarId, string>> = {
  female: 'M14 30 Q50 -10 86 30 Q98 60 92 92 Q80 92 80 66 Q80 44 72 30 Q50 18 28 30 Q20 44 20 66 Q20 92 8 92 Q2 60 14 30 Z',
  male: 'M14 30 Q50 -10 86 30 Q50 16 14 30 Z',
};

function Character({ mood, color, avatar }: { mood: Mood; color: string; avatar: AvatarId | undefined }) {
  const away = mood === 'offline' || mood === 'empty';
  const lookUp = mood === 'thinking' ? -4 : 0;
  if (avatar && !HAIR[avatar]) return <Avatar avatar={avatar} dimmed={away} size="size-20 sm:size-24" />;
  return (
    <svg viewBox="0 0 100 100" className={`w-20 shrink-0 sm:w-24 ${away ? 'opacity-50 grayscale' : ''}`} aria-hidden="true">
      <circle cx="50" cy="52" r="44" fill={color} />
      {avatar && <path d={HAIR[avatar]} fill="#5a2e1d" />}
      {away ? (
        <path d="M30 45 H42 M58 45 H70" stroke="#3b2016" strokeWidth="4" strokeLinecap="round" />
      ) : (
        <g fill="#3b2016">
          <circle cx="36" cy={45 + lookUp} r="5" />
          <circle cx="64" cy={45 + lookUp} r="5" />
        </g>
      )}
      <path d={MOUTHS[mood]} fill={mood === 'matched' ? '#fff' : 'none'} stroke="#3b2016" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

/** Two-player view: characters, speech bubbles and the word table. */
export function CoopBoard({ room, playerId }: { room: RoomState; playerId: PlayerId }) {
  const slots = room.teams[0]?.slots ?? [null, null];
  const turns = room.rounds.flatMap((r) => r.turns);
  const last = turns.at(-1)?.results[0];
  const names = slots.map((id) => (id ? room.players[id]?.nickname : undefined) ?? 'Boş koltuk');

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        {slots.map((id, i) => {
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
            <div key={i} className={`flex items-center gap-3 ${i === 1 ? 'flex-row-reverse' : ''}`}>
              <div className="flex flex-col items-center">
                <Character mood={mood} color={i === 0 ? '#ffb38a' : '#ffd166'} avatar={player?.avatar} />
                <p className="max-w-24 truncate text-sm font-bold">{names[i]}{id === playerId && ' (sen)'}</p>
                <p className="text-xs">{LABELS[mood]}</p>
              </div>
              <div className="card relative min-w-0 flex-1">
                <span className={`absolute top-1/2 size-4 -translate-y-1/2 rotate-45 bg-white/80 ${i === 0 ? '-left-2' : '-right-2'}`} style={{ clipPath: i === 0 ? 'polygon(0 0, 0 100%, 100% 100%)' : 'polygon(0 0, 100% 0, 100% 100%)' }} />
                <p className="text-center text-lg font-bold break-words">{bubble}</p>
              </div>
            </div>
          );
        })}
      </div>

      {turns.length > 0 && (
        <div className="card">
          <table className="w-full table-fixed text-center">
            <thead>
              <tr className="text-orange-800">
                <th className="truncate p-2">{names[0]}</th>
                <th className="truncate p-2">{names[1]}</th>
              </tr>
            </thead>
            <tbody>
              {turns.map((turn) => {
                const result = turn.results[0];
                return (
                  <tr key={turn.number} className={`border-t border-orange-200 ${result?.matched ? 'bg-amber-300 font-black' : ''}`}>
                    <td className="p-2 break-words">{result?.words[0] ?? '—'}</td>
                    <td className="p-2 break-words">{result?.words[1] ?? '—'}</td>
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