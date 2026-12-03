import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AssignModal } from '../../components/AssignModal';
import { I, VehicleIcon } from '../../components/icons';
import { OrderDetailModal } from '../../components/OrderDetail';
import { PayModal } from '../../components/PayModal';
import { ErrorBox, Loading, PageHead, PayPill, Plate, useAction, useToast } from '../../components/ui';
import { api } from '../../lib/api';
import { elapsed, minutesSince, mxn } from '../../lib/format';
import { useApi, useLive, useTick } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import type { Order } from '../../lib/types';

interface BoardData { active: Order[]; deliveredToday: Order[] }

export function OrderCard({ o, children, onOpen }: { o: Order; children?: React.ReactNode; onOpen: () => void }) {
  const since = o.status === 'EN_PROCESO' ? o.startedAt : o.status === 'TERMINADO' ? o.finishedAt : o.receivedAt;
  const late = o.status === 'EN_PROCESO' ? minutesSince(o.startedAt) > o.items.reduce((s, i) => s + i.durationMin, 0) + 10 : o.status === 'TERMINADO' ? minutesSince(o.finishedAt) > 30 : minutesSince(o.receivedAt) > 20;
  return (
    <div className="ticket" onClick={onOpen}>
      <div className="row between">
        <span className="folio">#{o.folio}</span>
        <span className={`timer${late ? ' late' : ''}`}><I.clock width={12} style={{ verticalAlign: -1 }} /> {elapsed(since)}</span>
      </div>
      <div className="row" style={{ marginTop: 8, gap: 10 }}>
        <VehicleIcon kind={o.vehicleType.icon} style={{ width: 46, color: 'var(--ink-2)', flex: 'none' }} />
        <div style={{ minWidth: 0 }}>
          <Plate plate={o.vehicle.plate} />
          <div className="small" style={{ marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.customer.name}</div>
        </div>
      </div>
      <div className="services">{o.items.map((i) => i.name).join(' · ')}</div>
      <div className="row between">
        <b className="mono">{mxn(o.total)}</b>
        {o.washer ? <span className="small"><b>{o.washer.name.split(' ')[0]}</b>{o.bay ? ` · B${o.bay}` : ''}</span> : <PayPill status={o.paymentStatus} />}
      </div>
      {children && <div className="acts" onClick={(e) => e.stopPropagation()}>{children}</div>}
    </div>
  );
}

export default function Board() {
  const { session } = useSession();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<BoardData>('/orders/board');
  const live = useLive(() => reload());
  useTick(20_000);
  const { busy, run } = useAction();
  const [paying, setPaying] = useState<Order | null>(null);
  const [assigning, setAssigning] = useState<Order | null>(null);
  const [open, setOpen] = useState<Order | null>(null);
  const role = session!.user.role;
  const canPay = role === 'ADMIN' || role === 'CAJA';
  const payFirst = session!.tenant.payFirst;

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? ''} onRetry={reload} />;

  const by = (s: string) => data.active.filter((o) => o.status === s);
  const toCharge = by('RECIBIDO');
  const waiting = by('EN_ESPERA');
  const washing = by('EN_PROCESO');
  const ready = by('TERMINADO');

  const finish = async (o: Order) => {
    const r = await run(() => api<Order>(`/orders/${o.id}/finish`, { body: {} }));
    if (r) {
      toast(`Folio ${o.folio} listo. Aviso de WhatsApp generado`, 'ok');
      const n = r.notifications[0];
      if (n?.status === 'ENLACE' && n.link) window.open(n.link, '_blank');
      reload();
    }
  };
  const deliver = async (o: Order) => {
    if (await run(() => api(`/orders/${o.id}/deliver`, { body: {} }), `Folio ${o.folio} entregado`)) reload();
  };

  const lane = (title: string, cls: string, list: Order[], hint: string, actions: (o: Order) => React.ReactNode) => (
    <section className={`lane ${cls}`}>
      <div className="lane-head"><h3>{title}</h3><span className="count">{list.length}</span></div>
      {list.length === 0 && <div className="empty-lane">{hint}</div>}
      {list.map((o) => <OrderCard key={o.id} o={o} onOpen={() => setOpen(o)}>{actions(o)}</OrderCard>)}
    </section>
  );

  return (
    <>
      <PageHead
        title="Carril en vivo"
        sub={<span className="row"><span className="live-dot" style={{ background: live ? undefined : 'var(--ink-3)' }} /> {data.active.length} autos en el autolavado · {data.deliveredToday.length} entregados hoy</span>}
      >
        <Link to="/app/recepcion" className="btn sign"><I.plus width={18} /> Nueva entrada</Link>
      </PageHead>
      <div className="lanes">
        {lane('Por cobrar', 'hot', toCharge, payFirst ? 'Nadie esperando caja' : 'Sin pendientes', (o) => (
          <>{canPay && <button className="btn sm primary" onClick={() => setPaying(o)}>Cobrar</button>}
            {!payFirst && <button className="btn sm" onClick={() => setAssigning(o)}>Asignar</button>}</>
        ))}
        {lane('En espera', '', waiting, 'Sin autos esperando lavador', (o) => (
          <><button className="btn sm primary" onClick={() => setAssigning(o)}>Asignar lavador</button>
            {canPay && o.paymentStatus === 'PENDIENTE' && <button className="btn sm" onClick={() => setPaying(o)}>Cobrar</button>}</>
        ))}
        {lane('Lavando', 'water', washing, 'Ninguna bahía ocupada', (o) => (
          <><button className="btn sm go" disabled={busy} onClick={() => finish(o)}><I.check width={15} /> Terminado</button>
            <button className="btn sm" onClick={() => setAssigning(o)}>Reasignar</button></>
        ))}
        {lane('Listo para entregar', 'go', ready, 'Nada por entregar', (o) => (
          <>{o.paymentStatus === 'PAGADO'
            ? <button className="btn sm primary" disabled={busy} onClick={() => deliver(o)}>Entregar</button>
            : canPay && <button className="btn sm primary" onClick={() => setPaying(o)}>Cobrar</button>}
            {o.notifications[0]?.link && <a className="btn sm" href={o.notifications[0].link} target="_blank" rel="noreferrer"><I.whatsapp width={15} /> Avisar</a>}</>
        ))}
      </div>

      {data.deliveredToday.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <h3 style={{ marginBottom: 10 }}>Entregados hoy</h3>
          <div className="row wrap" style={{ gap: 8 }}>
            {data.deliveredToday.map((o) => (
              <button key={o.id} className="btn sm" onClick={() => setOpen(o)}><span className="mono">{o.vehicle.plate}</span> <span className="muted">· {mxn(o.total)}</span></button>
            ))}
          </div>
        </div>
      )}

      {paying && <PayModal order={paying} onClose={() => setPaying(null)} onPaid={() => { setPaying(null); reload(); }} />}
      {assigning && <AssignModal order={assigning} onClose={() => setAssigning(null)} onDone={() => { setAssigning(null); reload(); }} />}
      {open && <OrderDetailModal order={open} onClose={() => setOpen(null)} onChanged={reload} />}
    </>
  );
}
