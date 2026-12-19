import { io } from 'socket.io-client';
import { API_URL, session } from './client';

export function connectSocket() {
  return io(API_URL, { auth: { token: session.access } });
}
