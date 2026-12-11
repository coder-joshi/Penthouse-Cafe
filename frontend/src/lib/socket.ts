import { io, type Socket } from 'socket.io-client';

const SOCKET_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

let socket: Socket | null = null;

const createSocket = (auth: Record<string, string>): Socket => {
  // Always tear down any existing socket, even if it is still connecting
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  const nextSocket = io(SOCKET_URL, {
    auth,
    withCredentials: true,
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  if (import.meta.env.DEV) {
    nextSocket.on('connect_error', (err) => {
      console.warn('[socket] Connection error:', err.message);
    });
  }

  socket = nextSocket;
  return nextSocket;
};

/** Connect as a guest — authenticate with guest session token to join their verified table room. */
export const connectAsGuest = (guestToken: string): Socket => {
  return createSocket({ guestToken });
};

/** Connect as an admin — authenticate with JWT access token. */
export const connectAsAdmin = (accessToken: string): Socket => {
  return createSocket({ token: accessToken });
};

/** Get the current socket instance (may be null if not yet connected). */
export const getSocket = (): Socket | null => socket;

/** Disconnect and clean up (safe under React StrictMode double-mounts). */
export const disconnectSocket = (target?: Socket | null) => {
  const toClose = target ?? socket;
  if (!toClose) return;
  toClose.removeAllListeners();
  toClose.disconnect();
  if (toClose === socket) {
    socket = null;
  }
};
