import { io } from 'socket.io-client';
import { API_URL, refreshAccessToken, session } from './client';

export function connectSocket() {
  const socket = io(API_URL, {
    auth: (cb) => cb({ token: session.access }),
  });

  let refreshing = false;
  socket.on('connect_error', async (err) => {
    if (err.message !== 'unauthorized' || refreshing || !session.refresh) return;
    refreshing = true;
    try {
      await refreshAccessToken();
      socket.connect();
    } catch {
      session.clear();
      window.location.href = '/login';
    } finally {
      refreshing = false;
    }
  });

  return socket;
}
