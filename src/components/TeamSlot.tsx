import type { Player } from '../types/game';
import { Avatar } from './Avatar';

interface Props {
  player: Player | undefined;
  isMe: boolean;
  onTake: () => void;
}

export function TeamSlot({ player, isMe, onTake }: Props) {
  if (!player) {
    return (
      <button className="w-full rounded-xl border-2 border-dashed border-orange-400 p-3 font-semibold hover:bg-orange-100" onClick={onTake}>
        Geç
      </button>
    );
  }
  return (
    <p className={`flex items-center gap-2 rounded-xl border-2 p-2 ${isMe ? 'border-orange-600 bg-orange-100 font-bold' : 'border-orange-200 bg-white'}`}>
      <Avatar avatar={player.avatar} dimmed={!player.connected} size="size-10" />
      <span className="min-w-0 truncate">
        {player.nickname}
        {isMe && ' (sen)'}
        {!player.connected && ' (çevrimdışı)'}
      </span>
    </p>
  );
}