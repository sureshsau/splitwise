// lib/socket.js
import { io } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:5000';

let socket = null;

export const getSocket = () => {
  if (!socket) {
    const token = typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socket.on('connect', () => console.log('Socket connected:', socket.id));
    socket.on('disconnect', () => console.log('Socket disconnected'));
    socket.on('error', (err) => console.error('Socket error:', err));
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const joinGroup = (groupId) => {
  const s = getSocket();
  s.emit('join_group', { groupId });
};

export const leaveGroup = (groupId) => {
  const s = getSocket();
  s.emit('leave_group', { groupId });
};

export const sendMessage = (groupId, content, options = {}) => {
  const s = getSocket();
  s.emit('send_message', { groupId, content, ...options });
};

export const emitTyping = (groupId, isTyping) => {
  const s = getSocket();
  s.emit(isTyping ? 'typing_start' : 'typing_stop', { groupId });
};
