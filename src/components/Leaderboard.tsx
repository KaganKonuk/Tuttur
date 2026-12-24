import type { PlayerId, RoomState, Team } from '../types/game';
import { ranked } from '../lib/ranking';
import { Avatar } from './Avatar';
import { playersOf } from './RaceScreen';

const MEDALS = ['#f2b632', '#b4bcc6', '#cf8748'];

export function Medal({ place }: { place: number }) {
  const color = MEDALS[place - 1];
  if (!color) {
    return <span className="grid size-8 shrink-0 place-items-center rounded-full bg-orange-100 font-extrabold lg:size-10">{place}</span>;
  }
  return (
    <svg viewBox="0 0 40 46" className="w-8 shrink-0 lg:w-10" role="img" aria-label={`${place}. sıra`}>
      <path d="M11 26 L7 44 L14 40 L19 45 L20 28 L21 45 L26 40 L33 44 L29 26 Z" fill="#4f9d69" />
      <circle cx="20" cy="18" r="16" fill={color} stroke="#3b2016" strokeOpacity=".35" strokeWidth="1.5" />
      <circle cx="20" cy="18" r="11" fill="#fff" fillOpacity=".4" />
      <text x="20" y="23.5" textAnchor="middle" fontSize="15" fontWeight="800" fill="#3b2016">{place}</text>
    </svg>
  );
}

function statusOf(room: RoomState, team: Team): string {
  const players = playersOf(room, team).filter((p) => p !== undefined);
  if (players.length === 0) return 'Boş';
  if (players.every((p) => !p.connected)) return 'Çevrimdışı';
  if (players.every((p) => room.submitted.includes(p.id))) return 'Bekliyor';
  return players.some((p) => room.typing.includes(p.id)) ? 'Yazıyor...' : 'Düşünüyor...';
}

export function Leaderboard({ room, playerId }: { room: RoomState; playerId: PlayerId }) {
  return (
    <section className="race-card p-3 lg:p-4">
      <h2 className="race-title flex items-center gap-2 border-b-2 border-orange-100 pb-2 text-lg lg:pb-3 lg:text-2xl">
        <span aria-hidden="true">🏆</span> SIRALAMA
      </h2>
      <ol className="mt-2 grid grid-cols-2 gap-2 lg:mt-3 lg:grid-cols-1">
        {ranked(room.teams).map((team, i) => (
          <li
            key={team.id}
            className={`flex items-center gap-2 rounded-xl border-2 px-2 py-1 lg:gap-3 lg:px-3 lg:py-2 ${team.place !== null ? 'border-green-600/60 bg-green-100' : 'border-transparent'}`}
          >
            {team.place !== null ? (
              <Medal place={team.place} />
            ) : (
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-orange-100 font-extrabold lg:size-10 text-stone-600">{i + 1}</span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block font-bold whitespace-nowrap">Takım {team.id + 1}</span>
              <span className={`block text-xs lg:text-sm ${team.place !== null ? 'font-bold text-green-800' : 'text-stone-600'}`}>
                {team.place !== null ? `${team.place}. Bitirdi` : statusOf(room, team)}
              </span>
              <span className="hidden text-xs text-stone-600 lg:block">
                {team.slots.includes(playerId) && 'Senin takımın · '}{team.sent}&nbsp;kelime
              </span>
            </span>
            <span className="flex shrink-0 -space-x-1.5 self-start pt-0.5 text-[10px] lg:-space-x-2 lg:self-center lg:pt-0 lg:text-base">
              {playersOf(room, team).map((p, slot) => (
                <Avatar key={slot} avatar={p?.avatar} dimmed={p?.connected === false} size="size-5 lg:size-9" />
              ))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
