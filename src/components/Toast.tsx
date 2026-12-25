import { useEffect, useRef, useState } from 'react';
import { createToaster, noticeFor } from '../lib/notices';
import type { PlayerId, RoomState } from '../types/game';

interface Props {
  room: RoomState | null;
  playerId: PlayerId | null;
  /** A message from this player's own screen. A new object shows it again. */
  message?: { text: string } | null;
}

/** Short popup about what just happened in the room. It lets clicks through and never takes focus. */
export function Toast({ room, playerId, message = null }: Props) {
  const [text, setText] = useState<string | null>(null);
  const [toaster] = useState(() => createToaster(setText));
  const previous = useRef(room);

  useEffect(() => {
    if (!room) toaster.clear();
    const notice = playerId ? noticeFor(previous.current, room, playerId) : null;
    previous.current = room;
    if (notice) toaster.show(notice);
  }, [room]);
  useEffect(() => {
    if (message) toaster.show(message.text);
  }, [message]);
  useEffect(() => () => toaster.clear(), [toaster]);
  // The server times the final screen of Serbest, so this one needs no timer here and goes away with it.
  const shown = room?.phase === 'finished' && room.teamCount === 1 ? 'Oyun bitti, lobiye dönülüyor...' : text;

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-3 z-40 m-0! flex justify-center px-4">
      {shown && (
        <p className="max-w-md rounded-2xl border-2 border-accent bg-card px-4 py-2 text-center text-sm font-bold wrap-anywhere shadow-lg">
          {shown}
        </p>
      )}
    </div>
  );
}
