import { useEffect, useRef } from 'react';

interface Props {
  disabled: boolean;
  onJoin: () => void;
  onDismiss: () => void;
}

/** Asks a spectator whether to play along in Serbest. Escape and "İzlemeye devam et" both mean no. */
export function JoinMatchDialog({ disabled, onJoin, onDismiss }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="join-match-title"
      className="race-card m-auto w-[calc(100%-2rem)] max-w-sm space-y-4 p-6 text-center text-fg backdrop:bg-page/70"
      onCancel={(e) => {
        e.preventDefault();
        onDismiss();
      }}
    >
      <h2 id="join-match-title" className="text-xl font-extrabold">Maça katılmak ister misin?</h2>
      <p>Bu maçta boş yer var. Katılırsan sıradaki turda oynamaya başlarsın.</p>
      <button type="button" className="btn w-full" disabled={disabled} onClick={onJoin}>Katıl</button>
      <button type="button" className="btn-secondary" onClick={onDismiss}>İzlemeye devam et</button>
    </dialog>
  );
}
