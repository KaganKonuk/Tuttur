import { CoopBoard } from './CoopBoard';
import type { ScreenProps } from './LobbyScreen';
import { RaceScreen } from './RaceScreen';
import { WordInput } from './WordInput';

export function GameScreen(props: ScreenProps) {
  return props.room.teamCount === 1 ? <CoopScreen {...props} /> : <RaceScreen {...props} />;
}

/** Two players, one team: no clock and no ranking. */
function CoopScreen({ api, room, playerId, run }: ScreenProps) {
  const turnNumber = room.turn;
  const sent = room.submitted.includes(playerId);
  const alone = room.teams[0]?.slots.includes(null) ?? false;

  return (
    <div className="space-y-4">
      <h2 className="text-center font-bold">{turnNumber}. tur</h2>
      <WordInput
        turn={turnNumber}
        disabled={sent || !api.connected || room.phase !== 'playing'}
        onSubmit={(word) => run(api.submit(word, turnNumber))}
      />
      {alone && <p className="text-center text-sm">Takım arkadaşının koltuğu boş. Turlar ilerler ama eşleşme olmaz.</p>}
      {sent && <p role="status">Kelimen gönderildi. Takım arkadaşın bekleniyor.</p>}

      <CoopBoard room={room} playerId={playerId} />

      <div className="space-y-1 text-center">
        <button className="btn-secondary" onClick={() => run(api.leave())}>Odadan ayrıl</button>
        <p className="exit-note text-sm">Ayrılırsan oyun herkes için biter.</p>
      </div>
    </div>
  );
}
