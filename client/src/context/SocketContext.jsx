import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext({ socket: null, connected: false });

function SocketConnection({ user, children }) {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('nexus_token');
    if (!user || !token) return undefined;

    const socketUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
    const client = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    const onConnect = () => {
      setSocket(client);
      setConnected(true);
    };
    const onDisconnect = () => {
      setConnected(false);
    };
    const onConnectError = () => {
      setConnected(false);
    };

    client.on('connect', onConnect);
    client.on('disconnect', onDisconnect);
    client.on('connect_error', onConnectError);

    return () => {
      client.off('connect', onConnect);
      client.off('disconnect', onDisconnect);
      client.off('connect_error', onConnectError);
      client.disconnect();
    };
  }, [user]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}

export function SocketProvider({ children }) {
  const { user } = useAuth();
  return (
    <SocketConnection key={user?.id || 'guest'} user={user}>
      {children}
    </SocketConnection>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSocketEvent(eventName, handler) {
  const { socket } = useContext(SocketContext);

  useEffect(() => {
    if (!socket || !eventName || !handler) return undefined;
    socket.on(eventName, handler);
    return () => {
      socket.off(eventName, handler);
    };
  }, [socket, eventName, handler]);
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = () => useContext(SocketContext);
