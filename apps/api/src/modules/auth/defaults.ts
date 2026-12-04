import { PromotionKind, RewardType } from '@prisma/client';

/** Catálogo inicial con precios de referencia del mercado mexicano (MXN, 2026). */
export const DEFAULT_VEHICLE_TYPES = [
  { key: 'moto', name: 'Motocicleta', icon: 'moto' },
  { key: 'compacto', name: 'Compacto', icon: 'compact' },
  { key: 'sedan', name: 'Sedán', icon: 'sedan' },
  { key: 'suv', name: 'SUV / Crossover', icon: 'suv' },
  { key: 'pickup', name: 'Pickup', icon: 'pickup' },
  { key: 'van', name: 'Van / 3 filas', icon: 'van' },
] as const;

type VKey = (typeof DEFAULT_VEHICLE_TYPES)[number]['key'];

export const DEFAULT_SERVICES: {
  key: string; name: string; description: string; durationMin: number; prices: Partial<Record<VKey, number>>;
}[] = [
  { key: 'expres', name: 'Exprés exterior', description: 'Prelavado, shampoo neutro, secado a mano', durationMin: 20,
    prices: { moto: 60, compacto: 90, sedan: 100, suv: 120, pickup: 130, van: 150 } },
  { key: 'completo', name: 'Lavado completo', description: 'Exterior, aspirado, tablero y vidrios', durationMin: 40,
    prices: { moto: 80, compacto: 150, sedan: 170, suv: 200, pickup: 220, van: 260 } },
  { key: 'rines', name: 'Rines y llantas', description: 'Desengrasante de rines y abrillantador', durationMin: 15,
    prices: { moto: 50, compacto: 80, sedan: 90, suv: 110, pickup: 120, van: 140 } },
  { key: 'motor', name: 'Lavado de motor', description: 'Desengrasado y protección de plásticos', durationMin: 25,
    prices: { compacto: 180, sedan: 200, suv: 230, pickup: 250, van: 280 } },
  { key: 'encerado', name: 'Encerado a mano', description: 'Cera de carnauba, brillo y protección 4 semanas', durationMin: 45,
    prices: { moto: 120, compacto: 250, sedan: 280, suv: 330, pickup: 360, van: 420 } },
  { key: 'vestiduras', name: 'Vestiduras', description: 'Lavado profundo de asientos y alfombras', durationMin: 90,
    prices: { compacto: 650, sedan: 750, suv: 950, pickup: 1000, van: 1300 } },
  { key: 'detallado', name: 'Detallado premium', description: 'Pulido, descontaminado y sellador cerámico', durationMin: 180,
    prices: { compacto: 1200, sedan: 1400, suv: 1700, pickup: 1900, van: 2300 } },
];

export const DEFAULT_PROMOTIONS = [
  { name: 'La 6ª va por la casa', description: 'Cada 5 lavados pagados, el siguiente lavado completo es gratis',
    kind: PromotionKind.VISITAS, threshold: 5, rewardType: RewardType.SERVICIO_GRATIS, rewardValue: 0, serviceKey: 'completo' },
  { name: 'Club $1,500', description: 'Al acumular $1,500 en consumo, 15% de descuento en tu siguiente visita',
    kind: PromotionKind.CONSUMO, threshold: 1500, rewardType: RewardType.PORCENTAJE, rewardValue: 15, serviceKey: null },
];
