import { useState } from 'react';
import { GameScreen } from './components/GameScreen';
import { JoinScreen } from './components/JoinScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { ReadyOverlay } from './components/ReadyOverlay';
import { useRoom } from './hooks/useRoom';
import { ERROR_MESSAGES } from './lib/errors';
import type { Result } from './types/events';

export type RoomApi = ReturnType<typeof useRoom>;
/** Runs an action, shows its error if any, and reports success. */
export type Run = (action: Promise<Result<unknown>>) => Promise<boolean>;

export function App() {
  const api = useRoom();
  const [error, setError] = useState('');

  const run: Run = async (action) => {
    setError('');
    const result = await action;
    if (!result.ok) setError(ERROR_MESSAGES[result.error]);
    return result.ok;
  };

  const { room, playerId, connected } = api;
  let screen;
  if (room && playerId) {
    const Screen = room.phase === 'lobby' ? LobbyScreen : GameScreen;
    screen = <Screen api={api} room={room} playerId={playerId} run={run} />;
  } else if (playerId) {
    screen = <p>Odana yeniden bağlanılıyor…</p>;
  } else {
    screen = <JoinScreen api={api} run={run} />;
  }

  // The multi-team game brings its own header and uses the full width.
  const race = room && playerId && room.phase !== 'lobby' && room.teamCount > 1;

  return (
    <main className={`mx-auto space-y-6 p-4 ${race ? 'max-w-6xl' : 'max-w-xl'}`}>
      {!race && <h1 className="pt-4 pb-2 text-center text-5xl font-black tracking-tight">TUTTUR</h1>}
      {!connected && <p role="status">Bağlantı yok. Devam ederse sayfayı yenile.</p>}
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      <div inert={room?.phase === 'countdown'}>{screen}</div>
      {room?.phase === 'countdown' && playerId && <ReadyOverlay room={room} />}
    </main>
  );
}