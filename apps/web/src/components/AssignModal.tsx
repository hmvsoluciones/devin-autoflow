import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { Order, Washer } from '../lib/types';
import { Modal, Plate, useAction } from './ui';

export function AssignModal({ order, onClose, onDone }: { order: Order; onClose: () => void; onDone: () => void }) {
  const [washers, setWashers] = useState<Washer[]>([]);
  const [washerId, setWasherId] = useState(order.washer?.id ?? '');
  const [bay, setBay] = useState<number | ''>(order.bay ?? '');
  const { busy, run } = useAction();

  useEffect(() => {
    api<Washer[]>('/users/washers').then((w) => {
      setWashers(w);
      if (!washerId && w.length) setWasherId([...w].sort((a, b) => a.active - b.active)[0].id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    if (await run(() => api(`/orders/${order.id}/assign`, { body: { washerId, bay: bay || undefined } }), 'Lavador asignado')) onDone();
  };

  return (
    <Modal title="Asignar lavador" onClose={onClose}>
      <div className="stack">
        <div className="row"><Plate plate={order.vehicle.plate} /><span className="small">{order.items.map((i) => i.name).join(' + ')}</span></div>
        <div className="choices" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))' }}>
          {washers.map((w) => (
            <button key={w.id} className={`choice${washerId === w.id ? ' on' : ''}`} onClick={() => setWasherId(w.id)}>
              <b>{w.name}</b>
              <span className="small muted">{w.active === 0 ? 'Libre' : `${w.active} auto${w.active > 1 ? 's' : ''} en proceso`}</span>
            </button>
          ))}
        </div>
        <label className="field">Bahía (opcional)
          <div className="row">{[1, 2, 3, 4, 5, 6].map((b) => <button key={b} className={`btn sm${bay === b ? ' primary' : ''}`} onClick={() => setBay(bay === b ? '' : b)}>{b}</button>)}</div>
        </label>
        <button className="btn primary lg" disabled={busy || !washerId} onClick={save}>Empezar lavado</button>
      </div>
    </Modal>
  );
}
