import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../types/events';

/** Same origin: Vite proxies /socket.io to the Node server in development. */
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({ autoConnect: false });