import { useEffect, useState } from 'react';
import { VehicleIcon } from '../../components/icons';
import { Loading, PageHead, useAction, useToast } from '../../components/ui';
import { api } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import type { Catalog } from '../../lib/types';

const key = (s: string, v: string) => `${s}:${v}`;

export default function CatalogPage() {
  const { data, reload } = useApi<Catalog>('/catalog');
  const { busy, run } = useAction();
  const toast = useToast();
  const [grid, setGrid] = useState<Record<string, string>>({});
  const [orig, setOrig] = useState<Record<string, string>>({});
  const [svc, setSvc] = useState({ name: '', durationMin: '30', description: '' });
  const [vt, setVt] = useState('');

  useEffect(() => {
    if (!data) return;
    const g: Record<string, string> = {};
    data.prices.forEach((p) => { g[key(p.serviceId, p.vehicleTypeId)] = String(p.price); });
    setGrid(g); setOrig(g);
  }, [data]);
  if (!data) return <Loading />;

  const dirty = Object.keys({ ...grid, ...orig }).filter((k) => (grid[k] ?? '') !== (orig[k] ?? ''));
  const save = async () => {
    const bad = dirty.find((k) => grid[k] && !/^\d+(\.\d{1,2})?$/.test(grid[k]));
    if (bad) { toast('Revisa los precios: usa números como 150 o 149.50', 'error'); return; }
    const prices = dirty.map((k) => { const [serviceId, vehicleTypeId] = k.split(':'); return { serviceId, vehicleTypeId, price: grid[k] === '' || grid[k] === undefined ? null : Number(grid[k]) }; });
    if (await run(() => api('/catalog/prices', { method: 'PUT', body: { prices } }), 'Precios actualizados')) reload();
  };
  const addService = async () => {
    if (await run(() => api('/catalog/services', { body: { name: svc.name, durationMin: Number(svc.durationMin), description: svc.description || undefined, sortOrder: data.services.length } }), 'Servicio agregado')) { setSvc({ name: '', durationMin: '30', description: '' }); reload(); }
  };
  const addVt = async () => {
    if (await run(() => api('/catalog/vehicle-types', { body: { name: vt, sortOrder: data.vehicleTypes.length } }), 'Tipo de unidad agregado')) { setVt(''); reload(); }
  };
  const toggle = async (kind: 'services' | 'vehicle-types', id: string, active: boolean) => {
    if (await run(() => api(`/catalog/${kind}/${id}`, { method: 'PATCH', body: { active } }))) reload();
  };

  return (
    <>
      <PageHead title="Precios y servicios" sub="Precio por servicio y tipo de unidad. Deja vacío si el servicio no aplica.">
        <button className="btn sign" disabled={!dirty.length || busy} onClick={save}>Guardar {dirty.length ? `(${dirty.length})` : ''}</button>
      </PageHead>
      <div className="card price-grid" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="t">
          <thead><tr><th>Servicio</th>{data.vehicleTypes.map((v) => <th key={v.id} className="num" style={{ opacity: v.active ? 1 : 0.4 }}><VehicleIcon kind={v.icon} style={{ width: 40, display: 'block', marginLeft: 'auto' }} />{v.name}<br /><button className="btn ghost sm" style={{ height: 22, fontSize: 11 }} onClick={() => toggle('vehicle-types', v.id, !v.active)}>{v.active ? 'Ocultar' : 'Activar'}</button></th>)}<th /></tr></thead>
          <tbody>
            {data.services.map((s) => (
              <tr key={s.id} style={{ opacity: s.active ? 1 : 0.45 }}>
                <td><b>{s.name}</b><div className="small muted">{s.durationMin} min</div></td>
                {data.vehicleTypes.map((v) => {
                  const k = key(s.id, v.id);
                  return <td key={v.id} className="num"><input className={(grid[k] ?? '') !== (orig[k] ?? '') ? 'dirty' : ''} inputMode="decimal" value={grid[k] ?? ''} placeholder="—" onChange={(e) => setGrid({ ...grid, [k]: e.target.value.replace(/[^\d.]/g, '') })} /></td>;
                })}
                <td><button className="btn ghost sm" onClick={() => toggle('services', s.id, !s.active)}>{s.active ? 'Desactivar' : 'Activar'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', marginTop: 18 }}>
        <div className="card row wrap" style={{ alignItems: 'flex-end' }}>
          <label className="field grow">Nuevo servicio<input className="input" value={svc.name} onChange={(e) => setSvc({ ...svc, name: e.target.value })} placeholder="Ej. Ozono anti-olores" /></label>
          <label className="field" style={{ width: 100 }}>Minutos<input className="input" value={svc.durationMin} onChange={(e) => setSvc({ ...svc, durationMin: e.target.value })} /></label>
          <button className="btn" disabled={svc.name.length < 2 || busy} onClick={addService}>Agregar</button>
        </div>
        <div className="card row" style={{ alignItems: 'flex-end' }}>
          <label className="field grow">Nuevo tipo de unidad<input className="input" value={vt} onChange={(e) => setVt(e.target.value)} placeholder="Ej. Camión 3.5 t" /></label>
          <button className="btn" disabled={vt.length < 2 || busy} onClick={addVt}>Agregar</button>
        </div>
      </div>
    </>
  );
}
