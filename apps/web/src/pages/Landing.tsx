import { Link } from 'react-router-dom';
import { I, VehicleIcon } from '../components/icons';
import { Logo, Plate } from '../components/ui';

const PLANS = [
  { name: 'Arranque', price: 499, who: '1 sucursal · hasta 3 usuarios', items: ['Carril en vivo y recepción', 'Caja con corte', 'Seguimiento por enlace/QR', 'Avisos WhatsApp por enlace'] },
  { name: 'Negocio', price: 999, who: '1 sucursal · usuarios ilimitados', items: ['Todo Arranque', 'Programas de lealtad', 'Comisiones por lavador', 'Tablero del dueño completo'], hot: true },
  { name: 'Cadena', price: 2490, who: 'Hasta 5 sucursales', items: ['Todo Negocio', 'Comparativo entre sucursales', 'WhatsApp API automático', 'Soporte prioritario'] },
];

const STEPS = [
  { t: 'Llega el auto', d: 'Recepción teclea la placa. Si ya vino antes, cliente, unidad y cupones aparecen solos.' },
  { t: 'Pasa a caja', d: 'Efectivo, tarjeta o transferencia, incluso combinados. El cambio se calcula y queda en el corte.' },
  { t: 'Se asigna lavador', d: 'Eliges quién y en qué bahía. El cronómetro arranca y el cliente lo ve en su celular.' },
  { t: 'Listo, por WhatsApp', d: 'El lavador toca "Terminado" y el cliente recibe su aviso con el enlace de seguimiento.' },
];

export default function Landing() {
  return (
    <div>
      <style>{`
        .l-wrap{max-width:1160px;margin:0 auto;padding:0 24px}
        .l-hero{display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center;padding:56px 0 70px}
        .l-steps{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border:2px solid var(--ink);border-radius:8px;overflow:hidden}
        .l-steps>div{padding:22px;border-right:2px solid var(--ink);background:var(--card)}
        .l-steps>div:last-child{border-right:0}
        .l-plans{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
        .l-two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
        @media(max-width:900px){.l-hero,.l-two{grid-template-columns:1fr}.l-steps,.l-plans{grid-template-columns:1fr}.l-steps>div{border-right:0;border-bottom:2px solid var(--ink)}}
      `}</style>
      <header className="l-wrap row between" style={{ padding: '20px 24px' }}>
        <Logo />
        <nav className="row">
          <a href="#planes" className="btn ghost sm">Planes</a>
          <Link to="/entrar" className="btn sm">Entrar</Link>
          <Link to="/registro" className="btn primary sm">Prueba gratis</Link>
        </nav>
      </header>

      <section className="l-wrap l-hero">
        <div className="stack" style={{ gap: 20 }}>
          <span className="tiny" style={{ background: 'var(--sign)', alignSelf: 'flex-start', padding: '4px 8px', borderRadius: 4 }}>Hecho para autolavados en México</span>
          <h1 style={{ fontSize: 'clamp(36px,5vw,58px)', fontVariationSettings: "'wdth' 118", fontWeight: 900, letterSpacing: '-0.03em' }}>
            Menos libreta y gritos de "¿ya quedó el gris?".<br />Un carril que se ve en todas las pantallas.
          </h1>
          <p style={{ fontSize: 18, color: 'var(--ink-2)', maxWidth: 560 }}>
            Recepción, caja, lavadores y dueño ven el mismo tablero en vivo. Tu cliente sigue su auto desde WhatsApp,
            sin descargar nada, y regresa porque lleva la cuenta de sus lavadas.
          </p>
          <div className="row wrap">
            <Link to="/registro" className="btn sign lg">Abrir mi autolavado en AutoFlow</Link>
            <Link to="/entrar" className="btn lg">Ver demo con datos reales</Link>
          </div>
          <p className="small muted">14 días gratis · Sin tarjeta · Precios en pesos, con factura</p>
        </div>
        <div className="card" style={{ border: '2px solid var(--ink)', boxShadow: '8px 8px 0 var(--ink)', padding: 0, overflow: 'hidden' }}>
          <div style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '12px 16px' }} className="row between">
            <b>Carril · Del Valle</b>
            <span className="row small"><span className="live-dot" /> en vivo</span>
          </div>
          {[
            { p: 'NXR482B', k: 'suv', s: 'Lavado completo + Rines', st: 'EN_PROCESO', w: 'Brenda · bahía 2', t: '18 min' },
            { p: 'JKL905C', k: 'pickup', s: 'Exprés exterior', st: 'TERMINADO', w: 'Aviso enviado por WhatsApp', t: '' },
            { p: 'PTA127M', k: 'sedan', s: 'Encerado a mano', st: 'EN_ESPERA', w: 'Pagado · esperando lavador', t: '4 min' },
          ].map((r) => (
            <div key={r.p} className="row" style={{ padding: '14px 16px', borderBottom: '1.5px solid var(--line)', gap: 14 }}>
              <VehicleIcon kind={r.k} style={{ width: 56, color: 'var(--ink)' }} />
              <div className="grow">
                <div className="row between"><Plate plate={r.p} /><span className={`pill ${r.st}`}>{r.st === 'EN_PROCESO' ? 'Lavando' : r.st === 'TERMINADO' ? 'Listo' : 'En espera'}</span></div>
                <div className="small" style={{ marginTop: 6 }}>{r.s}</div>
                <div className="small muted">{r.w} {r.t && <b className="mono" style={{ color: 'var(--ink)' }}>· {r.t}</b>}</div>
              </div>
            </div>
          ))}
          <div className="row between" style={{ padding: '14px 16px', background: 'var(--paper-2)' }}>
            <span className="small"><b>Hoy:</b> 34 autos · <span className="mono">$9,870</span></span>
            <span className="small muted">Ticket prom. <b className="mono">$290</b></span>
          </div>
        </div>
      </section>

      <div className="stripe" />
      <section style={{ background: 'var(--paper-2)', padding: '64px 0' }}>
        <div className="l-wrap stack" style={{ gap: 26 }}>
          <h2 style={{ fontSize: 32 }}>Así se mueve un auto en AutoFlow</h2>
          <div className="l-steps">
            {STEPS.map((s, i) => (
              <div key={s.t}>
                <div className="mono" style={{ fontSize: 34, fontWeight: 700, color: 'var(--sign-deep)' }}>0{i + 1}</div>
                <h3 style={{ margin: '8px 0 6px', fontSize: 18 }}>{s.t}</h3>
                <p className="small" style={{ color: 'var(--ink-2)' }}>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="l-wrap" style={{ padding: '64px 24px' }}>
        <div className="l-two">
          <div className="card" style={{ padding: 28 }}>
            <span className="tiny muted">Para tu cliente</span>
            <h2 style={{ margin: '8px 0 12px' }}>Sigue su auto como sigue un pedido de comida.</h2>
            <p style={{ color: 'var(--ink-2)' }}>Escanea el QR del ticket o abre el enlace de WhatsApp: ve quién lo está lavando, cuánto falta y cuántas lavadas le faltan para la gratis. Al final califica en un toque.</p>
            <div className="row wrap" style={{ marginTop: 18, gap: 8 }}>
              <span className="pill EN_PROCESO">Brenda lo está lavando</span>
              <span className="pill TERMINADO">Te faltan 2 para la gratis</span>
            </div>
          </div>
          <div className="card ink" style={{ padding: 28 }}>
            <span className="tiny" style={{ color: 'var(--sign)' }}>Para el dueño</span>
            <h2 style={{ margin: '8px 0 12px' }}>Sabes cuánto entró sin estar ahí.</h2>
            <p style={{ color: '#b9c3ca' }}>Ventas por día y por método de pago, tiempos y comisiones por lavador, clientes que regresan, cupones canjeados y corte de caja con diferencia. Desde tu celular, de cualquier sucursal.</p>
            <div className="row wrap" style={{ marginTop: 18, gap: 18 }}>
              <div><div className="mono" style={{ fontSize: 26, color: 'var(--sign)' }}>+18%</div><div className="small" style={{ color: '#9aa7b1' }}>visitas recurrentes</div></div>
              <div><div className="mono" style={{ fontSize: 26, color: 'var(--sign)' }}>32 min</div><div className="small" style={{ color: '#9aa7b1' }}>ciclo promedio</div></div>
            </div>
          </div>
        </div>
      </section>

      <section id="planes" style={{ background: 'var(--paper-2)', padding: '64px 0' }}>
        <div className="l-wrap stack" style={{ gap: 26 }}>
          <div>
            <h2 style={{ fontSize: 32 }}>Planes en pesos, sin letras chiquitas</h2>
            <p className="muted" style={{ marginTop: 6 }}>Precio mensual más IVA. Cancela cuando quieras.</p>
          </div>
          <div className="l-plans">
            {PLANS.map((p) => (
              <div key={p.name} className="card" style={{ padding: 26, ...(p.hot ? { border: '2px solid var(--ink)', boxShadow: '6px 6px 0 var(--sign)' } : {}) }}>
                <div className="row between"><h3 style={{ fontSize: 20 }}>{p.name}</h3>{p.hot && <span className="tiny" style={{ background: 'var(--sign)', padding: '3px 7px', borderRadius: 4 }}>El más elegido</span>}</div>
                <div style={{ margin: '14px 0 4px' }}><span className="mono" style={{ fontSize: 38, fontWeight: 700 }}>${p.price.toLocaleString('es-MX')}</span><span className="muted"> /mes</span></div>
                <p className="small muted">{p.who}</p>
                <hr className="divider" style={{ margin: '16px 0' }} />
                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'grid', gap: 9 }}>
                  {p.items.map((i) => <li key={i} className="row small" style={{ alignItems: 'flex-start' }}><I.check width={16} style={{ color: 'var(--go)', flex: 'none', marginTop: 2 }} />{i}</li>)}
                </ul>
                <Link to="/registro" className={`btn block ${p.hot ? 'sign' : ''}`}>Empezar gratis</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="l-wrap row between wrap" style={{ padding: '28px 24px', gap: 12 }}>
        <Logo size={18} />
        <span className="small muted">Hecho en México para quienes dejan los autos rechinando de limpios.</span>
      </footer>
    </div>
  );
}
