import { useState } from 'react';
import { endsWithout, isSpectator, openPlaces, seatedCount } from '../lib/match';
import { CoopBoard } from './CoopBoard';
import { Countdown } from './Countdown';
import { JoinMatchDialog } from './JoinMatchDialog';
import { HostName, type ScreenProps } from './LobbyScreen';
import { LobbyReturnButton } from './LobbyReturnButton';
import { RaceScreen } from './RaceScreen';
import { SpectatorNote } from './SpectatorNote';
import { WordInput } from './WordInput';

export function GameScreen(props: ScreenProps) {
  return props.room.teamCount === 1 ? <CoopScreen {...props} /> : <RaceScreen {...props} />;
}

/** Serbest: 2-4 players in one group, a turn clock, no ranking. */
function CoopScreen({ api, room, playerId, run, error }: ScreenProps) {
  const turnNumber = room.turn;
  const sent = room.submitted.includes(playerId);
  const finished = room.phase === 'finished';
  const players = seatedCount(room);
  const watching = isSpectator(room, playerId);
  const waiting = room.joining?.includes(playerId) ?? false;
  const canJoin = watching && !waiting && openPlaces(room) > 0;
  // Asked once per match; the button in the note stays for a change of mind.
  const [declined, setDeclined] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-4">
        <div className="text-center">
          <h2 className="font-bold">Serbest · {turnNumber}. tur</h2>
          <p className="rule-text text-sm">Herkes aynı kelimeyi yazınca kazanılır.</p>
          {finished && <HostName room={room} />}
        </div>
        {finished ? (
          <p className="rounded-lg border-2 border-accent-hover bg-accent px-3 py-1 text-lg font-extrabold text-accent-ink">BİTTİ</p>
        ) : (
          <Countdown room={room} />
        )}
      </div>
      {watching && (
        <div className="card">
          <SpectatorNote>
            {waiting && <p className="font-semibold text-success-text">Sıradaki turda maça katılacaksın.</p>}
            {canJoin && declined && <button className="btn-secondary" disabled={!api.connected} onClick={() => run(api.joinMatch())}>Maça katıl</button>}
          </SpectatorNote>
        </div>
      )}
      {canJoin && !declined && (
        <JoinMatchDialog disabled={!api.connected} onJoin={() => run(api.joinMatch())} onDismiss={() => setDeclined(true)} />
      )}
      {!finished && !watching && <WordInput
        keepFocus
        turn={turnNumber}
        disabled={sent || !api.connected || room.phase !== 'playing'}
        onSubmit={(word) => run(api.submit(word, turnNumber))}
      />}
      {error && <p role="alert" className="text-warning-text">{error}</p>}
      {players < 2 && !watching && <p className="text-center text-sm">Maçta başka oyuncu yok. Turlar ilerler ama eşleşme olmaz.</p>}
      {sent && <p role="status">Kelimen gönderildi. Diğer oyuncular bekleniyor.</p>}

      <CoopBoard room={room} playerId={playerId} />

      <div className="space-y-1 text-center">
        <div className="flex flex-wrap justify-center gap-3">
          {!finished && <LobbyReturnButton api={api} run={run} className="btn-secondary mx-0!" />}
          <button className="btn-secondary mx-0!" onClick={() => run(api.leave())}>Odadan ayrıl</button>
        </div>
        {!finished && !watching && (
          <p className="exit-note text-sm">{endsWithout(room, playerId) ? 'Lobiye döner veya ayrılırsan oyun herkes için biter.' : 'Lobiye döner veya ayrılırsan diğerleri oynamaya devam eder.'}</p>
        )}
      </div>
    </div>
  );
}
