import type { SlotIndex } from '../types/game';
import type { ScreenProps } from './LobbyScreen';
import { TeamSlot } from './TeamSlot';

/** `locked` only shows the seats, for the lobby during a match. Seats of every team, plus the host's dice. In Serbest the seats only matter to players on the bench. */
export function TeamPicker({ api, room, playerId, run, locked = false }: ScreenProps & { locked?: boolean }) {
  const duo = room.teamCount === 1;
  const seated = (id: string) => room.teams.some((t) => t.slots.includes(id));
  const canMove = !locked && (!duo || !seated(playerId));
  const canDeal = !locked && (!duo || !Object.keys(room.players).every(seated));
  return (
    <div className="space-y-6">
      <div className="space-y-6">
        {room.teams.map((team) => (
          <section
            key={team.id}
            aria-label={duo ? 'Oyuncular' : undefined}
            className="card space-y-2"
          >
            {!duo && <h3 className="font-semibold">Takım {team.id + 1}</h3>}
            <div className={`grid grid-cols-2 gap-2 ${duo ? '' : 'sm:grid-cols-1 xl:grid-cols-2'}`}>
              {team.slots.map((id, slot) => (
                <TeamSlot
                  key={slot}
                  player={id ? room.players[id] : undefined}
                  isMe={id === playerId}
                  onTake={canMove ? () => run(api.switchTeam(team.id, slot as SlotIndex)) : undefined}
                  onVacate={duo || locked ? undefined : () => run(api.vacate())}
                  onKick={!locked && id && id !== playerId && room.hostId === playerId ? () => run(api.kick(id)) : undefined}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
      {canDeal && room.hostId === playerId && (
        <button className="btn-secondary" disabled={!api.connected} onClick={() => run(api.shuffle())}>
          <span aria-hidden="true">🎲</span> {duo ? 'Rastgele dağıt' : 'Takımları karıştır'}
        </button>
      )}
    </div>
  );
}
