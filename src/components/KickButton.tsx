import { useEffect, useRef, useState } from 'react';

/** Host only: removes a player from the room, after asking. */
export function KickButton({ nickname, onKick }: { nickname: string; onKick: () => void }) {
  const [asking, setAsking] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (asking) dialog.current?.showModal();
  }, [asking]);

  return (
    <>
      <button
        type="button"
        className="ml-auto grid size-7 shrink-0 place-items-center rounded-lg border-2 border-line bg-card text-xs font-semibold hover:bg-rail"
        aria-label={`${nickname} adlı oyuncuyu odadan çıkar`}
        title="Odadan çıkar"
        onClick={() => setAsking(true)}
      >
        ✕
      </button>
      {asking && (
        <dialog
          ref={dialog}
          aria-label="Oyuncuyu çıkar"
          className="race-card m-auto w-[calc(100%-2rem)] max-w-sm space-y-4 p-6 text-center text-base text-fg backdrop:bg-page/70"
          onClose={() => setAsking(false)}
        >
          <p className="font-bold wrap-anywhere">{nickname} odadan çıkarılsın mı?</p>
          <div className="flex justify-center gap-3">
            <button type="button" className="btn-secondary mx-0!" autoFocus onClick={() => dialog.current?.close()}>Vazgeç</button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                dialog.current?.close();
                onKick();
              }}
            >
              Çıkar
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
