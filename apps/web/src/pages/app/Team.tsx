import { useState } from 'react';
import { Loading, Modal, PageHead, useAction } from '../../components/ui';
import { api } from '../../lib/api';
import { ROLE_LABEL } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import type { Role } from '../../lib/types';

interface User { id: string; name: string; email: string; role: Role; branchId: string | null; commissionPct: number; active: boolean }
interface Branch { id: string; name: string; address?: string; phone?: string; bays: number; active: boolean }

export default function Team() {
  const users = useApi<User[]>('/users');
  const branches = useApi<Branch[]>('/branches');
  const { busy, run } = useAction();
  const [form, setForm] = useState<{ name: string; email: string; password: string; role: Role; branchId: string; commissionPct: string } | null>(null);
  const [branch, setBranch] = useState({ name: '', address: '', bays: '3' });
  if (!users.data || !branches.data) return <Loading />;
  const bName = (id: string | null) => branches.data!.find((b) => b.id === id)?.name ?? 'Todas';

  const create = async () => {
    const f = form!;
    if (await run(() => api('/users', { body: { ...f, branchId: f.branchId || null, commissionPct: Number(f.commissionPct || 0) } }), 'Usuario creado')) { setForm(null); users.reload(); }
  };
  const toggle = async (u: User) => { if (await run(() => api(`/users/${u.id}`, { method: 'PATCH', body: { active: !u.active } }))) users.reload(); };
  const addBranch = async () => { if (await run(() => api('/branches', { body: { name: branch.name, address: branch.address || undefined, bays: Number(branch.bays) } }), 'Sucursal agregada')) { setBranch({ name: '', address: '', bays: '3' }); branches.reload(); } };

  return (
    <>
      <PageHead title="Equipo y sucursales" sub="Cada rol ve sólo su parte: recepción registra, caja cobra, el lavador ve sus autos.">
        <button className="btn sign" onClick={() => setForm({ name: '', email: '', password: '', role: 'LAVADOR', branchId: branches.data![0]?.id ?? '', commissionPct: '10' })}>Agregar usuario</button>
      </PageHead>
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="t">
          <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Sucursal</th><th className="num">Comisión</th><th /></tr></thead>
          <tbody>{users.data.map((u) => (
            <tr key={u.id} style={{ opacity: u.active ? 1 : 0.5 }}>
              <td><b>{u.name}</b></td><td className="small mono">{u.email}</td><td>{ROLE_LABEL[u.role]}</td><td className="small">{bName(u.branchId)}</td>
              <td className="num">{u.role === 'LAVADOR' ? `${u.commissionPct}%` : '—'}</td>
              <td>{u.role !== 'ADMIN' && <button className="btn ghost sm" disabled={busy} onClick={() => toggle(u)}>{u.active ? 'Desactivar' : 'Activar'}</button>}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <h2 style={{ margin: '28px 0 12px' }}>Sucursales</h2>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))' }}>
        {branches.data.map((b) => <div key={b.id} className="card"><b>{b.name}</b><div className="small muted">{b.address ?? 'Sin dirección'}</div><div className="small" style={{ marginTop: 6 }}>{b.bays} bahías</div></div>)}
        <div className="card stack">
          <input className="input" placeholder="Nombre de la sucursal" value={branch.name} onChange={(e) => setBranch({ ...branch, name: e.target.value })} />
          <input className="input" placeholder="Dirección" value={branch.address} onChange={(e) => setBranch({ ...branch, address: e.target.value })} />
          <div className="row"><input className="input" style={{ width: 90 }} value={branch.bays} onChange={(e) => setBranch({ ...branch, bays: e.target.value })} /><span className="small">bahías</span><button className="btn grow" disabled={busy || branch.name.length < 2} onClick={addBranch}>Agregar</button></div>
        </div>
      </div>
      {form && (
        <Modal title="Nuevo usuario" onClose={() => setForm(null)}>
          <div className="stack">
            <label className="field">Nombre<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
            <label className="field">Correo<input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label className="field">Contraseña inicial<input className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Mínimo 8 caracteres" /></label>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <label className="field">Rol<select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>
              <label className="field">Sucursal<select className="input" value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })}>{branches.data!.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            </div>
            {form.role === 'LAVADOR' && <label className="field">Comisión (%)<input className="input mono" value={form.commissionPct} onChange={(e) => setForm({ ...form, commissionPct: e.target.value })} /></label>}
            <button className="btn primary" disabled={busy || form.password.length < 8} onClick={create}>Crear usuario</button>
          </div>
        </Modal>
      )}
    </>
  );
}
