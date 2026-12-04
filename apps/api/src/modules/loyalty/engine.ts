/**
 * Motor de lealtad: reglas puras, sin base de datos, para poder probarlas aisladas.
 *  - VISITAS: cada servicio pagado suma 1; al llegar al umbral se emite una recompensa.
 *  - CONSUMO: cada peso pagado suma; al acumular el umbral se emite una recompensa.
 * El excedente se conserva para el siguiente ciclo.
 */
import { round2 } from '../../common/money';

export type PromoKind = 'VISITAS' | 'CONSUMO';
export type RewardKind = 'PORCENTAJE' | 'MONTO' | 'SERVICIO_GRATIS';

export function accrue(kind: PromoKind, threshold: number, accumulated: number, orderTotal: number) {
  if (threshold <= 0) return { accumulated, earned: 0 };
  const increment = kind === 'VISITAS' ? 1 : orderTotal;
  const total = round2(accumulated + increment);
  const earned = Math.floor(total / threshold + 1e-9);
  return { accumulated: round2(total - earned * threshold), earned };
}

export interface LineItem {
  serviceId: string;
  price: number;
}

export function rewardDiscount(
  reward: { rewardType: RewardKind; rewardValue: number; serviceId?: string | null },
  items: LineItem[],
): number {
  const subtotal = round2(items.reduce((s, i) => s + i.price, 0));
  let d = 0;
  switch (reward.rewardType) {
    case 'PORCENTAJE':
      d = (subtotal * Math.min(reward.rewardValue, 100)) / 100;
      break;
    case 'MONTO':
      d = reward.rewardValue;
      break;
    case 'SERVICIO_GRATIS': {
      const match = reward.serviceId
        ? items.find((i) => i.serviceId === reward.serviceId)
        : [...items].sort((a, b) => b.price - a.price)[0];
      d = match?.price ?? 0;
      break;
    }
  }
  return round2(Math.min(Math.max(d, 0), subtotal));
}

export function progressLabel(kind: PromoKind, threshold: number, accumulated: number) {
  const remaining = round2(threshold - accumulated);
  const pct = threshold > 0 ? Math.min(100, Math.round((accumulated / threshold) * 100)) : 0;
  return { remaining, pct };
}
