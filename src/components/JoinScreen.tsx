import { useState } from 'react';
import type { RoomApi, Run } from '../App';
import { codeFromLink } from '../lib/invite';
import { AVATAR_IDS, DEFAULT_AVATAR, type AvatarId, type TeamCount } from '../types/game';
import { AvatarPicker } from './AvatarPicker';

const AVATAR_KEY = 'tuttur:avatar';

/** Remembers the last choice on this device; storage may be blocked. */
function loadAvatar(): AvatarId {
  try {
    const saved = localStorage.getItem(AVATAR_KEY);
    return AVATAR_IDS.find((id) => id === saved) ?? DEFAULT_AVATAR;
  } catch {
    return DEFAULT_AVATAR;
  }
}

export function JoinScreen({ api, run }: { api: RoomApi; run: Run }) {
  const [nickname, setNickname] = useState('');
  const [code, setCode] = useState(() => (typeof location === 'undefined' ? '' : codeFromLink(location.search)));
  const [teamCount, setTeamCount] = useState<TeamCount>(2);
  const [avatar, setAvatar] = useState(loadAvatar);
  const pickAvatar = (id: AvatarId) => {
    setAvatar(id);
    try {
      localStorage.setItem(AVATAR_KEY, id);
    } catch {
      // The choice still applies to this visit.
    }
  };
  const ready = api.connected && nickname.trim() !== '';

  return (
    <div className="space-y-6">
      <label className="card block font-semibold">
        Takma ad
        <input value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} />
      </label>

      <AvatarPicker value={avatar} onChange={pickAvatar} />

      <form
        className="card space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) run(api.join(nickname, code, avatar));
        }}
      >
        <label className="block">
          Oda kodu
          <input value={code} maxLength={6} autoComplete="off" autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />
        </label>
        <button className="btn w-full" disabled={!ready || code.trim().length < 4}>Odaya katıl</button>
      </form>

      <div className="card space-y-3">
        <label className="block">
          Takım sayısı
          <select value={teamCount} onChange={(e) => setTeamCount(Number(e.target.value) as TeamCount)}>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n === 1 ? 'Serbest (2–4 oyuncu)' : `${n} takım (${n * 2} oyuncu)`}</option>
            ))}
          </select>
        </label>
        <button className="btn w-full" disabled={!ready} onClick={() => run(api.create(nickname, teamCount, avatar))}>
          Oda oluştur
        </button>
      </div>

      <p className="rule-text text-center text-base sm:text-lg">Takım arkadaşınla aynı kelimeyi yazmaya çalış.</p>
    </div>
  );
}