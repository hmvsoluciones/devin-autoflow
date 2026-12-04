import { useEffect, useState } from 'react';
import { Loading, PageHead, useAction } from '../../components/ui';
import { api } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { useSession } from '../../lib/session';

interface Tenant { name: string; slug: string; plan: string; status: string; trialEndsAt?: string; payFirst: boolean; whatsappPhone?: string; readyMessage?: string }

export default function Settings() {
  const { session, setSession } = useSession();
  const { data } = useApi<Tenant>('/settings');
  const { busy, run } = useAction();
  const [f, setF] = useState<Tenant | null>(null);
  useEffect(() => { if (data) setF(data); }, [data]);
  if (!f) return <Loading />;

  const save = async () => {
    const r = await run(() => api<Tenant>('/settings', { method: 'PATCH', body: { name: f.name, payFirst: f.payFirst, whatsappPhone: f.whatsappPhone || undefined, readyMessage: f.readyMessage } }), 'Ajustes guardados');
    if (r && session) setSession({ ...session, tenant: { ...session.tenant, name: r.name, payFirst: r.payFirst } });
  };

  return (
    <div style={{ maxWidth: 720 }}>
      <PageHead title="Ajustes" sub={`Código del negocio: ${f.slug} · Plan ${f.plan} · ${f.status}`} />
      <div className="card stack">
        <label className="field">Nombre comercial<input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label className="field">WhatsApp del negocio<input className="input mono" value={f.whatsappPhone ?? ''} onChange={(e) => setF({ ...f, whatsappPhone: e.target.value })} /></label>
        <label className="check"><input type="checkbox" checked={f.payFirst} onChange={(e) => setF({ ...f, payFirst: e.target.checked })} />
          <span>Cobrar antes de lavar<br /><span className="small muted" style={{ fontWeight: 500 }}>Si está activo, no se puede asignar lavador hasta que caja cobre. Si no, se cobra al entregar.</span></span>
        </label>
        <label className="field">Mensaje de "auto listo" por WhatsApp
          <textarea className="input" rows={4} value={f.readyMessage ?? ''} onChange={(e) => setF({ ...f, readyMessage: e.target.value })} />
          <span className="small muted" style={{ fontWeight: 500 }}>Variables: {'{cliente} {vehiculo} {placa} {negocio} {total} {folio} {link}'}</span>
        </label>
        <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={save}>Guardar cambios</button>
      </div>
    </div>
  );
}
