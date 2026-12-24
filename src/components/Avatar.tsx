import { useState } from 'react';
import type { AvatarId } from '../types/game';
import { AVATARS } from './avatars';

interface Props {
  /** Leave out for an empty seat. */
  avatar?: AvatarId | undefined;
  dimmed?: boolean;
  size?: string;
}

/** A player's portrait in the one round frame used everywhere. */
export function Avatar({ avatar, dimmed = false, size = 'size-14 sm:size-20' }: Props) {
  const [missing, setMissing] = useState<string>();
  if (!avatar) {
    return (
      <span className={`grid shrink-0 place-items-center rounded-full border-2 border-dashed border-orange-300 bg-orange-50 font-bold text-orange-400 ${size}`} aria-hidden="true">
        ?
      </span>
    );
  }
  const look = AVATARS[avatar];
  const Art = look.kind === 'svg' ? look.Art : look.Fallback;
  return (
    <span className={`block shrink-0 overflow-hidden rounded-full border-2 border-[#7a4a33] bg-[#d3e6eb] ${size} ${dimmed ? 'opacity-50 grayscale' : ''}`}>
      {look.kind === 'image' && missing !== look.src ? (
        <img src={look.src} alt="" draggable={false} className="size-full object-cover" onError={() => setMissing(look.src)} />
      ) : (
        <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true"><Art /></svg>
      )}
    </span>
  );
}
