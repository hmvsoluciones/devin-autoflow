import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { I, VehicleIcon } from '../../components/icons';
import { Receipt } from '../../components/OrderDetail';
import { ErrorBox, Loading, Modal, PageHead, Plate, useAction } from '../../components/ui';
import { api } from '../../lib/api';
import { mxn, rewardLabel } from '../../lib/format';
import { useApi } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import type { Catalog, CustomerProfile, Order } from '../../lib/types';

export default function Reception() {
  const { session } = useSession();
  const nav = useNavigate();
  const { data: cat, error, loading } = useApi<Catalog>('/catalog');
  const { busy, run } = useAction();
  const [plate, setPlate] = useState('');
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [looked, setLooked] = useState(false);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [vt, setVt] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [services, setServices] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [created, setCreated] = useState<Order | null>(null);
  const plateRef = useRef<HTMLInputElement>(null);
  const autoFilled = useRef<Record<'term' | 'brand' | 'model' | 'color', string> | null>(null);

  useEffect(() => {
    const term = plate.replace(/[^A-Z0-9]/gi, '');
    const clearAutoFill = () => {
      const filled = autoFilled.current;
      if (!filled) return;
      autoFilled.current = null;
      // Teléfono y nombre identifican al cliente anterior: siempre se limpian.
      // De los datos del vehículo sólo se limpia lo que sigue igual a lo autollenado.
      const clear = (v: string) => (cur: string) => (cur === v ? '' : cur);
      setPhone(''); setName(''); setBrand(clear(filled.brand)); setModel(clear(filled.model)); setColor(clear(filled.color));
    };
    // Al cambiar la placa se limpia de inmediato (no al terminar la búsqueda) para no borrar lo que se capture mientras tanto.
    if (autoFilled.current && autoFilled.current.term !== term) clearAutoFill();
    if (term.length < 5) { setLooked(false); setProfile(null); return; }
    let stale = false;
    const t = setTimeout(async () => {
      const p = await api<CustomerProfile | null>(`/customers/lookup?q=${term}`).catch(() => null);
      if (stale) return;
      setProfile(p);
      setLooked(true);
      if (p) {
        const v = p.customer.vehicles.find((x) => x.id === p.matchedVehicleId);
        autoFilled.current = { term, brand: v ? v.brand ?? '' : brand, model: v ? v.model ?? '' : model, color: v ? v.color ?? '' : color };
        setPhone(p.customer.phone);
        setName(p.customer.name);
        if (v) { setVt(v.vehicleTypeId); setBrand(v.brand ?? ''); setModel(v.model ?? ''); setColor(v.color ?? ''); }
      }
    }, 350);
    return () => { stale = true; clearTimeout(t); };
  }, [plate]);

  const priceOf = (serviceId: string) => cat?.prices.find((p) => p.serviceId === serviceId && p.vehicleTypeId === vt)?.price;
  const total = useMemo(() => services.reduce((s, id) => s + (priceOf(id) ?? 0), 0), [services, vt, cat]); // eslint-disable-line react-hooks/exhaustive-deps
  const duration = services.reduce((s, id) => s + (cat?.services.find((x) => x.id === id)?.durationMin ?? 0), 0);

  useEffect(() => {
    setServices((s) => s.filter((id) => priceOf(id) !== undefined));
  }, [vt]); // eslint-disable-line react-hooks/exhaustive-deps

  const reset = () => {
    autoFilled.current = null;
    setPlate(''); setProfile(null); setPhone(''); setName(''); setVt(''); setBrand(''); setModel(''); setColor(''); setServices([]); setNotes(''); setCreated(null);
    setTimeout(() => plateRef.current?.focus(), 50);
  };

  const submit = async () => {
    const o = await run(() => api<Order>('/orders', {
      body: {
        customer: { phone, name }, vehicle: { plate, vehicleTypeId: vt, brand: brand || undefined, model: model || undefined, color: color || undefined },
        serviceIds: services, notes: notes || undefined,
      },
    }), 'Entrada registrada');
    if (o) setCreated(o);
  };

  if (loading) return <Loading />;
  if (error || !cat) return <ErrorBox message={error ?? ''} />;

  const valid = plate.replace(/[^A-Z0-9]/gi, '').length >= 5 && phone.replace(/\D/g, '').length >= 10 && name.trim().length >= 2 && vt && services.length > 0;
  const vehicleTypes = cat.vehicleTypes.filter((v) => v.active);

  return (
    <>
      <PageHead title="Nueva entrada" sub="Empieza por la placa: si el cliente ya vino, lo llenamos por ti." />
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.5fr) minmax(280px,1fr)', alignItems: 'start', gap: 22 }}>
        <div className="stack" style={{ gap: 20 }}>
          <div className="card stack">
            <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)' }}>
              <label className="field">Placa
                <input ref={plateRef} autoFocus className="input big" value={plate} maxLength={10} onChange={(e) => setPlate(e.target.value.toUpperCase())} placeholder="ABC123D" />
              </label>
              <div className="stack" style={{ justifyContent: 'flex-end', gap: 4 }}>
                {looked && profile && (
                  <div className="card flat" style={{ padding: 12, background: 'var(--go-soft)' }}>
                    <b>Cliente frecuente</b>
                    <div className="small">{profile.customer.visits} visitas · {mxn(profile.customer.totalSpent)}</div>
                  </div>
                )}
                {looked && !profile && <div className="card flat small" style={{ padding: 12 }}>Placa nueva: registra al cliente.</div>}
              </div>
            </div>
            <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.3fr)' }}>
              <label className="field">WhatsApp del cliente<input className="input mono" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="55 1234 5678" /></label>
              <label className="field">Nombre<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
            </div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
              <label className="field">Marca<input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Nissan" /></label>
              <label className="field">Modelo<input className="input" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Versa" /></label>
              <label className="field">Color<input className="input" value={color} onChange={(e) => setColor(e.target.value)} placeholder="Blanco" /></label>
            </div>
          </div>

          <div>
            <h3 style={{ marginBottom: 10 }}>Tipo de unidad</h3>
            <div className="choices">
              {vehicleTypes.map((v) => (
                <button key={v.id} className={`choice${vt === v.id ? ' on' : ''}`} onClick={() => setVt(v.id)}>
                  <VehicleIcon kind={v.icon} />
                  <b className="small">{v.name}</b>
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 style={{ marginBottom: 10 }}>Servicios {vt ? '' : <span className="muted small">· elige primero la unidad</span>}</h3>
            <div className="choices" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
              {cat.services.filter((s) => s.active).map((s) => {
                const price = priceOf(s.id);
                const on = services.includes(s.id);
                return (
                  <button key={s.id} disabled={!vt || price === undefined} className={`choice${on ? ' on' : ''}`} onClick={() => setServices(on ? services.filter((x) => x !== s.id) : [...services, s.id])}>
                    <div className="row between"><b>{s.name}</b>{on && <I.check width={18} />}</div>
                    <span className="small muted">{s.description}</span>
                    <div className="row between"><span className="price">{price !== undefined ? mxn(price) : vt ? 'No aplica' : '—'}</span><span className="small muted">{s.durationMin} min</span></div>
                  </button>
                );
              })}
            </div>
          </div>
          <label className="field">Notas para el lavador<input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. trae silla de bebé, rayón en puerta trasera" /></label>
        </div>

        <aside className="card" style={{ position: 'sticky', top: 20, border: '2px solid var(--ink)' }}>
          <div className="stack">
            <div className="row between">{plate ? <Plate plate={plate} /> : <span className="muted">Sin placa</span>}<span className="tiny muted">Resumen</span></div>
            {services.length === 0 && <p className="small muted">Selecciona servicios para ver el total.</p>}
            {services.map((id) => {
              const s = cat.services.find((x) => x.id === id)!;
              return <div key={id} className="row between small"><span>{s.name}</span><span className="mono">{mxn(priceOf(id))}</span></div>;
            })}
            <div className="dashed" />
            <div className="row between"><b>Total</b><b className="mono" style={{ fontSize: 26 }}>{mxn(total)}</b></div>
            {duration > 0 && <div className="small muted">Tiempo de trabajo ≈ {duration} min</div>}
            {profile && profile.rewards.length > 0 && (
              <div className="small" style={{ background: 'var(--sign)', padding: 10, borderRadius: 6, border: '1.5px dashed var(--ink)' }}>
                <b>Tiene {profile.rewards.length} cupón(es):</b> {profile.rewards.map((r) => rewardLabel(r)).join(', ')}. Se aplican en caja.
              </div>
            )}
            {profile && profile.loyalty.map((l) => (
              <div key={l.promotionId} className="small muted">{l.name}: {l.kind === 'VISITAS' ? `${l.accumulated}/${l.threshold} visitas` : `${mxn(l.accumulated)} de ${mxn(l.threshold)}`}</div>
            ))}
            <button className="btn sign lg block" disabled={!valid || busy} onClick={submit}>{busy ? 'Registrando…' : session!.tenant.payFirst ? 'Registrar y pasar a caja' : 'Registrar entrada'}</button>
          </div>
        </aside>
      </div>

      {created && (
        <Modal title={`Entrada registrada · folio ${created.folio}`} onClose={reset}>
          <p className="small muted no-print" style={{ marginBottom: 14 }}>Entrega el ticket al cliente: con el QR sigue su auto en vivo.</p>
          <div style={{ background: 'var(--paper-2)', padding: '24px 0' }}><Receipt order={created} business={session!.tenant.name} /></div>
          <div className="row wrap no-print" style={{ marginTop: 16, justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => window.print()}><I.print width={18} /> Imprimir</button>
            <button className="btn" onClick={() => nav('/app/carril')}>Ir al carril</button>
            <button className="btn primary" onClick={reset}>Siguiente auto</button>
          </div>
        </Modal>
      )}
    </>
  );
}
