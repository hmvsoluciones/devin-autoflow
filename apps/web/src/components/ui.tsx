import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { STATUS_LABEL } from '../lib/format';
import type { OrderStatus } from '../lib/types';
import { I } from './icons';

export function Logo({ light = false, size = 22 }: { light?: boolean; size?: number }) {
  return (
    <span className="row" style={{ gap: 8, color: light ? 'var(--paper)' : 'var(--ink)' }}>
      <svg width={size + 6} height={size + 6} viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="6" fill={light ? 'var(--sign)' : 'var(--ink)'} />
        <path d="M16 5c4 5.5 7 9.3 7 13a7 7 0 0 1-14 0c0-3.7 3-7.5 7-13z" fill={light ? 'var(--ink)' : 'var(--sign)'} />
        <path d="M6 27h20" stroke={light ? 'var(--ink)' : 'var(--sign)'} strokeWidth="2.5" strokeDasharray="4 3" />
      </svg>
      <b style={{ fontSize: size, fontVariationSettings: "'wdth' 120", fontWeight: 900, letterSpacing: '-0.02em' }}>AutoFlow</b>
    </span>
  );
}

export function Plate({ plate, lg }: { plate: string; lg?: boolean }) {
  return (
    <span className={`plate${lg ? ' lg' : ''}`}>
      <b>{plate}</b>
    </span>
  );
}

export function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={`pill ${status}`}>{STATUS_LABEL[status]}</span>;
}

export function PayPill({ status }: { status: 'PENDIENTE' | 'PAGADO' }) {
  return <span className={`pill ${status}`}>{status === 'PAGADO' ? 'Pagado' : 'Sin pagar'}</span>;
}

export function Modal({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={wide ? { width: 'min(820px, 100%)' } : undefined} role="dialog" aria-modal>
        <div className="modal-head">
          <h2 style={{ fontSize: 19 }}>{title}</h2>
          <button className="btn ghost sm" onClick={onClose} aria-label="Cerrar"><I.x width={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

type Toast = { id: number; text: string; kind: 'ok' | 'error' | 'info' };
const ToastCtx = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

export function Loading({ label = 'Cargando…' }: { label?: string }) {
  return <div className="muted" style={{ padding: 40, textAlign: 'center' }}>{label}</div>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card" style={{ borderColor: 'var(--stop)' }}>
      <p style={{ color: 'var(--stop)', fontWeight: 700 }}>{message}</p>
      {onRetry && <button className="btn sm" style={{ marginTop: 10 }} onClick={onRetry}>Reintentar</button>}
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  );
}

export function Meter({ pct }: { pct: number }) {
  return <div className="meter"><i style={{ width: `${Math.max(3, Math.min(100, pct))}%` }} /></div>;
}

/** Envuelve una acción async con manejo de errores y estado "ocupado". */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>, okMsg?: string): Promise<T | undefined> => {
    setBusy(true);
    try {
      const r = await fn();
      if (okMsg) toast(okMsg, 'ok');
      return r;
    } catch (e) {
      toast((e as Error).message, 'error');
      return undefined;
    } finally {
      setBusy(false);
    }
  }, [toast]);
  return { busy, run };
}
