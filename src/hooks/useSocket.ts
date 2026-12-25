import { useEffect, useState } from 'react';
import { socket } from '../lib/socket';

export function useSocket() {
  const [connected, setConnected] = useState(socket.connected);
  // The server only cuts a connection itself when the same player shows up in another tab. Socket.io does not reconnect then.
  const [replaced, setReplaced] = useState(false);

  useEffect(() => {
    const up = () => {
      setConnected(true);
      setReplaced(false);
    };
    const down = (reason: string) => {
      setConnected(false);
      setReplaced(reason === 'io server disconnect');
    };
    socket.on('connect', up);
    socket.on('disconnect', down);
    socket.connect();
    return () => {
      socket.off('connect', up);
      socket.off('disconnect', down);
      socket.disconnect();
    };
  }, []);

  return { socket, connected, replaced };
}