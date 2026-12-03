import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HOME } from '../App';
import { Logo, useAction } from '../components/ui';
import { api } from '../lib/api';
import { ROLE_LABEL } from '../lib/format';
import { resetSocket } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { Role, Session } from '../lib/types';

const DEMO: { role: Role; email: string; hint: string }[] = [
  { role: 'ADMIN', email: 'admin@laola.mx', hint: 'Ventas, lealtad, precios' },
  { role: 'RECEPCION', email: 'recepcion@laola.mx', hint: 'Entradas y carril' },
  { role: 'CAJA', email: 'caja@laola.mx', hint: 'Cobro y corte' },
  { role: 'LAVADOR', email: 'lavador@laola.mx', hint: 'Sus autos asignados' },
];

function AuthFrame({ children, aside }: { children: React.ReactNode; aside: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }} className="auth-grid">
      <style>{`@media (max-width: 860px){.auth-grid{grid-template-columns:1fr!important}.auth-aside{display:none!important}}`}</style>
      <div style={{ padding: '32px clamp(20px,6vw,80px)', display: 'flex', flexDirection: 'column' }}>
        <Link to="/" style={{ textDecoration: 'none' }}><Logo /></Link>
        <div style={{ margin: 'auto 0', maxWidth: 420, width: '100%', paddingTop: 30 }}>{children}</div>
      </div>
      <div className="auth-aside" style={{ background: 'var(--ink)', color: 'var(--paper)', display: 'flex', flexDirection: 'column' }}>
        <div className="stripe" />
        <div style={{ padding: 'clamp(28px,5vw,64px)', margin: 'auto 0' }}>{aside}</div>
      </div>
    </div>
  );
}

export function Login() {
  const { setSession } = useSession();
  const nav = useNavigate();
  const { busy, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [business, setBusiness] = useState('');
  const [needBusiness, setNeedBusiness] = useState(false);

  const enter = async (e: string, p: string, b?: string) => {
    const s = await run(async () => {
      try {
        return await api<Session>('/auth/login', { body: { email: e, password: p, ...(b ? { business: b } : {}) } });
      } catch (err) {
        if (!b && [401, 409].includes((err as { status?: number }).status ?? 0)) setNeedBusiness(true);
        throw err;
      }
    });
    if (s) {
      resetSocket();
      setSession(s);
      nav(HOME[s.user.role]);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    enter(email, password, business || undefined);
  };

  return (
    <AuthFrame
      aside={
        <div className="stack" style={{ gap: 18 }}>
          <span className="tiny" style={{ color: 'var(--sign)' }}>Demo en vivo · Autolavado La Ola</span>
          <h2 style={{ fontSize: 28 }}>Entra con un rol y vive el turno completo.</h2>
          <p style={{ color: '#aab4bc' }}>Cada usuario ve sólo lo que necesita. Contraseña de todos: <b className="mono" style={{ color: 'var(--sign)' }}>autoflow123</b></p>
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
            {DEMO.map((d) => (
              <button
                key={d.role}
                className="btn"
                disabled={busy}
                style={{ height: 'auto', padding: '14px', flexDirection: 'column', alignItems: 'flex-start', background: '#1d2b37', color: 'var(--paper)', borderColor: '#33475a' }}
                onClick={() => enter(d.email, 'autoflow123')}
              >
                <span>{ROLE_LABEL[d.role]}</span>
                <span className="small" style={{ color: '#9aa7b1', fontWeight: 500 }}>{d.hint}</span>
              </button>
            ))}
          </div>
        </div>
      }
    >
      <h1>Entrar</h1>
      <p className="muted" style={{ margin: '6px 0 24px' }}>Accede al carril de tu autolavado.</p>
      <form className="stack" onSubmit={submit}>
        <label className="field">Correo<input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></label>
        <label className="field">Contraseña<input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></label>
        {needBusiness && (
          <label className="field">Código del negocio<input className="input" placeholder="ej. la-ola" value={business} onChange={(e) => setBusiness(e.target.value)} /><span className="small muted">Si tu correo está en varios negocios, escribe el código del tuyo.</span></label>
        )}
        <button className="btn primary lg" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        <p className="small muted">¿Tu autolavado aún no usa AutoFlow? <Link to="/registro"><b>Crea tu cuenta gratis</b></Link></p>
      </form>
    </AuthFrame>
  );
}

export function Signup() {
  const { setSession } = useSession();
  const nav = useNavigate();
  const { busy, run } = useAction();
  const [f, setF] = useState({ businessName: '', name: '', email: '', phone: '', password: '' });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const s = await run(() => api<Session>('/auth/signup', { body: { ...f, phone: f.phone || undefined } }), '¡Listo! Tu autolavado ya está en AutoFlow');
    if (s) {
      resetSocket();
      setSession(s);
      nav('/app/tablero');
    }
  };

  return (
    <AuthFrame
      aside={
        <div className="stack" style={{ gap: 16 }}>
          <span className="tiny" style={{ color: 'var(--sign)' }}>14 días gratis · sin tarjeta</span>
          <h2 style={{ fontSize: 28 }}>Tu autolavado listo para operar en un minuto.</h2>
          <ul style={{ margin: 0, paddingLeft: 18, color: '#c3ccd3', lineHeight: 1.9 }}>
            <li>6 tipos de unidad y 7 servicios con precios de referencia del mercado</li>
            <li>Dos programas de lealtad activos desde el día uno</li>
            <li>Avisos por WhatsApp sin contratar nada extra</li>
            <li>Agrega recepción, caja y lavadores cuando quieras</li>
          </ul>
        </div>
      }
    >
      <h1>Crea tu cuenta</h1>
      <p className="muted" style={{ margin: '6px 0 24px' }}>Tú serás el administrador del negocio.</p>
      <form className="stack" onSubmit={submit}>
        <label className="field">Nombre del autolavado<input className="input" required minLength={2} value={f.businessName} onChange={set('businessName')} placeholder="Autolavado El Chorro" /></label>
        <label className="field">Tu nombre<input className="input" required minLength={2} value={f.name} onChange={set('name')} /></label>
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <label className="field">Correo<input className="input" type="email" required value={f.email} onChange={set('email')} /></label>
          <label className="field">WhatsApp del negocio<input className="input" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="55 1234 5678" /></label>
        </div>
        <label className="field">Contraseña<input className="input" type="password" required minLength={8} value={f.password} onChange={set('password')} placeholder="Mínimo 8 caracteres" /></label>
        <button className="btn sign lg" disabled={busy}>{busy ? 'Preparando tu carril…' : 'Empezar prueba gratis'}</button>
        <p className="small muted">¿Ya tienes cuenta? <Link to="/entrar"><b>Entrar</b></Link></p>
      </form>
    </AuthFrame>
  );
}
