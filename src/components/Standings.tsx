import { ranked } from '../lib/ranking';
import type { PlayerId, RoomState } from '../types/game';
import { Avatar } from './Avatar';
import { Medal } from './Leaderboard';
import { playersOf } from './RaceScreen';

/** Final standings, shown when the race is over. */
export function Standings({ room, playerId, onReplay }: { room: RoomState; playerId: PlayerId; onReplay: () => void }) {
  const turns = room.rounds.flatMap((r) => r.turns);
  const matchOf = (teamId: number) => {
    const turn = turns.find((t) => t.results.some((r) => r.teamId === teamId && r.matched));
    return turn && { number: turn.number, word: turn.results.find((r) => r.teamId === teamId)?.words[0] };
  };
  const teams = ranked(room.teams).filter((t) => playersOf(room, t).some((p) => p));
  const winners = teams.filter((t) => t.place === 1).map((t) => `Takım ${t.id + 1}`);
  const tieBreak = teams.some((t) => t.place !== null && !matchOf(t.id));

  return (
    <section className="race-card mx-auto max-w-xl space-y-5 p-6 text-center">
      <div>
        <p className="font-semibold">Oyun bitti</p>
        <h2 className="race-title text-3xl">
          {winners.length === 0 ? 'Kazanan yok' : `🏆 ${winners.join(' ve ')} ${winners.length > 1 ? 'berabere!' : 'kazandı!'}`}
        </h2>
      </div>
      <ol className="space-y-2 text-left">
        {teams.map((team) => {
          const match = matchOf(team.id);
          const average = team.sent > 0 ? (team.answerMs / team.sent / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) : null;
          return (
            <li
              key={team.id}
              className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2 ${team.place === 1 ? 'border-amber-500 bg-amber-100' : 'border-orange-100 bg-white'}`}
            >
              {team.place !== null ? <Medal place={team.place} /> : <span className="w-10 text-center font-bold">—</span>}
              <span className="hidden -space-x-3 sm:flex">
                {playersOf(room, team).map((p, i) => <Avatar key={i} avatar={p?.avatar} size="size-10" />)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Takım {team.id + 1}{team.slots.includes(playerId) && ' (senin takımın)'}</span>
                <span className="block truncate text-sm text-stone-600">
                  {playersOf(room, team).map((p) => p?.nickname ?? 'Boş koltuk').join(' ve ')}
                </span>
              </span>
              <span className="min-w-0 text-right text-sm">
                {match ? (
                  <><strong className="block break-words">{match.word}</strong>{match.number}. turda</>
                ) : (
                  <><strong className="block">{team.place !== null ? 'Eşleşemedi' : 'Sıralama dışı'}</strong>{team.sent} kelime{average && `, ort. ${average} sn`}</>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      {tieBreak && (
        <p className="text-sm text-stone-600">
          Eşleşen takımlar önce gelir. Eşleşemeyenlerde çok kelime gönderen, eşitlikte daha hızlı olan üsttedir.
        </p>
      )}
      {room.hostId === playerId ? (
        <button className="race-send w-full py-3 text-lg" onClick={onReplay}>Tekrar Oyna</button>
      ) : (
        <p>Oda sahibinin yeni oyun başlatması bekleniyor.</p>
      )}
    </section>
  );
}
