import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { METHOD_LABEL, mxn, rewardLabel } from '../lib/format';
import type { CustomerProfile, Order, PaymentMethod } from '../lib/types';
import { Modal, Plate, useAction, useToast } from './ui';

const QUICK = [50, 100, 200, 500, 1000];

/** Cobro en caja: cupón de lealtad, pago mixto y cálculo de cambio. */
export function PayModal({ order, onClose, onPaid }: { order: Order; onClose: () => void; onPaid: (o: Order) => void }) {
  const toast = useToast();
  const { busy, run } = useAction();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [code, setCode] = useState('');
  const [quote, setQuote] = useState({ discount: 0, total: order.total });
  const [method, setMethod] = useState<PaymentMethod>('EFECTIVO');
  const [split, setSplit] = useState(false);
  const [cash, setCash] = useState('');
  const [card, setCard] = useState('');
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');

  useEffect(() => {
    api<CustomerProfile>(`/customers/lookup?q=${order.vehicle.plate}`).then(setProfile).catch(() => {});
  }, [order.vehicle.plate]);

  const applyCode = async (c: string) => {
    const q = await run(() => api<{ discount: number; total: number }>(`/orders/${order.id}/quote`, { body: { rewardCode: c } }));
    if (q) { setCode(c); setQuote(q); toast(`Cupón aplicado: −${mxn(q.discount)}`, 'ok'); }
  };
  const removeCode = () => { setCode(''); setQuote({ discount: 0, total: order.total }); };

  const total = quote.total;
  const cashPart = split ? Number(cash || 0) : method === 'EFECTIVO' ? total : 0;
  const otherPart = split ? Number(card || 0) : method === 'EFECTIVO' ? 0 : total;
  const tenderedN = Number(tendered || 0) || cashPart;
  const change = Math.max(0, Math.round((tenderedN - cashPart) * 100) / 100);
  const sums = Math.abs(cashPart + otherPart - total) < 0.01;
  const enough = cashPart === 0 || tenderedN >= cashPart;

  const payments = useMemo(() => {
    const list: { method: PaymentMethod; amount: number; tendered?: number; reference?: string }[] = [];
    if (cashPart > 0) list.push({ method: 'EFECTIVO', amount: cashPart, tendered: tenderedN });
    if (otherPart > 0) list.push({ method: split ? 'TARJETA' : method, amount: otherPart, reference: reference || undefined });
    if (!list.length) list.push({ method, amount: 0 });
    return list;
  }, [cashPart, otherPart, tenderedN, method, split, reference]);

  const pay = async () => {
    const r = await run(() => api<{ order: Order; earned: { code: string; name: string }[] }>(`/orders/${order.id}/pay`, { body: { payments, rewardCode: code || undefined } }));
    if (r) {
      toast(change > 0 ? `Cobrado. Cambio: ${mxn(change)}` : 'Cobrado', 'ok');
      r.earned.forEach((e) => toast(`El cliente ganó "${e.name}" · cupón ${e.code}`, 'ok'));
      onPaid(r.order);
    }
  };

  return (
    <Modal title="Cobrar" onClose={onClose}>
      <div className="stack">
        <div className="row between">
          <div className="row"><Plate plate={order.vehicle.plate} /><div><b>{order.customer.name}</b><div className="small muted">Folio {order.folio}</div></div></div>
        </div>
        <div className="card flat">
          {order.items.map((i) => <div key={i.id} className="row between small"><span>{i.name}</span><span className="mono">{mxn(i.price)}</span></div>)}
          {quote.discount > 0 && <div className="row between small" style={{ color: 'var(--go)' }}><span>Cupón {code}</span><span className="mono">−{mxn(quote.discount)}</span></div>}
          <div className="dashed" />
          <div className="row between"><b>Total a cobrar</b><b className="mono" style={{ fontSize: 26 }}>{mxn(total)}</b></div>
        </div>

        {(profile?.rewards.length ?? 0) > 0 && !code && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="tiny muted">Cupones del cliente</span>
            <div className="row wrap">
              {profile!.rewards.map((r) => (
                <button key={r.id} className="btn sm" style={{ background: 'var(--sign)', borderStyle: 'dashed' }} disabled={busy} onClick={() => applyCode(r.code)}>
                  {r.promotion?.name}: {rewardLabel(r)} · <span className="mono">{r.code}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {code ? (
          <button className="btn sm ghost" onClick={removeCode} style={{ alignSelf: 'flex-start' }}>Quitar cupón</button>
        ) : (
          <form className="row" onSubmit={(e) => { e.preventDefault(); const c = (e.currentTarget.elements.namedItem('c') as HTMLInputElement).value; if (c) applyCode(c); }}>
            <input name="c" className="input mono" placeholder="Código de cupón" style={{ textTransform: 'uppercase' }} />
            <button className="btn" disabled={busy}>Aplicar</button>
          </form>
        )}

        <div className="tabs" style={{ marginBottom: 0 }}>
          {(['EFECTIVO', 'TARJETA', 'TRANSFERENCIA'] as PaymentMethod[]).map((m) => (
            <button key={m} className={!split && method === m ? 'on' : ''} onClick={() => { setSplit(false); setMethod(m); }}>{METHOD_LABEL[m]}</button>
          ))}
          <button className={split ? 'on' : ''} onClick={() => { setSplit(true); setCash(String(total)); setCard('0'); }}>Mixto</button>
        </div>

        {split && (
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <label className="field">Efectivo<input className="input mono" inputMode="decimal" value={cash} onChange={(e) => { setCash(e.target.value); setCard(String(Math.max(0, Math.round((total - Number(e.target.value || 0)) * 100) / 100))); }} /></label>
            <label className="field">Tarjeta<input className="input mono" inputMode="decimal" value={card} onChange={(e) => setCard(e.target.value)} /></label>
          </div>
        )}
        {cashPart > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <label className="field">Recibido en efectivo<input className="input big" inputMode="decimal" placeholder={String(cashPart)} value={tendered} onChange={(e) => setTendered(e.target.value)} /></label>
            <div className="row wrap">{QUICK.filter((q) => q >= cashPart * 0.5).map((q) => <button key={q} className="btn sm" onClick={() => setTendered(String(q))}>{mxn(q).replace('.00', '')}</button>)}<button className="btn sm" onClick={() => setTendered(String(cashPart))}>Exacto</button></div>
            <div className="row between card" style={{ background: change > 0 ? 'var(--sign)' : 'var(--paper-2)', border: 0 }}><b>Cambio</b><b className="mono" style={{ fontSize: 22 }}>{mxn(change)}</b></div>
          </div>
        )}
        {otherPart > 0 && (
          <label className="field">Referencia {split || method === 'TARJETA' ? '(últimos 4 / autorización)' : '(SPEI)'}<input className="input mono" value={reference} onChange={(e) => setReference(e.target.value)} /></label>
        )}
        {!sums && <p className="small" style={{ color: 'var(--stop)' }}>Los montos deben sumar {mxn(total)}</p>}
        <button className="btn sign lg block" disabled={busy || !sums || !enough} onClick={pay}>{busy ? 'Cobrando…' : `Cobrar ${mxn(total)}`}</button>
      </div>
    </Modal>
  );
}
