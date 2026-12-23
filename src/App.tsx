import { useState } from 'react';
import { GameScreen } from './components/GameScreen';
import { JoinScreen } from './components/JoinScreen';
import { LobbyScreen } from './components/LobbyScreen';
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
    screen = <p>Rejoining your room…</p>;
  } else {
    screen = <JoinScreen api={api} run={run} />;
  }

  return (
    <main className="mx-auto max-w-xl space-y-6 p-4">
      <h1 className="text-3xl font-black tracking-tight">SameWord</h1>
      {!connected && <p role="status">Not connected. If this stays, refresh the page.</p>}
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {screen}
    </main>
  );
}