import { MAX_TURNS, type Player, type RoomState, type Team } from '../types/game';
import type { ScreenProps } from './LobbyScreen';
import { Countdown } from './Countdown';
import { Leaderboard } from './Leaderboard';
import { Standings } from './Standings';
import { TeamRow } from './TeamRow';
import { WordInput } from './WordInput';

export function playersOf(room: RoomState, team: Team): (Player | undefined)[] {
  return team.slots.map((id) => (id ? room.players[id] : undefined));
}

/** Race for 2-4 teams: the first team to match takes first place, and so on. */
export function RaceScreen({ api, room, playerId, run }: ScreenProps) {
  const turns = room.rounds.at(-1)?.turns ?? [];
  const sent = room.submitted.includes(playerId);
  const myTeam = room.teams.find((t) => t.slots.includes(playerId));
  const place = myTeam?.place ?? null;
  const finished = room.phase === 'finished';
  const last = room.turn > 1 ? turns.find((t) => t.number === room.turn - 1)?.results.find((r) => r.teamId === myTeam?.id) : undefined;
  const tried = turns.flatMap((t) => t.results.filter((r) => r.teamId === myTeam?.id));

  let status = '';
  if (place !== null) status = `Tebrikler, ${place}. bitirdiniz! Diğer takımlar bekleniyor.`;
  else if (sent) status = 'Kelimen gönderildi. Tur bitince yenisi başlar.';
  else if (myTeam?.slots.includes(null)) status = 'Takım arkadaşının koltuğu boş. Turlar ilerler ama eşleşme olmaz.';

  return (
    <div className="space-y-5">
      <div className="race-paper fixed inset-0 -z-10 mb-0!" aria-hidden="true" />

      <header className="grid items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
        <div className="text-right lg:order-last">
          <button
            className="rounded-lg border-2 border-orange-200 bg-white px-4 py-1.5 text-sm font-semibold shadow-sm hover:bg-orange-50"
            onClick={() => run(api.leave())}
          >
            Oyundan Çık
          </button>
          {!finished && <p className="exit-note mt-1 text-xs">Çıkarsan oyun herkes için biter.</p>}
        </div>
        <div className="flex items-center justify-center gap-4 lg:col-start-2">
          <div className="space-y-1 text-center">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <h1 className="race-title text-4xl sm:text-5xl">TUTTUR</h1>
              <p className="rounded-lg border-2 border-amber-600 bg-amber-300 px-3 py-1 text-lg font-extrabold">
                {finished ? 'BİTTİ' : `TUR ${room.turn}/${MAX_TURNS}`}
              </p>
            </div>
            <p className="rule-text text-sm sm:text-base">Takım arkadaşınla aynı kelimeyi yaz, ortak kelimede kazan.</p>
          </div>
          {!finished && <Countdown room={room} />}
        </div>
      </header>

      {finished ? (
        <Standings room={room} playerId={playerId} onReplay={() => run(api.start())} />
      ) : (
        <>
          <div className="grid items-start gap-5 lg:grid-cols-[18rem_1fr]">
            <Leaderboard room={room} playerId={playerId} />
            <div className="flex min-w-0 flex-col gap-4">
              {room.teams.map((team) => (
                <TeamRow key={team.id} room={room} team={team} playerId={playerId} />
              ))}
            </div>
          </div>

          <section className="race-card sticky bottom-3 z-10 mx-auto max-w-xl space-y-2 p-3 sm:p-4">
            {place === null && last && (
              <p className="text-center break-words">
                Geçen tur: <strong>{last.words.map((w) => w ?? '—').join(' / ')}</strong>
              </p>
            )}
            {place === null && (
              <WordInput
                label="Kelimeniz:"
                keepFocus
                turn={room.turn}
                disabled={sent || !api.connected || room.phase !== 'playing'}
                onSubmit={(word) => run(api.submit(word, room.turn))}
                onTyping={api.typing}
              />
            )}
            {status && <p role="status" className="text-center text-sm font-semibold">{status}</p>}
            {place === null && tried.length > 1 && (
              <p className="text-center text-xs break-words text-stone-600">
                Denediğiniz: {tried.map((r) => r.words.map((w) => w ?? '—').join(' / ')).reverse().join(' · ')}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
