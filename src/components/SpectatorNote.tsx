import type { ReactNode } from 'react';

/** Shown to spectators where players have their word box. */
export function SpectatorNote({ children }: { children?: ReactNode }) {
  return (
    <div role="status" className="space-y-2 text-center">
      <p className="font-bold">👁 İzleyicisin</p>
      <p className="text-sm text-muted">Maç bitene kadar kelime yazamaz, koltuğa geçemez ve sohbete mesaj gönderemezsin.</p>
      {children}
    </div>
  );
}
