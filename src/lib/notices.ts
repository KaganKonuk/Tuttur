import { isRunning, isSeated, isSpectator } from './match';
import { modeName } from './modes';
import type { PlayerId, RoomState } from '../types/game';

export const NOTICE_MS = 3000;

/** What to tell this player about the step from one room state to the next, or null for nothing. */
export function noticeFor(prev: RoomState | null, next: RoomState | null, playerId: PlayerId): string | null {
  // Arriving and leaving are your own doing. The countdown is a popup already, so nothing is stacked on it.
  if (!prev || !next || prev.code !== next.code || next.phase === 'countdown') return null;

  const names = (from: RoomState, other: RoomState) =>
    Object.values(from.players).filter((p) => !other.players[p.id] && p.id !== next.kicked).map((p) => p.nickname).join(', ');
  const left = names(prev, next);
  const kicked = next.kicked && !next.players[next.kicked] ? prev.players[next.kicked]?.nickname : undefined;
  const joined = names(next, prev);
  const inMatch = isRunning(prev);
  const goesOn = inMatch && isRunning(next);
  // Serbest: spectators who got a seat in the running match.
  const entered = goesOn ? Object.keys(next.players).filter((id) => isSpectator(prev, id) && prev.players[id] && isSeated(next, id)) : [];

  // Players who gave up their seat in the running match but are still in the room.
  const returned = inMatch && !left && prev.teamCount === next.teamCount ? Object.keys(next.players).filter((id) => isSeated(prev, id) && !isSeated(next, id)) : [];

  const parts: string[] = [];
  if (left) parts.push(`${left} odadan ayrıldı.`);
  if (goesOn && Object.keys(prev.players).some((id) => !next.players[id] && isSeated(prev, id))) parts.push('Maç devam ediyor.');
  const others = returned.filter((id) => id !== playerId).map((id) => next.players[id]!.nickname).join(', ');
  if (others) parts.push(`${others} lobiye döndü.${goesOn ? ' Maç devam ediyor.' : ''}`);
  // With a result to show, the match has not simply been cut off.
  if (returned.length > 0 && next.phase === 'lobby' && !next.viewing?.length) parts.push(`Yeterli ${next.teamCount === 1 ? 'oyuncu' : 'takım'} kalmadı, maç sona erdi.`);
  if (kicked) parts.push(`${kicked} odadan çıkarıldı.`);
  if (prev.hostId !== next.hostId) {
    parts.push(next.hostId === playerId ? 'Oda sahibi artık sensin.' : `Yeni oda sahibi: ${next.players[next.hostId]?.nickname}.`);
  }
  if (left && inMatch && next.phase === 'lobby') {
    parts.push(next.teamCount === 1 || Object.keys(next.players).length < 2 ? 'Yeterli oyuncu kalmadı, maç sona erdi.' : 'Oyuncu eksildiği için maç sona erdi.');
  }
  if (joined) parts.push(`${joined} ${isRunning(next) ? 'izleyici olarak' : 'odaya'} katıldı.`);
  if (entered.includes(playerId)) parts.push('Maça katıldın. Bol şans!');
  else if (entered.length > 0) parts.push(`${entered.map((id) => next.players[id]!.nickname).join(', ')} maça katıldı.`);
  if ((next.shuffles ?? 0) > (prev.shuffles ?? 0)) parts.push(next.teamCount === 1 ? 'Oyuncular rastgele dağıtıldı.' : 'Takımlar karıştırıldı.');
  if (prev.teamCount !== next.teamCount) parts.push(`Yeni mod: ${modeName(next.teamCount)}. Koltuklar boşaltıldı.`);
  if (prev.phase === 'countdown' && next.phase === 'playing') {
    parts.push((next.matches ?? 0) > 1 ? 'Yeni maç başladı. Bol şans!' : 'Maç başladı. Bol şans!');
  }
  return parts.join(' ') || null;
}

/** One notice at a time: a new one replaces the old one and gets the full time again. */
export function createToaster(onChange: (text: string | null) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    show(text: string) {
      clearTimeout(timer);
      onChange(text);
      timer = setTimeout(() => onChange(null), NOTICE_MS);
    },
    clear() {
      clearTimeout(timer);
      onChange(null);
    },
  };
}
