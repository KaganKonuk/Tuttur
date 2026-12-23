import { WINNING_SCORE } from '../types/game';
import type { ScreenProps } from './LobbyScreen';
import { TeamStatus } from './TeamStatus';
import { WordInput } from './WordInput';

export function GameScreen({ api, room, playerId, run }: ScreenProps) {
  const round = room.rounds.at(-1);
  const turnNumber = (round?.turns.length ?? 0) + 1;
  const sent = room.submitted.includes(playerId);
  const winners = room.winnerTeamIds.map((id) => `Team ${id + 1}`).join(' and ');
  const history = room.rounds.flatMap((r) => r.turns.map((turn) => ({ round: r.number, turn }))).reverse();

  return (
    <div className="space-y-4">
      {room.phase === 'finished' ? (
        <section className="space-y-2">
          <h2 className="text-2xl font-bold">{winners} {room.winnerTeamIds.length > 1 ? 'win together' : 'wins'}</h2>
          {room.hostId === playerId ? (
            <button className="btn" onClick={() => run(api.start())}>Play again</button>
          ) : (
            <p>Waiting for the host to start a new match.</p>
          )}
        </section>
      ) : (
        <>
          <h2 className="font-semibold">
            {room.teamCount === 1
              ? `Turn ${turnNumber}. Find the same word together.`
              : `Round ${round?.number}, turn ${turnNumber}. First to ${WINNING_SCORE} wins.`}
          </h2>
          <WordInput disabled={sent || !api.connected} onSubmit={(word) => run(api.submit(word))} />
          {sent && <p role="status">Word sent. Waiting for the others.</p>}
        </>
      )}

      <TeamStatus room={room} playerId={playerId} />

      <ol className="space-y-2">
        {history.map(({ round: number, turn }) => (
          <li key={`${number}-${turn.number}`} className="border-t border-slate-300 pt-2 dark:border-slate-700">
            <p className="text-sm">{room.teamCount > 1 && `Round ${number}, `}Turn {turn.number}</p>
            {turn.results.map((r) => (
              <p key={r.teamId} className={r.matched ? 'font-bold text-emerald-700 dark:text-emerald-400' : ''}>
                Team {r.teamId + 1}: {r.words[0]} / {r.words[1]} {r.matched && '(match)'}
              </p>
            ))}
          </li>
        ))}
      </ol>

      <button
        className="underline"
        onClick={() => run(api.leave())}
      >
        Leave room (ends the match for everyone)
      </button>
    </div>
  );
}