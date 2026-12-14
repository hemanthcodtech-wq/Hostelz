import { io } from 'socket.io-client';
import { appEnv } from '../config/env';

let socket = null;

export function connectSocket(accessToken) {
  if (!accessToken || appEnv.standaloneDemo || !appEnv.socketUrl) return null;
  if (socket && socket.connected) return socket;

  const url = appEnv.socketUrl || window.location.origin;
  socket = io(url, {
    auth: { token: accessToken },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });
  return socket;
}

export function getSocket() {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
