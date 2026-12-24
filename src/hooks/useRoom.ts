import { useEffect, useState } from 'react';
import type { Ack, Result, Session } from '../types/events';
import type { AvatarId, RoomState, SlotIndex, TeamCount, TeamId } from '../types/game';
import { useSocket } from './useSocket';

// sessionStorage survives a refresh and keeps each tab a separate player.
const KEY = 'sameword:session';

function loadSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

function saveSession(session: Session | null) {
  try {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the game works, but a refresh loses the seat.
  }
}

/** Use once, in App, and pass the result down to the screens. */
export function useRoom() {
  const { socket, connected } = useSocket();
  const [room, setRoom] = useState<RoomState | null>(null);
  const [session, setSession] = useState(loadSession);

  const remember = (next: Session | null) => {
    saveSession(next);
    setSession(next);
  };

  function request<T>(send: (ack: Ack<T>) => void): Promise<Result<T>> {
    return new Promise((resolve) => {
      const offline = { ok: false, error: 'OFFLINE' } as const;
      // Do not let Socket.io buffer actions and replay them later.
      if (!socket.connected) return resolve(offline);
      const timer = setTimeout(() => resolve(offline), 5000);
      send((result) => {
        clearTimeout(timer);
        resolve(result);
      });
    });
  }

  useEffect(() => {
    const rejoin = () => {
      const saved = loadSession();
      if (!saved) return;
      socket.emit('room:rejoin', saved, (result) => {
        if (result.ok) return;
        saveSession(null);
        setSession(null);
        setRoom(null);
      });
    };
    socket.on('room:state', setRoom);
    socket.on('connect', rejoin);
    if (socket.connected) rejoin();
    return () => {
      socket.off('room:state', setRoom);
      socket.off('connect', rejoin);
    };
  }, [socket]);

  const enter = async (send: (ack: Ack<Session>) => void) => {
    const result = await request(send);
    if (result.ok) remember(result.data);
    return result;
  };

  return {
    connected,
    room,
    playerId: session?.playerId ?? null,
    create: (nickname: string, teamCount: TeamCount, avatar: AvatarId) =>
      enter((ack) => socket.emit('room:create', { nickname, teamCount, avatar }, ack)),
    join: (nickname: string, code: string, avatar: AvatarId) =>
      enter((ack) => socket.emit('room:join', { nickname, code, avatar }, ack)),
    leave: async () => {
      const result = await request((ack) => socket.emit('room:leave', ack));
      if (result.ok) {
        remember(null);
        setRoom(null);
      }
      return result;
    },
    switchTeam: (teamId: TeamId, slot: SlotIndex) =>
      request((ack) => socket.emit('team:switch', { teamId, slot }, ack)),
    start: () => request((ack) => socket.emit('game:start', ack)),
    submit: (word: string, turn: number) => request((ack) => socket.emit('word:submit', { word, turn }, ack)),
    typing: (typing: boolean) => {
      if (socket.connected) socket.emit('word:typing', { typing });
    },
  };
}