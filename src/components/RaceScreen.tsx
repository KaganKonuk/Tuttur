import { MAX_TURNS, type Player, type RoomState, type Team } from '../types/game';
import { endsWithout, isSpectator } from '../lib/match';
import { Bench } from './Bench';
import { Countdown } from './Countdown';
import { Leaderboard } from './Leaderboard';
import { LobbyReturnButton } from './LobbyReturnButton';
import type { ScreenProps } from './LobbyScreen';
import { SpectatorNote } from './SpectatorNote';
import { TeamRow } from './TeamRow';
import { TurnPopup } from './TurnPopup';
import { WordInput } from './WordInput';

export function playersOf(room: RoomState, team: Team): (Player | undefined)[] {
  return team.slots.map((id) => (id ? room.players[id] : undefined));
}

/** Race for 2-4 teams: the first team to match takes first place, and so on. */
export function RaceScreen({ api, room, playerId, run, error, chat }: ScreenProps) {
  const watching = isSpectator(room, playerId);
  const spectators = Object.keys(room.players).some((id) => isSpectator(room, id));
  const sent = room.submitted.includes(playerId);
  const myTeam = room.teams.find((t) => t.slots.includes(playerId));
  const place = myTeam?.place ?? null;

  let status = '';
  if (place !== null) status = `Tebrikler, ${place}. bitirdiniz! Diğer takımlar bekleniyor.`;
  else if (sent) status = 'Kelimen gönderildi. Tur bitince yenisi başlar.';
  else if (myTeam?.slots.includes(null)) status = 'Takım arkadaşının koltuğu boş. Turlar ilerler ama eşleşme olmaz.';

  // The game is as tall as the window: header, ranking, then the teams, which alone scroll, above the dock. Nothing is laid
  // over the teams. Low windows get a tighter version (`short:`), so the word box stays in view; only tiny ones scroll as a page. On phones the chat follows below the game, outside its height.
  return (
    <div className="relative flex h-[calc(100dvh-2rem)] flex-col gap-5 max-sm:min-h-[30rem] max-sm:gap-3 sm:min-h-80 short:gap-3">
      <header className="grid shrink-0 items-center gap-3 lg:grid-cols-[1fr_auto_1fr] short:sm:max-lg:grid-cols-[1fr_auto]">
        <div className="flex items-center justify-between gap-3 short:max-lg:flex-wrap short:max-lg:justify-end short:max-lg:gap-x-2 short:max-lg:gap-y-1 short:sm:max-lg:order-last lg:order-last lg:w-max lg:flex-col lg:items-stretch lg:gap-1 lg:self-start lg:justify-self-end">
          <LobbyReturnButton api={api} run={run} className="ml-auto shrink-0 rounded-lg border-2 border-line bg-card px-4 py-1.5 text-sm font-semibold shadow-sm hover:bg-rail lg:ml-0" />
          <button
            className="shrink-0 rounded-lg border-2 border-line bg-card px-4 py-1.5 text-sm font-semibold shadow-sm hover:bg-rail"
            onClick={() => run(api.leave())}
          >
            Oyundan Çık
          </button>
          {!watching && <p className="exit-note text-xs max-lg:order-first short:max-lg:order-last short:max-lg:w-full short:max-lg:text-right lg:max-w-52 lg:text-center">Çıkarsan oyun herkes için biter.{endsWithout(room, playerId) ? ' Lobiye dönersen de.' : ' Lobiye dönersen sürer.'}</p>}
        </div>
        <div className="flex items-center justify-center gap-4 lg:col-start-2">
          <div className="space-y-1 text-center">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <h1 className="race-title text-4xl sm:text-5xl short:text-3xl!">TUTTUR</h1>
              <p className="rounded-lg border-2 border-accent-hover bg-accent text-accent-ink px-3 py-1 text-lg font-extrabold">
                TUR {room.turn}/{MAX_TURNS}
              </p>
            </div>
            <p className="rule-text text-sm sm:text-base short:hidden">Takım arkadaşınla aynı kelimeyi yaz, ortak kelimede kazan.</p>
          </div>
          <Countdown room={room} compact />
        </div>
      </header>

      {room.phase === 'transition' && <TurnPopup room={room} playerId={playerId} />}

      {/* Phones: ranking, game, chat. Otherwise the chat is a rail on the left, and wide screens also put the ranking beside the game. */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-5 max-sm:gap-3 short:gap-3 sm:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_16rem_minmax(0,1fr)] 2xl:grid-cols-[15rem_19rem_minmax(0,1fr)]"
      >
        <div className="min-w-0 space-y-3 sm:col-start-2 sm:row-start-1 xl:row-span-2 xl:min-h-0 xl:overflow-y-auto">
          <Leaderboard room={room} playerId={playerId} />
          {spectators && <Bench room={room} playerId={playerId} row />}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-4 short:gap-3 sm:col-start-2 sm:row-start-2 xl:col-start-3 xl:row-span-2 xl:row-start-1">
          <div
            role="region"
            aria-label="Takımlar"
            tabIndex={0}
            className="flex min-h-0 flex-col flex-1 gap-4 overflow-y-auto"
          >
            {room.teams.map((team) => (
              <TeamRow key={team.id} room={room} team={team} playerId={playerId} />
            ))}
          </div>

          <section aria-label="Kelime gönder" className="race-card mx-auto w-full max-w-xl shrink-0 space-y-2 p-3 sm:p-4 short:p-2.5!">
            {watching && <SpectatorNote />}
            {place === null && !watching && (
              <WordInput
                label="Kelimeniz:"
                keepFocus
                turn={room.turn}
                disabled={sent || !api.connected || room.phase !== 'playing'}
                onSubmit={(word) => run(api.submit(word, room.turn))}
                onTyping={api.typing}
              />
            )}
            {error && <p role="alert" className="text-center text-sm font-semibold text-warning-text">{error}</p>}
            {status && <p role="status" className="text-center text-sm font-semibold">{status}</p>}
          </section>
        </div>
        <div className="min-w-0 max-sm:absolute max-sm:inset-x-0 max-sm:top-full max-sm:py-5 sm:col-start-1 sm:row-start-1 sm:row-span-2 sm:min-h-0">{chat}</div>
      </div>
    </div>
  );
}
