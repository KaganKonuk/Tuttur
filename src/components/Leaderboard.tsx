import type { PlayerId, RoomState, Team } from '../types/game';
import { ranked } from '../lib/ranking';
import { Avatar } from './Avatar';
import { playersOf } from './RaceScreen';

const MEDALS = ['#f2b632', '#b4bcc6', '#cf8748'];

export function Medal({ place }: { place: number }) {
  const color = MEDALS[place - 1];
  if (!color) {
    return <span className="grid size-8 shrink-0 place-items-center rounded-full bg-rail font-extrabold xl:size-10">{place}</span>;
  }
  return (
    <svg viewBox="0 0 40 46" className="w-8 shrink-0 xl:w-10" role="img" aria-label={`${place}. sıra`}>
      <path d="M11 26 L7 44 L14 40 L19 45 L20 28 L21 45 L26 40 L33 44 L29 26 Z" fill="#4f9d69" />
      <circle cx="20" cy="18" r="16" fill={color} stroke="#231f20" strokeOpacity=".35" strokeWidth="1.5" />
      <circle cx="20" cy="18" r="11" fill="#fff" fillOpacity=".4" />
      <text x="20" y="23.5" textAnchor="middle" fontSize="15" fontWeight="800" fill="#231f20">{place}</text>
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
    <section className="race-card p-3 xl:p-4 short:max-xl:p-2">
      <h2 className="race-title flex items-center gap-2 border-b-2 border-line pb-2 text-lg short:max-xl:sr-only xl:pb-3 xl:text-2xl">
        <span aria-hidden="true">🏆</span> SIRALAMA
      </h2>
      <ol className="mt-2 grid grid-cols-2 gap-2 short:max-xl:mt-0 short:max-xl:gap-1 short:sm:max-xl:auto-cols-fr short:sm:max-xl:grid-flow-col short:sm:max-xl:grid-cols-none xl:mt-3 xl:grid-cols-1">
        {ranked(room.teams).map((team, i) => (
          <li
            key={team.id}
            className={`flex min-w-0 items-center gap-2 rounded-xl border-2 px-2 py-1 short:max-xl:gap-1 short:max-xl:px-1 short:max-xl:py-0 xl:py-2 2xl:gap-3 2xl:px-3 ${team.place !== null ? 'border-success/60 bg-success-soft' : 'border-transparent'}`}
          >
            {team.place !== null ? (
              <Medal place={team.place} />
            ) : (
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-rail font-extrabold xl:size-10 text-muted">{i + 1}</span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block font-bold whitespace-nowrap">Takım {team.id + 1}</span>
              <span className={`block text-xs short:truncate xl:text-sm ${team.place !== null ? 'font-bold text-success-text' : 'text-muted'}`}>
                {team.place !== null ? `${team.place}. Bitirdi` : statusOf(room, team)}
              </span>
              <span className={`text-xs text-muted short:max-xl:hidden ${team.matchedTurn !== null ? 'block' : 'hidden sm:block'}`}>
                {team.slots.includes(playerId) && <span className="hidden 2xl:inline">Senin takımın · </span>}
                {team.matchedTurn !== null ? `${team.matchedTurn}. turda tutturdu` : `${room.turn} tur`}
              </span>
            </span>
            <span className="flex shrink-0 -space-x-1.5 self-start max-[22rem]:hidden short:sm:max-lg:hidden pt-0.5 text-[10px] xl:-space-x-2 xl:self-center xl:pt-0 xl:text-base">
              {playersOf(room, team).map((p, slot) => (
                <Avatar key={slot} avatar={p?.avatar} dimmed={p?.connected === false} active={p?.id === playerId} size="size-5 xl:size-7 2xl:size-9" />
              ))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
