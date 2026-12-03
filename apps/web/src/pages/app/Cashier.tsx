import { useState } from 'react';
import { OrderDetailModal } from '../../components/OrderDetail';
import { PayModal } from '../../components/PayModal';
import { Loading, PageHead, Plate, StatusPill, useAction } from '../../components/ui';
import { api } from '../../lib/api';
import { dateTime, elapsed, METHOD_LABEL, mxn, time } from '../../lib/format';
import { useApi, useLive } from '../../lib/hooks';
import type { Order } from '../../lib/types';

interface CashSession {
  id: string; openingAmount: number; openedAt: string; closedAt?: string; countedCash?: number;
  byMethod: Record<string, number>; expectedCash: number; total: number; tickets: number; difference: number | null;
  branch?: { name: string };
}

export default function Cashier() {
  const board = useApi<{ active: Order[] }>('/orders/board');
  const cash = useApi<CashSession | null>('/cash/current');
  const history = useApi<CashSession[]>('/cash/history');
  useLive(() => { board.reload(); cash.reload(); });
  const { busy, run } = useAction();
  const [paying, setPaying] = useState<Order | null>(null);
  const [open, setOpen] = useState<Order | null>(null);
  const [opening, setOpening] = useState('500');
  const [counted, setCounted] = useState('');
  const [closed, setClosed] = useState<CashSession | null>(null);

  if (board.loading || cash.loading) return <Loading />;
  const pending = (board.data?.active ?? []).filter((o) => o.paymentStatus === 'PENDIENTE');
  const s = cash.data;

  const openCash = async () => {
    if (await run(() => api('/cash/open', { body: { openingAmount: Number(opening || 0) } }), 'Caja abierta')) cash.reload();
  };
  const closeCash = async () => {
    const r = await run(() => api<CashSession>('/cash/close', { body: { countedCash: Number(counted || 0) } }), 'Corte realizado');
    if (r) { setClosed(r); setCounted(''); cash.reload(); history.reload(); }
  };

  return (
    <>
      <PageHead title="Caja" sub={s ? `Abierta desde las ${time(s.openedAt)} con fondo de ${mxn(s.openingAmount)}` : 'La caja está cerrada'} />
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(280px,1fr)', alignItems: 'start', gap: 22 }}>
        <div className="stack">
          <h3>Por cobrar <span className="muted">({pending.length})</span></h3>
          {pending.length === 0 && <div className="empty-lane">No hay cuentas pendientes. Buen trabajo.</div>}
          {pending.map((o) => (
            <div key={o.id} className="card row between" style={{ padding: 14 }}>
              <div className="row" style={{ gap: 14, cursor: 'pointer' }} onClick={() => setOpen(o)}>
                <Plate plate={o.vehicle.plate} />
                <div>
                  <b>{o.customer.name}</b> <span className="mono small muted">#{o.folio}</span>
                  <div className="small muted">{o.items.map((i) => i.name).join(' · ')} · hace {elapsed(o.receivedAt)}</div>
                </div>
              </div>
              <div className="row"><StatusPill status={o.status} /><b className="mono" style={{ fontSize: 18 }}>{mxn(o.total)}</b><button className="btn primary" onClick={() => setPaying(o)}>Cobrar</button></div>
            </div>
          ))}
        </div>

        <aside className="stack">
          {!s ? (
            <div className="card stack" style={{ border: '2px solid var(--ink)' }}>
              <h3>Abrir caja</h3>
              <label className="field">Fondo inicial en efectivo<input className="input big" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} /></label>
              <button className="btn sign lg" disabled={busy} onClick={openCash}>Abrir caja</button>
            </div>
          ) : (
            <div className="card stack" style={{ border: '2px solid var(--ink)' }}>
              <div className="row between"><h3>Turno actual</h3><span className="small muted">{s.tickets} tickets</span></div>
              {Object.entries(s.byMethod).map(([m, v]) => <div key={m} className="row between"><span>{METHOD_LABEL[m as keyof typeof METHOD_LABEL]}</span><span className="mono">{mxn(v)}</span></div>)}
              <div className="dashed" />
              <div className="row between"><b>Total cobrado</b><b className="mono">{mxn(s.total)}</b></div>
              <div className="row between card flat" style={{ padding: 12 }}><span>Efectivo esperado en caja</span><b className="mono">{mxn(s.expectedCash)}</b></div>
              <label className="field">Efectivo contado<input className="input big" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="0.00" /></label>
              {counted && <div className={`small ${Number(counted) - s.expectedCash < 0 ? 'down' : 'up'}`} style={{ fontWeight: 700 }}>Diferencia: {mxn(Number(counted) - s.expectedCash)}</div>}
              <button className="btn primary" disabled={busy || counted === ''} onClick={closeCash}>Hacer corte y cerrar caja</button>
            </div>
          )}
          {closed && (
            <div className="card" style={{ background: closed.difference === 0 ? 'var(--go-soft)' : 'var(--wait-soft)', border: 0 }}>
              <b>Corte cerrado</b>
              <div className="small">Esperado {mxn(closed.expectedCash)} · contado {mxn(closed.countedCash)} · diferencia <b>{mxn(closed.difference)}</b></div>
            </div>
          )}
          {(history.data?.length ?? 0) > 0 && (
            <div className="card">
              <h3 style={{ marginBottom: 8 }}>Cortes anteriores</h3>
              {history.data!.slice(0, 6).map((h) => (
                <div key={h.id} className="row between small" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
                  <span>{dateTime(h.closedAt)}</span>
                  <span className="mono">{mxn(h.total)} <span className={h.difference && h.difference < 0 ? 'down' : 'up'}>({mxn(h.difference)})</span></span>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
      {paying && <PayModal order={paying} onClose={() => setPaying(null)} onPaid={() => { setPaying(null); board.reload(); cash.reload(); }} />}
      {open && <OrderDetailModal order={open} onClose={() => setOpen(null)} onChanged={board.reload} />}
    </>
  );
}
