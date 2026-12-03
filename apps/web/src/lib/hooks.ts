import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { api, loadSession } from './api';

/** Carga de datos con recarga manual y estado de error. */
export function useApi<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    if (!path) return;
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, error, loading, reload, setData };
}

let socket: Socket | null = null;
function getSocket() {
  if (!socket) socket = io({ auth: { token: loadSession()?.token }, transports: ['websocket', 'polling'] });
  return socket;
}
export function resetSocket() {
  socket?.disconnect();
  socket = null;
}

/** Suscribe a cambios en vivo de órdenes del negocio. */
export function useLive(onChange: (e: { id: string; action: string }) => void) {
  const ref = useRef(onChange);
  ref.current = onChange;
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const s = getSocket();
    const handler = (e: { id: string; action: string }) => ref.current(e);
    const on = () => setConnected(true);
    const off = () => setConnected(false);
    s.on('order.changed', handler);
    s.on('connect', on);
    s.on('disconnect', off);
    setConnected(s.connected);
    return () => {
      s.off('order.changed', handler);
      s.off('connect', on);
      s.off('disconnect', off);
    };
  }, []);
  return connected;
}

/** Seguimiento público de una orden por token. */
export function useTrack(token: string, onChange: () => void) {
  const ref = useRef(onChange);
  ref.current = onChange;
  useEffect(() => {
    const s = io({ transports: ['websocket', 'polling'] });
    s.on('connect', () => s.emit('track', token));
    s.on('track.changed', () => ref.current());
    return () => {
      s.disconnect();
    };
  }, [token]);
}

/** Re-render periódico para cronómetros. */
export function useTick(ms = 30_000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}
