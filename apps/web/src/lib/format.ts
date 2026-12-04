import type { OrderStatus, Role } from './types';

const mxnFmt = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const mxn0 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
export const mxn = (v: number | null | undefined) => mxnFmt.format(v ?? 0);
export const mxnShort = (v: number) => mxn0.format(v);

export const time = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true }) : '—';
export const date = (d?: string | Date | null) =>
  d ? new Date(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const dateTime = (d?: string | Date | null) => (d ? `${date(d)} · ${time(d)}` : '—');

export function elapsed(from?: string | null, to?: string | null) {
  if (!from) return '';
  const mins = Math.max(0, Math.round(((to ? new Date(to) : new Date()).getTime() - new Date(from).getTime()) / 60000));
  if (mins < 60) return `${mins} min`;
  return `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')}`;
}
export const minutesSince = (from?: string | null) => (from ? (Date.now() - new Date(from).getTime()) / 60000 : 0);

export const STATUS_LABEL: Record<OrderStatus, string> = {
  RECIBIDO: 'Por cobrar',
  EN_ESPERA: 'En espera',
  EN_PROCESO: 'Lavando',
  TERMINADO: 'Listo',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
};

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Dueño / Admin',
  RECEPCION: 'Recepción',
  CAJA: 'Caja',
  LAVADOR: 'Lavador',
};

export const METHOD_LABEL = { EFECTIVO: 'Efectivo', TARJETA: 'Tarjeta', TRANSFERENCIA: 'Transferencia' } as const;

export const phoneFmt = (p: string) => p.replace(/^(\d{2})(\d{4})(\d{4})$/, '$1 $2 $3');
export const firstName = (n: string) => n.replace(/".*?"\s*/g, '').split(' ')[0];

export function rewardLabel(r: { rewardType: string; rewardValue: number }) {
  if (r.rewardType === 'PORCENTAJE') return `${r.rewardValue}% de descuento`;
  if (r.rewardType === 'MONTO') return `${mxn(r.rewardValue)} de descuento`;
  return 'Servicio gratis';
}
