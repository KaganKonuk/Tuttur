import type { RoomApi, Run } from '../App';
import type { PlayerId, RoomState, SlotIndex } from '../types/game';
import { TeamSlot } from './TeamSlot';

export interface ScreenProps {
  api: RoomApi;
  room: RoomState;
  playerId: PlayerId;
  run: Run;
}

export function LobbyScreen({ api, room, playerId, run }: ScreenProps) {
  const ready = room.teams.every((t) => t.slots.every((id) => id && room.players[id]?.connected));
  const isHost = room.hostId === playerId;

  return (
    <div className="space-y-4">
      <p>
        Room code <strong className="text-2xl tracking-widest select-all">{room.code}</strong>
      </p>
      {room.lastMatch && (
        <p role="status" className="rounded-md border border-emerald-600 p-3 font-semibold">
          Match found: “{room.lastMatch.word}” in {room.lastMatch.turns} {room.lastMatch.turns === 1 ? 'turn' : 'turns'}.
        </p>
      )}
      {room.teams.map((team) => (
        <section key={team.id}>
          <h2 className="font-semibold">Team {team.id + 1}</h2>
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
          {room.lastMatch ? 'Play again' : 'Start game'}
        </button>
      ) : (
        <p>Waiting for the host to start.</p>
      )}
      {!ready && <p className="text-sm">All seats must be filled before the game can start.</p>}
      <button className="underline" onClick={() => run(api.leave())}>Leave room</button>
    </div>
  );
}