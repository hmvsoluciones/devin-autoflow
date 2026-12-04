export type Role = 'ADMIN' | 'RECEPCION' | 'CAJA' | 'LAVADOR';
export type OrderStatus = 'RECIBIDO' | 'EN_ESPERA' | 'EN_PROCESO' | 'TERMINADO' | 'ENTREGADO' | 'CANCELADO';
export type PaymentMethod = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA';

export interface Session {
  token: string;
  user: { id: string; name: string; email: string; role: Role; branchId: string | null };
  tenant: { id: string; name: string; slug: string; plan: string; status: string; payFirst: boolean };
}

export interface VehicleType { id: string; name: string; icon: string; sortOrder: number; active: boolean }
export interface Service { id: string; name: string; description?: string; durationMin: number; sortOrder: number; active: boolean }
export interface Price { id: string; serviceId: string; vehicleTypeId: string; price: number }
export interface Catalog { vehicleTypes: VehicleType[]; services: Service[]; prices: Price[] }

export interface Customer { id: string; name: string; phone: string; email?: string; visits: number; totalSpent: number; createdAt: string }
export interface Vehicle { id: string; plate: string; brand?: string; model?: string; color?: string; vehicleTypeId: string; vehicleType?: VehicleType }
export interface Reward { id: string; code: string; rewardType: 'PORCENTAJE' | 'MONTO' | 'SERVICIO_GRATIS'; rewardValue: number; expiresAt: string; promotion?: { name: string } }
export interface LoyaltyProgress { promotionId: string; name: string; description?: string; kind: 'VISITAS' | 'CONSUMO'; threshold: number; accumulated: number; remaining: number; pct: number }

export interface Payment { id: string; method: PaymentMethod; amount: number; tendered?: number; change?: number; reference?: string; createdAt: string }
export interface OrderItem { id: string; serviceId: string; name: string; price: number; durationMin: number }
export interface Notification { id: string; to: string; body: string; status: 'ENVIADO' | 'FALLIDO' | 'ENLACE'; link?: string; createdAt: string }
export interface OrderEvent { id: string; type: string; message: string; createdAt: string }

export interface Order {
  id: string; folio: number; publicToken: string; status: OrderStatus; paymentStatus: 'PENDIENTE' | 'PAGADO';
  subtotal: number; discount: number; total: number; notes?: string; etaMinutes: number; bay?: number | null;
  rating?: number | null; feedback?: string | null;
  receivedAt: string; paidAt?: string; startedAt?: string; finishedAt?: string; deliveredAt?: string;
  customer: Customer; vehicle: Vehicle; vehicleType: VehicleType; items: OrderItem[];
  washer?: { id: string; name: string } | null; receivedBy: { id: string; name: string };
  payments: Payment[]; notifications: Notification[]; events?: OrderEvent[];
}

export interface CustomerProfile {
  customer: Customer & { vehicles: Vehicle[] };
  matchedVehicleId: string | null;
  loyalty: LoyaltyProgress[];
  rewards: Reward[];
}

export interface Washer { id: string; name: string; branchId: string | null; active: number }
