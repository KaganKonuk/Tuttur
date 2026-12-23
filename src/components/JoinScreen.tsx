import { useState } from 'react';
import type { RoomApi, Run } from '../App';
import type { TeamCount } from '../types/game';

export function JoinScreen({ api, run }: { api: RoomApi; run: Run }) {
  const [nickname, setNickname] = useState('');
  const [code, setCode] = useState('');
  const [teamCount, setTeamCount] = useState<TeamCount>(2);
  const ready = api.connected && nickname.trim() !== '';

  return (
    <div className="space-y-6">
      <label className="block">
        Nickname
        <input value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} />
      </label>

      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) run(api.join(nickname, code));
        }}
      >
        <label className="block">
          Room code
          <input value={code} maxLength={6} autoComplete="off" autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />
        </label>
        <button className="btn w-full" disabled={!ready || code.trim().length < 4}>Join room</button>
      </form>

      <div className="space-y-2 border-t border-slate-300 pt-4 dark:border-slate-700">
        <label className="block">
          Teams
          <select value={teamCount} onChange={(e) => setTeamCount(Number(e.target.value) as TeamCount)}>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n === 1 ? 'Co-op: 1 team (2 players)' : `${n} teams (${n * 2} players)`}</option>
            ))}
          </select>
        </label>
        <button className="btn w-full" disabled={!ready} onClick={() => run(api.create(nickname, teamCount))}>
          Create room
        </button>
      </div>
    </div>
  );
}