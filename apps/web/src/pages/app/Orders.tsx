import { useState } from 'react';
import { OrderDetailModal } from '../../components/OrderDetail';
import { ErrorBox, Loading, PageHead, PayPill, Plate, StatusPill } from '../../components/ui';
import { dateTime, mxn, STATUS_LABEL } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import type { Order } from '../../lib/types';

export default function Orders() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Order | null>(null);
  const qs = new URLSearchParams({ page: String(page), ...(search ? { search } : {}), ...(status ? { status } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) });
  const { data, error, loading, reload } = useApi<{ rows: Order[]; total: number; pages: number }>(`/orders?${qs}`);

  return (
    <>
      <PageHead title="Órdenes" sub={data ? `${data.total} órdenes` : ''} />
      <div className="row wrap card" style={{ padding: 12, marginBottom: 16 }}>
        <input className="input" style={{ maxWidth: 260 }} placeholder="Placa, cliente, teléfono o folio" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <select className="input" style={{ maxWidth: 170 }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">Todos los estados</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input className="input" type="date" style={{ maxWidth: 160 }} value={from} onChange={(e) => setFrom(e.target.value)} />
        <input className="input" type="date" style={{ maxWidth: 160 }} value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      {loading ? <Loading /> : error ? <ErrorBox message={error} /> : (
        <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
          <table className="t">
            <thead><tr><th>Folio</th><th>Placa</th><th>Cliente</th><th>Servicios</th><th>Lavador</th><th>Estado</th><th>Pago</th><th className="num">Total</th><th>Entrada</th></tr></thead>
            <tbody>
              {data!.rows.map((o) => (
                <tr key={o.id} className="click" onClick={() => setOpen(o)}>
                  <td className="mono">{o.folio}</td><td><Plate plate={o.vehicle.plate} /></td><td>{o.customer.name}</td>
                  <td className="small">{o.items.map((i) => i.name).join(', ')}</td><td className="small">{o.washer?.name ?? '—'}</td>
                  <td><StatusPill status={o.status} /></td><td><PayPill status={o.paymentStatus} /></td>
                  <td className="num">{mxn(o.total)}</td><td className="small muted">{dateTime(o.receivedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data!.rows.length === 0 && <p className="muted" style={{ padding: 20 }}>Sin resultados.</p>}
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="row" style={{ marginTop: 14, justifyContent: 'center' }}>
          <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span className="small mono">{page} / {data.pages}</span>
          <button className="btn sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Siguiente</button>
        </div>
      )}
      {open && <OrderDetailModal order={open} onClose={() => setOpen(null)} onChanged={reload} />}
    </>
  );
}
