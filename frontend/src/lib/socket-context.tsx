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
    let failedAttempts = 0;
    s.on('connect', () => {
      connectedOnce.current = true;
      failedAttempts = 0;
      setOffline(false);
    });
    s.on('disconnect', () => {
      if (connectedOnce.current) setOffline(true);
    });
    // A socket that never connects used to stay silent. Two failed attempts in a row (not one
    // transient error during page load) means live updates are down: say so.
    s.on('connect_error', () => {
      failedAttempts += 1;
      if (failedAttempts >= 2) setOffline(true);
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
