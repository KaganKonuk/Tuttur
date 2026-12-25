import { useMsLeft } from '../hooks/useMsLeft';
import { MAX_TURNS, type PlayerId, type RoomState } from '../types/game';

/** Announces the new turn between two turns. Shows how the last one ended, but never its words. */
export function TurnPopup({ room, playerId }: { room: RoomState; playerId: PlayerId }) {
  // The server ends the transition; this only hides the popup if that update is late or lost.
  const over = useMsLeft(room) <= 0;
  if (!room.outcome || over) return null;

  const { matched, timedOut } = room.outcome;
  const mine = room.teams.find((t) => t.slots.includes(playerId))?.id;
  const names = matched.map((id) => (id === mine ? 'Takımın' : `Takım ${id + 1}`)).join(' ve ');

  // Clicks pass through and nothing takes focus, so the chat stays usable. It sits over the team rows, clear of the chat and the ranking; phones show it at the top.
  return (
    <div className="pointer-events-none fixed inset-0 z-40 m-0! grid items-start justify-items-center p-4 sm:items-end sm:pb-34 sm:pl-59 lg:pl-71 xl:items-center xl:pb-4 xl:pl-137 2xl:pl-150">
      <div role="status" className="race-card ready-pop w-full max-w-sm space-y-1 border-accent px-6 py-6 text-center shadow-2xl">
        <p className="race-title text-4xl">Tur {room.turn}/{MAX_TURNS}</p>
        <p className={`text-lg font-bold ${names ? 'text-success-text' : ''}`}>
          {names ? `${names} eşleşti! 🎉` : timedOut ? '⏰ Süre doldu, eşleşme olmadı.' : 'Eşleşme olmadı.'}
        </p>
        <p className="text-sm text-muted">Yeni tur başlıyor...</p>
      </div>
    </div>
  );
}
