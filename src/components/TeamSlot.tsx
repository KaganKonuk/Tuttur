import type { Player } from '../types/game';

interface Props {
  player: Player | undefined;
  isMe: boolean;
  onTake: () => void;
}

export function TeamSlot({ player, isMe, onTake }: Props) {
  if (!player) {
    return (
      <button className="w-full rounded-md border border-dashed border-slate-400 p-2" onClick={onTake}>
        Sit here
      </button>
    );
  }
  return (
    <p className={`truncate rounded-md border p-2 ${isMe ? 'border-indigo-500 font-semibold' : 'border-slate-400'}`}>
      {player.nickname}
      {isMe && ' (you)'}
      {!player.connected && ' (offline)'}
    </p>
  );
}