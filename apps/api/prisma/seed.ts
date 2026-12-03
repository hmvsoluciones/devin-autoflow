/**
 * Datos de demostración: negocio "Autolavado La Ola" con usuarios por rol y 3 semanas de historial.
 * Contraseña de todos los usuarios demo: autoflow123
 */
import { OrderStatus, PaymentMethod, PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { provisionTenant } from '../src/modules/auth/provision';
import { DEFAULT_SERVICES } from '../src/modules/auth/defaults';

const prisma = new PrismaClient();
const PASSWORD = 'autoflow123';
const SLUG = 'la-ola';

let seed = 20261203;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];

const NAMES = ['María Fernanda López', 'José Luis Hernández', 'Guadalupe Martínez', 'Juan Carlos Ramírez', 'Ana Sofía Torres',
  'Miguel Ángel Flores', 'Daniela Castillo', 'Roberto Mendoza', 'Alejandra Ruiz', 'Francisco Javier Gómez', 'Verónica Morales',
  'Ricardo Ortiz', 'Paola Jiménez', 'Eduardo Vargas', 'Karla Reyes', 'Fernando Aguilar', 'Mónica Chávez', 'Arturo Salazar',
  'Diana Herrera', 'Jorge Medina', 'Lucía Navarro', 'Héctor Domínguez', 'Gabriela Ríos', 'Sergio Cruz', 'Laura Delgado',
  'Óscar Romero', 'Claudia Sandoval', 'Raúl Guerrero', 'Itzel Campos', 'Emilio Vega'];
const CARS: [string, string, string][] = [
  ['Nissan', 'Versa', 'sedan'], ['Nissan', 'March', 'compacto'], ['Chevrolet', 'Aveo', 'sedan'], ['Volkswagen', 'Jetta', 'sedan'],
  ['Kia', 'Rio', 'sedan'], ['Mazda', 'CX-5', 'suv'], ['Toyota', 'RAV4', 'suv'], ['Honda', 'CR-V', 'suv'], ['Nissan', 'NP300', 'pickup'],
  ['Toyota', 'Hilux', 'pickup'], ['Ford', 'Lobo', 'pickup'], ['Toyota', 'Sienna', 'van'], ['Honda', 'Odyssey', 'van'],
  ['Italika', 'FT150', 'moto'], ['Volkswagen', 'Vento', 'sedan'], ['MG', 'ZS', 'suv'], ['Chevrolet', 'Onix', 'compacto'],
];
const COLORS = ['Blanco', 'Gris plata', 'Negro', 'Rojo', 'Azul marino', 'Arena', 'Vino'];
const plate = () => {
  const L = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  return `${L[Math.floor(rand() * 23)]}${L[Math.floor(rand() * 23)]}${L[Math.floor(rand() * 23)]}${Math.floor(rand() * 900 + 100)}${L[Math.floor(rand() * 23)]}`;
};

async function main() {
  const existing = await prisma.tenant.findUnique({ where: { slug: SLUG } });
  if (existing && process.env.SEED_IF_EMPTY === 'true') {
    console.log('Negocio demo ya existe; se conserva.');
    return;
  }
  if (existing) {
    const where = { tenantId: existing.id };
    await prisma.$transaction([
      prisma.payment.deleteMany({ where }), prisma.orderEvent.deleteMany({ where }), prisma.notification.deleteMany({ where }),
      prisma.orderItem.deleteMany({ where }), prisma.reward.deleteMany({ where }), prisma.order.deleteMany({ where }),
      prisma.cashSession.deleteMany({ where }), prisma.loyaltyProgress.deleteMany({ where }), prisma.vehicle.deleteMany({ where }),
      prisma.customer.deleteMany({ where }), prisma.promotion.deleteMany({ where }), prisma.servicePrice.deleteMany({ where }),
      prisma.service.deleteMany({ where }), prisma.vehicleType.deleteMany({ where }), prisma.user.deleteMany({ where }),
      prisma.branch.deleteMany({ where }), prisma.tenant.delete({ where: { id: existing.id } }),
    ]);
  }

  const { tenant, branch, admin, vehicleTypes, services } = await provisionTenant(prisma, {
    businessName: 'Autolavado La Ola', name: 'Héctor Morales (Dueño)', email: 'admin@laola.mx',
    password: PASSWORD, phone: '5512345678', slug: SLUG,
  });
  const tenantId = tenant.id;
  await prisma.branch.update({ where: { id: branch.id }, data: { name: 'La Ola · Del Valle', address: 'Av. Coyoacán 1520, Del Valle, CDMX', bays: 4 } });
  await prisma.branch.create({ data: { tenantId, name: 'La Ola · Satélite', address: 'Circuito Centro Comercial 2251, Naucalpan', phone: '5587654321', bays: 3 } });

  const hash = await bcrypt.hash(PASSWORD, 10);
  const mk = (name: string, email: string, role: Role, commissionPct = 0) =>
    prisma.user.create({ data: { tenantId, branchId: branch.id, name, email, role, passwordHash: hash, commissionPct } });
  const reception = await mk('Rosa Elena Pérez', 'recepcion@laola.mx', Role.RECEPCION);
  const cashier = await mk('Iván Castañeda', 'caja@laola.mx', Role.CAJA);
  const washers = [
    await mk('Luis "El Güero" Sánchez', 'lavador@laola.mx', Role.LAVADOR, 12),
    await mk('Pedro Aguilar', 'pedro@laola.mx', Role.LAVADOR, 10),
    await mk('Brenda Juárez', 'brenda@laola.mx', Role.LAVADOR, 12),
  ];

  const prices = await prisma.servicePrice.findMany({ where: { tenantId }, include: { service: true } });
  const priceOf = (s: string, v: string) => prices.find((p) => p.serviceId === services[s] && p.vehicleTypeId === vehicleTypes[v]);
  const promos = await prisma.promotion.findMany({ where: { tenantId } });

  const customers = [];
  for (const [i, name] of NAMES.entries()) {
    const [brand, model, vkey] = pick(CARS);
    const c = await prisma.customer.create({
      data: { tenantId, name, phone: `55${String(10000000 + i * 734521).slice(0, 8)}`, createdAt: new Date(Date.now() - (30 + i) * 864e5) },
    });
    const v = await prisma.vehicle.create({ data: { tenantId, customerId: c.id, vehicleTypeId: vehicleTypes[vkey], plate: plate(), brand, model, color: pick(COLORS) } });
    customers.push({ c, v, vkey, spent: 0, visits: 0 });
  }

  const session = await prisma.cashSession.create({ data: { tenantId, branchId: branch.id, openedById: cashier.id, openingAmount: 1000 } });

  let folio = 0;
  const now = new Date();
  for (let d = 20; d >= 0; d--) {
    const day = new Date(now);
    day.setDate(now.getDate() - d);
    const weekend = [0, 6].includes(day.getDay());
    const count = (weekend ? 16 : 9) + Math.floor(rand() * 6);
    for (let k = 0; k < count; k++) {
      const hour = 8 + Math.floor(rand() * 11);
      const receivedAt = new Date(day);
      receivedAt.setHours(hour, Math.floor(rand() * 60), 0, 0);
      const isToday = d === 0;
      if (isToday && receivedAt > now) receivedAt.setTime(now.getTime() - (count - k) * 9 * 60000);

      const cu = pick(customers);
      const base = rand() < 0.55 ? 'completo' : 'expres';
      const extras = DEFAULT_SERVICES.map((s) => s.key).filter((k2) => k2 !== 'expres' && k2 !== 'completo' && rand() < (k2 === 'detallado' ? 0.03 : 0.12));
      const items = [base, ...extras].map((s) => priceOf(s, cu.vkey)).filter((p): p is NonNullable<typeof p> => !!p);
      if (!items.length) continue;
      const subtotal = items.reduce((s, p) => s + Number(p.price), 0);
      const work = items.reduce((s, p) => s + p.service.durationMin, 0);
      const washer = pick(washers);

      let status: OrderStatus = 'ENTREGADO';
      if (isToday && k >= count - 6) status = (['RECIBIDO', 'EN_ESPERA', 'EN_PROCESO', 'EN_PROCESO', 'TERMINADO', 'EN_ESPERA'] as const)[k - (count - 6)];
      else if (rand() < 0.02) status = 'CANCELADO';
      const paid = status !== 'RECIBIDO' && status !== 'CANCELADO';
      const startedAt = ['EN_PROCESO', 'TERMINADO', 'ENTREGADO'].includes(status) ? new Date(receivedAt.getTime() + (5 + rand() * 15) * 60000) : null;
      const finishedAt = startedAt && ['TERMINADO', 'ENTREGADO'].includes(status) ? new Date(startedAt.getTime() + work * (0.8 + rand() * 0.5) * 60000) : null;
      const deliveredAt = finishedAt && status === 'ENTREGADO' ? new Date(finishedAt.getTime() + (3 + rand() * 20) * 60000) : null;

      folio++;
      const order = await prisma.order.create({
        data: {
          tenantId, branchId: branch.id, folio, publicToken: randomBytes(9).toString('base64url'),
          customerId: cu.c.id, vehicleId: cu.v.id, vehicleTypeId: vehicleTypes[cu.vkey], receivedById: reception.id,
          washerId: startedAt ? washer.id : null, bay: startedAt ? 1 + Math.floor(rand() * 4) : null,
          status, paymentStatus: paid ? 'PAGADO' : 'PENDIENTE', subtotal, total: subtotal, etaMinutes: work + 10,
          rating: deliveredAt && rand() < 0.45 ? (rand() < 0.75 ? 5 : 4) : null,
          receivedAt, paidAt: paid ? new Date(receivedAt.getTime() + 2 * 60000) : null, startedAt, finishedAt, deliveredAt,
          items: { create: items.map((p) => ({ tenantId, serviceId: p.serviceId, name: p.service.name, price: p.price, durationMin: p.service.durationMin })) },
          events: {
            create: [
              { tenantId, type: 'RECIBIDO', message: `Recibimos tu vehículo (folio ${folio})`, createdAt: receivedAt },
              ...(startedAt ? [{ tenantId, type: 'EN_PROCESO', message: `${washer.name.split(' ')[0]} está lavando tu vehículo`, createdAt: startedAt }] : []),
              ...(finishedAt ? [{ tenantId, type: 'TERMINADO', message: '¡Tu vehículo está listo! Pasa a recogerlo', createdAt: finishedAt }] : []),
              ...(deliveredAt ? [{ tenantId, type: 'ENTREGADO', message: 'Vehículo entregado. ¡Gracias por tu visita!', createdAt: deliveredAt }] : []),
            ],
          },
        },
      });
      if (paid) {
        const method = pick([PaymentMethod.EFECTIVO, PaymentMethod.EFECTIVO, PaymentMethod.TARJETA, PaymentMethod.TRANSFERENCIA]);
        await prisma.payment.create({
          data: {
            tenantId, orderId: order.id, cashierId: cashier.id, method, amount: subtotal, createdAt: receivedAt,
            cashSessionId: isToday ? session.id : null,
            tendered: method === 'EFECTIVO' ? Math.ceil(subtotal / 100) * 100 : null,
            change: method === 'EFECTIVO' ? Math.ceil(subtotal / 100) * 100 - subtotal : null,
          },
        });
        cu.spent += subtotal;
        cu.visits++;
      }
    }
  }
  await prisma.tenant.update({ where: { id: tenantId }, data: { orderSeq: folio, status: 'ACTIVO', plan: 'NEGOCIO' } });

  // Progreso de lealtad coherente con el historial
  for (const cu of customers) {
    await prisma.customer.update({ where: { id: cu.c.id }, data: { visits: cu.visits, totalSpent: cu.spent } });
    for (const p of promos) {
      const t = Number(p.threshold);
      const inc = p.kind === 'VISITAS' ? cu.visits : cu.spent;
      const earned = Math.floor(inc / t);
      await prisma.loyaltyProgress.create({ data: { tenantId, customerId: cu.c.id, promotionId: p.id, accumulated: Math.round((inc - earned * t) * 100) / 100 } });
      for (let i = 0; i < Math.min(earned, 1); i++) {
        await prisma.reward.create({
          data: {
            tenantId, customerId: cu.c.id, promotionId: p.id, code: randomBytes(4).toString('hex').toUpperCase().slice(0, 7),
            rewardType: p.rewardType, rewardValue: p.rewardValue, serviceId: p.rewardServiceId, expiresAt: new Date(Date.now() + 45 * 864e5),
          },
        });
      }
    }
  }

  console.log(`\nNegocio demo: ${tenant.name} (código: ${SLUG}) — ${folio} órdenes`);
  console.table([
    { rol: 'ADMIN (dueño)', correo: admin.email },
    { rol: 'RECEPCION', correo: reception.email },
    { rol: 'CAJA', correo: cashier.email },
    ...washers.map((w) => ({ rol: 'LAVADOR', correo: w.email })),
  ]);
  console.log(`Contraseña para todos: ${PASSWORD}\n`);
}

main().finally(() => prisma.$disconnect());
