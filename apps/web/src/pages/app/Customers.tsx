import { useState } from 'react';
import { ErrorBox, Loading, Meter, Modal, PageHead, Plate, StatusPill } from '../../components/ui';
import { date, mxn, phoneFmt, rewardLabel } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import type { Customer, CustomerProfile, Order, Vehicle } from '../../lib/types';

type Row = Customer & { vehicles: Vehicle[]; _count: { rewards: number } };

function CustomerModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useApi<CustomerProfile & { orders: Order[] }>(`/customers/${id}`);
  if (!data) return <Modal title="Cliente" onClose={onClose}><Loading /></Modal>;
  const c = data.customer;
  return (
    <Modal title={c.name} onClose={onClose} wide>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 22 }}>
        <div className="stack">
          <div className="small"><span className="mono">{phoneFmt(c.phone)}</span> · cliente desde {date(c.createdAt)}</div>
          <div className="row" style={{ gap: 24 }}>
            <div><div className="tiny muted">Visitas</div><div className="mono" style={{ fontSize: 24, fontWeight: 700 }}>{c.visits}</div></div>
            <div><div className="tiny muted">Consumo</div><div className="mono" style={{ fontSize: 24, fontWeight: 700 }}>{mxn(c.totalSpent)}</div></div>
          </div>
          <div className="row wrap">{c.vehicles.map((v) => <span key={v.id} className="row small"><Plate plate={v.plate} /> {v.brand} {v.model}</span>)}</div>
          {data.rewards.map((r) => <div key={r.id} className="small" style={{ background: 'var(--sign)', padding: 10, borderRadius: 6 }}><b>{rewardLabel(r)}</b> · <span className="mono">{r.code}</span> · vence {date(r.expiresAt)}</div>)}
          {data.loyalty.map((l) => (
            <div key={l.promotionId}><div className="row between small"><b>{l.name}</b><span className="mono">{l.kind === 'VISITAS' ? `${l.accumulated}/${l.threshold}` : `${mxn(l.accumulated)} / ${mxn(l.threshold)}`}</span></div><Meter pct={l.pct} /></div>
          ))}
        </div>
        <div>
          <h3 style={{ marginBottom: 8 }}>Últimas visitas</h3>
          {data.orders.map((o) => (
            <div key={o.id} className="row between small" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)' }}>
              <span>{date(o.receivedAt)} · {o.items.map((i) => i.name).join(', ')}</span>
              <span className="row"><StatusPill status={o.status} /><span className="mono">{mxn(o.total)}</span></span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

export default function Customers() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const { data, error, loading } = useApi<{ rows: Row[]; total: number; pages: number }>(`/customers?q=${encodeURIComponent(q)}&page=${page}`);
  return (
    <>
      <PageHead title="Clientes" sub={data ? `${data.total} clientes, ordenados por consumo` : ''}>
        <input className="input" style={{ width: 280 }} placeholder="Buscar por nombre, teléfono o placa" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      </PageHead>
      {loading ? <Loading /> : error ? <ErrorBox message={error} /> : (
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="t">
            <thead><tr><th>Cliente</th><th>WhatsApp</th><th>Vehículos</th><th className="num">Visitas</th><th className="num">Consumo</th><th>Cupones</th></tr></thead>
            <tbody>
              {data!.rows.map((c) => (
                <tr key={c.id} className="click" onClick={() => setOpen(c.id)}>
                  <td><b>{c.name}</b></td><td className="mono small">{phoneFmt(c.phone)}</td>
                  <td><div className="row wrap" style={{ gap: 6 }}>{c.vehicles.map((v) => <Plate key={v.id} plate={v.plate} />)}</div></td>
                  <td className="num">{c.visits}</td><td className="num">{mxn(c.totalSpent)}</td>
                  <td>{c._count.rewards > 0 ? <span className="pill TERMINADO">{c._count.rewards} disponible{c._count.rewards > 1 ? 's' : ''}</span> : <span className="muted small">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="row" style={{ marginTop: 14, justifyContent: 'center' }}>
          <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span className="small mono">{page} / {data.pages}</span>
          <button className="btn sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Siguiente</button>
        </div>
      )}
      {open && <CustomerModal id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
