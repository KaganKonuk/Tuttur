import type { RoomApi, Run } from '../App';

/** Leaves the running match but not the room. */
export function LobbyReturnButton({ api, run, className }: { api: RoomApi; run: Run; className: string }) {
  return (
    <button type="button" className={className} title="Maçtan çık, odada kal" disabled={!api.connected} onClick={() => run(api.leaveMatch())}>
      Lobiye dön
    </button>
  );
}
