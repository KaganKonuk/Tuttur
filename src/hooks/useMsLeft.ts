import { useEffect, useMemo, useState } from 'react';
import type { RoomState } from '../types/game';

/** Time left on the server's clock, ticking locally. Every room update re-syncs it. */
export function useMsLeft(room: RoomState): number {
  const endsAt = useMemo(() => Date.now() + (room.msLeft ?? 0), [room]);
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(timer);
  }, []);
  return Math.max(0, endsAt - Date.now());
}
