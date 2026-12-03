import { Prisma, PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { DEFAULT_PROMOTIONS, DEFAULT_SERVICES, DEFAULT_VEHICLE_TYPES } from './defaults';
import { DEFAULT_READY_MESSAGE } from '../notifications/notifications.service';

export function slugify(s: string) {
  return s
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    .slice(0, 50) || 'negocio';
}

/** Crea un negocio listo para operar: sucursal matriz, administrador, catálogo y promociones. */
export async function provisionTenant(
  db: PrismaClient | Prisma.TransactionClient,
  input: { businessName: string; name: string; email: string; password: string; phone?: string; slug?: string },
) {
  let slug = input.slug ?? slugify(input.businessName);
  for (let i = 2; await db.tenant.findUnique({ where: { slug } }); i++) {
    slug = `${slugify(input.businessName)}-${i}`;
  }
  const tenant = await db.tenant.create({
    data: {
      name: input.businessName,
      slug,
      whatsappPhone: input.phone,
      readyMessage: DEFAULT_READY_MESSAGE,
      trialEndsAt: new Date(Date.now() + 14 * 864e5),
    },
  });
  const tenantId = tenant.id;
  const branch = await db.branch.create({ data: { tenantId, name: 'Matriz', phone: input.phone, bays: 3 } });
  const admin = await db.user.create({
    data: {
      tenantId, branchId: branch.id, name: input.name, email: input.email.toLowerCase(),
      passwordHash: await bcrypt.hash(input.password, 10), role: Role.ADMIN,
    },
  });

  const vt: Record<string, string> = {};
  for (const [i, v] of DEFAULT_VEHICLE_TYPES.entries()) {
    const row = await db.vehicleType.create({ data: { tenantId, name: v.name, icon: v.icon, sortOrder: i } });
    vt[v.key] = row.id;
  }
  const sv: Record<string, string> = {};
  for (const [i, s] of DEFAULT_SERVICES.entries()) {
    const row = await db.service.create({
      data: { tenantId, name: s.name, description: s.description, durationMin: s.durationMin, sortOrder: i },
    });
    sv[s.key] = row.id;
    const prices = Object.entries(s.prices).map(([k, price]) => ({ tenantId, serviceId: row.id, vehicleTypeId: vt[k], price }));
    await db.servicePrice.createMany({ data: prices });
  }
  for (const p of DEFAULT_PROMOTIONS) {
    await db.promotion.create({
      data: {
        tenantId, name: p.name, description: p.description, kind: p.kind, threshold: p.threshold,
        rewardType: p.rewardType, rewardValue: p.rewardValue, rewardServiceId: p.serviceKey ? sv[p.serviceKey] : null,
      },
    });
  }
  return { tenant, branch, admin, vehicleTypes: vt, services: sv };
}
