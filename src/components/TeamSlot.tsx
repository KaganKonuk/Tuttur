import type { Player } from '../types/game';
import { Avatar } from './Avatar';
import { KickButton } from './KickButton';
import { PlayerName } from './PlayerName';

interface Props {
  player: Player | undefined;
  isMe: boolean;
  /** Left out where there is nothing to move to (Serbest). */
  onTake?: (() => void) | undefined;
  /** Left out where standing up makes no sense (Serbest). */
  onVacate?: (() => void) | undefined;
  /** Only given to the host, for other players. */
  onKick?: (() => void) | undefined;
}

export function TeamSlot({ player, isMe, onTake, onVacate, onKick }: Props) {
  if (!player) {
    if (!onTake) return <p className="rounded-xl border-2 border-dashed border-line p-3 text-center text-muted">Boş koltuk</p>;
    return (
      <button className="w-full rounded-xl border-2 border-dashed border-line p-3 font-semibold hover:bg-accent-soft" onClick={onTake}>
        Geç
      </button>
    );
  }
  return (
    <div className={`relative flex items-center gap-2 rounded-xl border-2 p-2 ${isMe ? 'border-accent bg-accent-soft font-bold' : 'border-line bg-card'}`}>
      <Avatar avatar={player.avatar} dimmed={!player.connected} active={isMe} size="size-10" />
      {isMe ? (
        <PlayerName name={player.nickname} isMe className="gap-x-1 max-sm:flex-col max-sm:leading-tight" />
      ) : (
        <span className="min-w-0 truncate">
          {player.nickname}
          {!player.connected && ' (çevrimdışı)'}
        </span>
      )}
      {/* On phones both buttons sit on the corner, so they take no room from the name. */}
      {isMe && onVacate && (
        <button
          className="ml-auto shrink-0 rounded-lg border-2 border-line bg-card px-2 py-1 text-xs font-semibold hover:bg-rail max-sm:absolute max-sm:-top-4 max-sm:-right-2"
          aria-label="Koltuktan kalk"
          onClick={onVacate}
        >
          Kalk
        </button>
      )}
      {onKick && <span className="ml-auto max-sm:absolute max-sm:-top-2 max-sm:-right-2"><KickButton nickname={player.nickname} onKick={onKick} /></span>}
    </div>
  );
}