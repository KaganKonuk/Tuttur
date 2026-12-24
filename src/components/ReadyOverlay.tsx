import { useMsLeft } from '../hooks/useMsLeft';
import { GO_MS, type RoomState } from '../types/game';

/** Pre-game countdown: "Hazır ol" with 7..1, then a short "Başla!". */
export function ReadyOverlay({ room }: { room: RoomState }) {
  const seconds = Math.ceil((useMsLeft(room) - GO_MS) / 1000);
  const go = seconds <= 0;

  return (
    <div role="dialog" aria-modal="true" aria-label="Oyun başlıyor" className="fixed inset-0 z-50 m-0! grid place-items-center bg-[#3b2016]/50 p-4 backdrop-blur-sm">
      <div className="race-card w-full max-w-xs space-y-2 px-8 py-10 text-center">
        <p className="race-title text-4xl" role="status">{go ? 'Başla!' : 'Hazır ol'}</p>
        <p key={seconds} className="ready-pop text-8xl font-black text-orange-700 tabular-nums" aria-hidden="true">
          {go ? '🎉' : seconds}
        </p>
      </div>
    </div>
  );
}
