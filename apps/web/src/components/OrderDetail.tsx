import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { dateTime, elapsed, METHOD_LABEL, mxn, phoneFmt, time } from '../lib/format';
import { useSession } from '../lib/session';
import type { Order } from '../lib/types';
import { I } from './icons';
import { Modal, PayPill, Plate, StatusPill, useAction } from './ui';

export const trackUrl = (o: Order) => `${window.location.origin}/t/${o.publicToken}`;

export function Receipt({ order, business }: { order: Order; business: string }) {
  return (
    <div className="receipt">
      <h3>{business}</h3>
      <div style={{ textAlign: 'center', margin: '4px 0 10px' }}>Folio {order.folio} · {dateTime(order.receivedAt)}</div>
      <div className="line"><span>Placa</span><b>{order.vehicle.plate}</b></div>
      <div className="line"><span>Unidad</span><span>{order.vehicleType.name}</span></div>
      <div className="line"><span>Cliente</span><span>{order.customer.name}</span></div>
      <div style={{ borderTop: '1px dashed #000', margin: '8px 0' }} />
      {order.items.map((i) => <div key={i.id} className="line"><span>{i.name}</span><span>{mxn(i.price)}</span></div>)}
      {order.discount > 0 && <div className="line"><span>Descuento</span><span>−{mxn(order.discount)}</span></div>}
      <div style={{ borderTop: '1px dashed #000', margin: '8px 0' }} />
      <div className="line" style={{ fontSize: 15 }}><b>TOTAL</b><b>{mxn(order.total)}</b></div>
      {order.payments.map((p) => <div key={p.id} className="line"><span>{METHOD_LABEL[p.method]}</span><span>{mxn(p.tendered ?? p.amount)}</span></div>)}
      {order.payments.some((p) => p.change) && <div className="line"><span>Cambio</span><span>{mxn(order.payments.reduce((s, p) => s + (p.change ?? 0), 0))}</span></div>}
      <div style={{ textAlign: 'center', marginTop: 14 }}>
        <QRCodeSVG value={trackUrl(order)} size={128} />
        <div style={{ marginTop: 6 }}>Escanea y sigue tu auto en vivo</div>
      </div>
    </div>
  );
}

export function OrderDetailModal({ order, onClose, onChanged }: { order: Order; onClose: () => void; onChanged: () => void }) {
  const { session } = useSession();
  const { busy, run } = useAction();
  const [printing, setPrinting] = useState(false);
  const [full, setFull] = useState<Order>(order);
  const role = session!.user.role;
  const canOps = role !== 'LAVADOR';

  const refresh = async () => {
    setFull(await api<Order>(`/orders/${order.id}`));
    onChanged();
  };
  useEffect(() => {
    api<Order>(`/orders/${order.id}`).then(setFull).catch(() => {});
  }, [order.id]);

  const notify = async () => {
    const n = await run(() => api<{ link: string }>(`/orders/${order.id}/notify`, { body: {} }));
    if (n) { window.open(n.link, '_blank'); refresh(); }
  };
  const cancel = async () => {
    const reason = window.prompt('Motivo de cancelación');
    if (!reason) return;
    if (await run(() => api(`/orders/${order.id}/cancel`, { body: { reason } }), 'Orden cancelada')) refresh();
  };

  if (printing) {
    return (
      <Modal title="Ticket" onClose={() => setPrinting(false)}>
        <div style={{ background: 'var(--paper-2)', padding: '24px 0' }}><Receipt order={full} business={session!.tenant.name} /></div>
        <div className="row no-print" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={() => setPrinting(false)}>Volver</button>
          <button className="btn primary" onClick={() => window.print()}><I.print width={18} /> Imprimir</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={<span className="row">Folio <span className="mono">{full.folio}</span> <StatusPill status={full.status} /></span>} onClose={onClose} wide>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr)', gap: 22 }}>
        <div className="stack">
          <div className="row" style={{ gap: 14 }}>
            <Plate plate={full.vehicle.plate} lg />
            <div>
              <b>{[full.vehicle.brand, full.vehicle.model].filter(Boolean).join(' ') || full.vehicleType.name}</b>
              <div className="small muted">{full.vehicleType.name}{full.vehicle.color ? ` · ${full.vehicle.color}` : ''}</div>
            </div>
          </div>
          <div className="card flat">
            <div className="row between"><b>{full.customer.name}</b><span className="mono small">{phoneFmt(full.customer.phone)}</span></div>
            <div className="small muted">{full.customer.visits} visitas · {mxn(full.customer.totalSpent)} acumulado</div>
          </div>
          <div>
            {full.items.map((i) => <div key={i.id} className="row between" style={{ padding: '4px 0' }}><span>{i.name} <span className="muted small">· {i.durationMin} min</span></span><span className="mono">{mxn(i.price)}</span></div>)}
            {full.discount > 0 && <div className="row between" style={{ color: 'var(--go)' }}><span>Descuento</span><span className="mono">−{mxn(full.discount)}</span></div>}
            <div className="dashed" />
            <div className="row between"><b>Total</b><span className="row"><PayPill status={full.paymentStatus} /><b className="mono" style={{ fontSize: 18 }}>{mxn(full.total)}</b></span></div>
            {full.payments.map((p) => <div key={p.id} className="small muted row between"><span>{METHOD_LABEL[p.method]} {p.reference ? `· ${p.reference}` : ''}</span><span className="mono">{mxn(p.amount)}{p.change ? ` (cambio ${mxn(p.change)})` : ''}</span></div>)}
          </div>
          {full.notes && <p className="small" style={{ background: 'var(--wait-soft)', padding: 10, borderRadius: 6 }}><b>Nota:</b> {full.notes}</p>}
          {full.rating && <p className="small row"><I.star width={16} fill="var(--sign)" /> {full.rating}/5 {full.feedback && `— “${full.feedback}”`}</p>}
        </div>
        <div className="stack">
          <div className="small">
            <div className="row between"><span className="muted">Recibió</span><span>{full.receivedBy.name}</span></div>
            <div className="row between"><span className="muted">Lavador</span><span>{full.washer?.name ?? '—'}{full.bay ? ` · bahía ${full.bay}` : ''}</span></div>
            <div className="row between"><span className="muted">Entrada</span><span className="mono">{time(full.receivedAt)}</span></div>
            {full.startedAt && <div className="row between"><span className="muted">Lavado</span><span className="mono">{elapsed(full.startedAt, full.finishedAt)}</span></div>}
            {full.finishedAt && <div className="row between"><span className="muted">Ciclo total</span><span className="mono">{elapsed(full.receivedAt, full.finishedAt)}</span></div>}
          </div>
          <div style={{ borderLeft: '2px solid var(--ink)', paddingLeft: 14, marginLeft: 5 }} className="stack">
            {(full.events ?? []).map((e) => (
              <div key={e.id}><div className="small" style={{ fontWeight: 600 }}>{e.message}</div><div className="small muted mono">{time(e.createdAt)}</div></div>
            ))}
          </div>
          {full.notifications[0] && (
            <div className="small card flat">
              <b>WhatsApp:</b> {full.notifications[0].status === 'ENVIADO' ? 'enviado automáticamente' : full.notifications[0].status === 'FALLIDO' ? 'falló, reenvía con el botón' : 'listo para enviar'} · {time(full.notifications[0].createdAt)}
            </div>
          )}
        </div>
      </div>
      <div className="row wrap" style={{ marginTop: 20, justifyContent: 'flex-end', borderTop: '1.5px solid var(--line)', paddingTop: 16 }}>
        <a className="btn sm" href={trackUrl(full)} target="_blank" rel="noreferrer">Ver como cliente</a>
        <button className="btn sm" onClick={() => setPrinting(true)}><I.print width={16} /> Ticket</button>
        {canOps && ['TERMINADO', 'EN_PROCESO'].includes(full.status) && <button className="btn sm" disabled={busy} onClick={notify}><I.whatsapp width={16} /> Avisar por WhatsApp</button>}
        {canOps && full.paymentStatus !== 'PAGADO' && !['ENTREGADO', 'CANCELADO'].includes(full.status) && <button className="btn sm danger" disabled={busy} onClick={cancel}>Cancelar</button>}
      </div>
    </Modal>
  );
}
