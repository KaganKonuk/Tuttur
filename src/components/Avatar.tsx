import { useState } from 'react';
import { DEFAULT_AVATAR, type AvatarId } from '../types/game';
import { AVATARS } from './avatars';

interface Props {
  /** Leave out for an empty seat. */
  avatar?: AvatarId | undefined;
  dimmed?: boolean;
  /** Gold ring: your own avatar, or the one selected in the picker. */
  active?: boolean;
  size?: string;
}

/** A player's portrait in the one round frame used everywhere. */
export function Avatar({ avatar, dimmed = false, active = false, size = 'size-14 sm:size-20' }: Props) {
  const [missing, setMissing] = useState<string>();
  if (!avatar) {
    return (
      <span className={`grid shrink-0 place-items-center rounded-full border-2 border-dashed border-line bg-rail font-bold text-muted ${size}`} aria-hidden="true">
        ?
      </span>
    );
  }
  // An id this build does not know (e.g. a newer server) shows the default instead of crashing.
  const look = AVATARS[avatar] ?? AVATARS[DEFAULT_AVATAR];
  const Art = look.kind === 'svg' ? look.Art : look.Fallback;
  return (
    <span className={`block shrink-0 overflow-hidden rounded-full border-2 ${active ? 'border-accent' : 'border-idle'} bg-[#d3e6eb] ${size} ${dimmed ? 'opacity-50 grayscale' : ''}`}>
      {look.kind === 'image' && missing !== look.src ? (
        <img src={look.src} alt="" draggable={false} className="size-full object-cover object-top" onError={() => setMissing(look.src)} />
      ) : (
        <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true"><Art /></svg>
      )}
    </span>
  );
}
