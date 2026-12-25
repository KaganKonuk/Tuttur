import type { ReactNode } from 'react';
import type { RoomApi, Run } from '../App';
import { emptySeats } from '../lib/match';
import { inviteLink } from '../lib/invite';
import { capacityOf } from '../lib/modes';
import { FREE_SIZE, type PlayerId, type RoomState } from '../types/game';
import { ModeSwitch } from './ModeSwitch';
import { TeamPicker } from './TeamPicker';

export interface ScreenProps {
  api: RoomApi;
  room: RoomState;
  playerId: PlayerId;
  run: Run;
  /** What went wrong last. Only given to the match screens; elsewhere App shows it. */
  error?: string | undefined;
  /** Shows a short popup. */
  notify?: (text: string) => void;
  /** Only given to the multi-team game, which places the chat in its own layout. */
  chat?: ReactNode;
}

/** Who runs the room, e.g. "Host: Selin". */
export function HostName({ room }: { room: RoomState }) {
  return <p><strong className="font-extrabold wrap-anywhere">Host: {room.players[room.hostId]?.nickname}</strong></p>;
}

function RoomCode({ room, notify }: Pick<ScreenProps, 'room' | 'notify'>) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(location.origin, room.code));
      notify?.('Davet bağlantısı kopyalandı.');
    } catch {
      // Browsers only allow this on HTTPS and localhost.
      notify?.('Bağlantı kopyalanamadı. Oda kodunu elle paylaş.');
    }
  };
  return (
    <div className="card space-y-1 text-center">
      <p>Oda kodu <strong className="block text-3xl tracking-widest text-accent-hover select-all">{room.code}</strong></p>
      <HostName room={room} />
      <button type="button" className="text-sm font-semibold text-accent-hover underline" onClick={copy}>Davet bağlantısını kopyala</button>
    </div>
  );
}

export function LobbyScreen(props: ScreenProps) {
  const { api, room, playerId, run } = props;
  const ready = Object.values(room.players).every((p) => p.connected);
  const isHost = room.hostId === playerId;
  const duo = room.teamCount === 1;
  const count = Object.keys(room.players).length;
  const empty = emptySeats(room);
  const viewing = (room.viewing ?? []).map((id) => room.players[id]?.nickname).join(', ');

  // Back here during a match: everything waits until it is over.
  if (room.phase !== 'lobby') {
    return (
      <div className={duo ? 'space-y-4' : 'space-y-6'}>
        <RoomCode {...props} />
        <div role="status" className="card space-y-1 text-center">
          <p className="font-bold">Maç sürüyor</p>
          <p className="text-sm text-muted">Lobiye döndün. Koltuklar, sohbet ve yeni maç, bu maç bitince açılır.</p>
        </div>
        <TeamPicker {...props} locked />
        <div className="flex flex-wrap justify-center gap-3">
          <button className="btn-secondary mx-0!" disabled={!api.connected} onClick={() => run(api.watchMatch())}>Maçı izle</button>
          <button className="btn-secondary mx-0!" onClick={() => run(api.leave())}>Odadan ayrıl</button>
        </div>
      </div>
    );
  }

  return (
    <div className={duo ? 'space-y-4' : 'space-y-6'}>
      <RoomCode {...props} />
      {isHost && <ModeSwitch {...props} />}
      <TeamPicker {...props} />
      {duo && (
        <p role="status" className="text-center font-semibold">
          {count < 2 ? 'Diğer oyuncular bekleniyor. Oda kodunu paylaş.' : `${count} oyuncu hazır (en fazla ${FREE_SIZE}).`}
        </p>
      )}
      {count > capacityOf(room.teamCount) && <p className="text-center text-sm">Odada koltuktan fazla oyuncu var. Koltuk bulamayanlar maçı izler.</p>}
      {empty > 0 && <p id="start-reason" role="status" className="text-center font-semibold">Başlamak için tüm takımlar dolmalı: {empty} boş koltuk var.</p>}
      {viewing && <p role="status" className="text-center font-semibold wrap-anywhere">Sonuç ekranındakiler bekleniyor: {viewing}.</p>}
      <div className={duo ? 'space-y-4' : 'space-y-5 pt-2'}>
        {isHost ? (
          <button className="btn w-full" aria-describedby={empty > 0 ? 'start-reason' : undefined} disabled={!ready || empty > 0 || !!viewing || !api.connected} onClick={() => run(api.start())}>
            {room.lastMatchSummary?.teamCount === room.teamCount ? 'Tekrar oyna' : 'Oyunu başlat'}
          </button>
        ) : (
          <p className="text-center">
            {duo
              ? 'Oyunu oda sahibi başlatır.'
              : room.teams.some((t) => t.slots.includes(null))
                ? 'Koltuklar dolunca oyun başlayabilir.'
                : 'Oda sahibinin oyunu başlatması bekleniyor.'}
          </p>
        )}
        <button className="btn-secondary" onClick={() => run(api.leave())}>Odadan ayrıl</button>
      </div>
    </div>
  );
}