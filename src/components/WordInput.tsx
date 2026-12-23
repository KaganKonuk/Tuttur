import { useState } from 'react';
import { MAX_WORD_LENGTH, normalizeWord } from '../lib/normalize';

interface Props {
  disabled: boolean;
  onSubmit: (word: string) => Promise<boolean>;
}

export function WordInput({ disabled, onSubmit }: Props) {
  const [word, setWord] = useState('');
  const [sending, setSending] = useState(false);
  const key = normalizeWord(word);
  const blocked = disabled || sending || key === null;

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
      <div className="flex gap-2">
        <input
          aria-label="Your word"
          placeholder="Your word"
          value={word}
          maxLength={MAX_WORD_LENGTH + 10}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={disabled}
          onChange={(e) => setWord(e.target.value)}
        />
        <button className="btn shrink-0" disabled={blocked}>Send word</button>
      </div>
      {word.trim() && (
        <p className="text-sm" aria-live="polite">
          {key ? <>Counts as <strong>{key}</strong></> : 'Enter a single word, without symbols or emoji.'}
        </p>
      )}
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Turkish spelling rules apply: I/ı and İ/i are different letters. Capital I counts as ı, so ISTANBUL does not match istanbul.
      </p>
    </form>
  );
}