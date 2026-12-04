import { useState } from 'react';
import { Loading, Modal, PageHead, useAction } from '../../components/ui';
import { api } from '../../lib/api';
import { mxn, rewardLabel } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import type { Catalog } from '../../lib/types';

interface Promo { id: string; name: string; description?: string; kind: 'VISITAS' | 'CONSUMO'; threshold: number; rewardType: 'PORCENTAJE' | 'MONTO' | 'SERVICIO_GRATIS'; rewardValue: number; rewardServiceId?: string | null; rewardValidDays: number; active: boolean; issued: number; redeemed: number }
const EMPTY = { name: '', description: '', kind: 'VISITAS', threshold: '5', rewardType: 'SERVICIO_GRATIS', rewardValue: '0', rewardServiceId: '', rewardValidDays: '60' };

export default function Promotions() {
  const { data, reload } = useApi<Promo[]>('/promotions');
  const { data: cat } = useApi<Catalog>('/catalog');
  const { busy, run } = useAction();
  const [form, setForm] = useState<typeof EMPTY | null>(null);
  if (!data || !cat) return <Loading />;
  const svcName = (id?: string | null) => cat.services.find((s) => s.id === id)?.name;

  const create = async () => {
    const f = form!;
    const body = { name: f.name, description: f.description || undefined, kind: f.kind, threshold: Number(f.threshold), rewardType: f.rewardType, rewardValue: Number(f.rewardValue || 0), rewardServiceId: f.rewardServiceId || null, rewardValidDays: Number(f.rewardValidDays) };
    if (await run(() => api('/promotions', { body }), 'Promoción creada')) { setForm(null); reload(); }
  };
  const toggle = async (p: Promo) => { if (await run(() => api(`/promotions/${p.id}`, { method: 'PATCH', body: { active: !p.active } }))) reload(); };

  return (
    <>
      <PageHead title="Lealtad" sub="Premia a quien regresa. Cada cobro suma automáticamente y el cupón aparece en caja y en el celular del cliente.">
        <button className="btn sign" onClick={() => setForm({ ...EMPTY })}>Nueva promoción</button>
      </PageHead>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(320px,1fr))' }}>
        {data.map((p) => (
          <div key={p.id} className="card stack" style={{ opacity: p.active ? 1 : 0.55, border: p.active ? '2px solid var(--ink)' : undefined }}>
            <div className="row between"><h3>{p.name}</h3><span className={`pill ${p.active ? 'TERMINADO' : 'ENTREGADO'}`}>{p.active ? 'Activa' : 'Pausada'}</span></div>
            <p className="small muted">{p.description}</p>
            <div className="card flat small" style={{ padding: 12 }}>
              <b>Regla:</b> {p.kind === 'VISITAS' ? `cada ${p.threshold} visitas pagadas` : `cada ${mxn(p.threshold)} de consumo acumulado`}<br />
              <b>Premio:</b> {p.rewardType === 'SERVICIO_GRATIS' ? `${svcName(p.rewardServiceId) ?? 'el servicio más caro del ticket'} gratis` : rewardLabel(p)} · vigencia {p.rewardValidDays} días
            </div>
            <div className="row between small"><span>{p.issued} cupones emitidos · <b>{p.redeemed} canjeados</b></span><button className="btn sm" disabled={busy} onClick={() => toggle(p)}>{p.active ? 'Pausar' : 'Activar'}</button></div>
          </div>
        ))}
      </div>
      {form && (
        <Modal title="Nueva promoción" onClose={() => setForm(null)}>
          <div className="stack">
            <label className="field">Nombre<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej. Martes de SUV" /></label>
            <label className="field">Descripción para el cliente<input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <label className="field">Se acumula por<select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}><option value="VISITAS">Número de visitas</option><option value="CONSUMO">Monto consumido ($)</option></select></label>
              <label className="field">{form.kind === 'VISITAS' ? 'Visitas necesarias' : 'Monto necesario'}<input className="input mono" value={form.threshold} onChange={(e) => setForm({ ...form, threshold: e.target.value })} /></label>
              <label className="field">Premio<select className="input" value={form.rewardType} onChange={(e) => setForm({ ...form, rewardType: e.target.value })}><option value="SERVICIO_GRATIS">Servicio gratis</option><option value="PORCENTAJE">% de descuento</option><option value="MONTO">$ de descuento</option></select></label>
              {form.rewardType === 'SERVICIO_GRATIS'
                ? <label className="field">Servicio<select className="input" value={form.rewardServiceId} onChange={(e) => setForm({ ...form, rewardServiceId: e.target.value })}><option value="">El más caro del ticket</option>{cat.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                : <label className="field">{form.rewardType === 'PORCENTAJE' ? 'Porcentaje' : 'Monto'}<input className="input mono" value={form.rewardValue} onChange={(e) => setForm({ ...form, rewardValue: e.target.value })} /></label>}
              <label className="field">Vigencia del cupón (días)<input className="input mono" value={form.rewardValidDays} onChange={(e) => setForm({ ...form, rewardValidDays: e.target.value })} /></label>
            </div>
            <button className="btn primary" disabled={busy || form.name.length < 2} onClick={create}>Crear promoción</button>
          </div>
        </Modal>
      )}
    </>
  );
}
