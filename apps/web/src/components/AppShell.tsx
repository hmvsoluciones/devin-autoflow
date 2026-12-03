import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { firstName, ROLE_LABEL } from '../lib/format';
import { resetSocket } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { Role } from '../lib/types';
import { I } from './icons';
import { Logo } from './ui';

const NAV: { to: string; label: string; icon: keyof typeof I; roles: Role[]; group?: string }[] = [
  { to: '/app/tablero', label: 'Tablero del dueño', icon: 'chart', roles: ['ADMIN'], group: 'Negocio' },
  { to: '/app/carril', label: 'Carril en vivo', icon: 'lane', roles: ['ADMIN', 'RECEPCION', 'CAJA'], group: 'Operación' },
  { to: '/app/recepcion', label: 'Nueva entrada', icon: 'plus', roles: ['ADMIN', 'RECEPCION', 'CAJA'] },
  { to: '/app/caja', label: 'Caja', icon: 'cash', roles: ['ADMIN', 'CAJA'] },
  { to: '/app/lavador', label: 'Mis autos', icon: 'drop', roles: ['LAVADOR'] },
  { to: '/app/ordenes', label: 'Órdenes', icon: 'list', roles: ['ADMIN', 'RECEPCION', 'CAJA'] },
  { to: '/app/clientes', label: 'Clientes', icon: 'users', roles: ['ADMIN', 'RECEPCION', 'CAJA'] },
  { to: '/app/catalogo', label: 'Precios y servicios', icon: 'tag', roles: ['ADMIN'], group: 'Configuración' },
  { to: '/app/promociones', label: 'Lealtad', icon: 'gift', roles: ['ADMIN'] },
  { to: '/app/equipo', label: 'Equipo y sucursales', icon: 'key', roles: ['ADMIN'] },
  { to: '/app/ajustes', label: 'Ajustes', icon: 'gear', roles: ['ADMIN'] },
];

export default function AppShell() {
  const { session, logout } = useSession();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const role = session!.user.role;
  const items = NAV.filter((n) => n.roles.includes(role));

  return (
    <div className="shell">
      <header className="topbar no-print">
        <Logo light size={18} />
        <button className="btn ghost sm" style={{ color: 'var(--paper)' }} onClick={() => setOpen(true)} aria-label="Menú"><I.menu width={22} /></button>
      </header>
      <aside className={`side no-print${open ? ' open' : ''}`} onClick={() => setOpen(false)}>
        <div className="brand row between">
          <Logo light size={19} />
        </div>
        <div className="tiny" style={{ color: 'var(--sign)', padding: '0 10px 6px' }}>{session!.tenant.name}</div>
        {items.map((n, i) => {
          const Icon = I[n.icon];
          const showGroup = n.group && items.findIndex((x) => x.group === n.group) === i;
          return (
            <div key={n.to}>
              {showGroup && <div className="group tiny">{n.group}</div>}
              <NavLink to={n.to} className={({ isActive }) => `nav${isActive ? ' active' : ''}`}>
                <Icon /> {n.label}
              </NavLink>
            </div>
          );
        })}
        <div className="me">
          <div style={{ fontWeight: 700 }}>{firstName(session!.user.name)}</div>
          <div style={{ color: '#8996a1' }}>{ROLE_LABEL[role]}</div>
          <button
            className="btn sm"
            style={{ marginTop: 10, background: 'transparent', color: 'var(--paper)', borderColor: '#3a4b59' }}
            onClick={() => { resetSocket(); logout(); nav('/entrar'); }}
          >
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
