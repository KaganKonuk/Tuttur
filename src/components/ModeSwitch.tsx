import { MODES, modeName, modeTooSmall } from '../lib/modes';
import type { ScreenProps } from './LobbyScreen';

/** Host only. A mode that is too small stays clickable, because the click explains why. */
export function ModeSwitch({ api, room, run, notify }: ScreenProps) {
  const players = Object.keys(room.players).length;
  return (
    <div role="group" aria-label="Oyun modu" className="grid grid-cols-4 gap-2">
      {MODES.map((mode) => {
        const current = mode === room.teamCount;
        const problem = modeTooSmall(mode, players);
        return (
          <button
            key={mode}
            aria-pressed={current}
            aria-disabled={problem !== null}
            disabled={!api.connected}
            className={`rounded-xl border-2 px-1 py-2 text-sm font-bold ${current
              ? 'border-accent bg-accent text-accent-ink'
              : problem ? 'border-line bg-(--btn-disabled-bg) text-(--btn-disabled-text)' : 'border-line bg-card hover:bg-accent-soft'}`}
            onClick={() => {
              if (problem) notify?.(problem);
              else if (!current) void run(api.setMode(mode));
            }}
          >{modeName(mode)}</button>
        );
      })}
    </div>
  );
}
