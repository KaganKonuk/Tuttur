import type { MatchSummary as Summary } from '../types/game';

type TeamResult = Summary['teams'][number];

function statusOf(team: TeamResult, free: boolean): string {
  if (team.matchedTurn !== null) return `${team.matchedTurn}. turda ${free ? 'eşleşti' : 'tutturdu'}`;
  return team.place !== null ? 'Tutturamadı' : 'Sıralama dışı';
}

/** The last match in the lobby: a column per player, a row per round. The box scrolls both ways; names and round numbers stay in view. */
export function MatchSummary({ summary }: { summary: Summary }) {
  const free = summary.teamCount === 1;
  const teams = summary.teams.map((team) => ({
    ...team,
    players: team.players.flatMap((player, seat) => (player ? [{ ...player, seat }] : [])),
  }));
  const status = (team: TeamResult) => (
    <span className={`text-xs ${team.matchedTurn !== null ? 'text-success-text' : 'text-muted'}`}>{statusOf(team, free)}</span>
  );

  return (
    <section aria-label="Önceki maç" className="race-card space-y-2 bg-rail p-3">
      <h2 className="font-bold">Önceki maç {free && teams[0] && <>· {status(teams[0])}</>}</h2>
      <div
        tabIndex={0}
        role="region"
        aria-label="Turlar ve kelimeler"
        className="max-h-[clamp(12rem,calc(100dvh-20rem),26rem)] overflow-auto overscroll-contain rounded-xl bg-page"
      >
        <table className="min-w-full border-separate border-spacing-0 text-center text-sm font-semibold whitespace-nowrap">
          <thead className="sticky top-0 z-10 font-bold">
            <tr>
              <th scope="col" rowSpan={free ? 1 : 2} className="sticky left-0 z-10 border-r-2 border-b-2 border-line bg-rail px-3 py-1.5">Tur</th>
              {!free && teams.map((team) => (
                <th key={team.id} scope="colgroup" colSpan={team.players.length} className="border-r-2 border-line bg-rail px-3 pt-1.5">
                  <span className="block">{team.place !== null && `${team.place}. `}Takım {team.id + 1}</span>
                  {status(team)}
                </th>
              ))}
              {free && <Names teams={teams} />}
            </tr>
            {!free && <tr><Names teams={teams} /></tr>}
          </thead>
          <tbody>
            {Array.from({ length: summary.turns }, (_, i) => i + 1).map((number) => {
              const results = summary.rounds.find((r) => r.number === number)?.results ?? [];
              return (
                <tr key={number}>
                  <th scope="row" className="sticky left-0 border-r-2 border-b border-line bg-rail px-3 py-1.5 font-bold tabular-nums">{number}</th>
                  {teams.flatMap((team) => {
                    const result = results.find((r) => r.teamId === team.id);
                    return team.players.map((player, p) => {
                      const word = result?.words[player.seat];
                      // Empty: not playing then (already matched, or not there yet). Dash: no answer.
                      return (
                        <td
                          key={`${team.id}-${player.seat}`}
                          className={`border-b border-line px-3 py-1.5 ${p === team.players.length - 1 ? 'border-r-2' : ''} ${result?.matched && word ? 'bg-success-soft font-bold text-success-text' : ''}`}
                        >
                          {word === undefined ? '' : (word ?? '—')}
                        </td>
                      );
                    });
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Names({ teams }: { teams: { id: number; players: { id: string; nickname: string }[] }[] }) {
  return teams.flatMap((team) =>
    team.players.map((player, p) => (
      <th key={`${team.id}-${player.id}`} scope="col" className={`border-b-2 border-line bg-rail px-3 py-1.5 ${p === team.players.length - 1 ? 'border-r-2' : ''}`}>
        {player.nickname}
      </th>
    )),
  );
}
