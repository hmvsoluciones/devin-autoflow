import { I, VehicleIcon } from '../../components/icons';
import { Loading, PageHead, Plate, useAction, useToast } from '../../components/ui';
import { api } from '../../lib/api';
import { elapsed, firstName, minutesSince } from '../../lib/format';
import { useApi, useLive, useTick } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import type { Order } from '../../lib/types';

/** Vista del lavador: pensada para celular, botones grandes, sin precios. */
export default function Washer() {
  const { session } = useSession();
  const toast = useToast();
  const { data, loading, reload } = useApi<{ active: Order[]; deliveredToday: Order[] }>('/orders/board');
  useLive(() => reload());
  useTick(15_000);
  const { busy, run } = useAction();

  if (loading || !data) return <Loading />;
  const me = session!.user.id;
  const mine = data.active.filter((o) => o.washer?.id === me && o.status === 'EN_PROCESO');
  const queue = data.active.filter((o) => o.status === 'EN_ESPERA');
  const doneToday = [...data.active, ...data.deliveredToday].filter((o) => o.washer?.id === me && ['TERMINADO', 'ENTREGADO'].includes(o.status)).length;

  const finish = async (o: Order) => {
    if (await run(() => api(`/orders/${o.id}/finish`, { body: {} }))) {
      toast('¡Listo! Le avisamos al cliente por WhatsApp', 'ok');
      reload();
    }
  };

  return (
    <div style={{ maxWidth: 640 }}>
      <PageHead title={`Hola, ${firstName(session!.user.name)}`} sub={`${doneToday} autos terminados hoy · ${queue.length} en fila`} />
      {mine.length === 0 && <div className="empty-lane" style={{ padding: 50 }}>No tienes autos asignados. Recepción te asignará el siguiente.</div>}
      <div className="stack">
        {mine.map((o) => {
          const target = o.items.reduce((s, i) => s + i.durationMin, 0);
          const late = minutesSince(o.startedAt) > target;
          return (
            <div key={o.id} className="card" style={{ border: '2px solid var(--ink)', padding: 20 }}>
              <div className="row between">
                <Plate plate={o.vehicle.plate} lg />
                <div style={{ textAlign: 'right' }}>
                  <div className={`mono ${late ? 'down' : ''}`} style={{ fontSize: 26, fontWeight: 700 }}>{elapsed(o.startedAt)}</div>
                  <div className="small muted">meta {target} min{o.bay ? ` · bahía ${o.bay}` : ''}</div>
                </div>
              </div>
              <div className="row" style={{ margin: '14px 0', gap: 14 }}>
                <VehicleIcon kind={o.vehicleType.icon} style={{ width: 70 }} />
                <div><b>{[o.vehicle.brand, o.vehicle.model, o.vehicle.color].filter(Boolean).join(' ') || o.vehicleType.name}</b><div className="small muted">{o.vehicleType.name}</div></div>
              </div>
              <ul style={{ margin: '0 0 12px', paddingLeft: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
                {o.items.map((i) => <li key={i.id} className="row" style={{ fontSize: 17, fontWeight: 600 }}><I.drop width={18} style={{ color: 'var(--water)' }} /> {i.name}</li>)}
              </ul>
              {o.notes && <p style={{ background: 'var(--wait-soft)', padding: 10, borderRadius: 6, fontWeight: 600 }}>{o.notes}</p>}
              <button className="btn go lg block" style={{ marginTop: 14, height: 64, fontSize: 20 }} disabled={busy} onClick={() => finish(o)}><I.check width={24} /> Terminado</button>
            </div>
          );
        })}
      </div>
      {queue.length > 0 && (
        <div style={{ marginTop: 26 }}>
          <h3 style={{ marginBottom: 10 }}>En fila</h3>
          {queue.map((o) => <div key={o.id} className="row between card" style={{ padding: 12, marginBottom: 8 }}><Plate plate={o.vehicle.plate} /><span className="small">{o.items.map((i) => i.name).join(' · ')}</span></div>)}
        </div>
      )}
    </div>
  );
}
