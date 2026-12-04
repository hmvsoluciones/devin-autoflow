import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { I, VehicleIcon } from '../components/icons';
import { ErrorBox, Loading, Logo, Meter, Plate, useAction } from '../components/ui';
import { api } from '../lib/api';
import { date, mxn, rewardLabel, time } from '../lib/format';
import { useApi, useTick, useTrack } from '../lib/hooks';
import type { LoyaltyProgress } from '../lib/types';

interface TrackData {
  business: { name: string; phone?: string; branch: string; address?: string };
  folio: number; status: string; paymentStatus: string; step: number; customer: string;
  vehicle: { plate: string; brand?: string; model?: string; color?: string; type: string };
  items: { name: string; price: number }[]; subtotal: number; discount: number; total: number;
  washer: string | null; bay: number | null; receivedAt: string; startedAt?: string; finishedAt?: string; deliveredAt?: string;
  readyAt: string; ahead: number; events: { type: string; message: string; createdAt: string }[];
  rating: number | null; loyalty: LoyaltyProgress[];
  rewards: { code: string; rewardType: string; rewardValue: number; expiresAt: string; promotion: { name: string } }[];
}

const STEPS = ['Recibido', 'En fila', 'Lavando', 'Listo', 'Entregado'];

export default function Track() {
  const { token = '' } = useParams();
  const { data, error, loading, reload } = useApi<TrackData>(`/public/track/${token}`);
  useTrack(token, reload);
  useTick(30_000);
  const { busy, run } = useAction();
  const [stars, setStars] = useState(0);
  const [feedback, setFeedback] = useState('');

  if (loading) return <Loading />;
  if (error || !data) return <div style={{ padding: 24 }}><ErrorBox message={error ?? 'No encontramos este servicio'} /></div>;

  const kind = data.vehicle.type.toLowerCase().includes('moto') ? 'moto' : data.vehicle.type.toLowerCase().includes('pickup') ? 'pickup' : data.vehicle.type.toLowerCase().includes('suv') ? 'suv' : data.vehicle.type.toLowerCase().includes('van') ? 'van' : data.vehicle.type.toLowerCase().includes('compacto') ? 'compact' : 'sedan';
  const minsLeft = Math.max(0, Math.round((new Date(data.readyAt).getTime() - Date.now()) / 60000));
  const headline =
    data.status === 'CANCELADO' ? 'Este servicio fue cancelado'
    : data.status === 'ENTREGADO' ? '¡Gracias por tu visita!'
    : data.status === 'TERMINADO' ? '¡Tu auto está listo!'
    : data.status === 'EN_PROCESO' ? `${data.washer ?? 'Nuestro equipo'} lo está dejando impecable`
    : data.ahead > 0 ? `Hay ${data.ahead} ${data.ahead === 1 ? 'auto' : 'autos'} antes que el tuyo` : 'Eres el siguiente en el carril';

  const rate = async () => {
    const ok = await run(() => api(`/public/track/${token}/rating`, { body: { rating: stars, feedback: feedback || undefined } }), '¡Gracias por calificarnos!');
    if (ok) reload();
  };

  return (
    <div style={{ maxWidth: 520, margin: '0 auto', minHeight: '100vh', background: 'var(--card)', borderLeft: '1.5px solid var(--line)', borderRight: '1.5px solid var(--line)' }}>
      <div style={{ background: 'var(--ink)', color: 'var(--paper)', padding: '18px 20px 22px' }}>
        <div className="row between">
          <b style={{ fontSize: 17 }}>{data.business.name}</b>
          <span className="mono small" style={{ color: 'var(--sign)' }}>FOLIO {data.folio}</span>
        </div>
        <div className="small" style={{ color: '#9aa7b1' }}>{data.business.branch}</div>
        <p style={{ marginTop: 18, color: '#c3ccd3' }}>Hola, {data.customer}</p>
        <h1 style={{ fontSize: 26, marginTop: 4 }}>{headline}</h1>
        {['RECIBIDO', 'EN_ESPERA', 'EN_PROCESO'].includes(data.status) && (
          <p className="row" style={{ marginTop: 10, color: 'var(--sign)', fontWeight: 700 }}>
            <I.clock width={18} /> {minsLeft > 0 ? `Listo aprox. a las ${time(data.readyAt)} (≈ ${minsLeft} min)` : 'Ya casi terminamos'}
          </p>
        )}
      </div>
      <div className="stripe" />

      <div style={{ padding: 20 }} className="stack">
        <div className="row" style={{ gap: 16 }}>
          <VehicleIcon kind={kind} style={{ width: 84, color: 'var(--ink)' }} />
          <div>
            <Plate plate={data.vehicle.plate} />
            <div className="small" style={{ marginTop: 6 }}>{[data.vehicle.brand, data.vehicle.model, data.vehicle.color].filter(Boolean).join(' · ') || data.vehicle.type}</div>
          </div>
        </div>

        {data.step >= 0 && (
          <div className="row" style={{ gap: 4, margin: '8px 0' }}>
            {STEPS.map((s, i) => (
              <div key={s} className="grow" style={{ textAlign: 'center' }}>
                <div style={{ height: 8, borderRadius: 4, background: i <= data.step ? (i === data.step ? 'var(--sign)' : 'var(--ink)') : 'var(--paper-2)', border: i === data.step ? '1.5px solid var(--ink)' : 'none' }} />
                <div className="small" style={{ marginTop: 6, fontWeight: i === data.step ? 800 : 500, color: i <= data.step ? 'var(--ink)' : 'var(--ink-3)', fontSize: 11.5 }}>{s}</div>
              </div>
            ))}
          </div>
        )}

        {data.status === 'TERMINADO' && (
          <div className="card" style={{ background: 'var(--go-soft)', borderColor: 'var(--go)' }}>
            <b>Pasa por tu auto a {data.business.branch}.</b>
            <p className="small">{data.paymentStatus === 'PAGADO' ? 'Tu servicio ya está pagado.' : `Total a pagar: ${mxn(data.total)}`}</p>
          </div>
        )}

        <div className="card flat">
          <h3 style={{ marginBottom: 10 }}>Tu servicio</h3>
          {data.items.map((i) => <div key={i.name} className="row between small" style={{ padding: '3px 0' }}><span>{i.name}</span><span className="mono">{mxn(i.price)}</span></div>)}
          {data.discount > 0 && <div className="row between small" style={{ color: 'var(--go)', padding: '3px 0' }}><span>Descuento lealtad</span><span className="mono">−{mxn(data.discount)}</span></div>}
          <div className="dashed" />
          <div className="row between"><b>Total</b><b className="mono">{mxn(data.total)}</b></div>
          <div className="small muted" style={{ marginTop: 4 }}>{data.paymentStatus === 'PAGADO' ? 'Pagado' : 'Pendiente de pago'}</div>
        </div>

        {(data.loyalty.length > 0 || data.rewards.length > 0) && (
          <div className="card" style={{ border: '2px solid var(--ink)' }}>
            <h3 className="row" style={{ marginBottom: 12 }}><I.gift width={18} /> Tu tarjeta de lealtad</h3>
            {data.rewards.map((r) => (
              <div key={r.code} style={{ background: 'var(--sign)', borderRadius: 6, padding: 12, marginBottom: 10, border: '1.5px dashed var(--ink)' }}>
                <div className="row between"><b>{rewardLabel(r)}</b><span className="mono" style={{ fontWeight: 700 }}>{r.code}</span></div>
                <div className="small">{r.promotion.name} · úsalo antes del {date(r.expiresAt)}</div>
              </div>
            ))}
            {data.loyalty.map((l) => (
              <div key={l.promotionId} style={{ marginBottom: 12 }}>
                <div className="row between small"><b>{l.name}</b><span className="mono">{l.kind === 'VISITAS' ? `${l.accumulated}/${l.threshold}` : `${mxn(l.accumulated)} / ${mxn(l.threshold)}`}</span></div>
                <div style={{ margin: '6px 0 4px' }}><Meter pct={l.pct} /></div>
                <div className="small muted">{l.kind === 'VISITAS' ? `Te faltan ${l.remaining} ${l.remaining === 1 ? 'lavada' : 'lavadas'}` : `Te faltan ${mxn(l.remaining)}`} · {l.description}</div>
              </div>
            ))}
          </div>
        )}

        {['TERMINADO', 'ENTREGADO'].includes(data.status) && (
          <div className="card">
            {data.rating ? (
              <p className="row"><I.star width={18} fill="var(--sign)" /> Calificaste con {data.rating} de 5. ¡Gracias!</p>
            ) : (
              <div className="stack">
                <h3>¿Cómo quedó tu auto?</h3>
                <div className="row">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} className="btn ghost" style={{ padding: 4, height: 44 }} onClick={() => setStars(s)} aria-label={`${s} estrellas`}>
                      <I.star width={32} fill={s <= stars ? 'var(--sign)' : 'none'} />
                    </button>
                  ))}
                </div>
                {stars > 0 && (
                  <>
                    <textarea className="input" placeholder={stars <= 3 ? '¿Qué podemos mejorar?' : 'Cuéntanos qué te gustó (opcional)'} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
                    <button className="btn primary" disabled={busy} onClick={rate}>Enviar calificación</button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <div>
          <h3 style={{ marginBottom: 10 }}>Historial</h3>
          <div style={{ borderLeft: '2px solid var(--ink)', paddingLeft: 16, marginLeft: 6 }} className="stack">
            {[...data.events].reverse().map((e, i) => (
              <div key={i} style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: -23, top: 4, width: 12, height: 12, borderRadius: '50%', background: i === 0 ? 'var(--sign)' : 'var(--card)', border: '2px solid var(--ink)' }} />
                <div className="small" style={{ fontWeight: 600 }}>{e.message}</div>
                <div className="small muted mono">{time(e.createdAt)}</div>
              </div>
            ))}
          </div>
        </div>

        {data.business.phone && (
          <a className="btn block" href={`https://wa.me/52${data.business.phone.replace(/\D/g, '').slice(-10)}`} target="_blank" rel="noreferrer"><I.whatsapp width={18} /> Escribir al autolavado</a>
        )}
        <div style={{ textAlign: 'center', paddingTop: 10 }} className="small muted">Seguimiento por <Logo size={13} /></div>
      </div>
    </div>
  );
}
