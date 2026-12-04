import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { loadSession, saveSession } from './api';
import type { Session } from './types';

interface Ctx {
  session: Session | null;
  setSession: (s: Session | null) => void;
  logout: () => void;
}

const SessionCtx = createContext<Ctx>(null as unknown as Ctx);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, set] = useState<Session | null>(loadSession);
  const setSession = useCallback((s: Session | null) => {
    saveSession(s);
    set(s);
  }, []);
  const logout = useCallback(() => setSession(null), [setSession]);
  return <SessionCtx.Provider value={{ session, setSession, logout }}>{children}</SessionCtx.Provider>;
}

export const useSession = () => useContext(SessionCtx);
