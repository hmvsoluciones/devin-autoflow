import { useState } from 'react';
import { ErrorBox, Loading, PageHead } from '../../components/ui';
import { METHOD_LABEL, mxn, mxnShort } from '../../lib/format';
import { useApi, useLive } from '../../lib/hooks';

interface Dash {
  range: { from: string; to: string; days: number };
  kpis: { revenue: number; prevRevenue: number; growthPct: number | null; cars: number; avgTicket: number; todayRevenue: number; todayCars: number; avgCycleMin: number; rating: number; ratingsCount: number; returningPct: number; discounts: number; availableRewards: number; pendingCollection: number };
  live: Record<string, number>;
  series: { date: string; revenue: number; cars: number }[];
  byMethod: Record<string, number>;
  byVehicle: { name: string; cars: number; revenue: number }[];
  topServices: { name: string; count: number; revenue: number }[];
  hours: { hour: number; cars: number }[];
  washers: { id: string; name: string; cars: number; revenue: number; avgWashMin: number; commission: number; rating: number }[];
}

const weekday = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'narrow' });

export default function Dashboard() {
  const [days, setDays] = useState(14);
  const { data, error, loading, reload } = useApi<Dash>(`/reports/dashboard?days=${days}`, [days]);
  useLive(() => reload());
  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? ''} onRetry={reload} />;
  const k = data.kpis;
  const maxRev = Math.max(...data.series.map((s) => s.revenue), 1);
  const maxHour = Math.max(...data.hours.map((h) => h.cars), 1);
  const methodTotal = Object.values(data.byMethod).reduce((a, b) => a + b, 0) || 1;
  const liveCount = Object.values(data.live).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHead title="Tablero del dueño" sub={`Hoy: ${k.todayCars} autos · ${mxn(k.todayRevenue)} · ${liveCount} en el autolavado ahora`}>
        <div className="tabs" style={{ marginBottom: 0, borderBottom: 0 }}>
          {[7, 14, 30].map((d) => <button key={d} className={days === d ? 'on' : ''} style={{ borderRadius: 6 }} onClick={() => setDays(d)}>{d} días</button>)}
        </div>
      </PageHead>
      <div className="kpis">
        <div className="kpi"><div className="tiny muted">Ventas {days} días</div><div className="v">{mxnShort(k.revenue)}</div>{k.growthPct !== null && <div className={`d ${k.growthPct >= 0 ? 'up' : 'down'}`}>{k.growthPct >= 0 ? '▲' : '▼'} {Math.abs(k.growthPct)}% vs periodo anterior</div>}</div>
        <div className="kpi"><div className="tiny muted">Autos lavados</div><div className="v">{k.cars}</div><div className="d muted">Ticket promedio {mxn(k.avgTicket)}</div></div>
        <div className="kpi"><div className="tiny muted">Ciclo promedio</div><div className="v">{Math.round(k.avgCycleMin)} min</div><div className="d muted">De la entrada a "listo"</div></div>
        <div className="kpi"><div className="tiny muted">Clientes que regresan</div><div className="v">{k.returningPct}%</div><div className="d muted">★ {k.rating || '—'} ({k.ratingsCount} calificaciones)</div></div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', marginTop: 16 }}>
        <div className="card">
          <div className="row between"><h3>Ventas por día</h3><span className="small muted">{data.range.from} → {data.range.to}</span></div>
          <div className="bar-chart">
            {data.series.map((s, i) => (
              <div key={s.date} className={`bar${i === data.series.length - 1 ? ' today' : ''}`} style={{ height: `${(s.revenue / maxRev) * 100}%` }}>
                <span>{mxnShort(s.revenue)} · {s.cars}</span>
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 4, marginTop: 6 }}>{data.series.map((s) => <div key={s.date} className="grow small muted" style={{ textAlign: 'center', fontSize: 10.5 }}>{weekday(s.date)}</div>)}</div>
        </div>
        <div className="card stack">
          <h3>Cómo te pagan</h3>
          {Object.entries(data.byMethod).sort((a, b) => b[1] - a[1]).map(([m, v]) => (
            <div key={m}><div className="row between small"><span>{METHOD_LABEL[m as keyof typeof METHOD_LABEL]}</span><span className="mono">{mxn(v)} · {Math.round((v / methodTotal) * 100)}%</span></div><div className="meter" style={{ marginTop: 4 }}><i style={{ width: `${(v / methodTotal) * 100}%` }} /></div></div>
          ))}
          <hr className="divider" />
          <div className="row between small"><span>Descuentos por lealtad</span><span className="mono">{mxn(k.discounts)}</span></div>
          <div className="row between small"><span>Cupones vigentes</span><span className="mono">{k.availableRewards}</span></div>
          <div className="row between small"><span>Por cobrar ahora</span><span className="mono down">{mxn(k.pendingCollection)}</span></div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16, padding: 0, overflowX: 'auto' }}>
        <div style={{ padding: '16px 18px 4px' }}><h3>Lavadores</h3></div>
        <table className="t">
          <thead><tr><th>Lavador</th><th className="num">Autos</th><th className="num">Tiempo prom.</th><th className="num">Venta generada</th><th className="num">Comisión</th><th className="num">Calificación</th></tr></thead>
          <tbody>{data.washers.map((w) => <tr key={w.id}><td><b>{w.name}</b></td><td className="num">{w.cars}</td><td className="num">{Math.round(w.avgWashMin)} min</td><td className="num">{mxn(w.revenue)}</td><td className="num">{mxn(w.commission)}</td><td className="num">{w.rating ? `★ ${w.rating}` : '—'}</td></tr>)}</tbody>
        </table>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))', marginTop: 16 }}>
        <div className="card">
          <h3 style={{ marginBottom: 10 }}>Servicios que más venden</h3>
          {data.topServices.map((s) => <div key={s.name} className="row between small" style={{ padding: '5px 0', borderBottom: '1px solid var(--line)' }}><span>{s.name} <span className="muted">×{s.count}</span></span><span className="mono">{mxn(s.revenue)}</span></div>)}
        </div>
        <div className="card">
          <h3 style={{ marginBottom: 10 }}>Por tipo de unidad</h3>
          {data.byVehicle.map((v) => <div key={v.name} className="row between small" style={{ padding: '5px 0', borderBottom: '1px solid var(--line)' }}><span>{v.name} <span className="muted">×{v.cars}</span></span><span className="mono">{mxn(v.revenue)}</span></div>)}
        </div>
        <div className="card">
          <h3 style={{ marginBottom: 10 }}>Horas pico</h3>
          <div className="bar-chart" style={{ height: 120 }}>{data.hours.map((h) => <div key={h.hour} className="bar" style={{ height: `${(h.cars / maxHour) * 100}%`, background: h.cars === maxHour ? 'var(--sign)' : undefined }}><span>{h.cars}</span></div>)}</div>
          <div className="row" style={{ gap: 4, marginTop: 4 }}>{data.hours.map((h) => <div key={h.hour} className="grow muted" style={{ textAlign: 'center', fontSize: 9.5 }}>{h.hour}</div>)}</div>
        </div>
      </div>
    </>
  );
}
