import type { PlayerId, RoomState } from '../types/game';

export function TeamStatus({ room, playerId }: { room: RoomState; playerId: PlayerId }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {room.teams.map((team) => (
        <li key={team.id} className={`rounded-md border p-2 ${team.slots.includes(playerId) ? 'border-indigo-500' : 'border-slate-400'}`}>
          <p className="flex justify-between font-semibold">
            <span>Team {team.id + 1}</span>
            {room.teamCount > 1 && <span aria-label="score">{team.score}</span>}
          </p>
          {team.slots.map((id) => {
            const player = id ? room.players[id] : undefined;
            if (!player) return null;
            const status = !player.connected ? 'offline' : room.phase !== 'playing' ? '' : room.submitted.includes(player.id) ? 'sent' : 'thinking';
            return (
              <p key={player.id} className="flex justify-between gap-2 text-sm">
                <span className="truncate">{player.nickname}</span>
                <span>{status}</span>
              </p>
            );
          })}
        </li>
      ))}
    </ul>
  );
}