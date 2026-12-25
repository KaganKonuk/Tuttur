import { useEffect, useRef, useState } from 'react';
import type { RoomApi } from '../App';
import { ERROR_MESSAGES } from '../lib/errors';
import { MAX_CHAT_LENGTH, type PlayerId, type RoomState } from '../types/game';
import { Avatar } from './Avatar';

interface Props {
  api: RoomApi;
  room: RoomState;
  playerId: PlayerId;
  /** Kept by App, so a half-written message survives a change of screen. */
  draft: string;
  onDraft: (update: (draft: string) => string) => void;
  /** Height and position, which depend on the screen around it. */
  className: string;
}

/** Room chat, on every screen once a room exists. During a match it can only be read; the server refuses messages too. */
export function Chat({ api, room, playerId, draft, onDraft, className }: Props) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const atEnd = useRef(true);
  const open = room.phase === 'lobby' || room.phase === 'finished';
  const newest = room.chat.at(-1);

  // Follow new messages, unless the reader has scrolled up to older ones.
  useEffect(() => {
    if (list.current && (atEnd.current || newest?.playerId === playerId)) list.current.scrollTop = list.current.scrollHeight;
  }, [newest?.id]);

  const send = async () => {
    if (sending || !draft.trim()) return;
    setSending(true);
    setError('');
    const result = await api.sendChat(draft);
    if (result.ok) onDraft((now) => (now === draft ? '' : now));
    else setError(result.error === 'INVALID_INPUT' ? 'Bu mesaj gönderilemedi.' : ERROR_MESSAGES[result.error]);
    setSending(false);
  };

  return (
    <section aria-label="Sohbet" className={`race-card flex min-w-0 flex-col gap-2 p-3 ${className}`}>
      <h2 className="font-bold">Sohbet</h2>
      <ul
        ref={list}
        role="log"
        tabIndex={0}
        aria-label="Mesajlar"
        className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain rounded-xl bg-page p-2"
        onScroll={(e) => {
          const el = e.currentTarget;
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
        }}
      >
        {room.chat.length === 0 && <li className="text-sm text-muted">Henüz mesaj yok.</li>}
        {room.chat.map((m) => (
          <li key={m.id} className="flex items-start gap-2 text-sm">
            <Avatar avatar={m.avatar} active={m.playerId === playerId} size="size-7" />
            <span className={`min-w-0 rounded-xl px-2 py-1 ${m.playerId === playerId ? 'bg-accent-soft' : 'bg-card'}`}>
              <strong className="block text-xs wrap-anywhere">{m.nickname}{m.playerId === playerId && ' (sen)'}</strong>
              <span className="wrap-anywhere">{m.text}</span>
            </span>
          </li>
        ))}
      </ul>
      {!open && <p className="text-center text-sm text-muted">Sohbet oyun bitince açılır.</p>}
      {open && <form
        className="flex gap-2 sm:flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <input
          className="min-w-0 max-sm:flex-1"
          aria-label="Mesajın"
          placeholder="Mesaj yaz..."
          value={draft}
          maxLength={MAX_CHAT_LENGTH}
          autoComplete="off"
          onChange={(e) => {
            const { value } = e.target;
            onDraft(() => value);
          }}
        />
        <button className="btn shrink-0" aria-label="Mesajı gönder" disabled={sending || !api.connected || !draft.trim()}>Gönder</button>
      </form>}
      {open && error && <p role="alert" className="text-sm text-warning-text">{error}</p>}
    </section>
  );
}
