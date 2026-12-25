import type { PlayerId, RoomState } from '../types/game';
import { isRunning } from '../lib/match';
import { Avatar } from './Avatar';
import { KickButton } from './KickButton';

/**
 * Players without a seat, in a slim panel opposite the chat: "Yedekler" between matches, "İzleyiciler" during one.
 * `row` lists them side by side, for a place above the game.
 */
export function Bench({ room, playerId, onKick, row = false }: { room: RoomState; playerId: PlayerId; onKick?: (id: PlayerId) => void; row?: boolean }) {
  const title = isRunning(room) ? 'İzleyiciler' : 'Yedekler';
  const standing = Object.values(room.players).filter((p) => !room.teams.some((t) => t.slots.includes(p.id)));
  return (
    <section aria-label={title} className={`race-card p-3 ${row ? 'flex flex-wrap items-center gap-x-3 gap-y-1' : 'space-y-2 sm:sticky sm:top-4'}`}>
      <h2 className="font-bold">{title}</h2>
      {standing.length === 0 && <p className="text-sm text-muted">Herkes koltukta.</p>}
      <ul className={`flex flex-wrap gap-2 ${row ? '' : 'sm:flex-col sm:flex-nowrap'}`}>
        {standing.map((p) => (
          <li key={p.id} className={`flex min-w-0 items-center gap-2 text-sm font-semibold ${row ? '' : 'sm:max-lg:flex-col sm:max-lg:gap-1 sm:max-lg:text-center'}`}>
            <Avatar avatar={p.avatar} dimmed={!p.connected} active={p.id === playerId} size={row ? 'size-7' : 'size-10'} />
            <span className="min-w-0 wrap-anywhere">
              {p.nickname}
              {p.id === playerId && ' (sen)'}
              {!p.connected && ' (çevrimdışı)'}
              {room.joining?.includes(p.id) && ' (sırada)'}
            </span>
            {onKick && room.hostId === playerId && p.id !== playerId && <KickButton nickname={p.nickname} onKick={() => onKick(p.id)} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
