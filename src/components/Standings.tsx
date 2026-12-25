import { scoreOf } from '../lib/ranking';
import type { MatchSummary, PlayerId } from '../types/game';
import { Avatar } from './Avatar';
import { Medal } from './Leaderboard';

interface Props {
  summary: MatchSummary;
  playerId: PlayerId;
}

/** The word a team matched on, or what its players wrote in the last turn in which either of them answered. */
function lastWord({ rounds }: MatchSummary, teamId: number): string {
  const result = rounds
    .flatMap((r) => r.results)
    .filter((r) => r.teamId === teamId && r.words.some((w) => w !== null))
    .at(-1);
  if (!result) return '—';
  return result.matched ? result.words[0]! : result.words.map((w) => w ?? '—').join(' / ');
}

/** Winners and ranking of a multi-team match. Drawn from the summary only, so nothing that happens in the room changes it. */
export function Standings({ summary, playerId }: Props) {
  const { teams } = summary;
  const winners = teams.filter((t) => t.place === 1);
  const matched = winners[0]?.matchedTurn ?? null;
  const tieBreak = teams.some((t) => t.place !== null && t.matchedTurn === null);

  return (
    <section aria-label="Maç sonucu" className="race-card @container space-y-5 p-4 text-center sm:p-6">
      <div className="space-y-2">
        <p className="font-semibold">Oyun bitti</p>
        <h2 className="race-title text-3xl">
          {winners.length === 0
            ? 'Kazanan yok'
            : `🏆 ${winners.map((t) => `Takım ${t.id + 1}`).join(' ve ')} ${winners.length > 1 ? 'berabere!' : 'kazandı!'}`}
        </h2>
        {winners.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {winners.flatMap((t) => t.players).map((p) => p && (
              <li key={p.id} className="flex min-w-0 items-center gap-2 font-bold">
                <Avatar avatar={p.avatar} active={p.id === playerId} size="size-12" />
                <span className="min-w-0 wrap-anywhere">{p.nickname}</span>
              </li>
            ))}
          </ul>
        )}
        <p>
          {winners.length === 0
            ? 'Sıralamaya girecek tam kadrolu takım yoktu.'
            : matched !== null ? `${matched}. turda tutturdular.` : 'Hiçbir takım tutturamadı.'}
        </p>
      </div>
      {/* Narrow cards show each team as a block with the headings beside the values. */}
      <table className="w-full text-left text-sm @max-lg:block">
        <thead className="text-muted @max-lg:sr-only">
          <tr>
            <th className="p-2">Sıra</th><th className="p-2">Takım</th><th className="p-2">Oyuncular</th>
            <th className="p-2">Tur</th><th className="p-2">Son kelime</th><th className="p-2 text-right">Puan</th>
          </tr>
        </thead>
        <tbody className="@max-lg:block @max-lg:space-y-2">
          {teams.map((team) => {
            const ranked = team.place !== null;
            const mine = team.players.some((p) => p?.id === playerId);
            const cell = 'p-2 align-middle @max-lg:py-0.5';
            const label = (text: string) => <span className="mr-1 text-muted @lg:hidden" aria-hidden="true">{text}:</span>;
            return (
              <tr
                key={team.id}
                className={`border-t border-line @max-lg:grid @max-lg:grid-cols-[auto_minmax(0,1fr)] @max-lg:items-center @max-lg:rounded-xl @max-lg:border-2 @max-lg:py-2 ${mine ? 'bg-accent-soft @max-lg:border-accent' : ''}`}
              >
                <td className={`${cell} w-14`}>{ranked ? <Medal place={team.place!} /> : <span className="block w-10 text-center font-bold">—</span>}</td>
                <td className={`${cell} font-bold whitespace-nowrap`}>Takım {team.id + 1}{mine && ' (sen)'}</td>
                <td className={`${cell} @max-lg:col-span-2`}>
                  <ul className="space-y-1 @max-lg:flex @max-lg:flex-wrap @max-lg:gap-x-3">
                    {team.players.map((p, i) => (
                      <li key={i} className="flex min-w-0 items-center gap-2">
                        <Avatar avatar={p?.avatar} active={p?.id === playerId} size="size-7" />
                        <span className={`min-w-0 wrap-anywhere ${p ? '' : 'text-muted'}`}>{p?.nickname ?? 'Boş koltuk'}</span>
                      </li>
                    ))}
                  </ul>
                </td>
                <td className={`${cell} @max-lg:col-span-2 ${team.matchedTurn !== null ? 'font-semibold text-success-text' : ''}`}>
                  {label('Tur')}{team.matchedTurn !== null ? `${team.matchedTurn}. tur` : ranked ? 'Tutturamadı' : 'Sıralama dışı'}
                </td>
                <td className={`${cell} wrap-anywhere @max-lg:col-span-2`}>{label('Son kelime')}{lastWord(summary, team.id)}</td>
                <td className={`${cell} font-bold @max-lg:col-span-2 @lg:text-right`}>{label('Puan')}{ranked ? scoreOf(team.matchedTurn) : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-sm text-muted">
        Erken tutturan daha çok puan alır: 1. turda 10, 10. turda 1.
        {tieBreak && ' Tutturamayanlarda çok kelime gönderen, eşitlikte daha hızlı olan üsttedir.'}
      </p>
    </section>
  );
}
