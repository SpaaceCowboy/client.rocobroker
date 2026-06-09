'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { API, getToken, handleAuthInvalidate } from './api';

interface SocketContextValue {
  socket: Socket | null;
  offline: boolean;
}

const SocketContext = createContext<SocketContextValue>({ socket: null, offline: false });

export function useSocket(): SocketContextValue {
  return useContext(SocketContext);
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [offline, setOffline] = useState(false);
  const connectedOnce = useRef(false);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const s = io(API, { auth: { token } });
    s.on('connect', () => {
      connectedOnce.current = true;
      setOffline(false);
    });
    s.on('disconnect', () => {
      if (connectedOnce.current) setOffline(true);
    });
    s.on('auth:invalidate', handleAuthInvalidate);
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
      setOffline(false);
      connectedOnce.current = false;
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket, offline }}>
      {children}
    </SocketContext.Provider>
  );
}
