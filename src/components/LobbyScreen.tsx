import type { RoomApi, Run } from '../App';
import type { PlayerId, RoomState, SlotIndex } from '../types/game';
import { CoopBoard } from './CoopBoard';
import { TeamSlot } from './TeamSlot';

export interface ScreenProps {
  api: RoomApi;
  room: RoomState;
  playerId: PlayerId;
  run: Run;
}

export function LobbyScreen({ api, room, playerId, run }: ScreenProps) {
  const ready = room.teams.every((t) => t.slots.every((id) => !id || room.players[id]?.connected));
  const isHost = room.hostId === playerId;

  return (
    <div className="space-y-4">
      <p className="card text-center">
        Oda kodu <strong className="block text-3xl tracking-widest text-orange-800 select-all">{room.code}</strong>
      </p>
      {room.lastMatch && (
        <p role="status" className="rounded-2xl bg-amber-300 p-4 text-center text-lg font-bold shadow-lg">
          Eşleşme bulundu: “{room.lastMatch.word}” ({room.lastMatch.turns} turda).
        </p>
      )}
      {room.teamCount === 1 && room.lastMatch && room.rounds.length > 0 && <CoopBoard room={room} playerId={playerId} />}
      {room.teams.map((team) => (
        <section key={team.id} className="card space-y-2">
          <h2 className="font-semibold">Takım {team.id + 1}</h2>
          <div className="grid grid-cols-2 gap-2">
            {team.slots.map((id, slot) => (
              <TeamSlot
                key={slot}
                player={id ? room.players[id] : undefined}
                isMe={id === playerId}
                onTake={() => run(api.switchTeam(team.id, slot as SlotIndex))}
              />
            ))}
          </div>
        </section>
      ))}
      {isHost ? (
        <button className="btn w-full" disabled={!ready || !api.connected} onClick={() => run(api.start())}>
          {room.lastMatch ? 'Tekrar oyna' : 'Oyunu başlat'}
        </button>
      ) : (
        <p>
          {room.teams.some((t) => t.slots.includes(null))
            ? 'Koltuklar dolunca veya oda sahibi başlatınca oyun başlar.'
            : 'Oda sahibinin oyunu başlatması bekleniyor.'}
        </p>
      )}
      <button className="btn-secondary" onClick={() => run(api.leave())}>Odadan ayrıl</button>
    </div>
  );
}