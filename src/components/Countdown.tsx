import { useMsLeft } from '../hooks/useMsLeft';
import { TURN_MS, type RoomState } from '../types/game';

const RADIUS = 45;
const LENGTH = 2 * Math.PI * RADIUS;

/** Shows the server's turn clock. It stands still at the full time until the game starts. `compact` shrinks it in low windows. */
export function Countdown({ room, compact = false }: { room: RoomState; compact?: boolean }) {
  const msLeft = useMsLeft(room);
  const left = room.phase === 'playing' ? Math.min(TURN_MS, msLeft) : TURN_MS;
  const seconds = Math.ceil(left / 1000);
  const urgent = left <= 3000;

  return (
    <div role="timer" className={`relative size-24 shrink-0 ${compact ? 'short:size-16' : ''} ${urgent ? 'text-warning motion-safe:animate-pulse' : 'text-accent'}`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={RADIUS} className="fill-rail stroke-line" strokeWidth="7" />
        <circle
          cx="50" cy="50" r={RADIUS} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="butt"
          strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - left / TURN_MS)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-tight">
        <span className={`text-2xl font-extrabold text-fg ${compact ? 'short:text-lg' : ''} tabular-nums`}>0:{String(seconds).padStart(2, '0')}</span>
        <span className={`text-[11px] font-semibold text-fg ${compact ? 'short:sr-only' : ''}`}>{seconds > 0 ? `${seconds} sn kaldı!` : 'Süre doldu'}</span>
      </div>
    </div>
  );
}
