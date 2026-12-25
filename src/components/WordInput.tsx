import { useEffect, useRef, useState } from 'react';
import { MAX_RAW_LENGTH, normalizeWord } from '../lib/normalize';

interface Props {
  /** The input is cleared whenever this changes. */
  turn: number;
  disabled: boolean;
  onSubmit: (word: string) => Promise<boolean>;
  /** Visible label in front of the input. */
  label?: string;
  /** For timed turns: stay focused (and keep a phone's keyboard open) between turns. */
  keepFocus?: boolean;
  /** Told whenever the input goes from empty to non-empty or back. */
  onTyping?: (typing: boolean) => void;
}

export function WordInput({ turn, disabled, onSubmit, label, keepFocus = false, onTyping }: Props) {
  const [word, setWord] = useState('');
  const [sending, setSending] = useState(false);
  const key = normalizeWord(word);
  const blocked = disabled || sending || key === null;
  const input = useRef<HTMLInputElement>(null);
  const hasText = word.trim() !== '';

  useEffect(() => setWord(''), [turn]);
  useEffect(() => {
    if (keepFocus && !disabled) input.current?.focus();
  }, [keepFocus, disabled]);
  useEffect(() => {
    onTyping?.(hasText);
    // Only transitions matter; onTyping is a new function on every render.
  }, [hasText]);

  return (
    <form
      className="space-y-1"
      onSubmit={async (e) => {
        e.preventDefault();
        if (blocked) return;
        setSending(true);
        if (await onSubmit(word)) setWord('');
        setSending(false);
      }}
    >
      <div className={label ? 'flex flex-wrap items-center gap-2 sm:flex-nowrap' : 'flex gap-2'}>
        {label && <span className="w-full shrink-0 font-bold sm:w-auto short:max-sm:hidden" aria-hidden="true">{label}</span>}
        <input
          ref={input}
          className={label ? 'min-w-0 flex-1 read-only:bg-rail' : undefined}
          aria-label="Kelimen"
          placeholder={label ? 'Kelimeniz...' : 'Kelimen'}
          value={word}
          maxLength={MAX_RAW_LENGTH}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={disabled && !keepFocus}
          readOnly={disabled && keepFocus}
          onChange={(e) => setWord(e.target.value)}
        />
        <button className={label ? 'race-send shrink-0' : 'btn shrink-0'} disabled={blocked}>Gönder</button>
      </div>
      {word.trim() && (
        <p className="text-sm" aria-live="polite">
          {key ? <>Algılanan: <strong>{key}</strong></> : 'Sembol veya emoji kullanmadan tek bir kelime yaz.'}
        </p>
      )}
    </form>
  );
}