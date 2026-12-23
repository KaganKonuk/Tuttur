import { useEffect, useState } from 'react';
import { socket } from '../lib/socket';

export function useSocket() {
  const [connected, setConnected] = useState(socket.connected);

  useEffect(() => {
    const update = () => setConnected(socket.connected);
    socket.on('connect', update);
    socket.on('disconnect', update);
    socket.connect();
    return () => {
      socket.off('connect', update);
      socket.off('disconnect', update);
      socket.disconnect();
    };
  }, []);

  return { socket, connected };
}