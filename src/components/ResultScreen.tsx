import { Bench } from './Bench';
import { HostName, type ScreenProps } from './LobbyScreen';
import { Standings } from './Standings';

/** End of a multi-team match. Stays until this player chooses, whatever the rest of the room does. */
export function ResultScreen({ api, room, playerId, run, chat }: ScreenProps) {
  return (
    <div className="space-y-5">
      <header className="space-y-1 text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <h1 className="race-title text-4xl sm:text-5xl">TUTTUR</h1>
          <p className="rounded-lg border-2 border-accent-hover bg-accent px-3 py-1 text-lg font-extrabold text-accent-ink">BİTTİ</p>
        </div>
        <HostName room={room} />
      </header>
      {/* Phones: result, bench, chat. Otherwise the chat is on the left and the bench on the right. */}
      <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-[12rem_minmax(0,1fr)_7rem] lg:grid-cols-[15rem_minmax(0,1fr)_15rem]">
        <div className="mx-auto w-full max-w-3xl min-w-0 space-y-5 sm:col-start-2 sm:row-start-1">
          {room.lastMatchSummary && <Standings summary={room.lastMatchSummary} playerId={playerId} />}
          {/* Always in view: the next match waits for everyone to choose. */}
          <div className="race-card sticky bottom-3 z-10 flex items-center gap-3 p-3">
            <button className="btn flex-1" disabled={!api.connected} onClick={() => run(api.continueToLobby())}>Devam et</button>
            <button className="btn-secondary mx-0! shrink-0" onClick={() => run(api.leave())}>Odadan ayrıl</button>
          </div>
        </div>
        <div className="min-w-0 sm:col-start-3 sm:row-start-1 sm:self-stretch"><Bench room={room} playerId={playerId} /></div>
        <div className="min-w-0 sm:col-start-1 sm:row-start-1 sm:self-stretch">{chat}</div>
      </div>
    </div>
  );
}
