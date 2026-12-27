import { io } from 'socket.io-client';
import { appEnv } from '../config/env';

let socket = null;
let lastToken = null;

export function connectSocket(accessToken) {
  if (!accessToken || appEnv.standaloneDemo || !appEnv.socketUrl) return null;
  if (socket && lastToken === accessToken) {
    if (socket.connected) return socket;
    socket.auth = { token: accessToken };
    socket.connect();
    return socket;
  }

  disconnectSocket();
  lastToken = accessToken;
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
    lastToken = null;
  }
}
