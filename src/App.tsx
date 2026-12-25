import { useEffect, useState } from 'react';
import { Bench } from './components/Bench';
import { Chat } from './components/Chat';
import { GameScreen } from './components/GameScreen';
import { JoinScreen } from './components/JoinScreen';
import { LobbyScreen } from './components/LobbyScreen';
import { MatchSummary } from './components/MatchSummary';
import { ReadyOverlay } from './components/ReadyOverlay';
import { ResultScreen } from './components/ResultScreen';
import { Toast } from './components/Toast';
import { useRoom } from './hooks/useRoom';
import { ERROR_MESSAGES } from './lib/errors';
import type { Result } from './types/events';

export type RoomApi = ReturnType<typeof useRoom>;
/** Runs an action, shows its error if any, and reports success. */
export type Run = (action: Promise<Result<unknown>>) => Promise<boolean>;

export function App() {
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState<{ text: string } | null>(null);
  const api = useRoom((reason) => {
    setError(reason === 'expired' ? ERROR_MESSAGES.SESSION_EXPIRED : '');
    if (reason === 'kicked') setMessage({ text: 'Oda sahibi seni odadan çıkardı.' });
  });

  const run: Run = async (action) => {
    setError('');
    const result = await action;
    if (!result.ok) setError(ERROR_MESSAGES[result.error]);
    return result.ok;
  };

  const { room, playerId, connected } = api;
  useEffect(() => setDraft(''), [room?.code]);
  // What went wrong in one turn says nothing about the next. Not when the room is gone: then the error says why.
  useEffect(() => {
    if (room) setError('');
  }, [room?.turn]);

  // A team result stays until this player moves on, even if the others are in the lobby or the mode has changed.
  const result = !!room && !!playerId && !!room.viewing?.includes(playerId);
  // Went back to the lobby while the match goes on.
  const away = !!room && !!playerId && !!room.away?.includes(playerId);
  // The multi-team game and its result bring their own header, use the full width and place the chat themselves.
  const race = room && playerId && (result || (!away && room.phase !== 'lobby' && room.teamCount > 1));
  const inLobby = away || room?.phase === 'lobby';
  const chat = room && playerId && (
    <Chat
      api={api}
      room={room}
      playerId={playerId}
      draft={draft}
      onDraft={setDraft}
      className={race && !result
        ? 'h-80 sm:h-full'
        : race
        ? 'h-80 sm:sticky sm:top-4 sm:h-[min(44rem,calc(100dvh-13rem))] sm:min-h-64 xl:h-[min(44rem,calc(100dvh-10rem))]'
        : 'h-80 sm:sticky sm:top-4 sm:h-[min(44rem,calc(100dvh-2rem))] sm:min-h-64'}
    />
  );
  // The match screens show errors themselves, where they cannot push the word box out of the window.
  const inGame = !!room && !!playerId && !result && !inLobby;
  let screen;
  if (room && playerId) {
    const Screen = result ? ResultScreen : inLobby ? LobbyScreen : GameScreen;
    screen = <Screen api={api} room={room} playerId={playerId} run={run} error={inGame ? error : undefined} notify={(text) => setMessage({ text })} chat={race ? chat : undefined} />;
  } else if (playerId) {
    screen = <p>Odana yeniden bağlanılıyor…</p>;
  } else {
    screen = <JoinScreen api={api} run={run} />;
  }

  if (api.replaced) {
    return (
      <main className="mx-auto max-w-xl space-y-6 p-4 text-center">
        <h1 className="pt-4 pb-2 text-5xl font-black tracking-tight">TUTTUR</h1>
        <div role="status" className="card space-y-3">
          <p className="font-bold">Oyun başka bir sekmede açık.</p>
          <button className="btn" onClick={api.resume}>Burada devam et</button>
        </div>
      </main>
    );
  }

  const inert = room?.phase === 'countdown';
  const rail = !race && chat;
  // In Serbest everyone has a place, except after a change of mode.
  const bench = rail && (room.teamCount > 1 || Object.keys(room.players).some((id) => !room.teams.some((t) => t.slots.includes(id))));
  const summary = rail && inLobby ? room.lastMatchSummary : undefined;
  // The right side balances the chat rail: bench on top, last match below it. With neither, wide screens leave it empty.
  // Below 1024px that column is too narrow for the last match, which then goes under the lobby.
  // The word matrix of the last match needs a wider right side than the bench alone.
  const columns = summary
    ? `${bench ? 'sm:grid-cols-[12rem_minmax(0,1fr)_7rem]' : 'sm:grid-cols-[12rem_minmax(0,1fr)]'} lg:grid-cols-[15rem_minmax(0,1fr)_20rem] xl:grid-cols-[15rem_minmax(0,1fr)_24rem] 2xl:grid-cols-[15rem_minmax(0,1fr)_34rem]`
    : bench
    ? 'sm:grid-cols-[12rem_minmax(0,1fr)_7rem] lg:grid-cols-[15rem_minmax(0,1fr)_15rem]'
    : 'sm:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_15rem]';
  const width = race ? 'max-w-6xl xl:max-w-[96rem]' : rail ? `max-w-xl ${summary ? 'sm:max-w-[71rem] xl:max-w-[80rem] 2xl:max-w-[90rem]' : bench ? 'sm:max-w-[71rem]' : 'sm:max-w-[54.5rem] xl:max-w-[71rem]'}` : 'max-w-xl';

  return (
    <main className={`mx-auto p-4 ${width}`}>
      <div className={rail ? `grid grid-cols-1 gap-6 sm:gap-5 lg:gap-6 ${columns} ${summary ? 'sm:grid-rows-[auto_1fr]' : ''}` : ''}>
        <div className={`min-w-0 space-y-6 ${rail ? 'sm:col-start-2 sm:row-start-1' : ''} ${summary ? 'lg:row-span-2' : ''}`}>
          {!race && <h1 className="pt-4 pb-2 text-center text-5xl font-black tracking-tight">TUTTUR</h1>}
          {!connected && <p role="status">Bağlantı yok. Devam ederse sayfayı yenile.</p>}
          {error && !inGame && <p role="alert" className="text-warning-text">{error}</p>}
          <div inert={inert}>{screen}</div>
        </div>
        {bench && playerId && <div inert={inert} className="min-w-0 sm:col-start-3 sm:row-start-1"><Bench room={room} playerId={playerId} onKick={(id) => run(api.kick(id))} /></div>}
        {summary && <div className={`min-w-0 sm:col-start-2 sm:row-start-2 lg:col-start-3 ${bench ? '' : 'lg:row-start-1'}`}><MatchSummary summary={summary} /></div>}
        {rail && <div inert={inert} className={`min-w-0 sm:col-start-1 sm:row-start-1 ${summary ? 'sm:row-span-2' : ''}`}>{rail}</div>}
      </div>
      {inert && playerId && <ReadyOverlay room={room} />}
      <Toast room={room} playerId={playerId} message={message} />
    </main>
  );
}
