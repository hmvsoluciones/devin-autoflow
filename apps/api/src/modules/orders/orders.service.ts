import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, PaymentMethod, Prisma, Role } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { n, round2 } from '../../common/money';
import { PrismaService, Tx } from '../../common/prisma.service';
import { currentTenant, tid } from '../../common/tenant-context';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { DEFAULT_READY_MESSAGE, NotificationsService, renderTemplate } from '../notifications/notifications.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { AssignDto, CreateOrderDto, PayOrderDto } from './orders.dto';

const ACTIVE: OrderStatus[] = ['RECIBIDO', 'EN_ESPERA', 'EN_PROCESO', 'TERMINADO'];

export const ORDER_INCLUDE = {
  customer: true,
  vehicle: true,
  vehicleType: true,
  items: true,
  washer: { select: { id: true, name: true } },
  receivedBy: { select: { id: true, name: true } },
  payments: true,
  notifications: { orderBy: { createdAt: 'desc' as const }, take: 3 },
} satisfies Prisma.OrderInclude;

const mxn = (v: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(v);

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly loyalty: LoyaltyService,
    private readonly notifications: NotificationsService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private get db() {
    return this.prisma.db;
  }

  private async tenant() {
    return this.prisma.raw.tenant.findUniqueOrThrow({ where: { id: tid() } });
  }

  async get(id: string) {
    const order = await this.db.order.findUnique({ where: { id }, include: { ...ORDER_INCLUDE, events: { orderBy: { createdAt: 'asc' } } } });
    if (!order) throw new NotFoundException('Orden no encontrada');
    return order;
  }

  private async event(tx: Tx, orderId: string, type: string, message: string) {
    await tx.orderEvent.create({ data: { orderId, type, message, userId: currentTenant().userId } as any });
  }

  private async broadcast(orderId: string, action: string) {
    const o = await this.db.order.findUniqueOrThrow({ where: { id: orderId }, select: { id: true, publicToken: true, status: true, paymentStatus: true, folio: true } });
    this.realtime.orderChanged(tid(), o.publicToken, { ...o, action });
  }

  private resolveBranch(requested?: string) {
    const ctx = currentTenant();
    return requested ?? ctx.branchId ?? undefined;
  }

  /** Lo que necesita un lavador: sus autos en proceso y la fila, sin datos del cliente ni cobros. */
  async washerBoard(userId: string) {
    const { active, deliveredToday } = await this.board();
    const job = (o: (typeof active)[number]) => ({
      id: o.id, folio: o.folio, status: o.status, bay: o.bay, notes: o.notes, receivedAt: o.receivedAt, startedAt: o.startedAt, finishedAt: o.finishedAt,
      vehicle: { plate: o.vehicle.plate, brand: o.vehicle.brand, model: o.vehicle.model, color: o.vehicle.color },
      vehicleType: { name: o.vehicleType.name, icon: o.vehicleType.icon },
      items: o.items.map((i) => ({ id: i.id, name: i.name, durationMin: i.durationMin })),
      washer: o.washer ? { id: o.washer.id, name: o.washer.name } : null,
    });
    const queue = (o: (typeof active)[number]) => ({ id: o.id, status: o.status, vehicle: { plate: o.vehicle.plate }, items: o.items.map((i) => ({ id: i.id, name: i.name })) });
    return {
      active: active.filter((o) => o.washerId === userId || o.status === 'EN_ESPERA').map((o) => (o.washerId === userId ? job(o) : queue(o))),
      deliveredToday: deliveredToday.filter((o) => o.washerId === userId).map(job),
    };
  }

  async board(branchId?: string) {
    const branch = this.resolveBranch(branchId);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [active, deliveredToday] = await Promise.all([
      this.db.order.findMany({
        where: { status: { in: ACTIVE }, ...(branch ? { branchId: branch } : {}) },
        include: ORDER_INCLUDE,
        orderBy: { receivedAt: 'asc' },
      }),
      this.db.order.findMany({
        where: { status: 'ENTREGADO', deliveredAt: { gte: startOfDay }, ...(branch ? { branchId: branch } : {}) },
        include: ORDER_INCLUDE,
        orderBy: { deliveredAt: 'desc' },
        take: 20,
      }),
    ]);
    return { active, deliveredToday };
  }

  async list(q: { from?: string; to?: string; status?: OrderStatus; search?: string; page?: string }) {
    const take = 30;
    const page = Math.max(1, Number(q.page ?? 1));
    const where: Prisma.OrderWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.from || q.to
        ? { receivedAt: { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(`${q.to}T23:59:59`) } : {}) } }
        : {}),
      ...(q.search
        ? {
            OR: [
              { vehicle: { plate: { contains: q.search.toUpperCase() } } },
              { customer: { name: { contains: q.search } } },
              { customer: { phone: { contains: q.search } } },
              ...(Number(q.search) ? [{ folio: Number(q.search) }] : []),
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.order.findMany({ where, include: ORDER_INCLUDE, orderBy: { receivedAt: 'desc' }, take, skip: (page - 1) * take }),
      this.db.order.count({ where }),
    ]);
    return { rows, total, page, pages: Math.ceil(total / take) };
  }

  /** Recepción: registra cliente/vehículo (o los reutiliza) y abre la orden con precios del catálogo. */
  async create(dto: CreateOrderDto) {
    const tenant = await this.tenant();
    const branchId = this.resolveBranch(dto.branchId) ?? (await this.db.branch.findFirstOrThrow({ where: { active: true } })).id;
    const plate = dto.vehicle.plate.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const phone = dto.customer.phone.replace(/\D/g, '').slice(-10);

    const orderId = await this.db.$transaction(async (tx) => {
      const prices = await tx.servicePrice.findMany({
        where: { vehicleTypeId: dto.vehicle.vehicleTypeId, serviceId: { in: dto.serviceIds } },
        include: { service: true },
      });
      if (prices.length !== new Set(dto.serviceIds).size) {
        throw new BadRequestException('Algún servicio no tiene precio para este tipo de unidad');
      }
      const customer = await tx.customer.upsert({
        where: { tenantId_phone: { tenantId: tenant.id, phone } },
        create: { phone, name: dto.customer.name.trim(), email: dto.customer.email } as any,
        update: { name: dto.customer.name.trim(), ...(dto.customer.email ? { email: dto.customer.email } : {}) },
      });
      const vehicleData = {
        customerId: customer.id, vehicleTypeId: dto.vehicle.vehicleTypeId,
        brand: dto.vehicle.brand, model: dto.vehicle.model, color: dto.vehicle.color,
      };
      const vehicle = await tx.vehicle.upsert({
        where: { tenantId_plate: { tenantId: tenant.id, plate } },
        create: { plate, ...vehicleData } as any,
        update: vehicleData,
      });

      const subtotal = round2(prices.reduce((s, p) => s + n(p.price), 0));
      const workMin = prices.reduce((s, p) => s + p.service.durationMin, 0);
      const branch = await tx.branch.findUniqueOrThrow({ where: { id: branchId } });
      const queue = await tx.order.count({ where: { branchId, status: { in: ['RECIBIDO', 'EN_ESPERA', 'EN_PROCESO'] } } });
      const etaMinutes = workMin + Math.floor(queue / Math.max(branch.bays, 1)) * 25;

      const { orderSeq } = await tx.tenant.update({ where: { id: tenant.id }, data: { orderSeq: { increment: 1 } } });
      const order = await tx.order.create({
        data: {
          branchId, folio: orderSeq, publicToken: randomBytes(9).toString('base64url'),
          customerId: customer.id, vehicleId: vehicle.id, vehicleTypeId: dto.vehicle.vehicleTypeId,
          receivedById: currentTenant().userId!, status: tenant.payFirst ? 'RECIBIDO' : 'EN_ESPERA',
          subtotal, total: subtotal, notes: dto.notes, etaMinutes,
          items: {
            create: prices.map((p) => ({
              tenantId: tenant.id, serviceId: p.serviceId, name: p.service.name, price: p.price, durationMin: p.service.durationMin,
            })),
          },
        } as any,
      });
      await this.event(tx, order.id, 'RECIBIDO', `Recibimos tu vehículo (folio ${order.folio})`);
      return order.id;
    });
    await this.broadcast(orderId, 'created');
    return this.get(orderId);
  }

  /** Vista previa en caja: total con cupón aplicado, sin guardar. */
  async quote(id: string, rewardCode?: string) {
    const order = await this.get(id);
    let discount = 0;
    let reward = null;
    if (rewardCode) {
      const q = await this.loyalty.quoteReward(this.db, rewardCode, order.customerId, order.items.map((i) => ({ serviceId: i.serviceId, price: n(i.price) })));
      discount = q.discount;
      reward = q.reward;
    }
    return { subtotal: n(order.subtotal), discount, total: round2(n(order.subtotal) - discount), reward };
  }

  /** Caja: cobra (pago mixto permitido), aplica cupón, suma lealtad y libera la orden para lavado. */
  async pay(id: string, dto: PayOrderDto) {
    const ctx = currentTenant();
    const earned = await this.db.$transaction(async (tx) => {
      // Bloqueos de fila (orden y cliente) antes de cualquier lectura: dos cajas no pueden cobrar la misma
      // orden, usar el mismo cupón ni pisar el progreso de lealtad del mismo cliente.
      const locked = await tx.$queryRaw<{ customerId: string }[]>`SELECT customerId FROM \`Order\` WHERE id = ${id} AND tenantId = ${ctx.tenantId} FOR UPDATE`;
      if (!locked.length) throw new NotFoundException('Orden no encontrada');
      await tx.$queryRaw`SELECT id FROM Customer WHERE id = ${locked[0].customerId} FOR UPDATE`;
      const order = await tx.order.findUnique({ where: { id }, include: { items: true } });
      if (!order) throw new NotFoundException('Orden no encontrada');
      if (order.paymentStatus === 'PAGADO') throw new BadRequestException('Esta orden ya está pagada');
      if (order.status === 'CANCELADO') throw new BadRequestException('La orden está cancelada');

      let discount = 0;
      let rewardId: string | null = null;
      if (dto.rewardCode) {
        const q = await this.loyalty.quoteReward(tx, dto.rewardCode, order.customerId, order.items.map((i) => ({ serviceId: i.serviceId, price: n(i.price) })));
        discount = q.discount;
        rewardId = q.reward.id;
        const used = await tx.reward.updateMany({ where: { id: q.reward.id, status: 'DISPONIBLE' }, data: { status: 'CANJEADO', redeemedAt: new Date(), usedOrderId: order.id } });
        if (used.count !== 1) throw new BadRequestException('El cupón ya fue usado o venció');
      }
      const total = round2(n(order.subtotal) - discount);
      const paid = round2(dto.payments.reduce((s, p) => s + p.amount, 0));
      if (Math.abs(paid - total) > 0.009) {
        throw new BadRequestException(`El pago (${mxn(paid)}) no coincide con el total (${mxn(total)})`);
      }

      const hasCash = dto.payments.some((p) => p.method === PaymentMethod.EFECTIVO && p.amount > 0);
      // Lectura con bloqueo: si otra caja está cerrando el turno, esperamos y vemos su estado final.
      const [session] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM CashSession WHERE branchId = ${order.branchId} AND closedAt IS NULL ORDER BY openedAt LIMIT 1 FOR UPDATE`;
      if (hasCash && !session) throw new BadRequestException('Abre la caja antes de recibir efectivo');

      for (const p of dto.payments.filter((x) => x.amount > 0)) {
        const isCash = p.method === PaymentMethod.EFECTIVO;
        if (isCash && p.tendered !== undefined && p.tendered < p.amount) throw new BadRequestException('El efectivo recibido es menor al monto');
        await tx.payment.create({
          data: {
            orderId: order.id, cashSessionId: session?.id, cashierId: ctx.userId!, method: p.method, amount: p.amount,
            tendered: isCash ? (p.tendered ?? p.amount) : null, change: isCash ? round2((p.tendered ?? p.amount) - p.amount) : null,
            reference: p.reference,
          } as any,
        });
      }
      await tx.order.update({
        where: { id: order.id },
        data: {
          discount, total, rewardId, paymentStatus: 'PAGADO', paidAt: new Date(),
          ...(order.status === 'RECIBIDO' ? { status: 'EN_ESPERA' } : {}),
        },
      });
      await tx.customer.update({ where: { id: order.customerId }, data: { visits: { increment: 1 }, totalSpent: { increment: total } } });
      const earned = await this.loyalty.accrueForOrder(tx, order.customerId, order.id, total);
      await this.event(tx, order.id, 'PAGADO', discount > 0 ? `Pago recibido con descuento de ${mxn(discount)}` : 'Pago recibido');
      for (const e of earned) await this.event(tx, order.id, 'RECOMPENSA', `¡Ganaste "${e.name}"! Cupón ${e.code}`);
      return earned;
    });
    await this.broadcast(id, 'paid');
    return { order: await this.get(id), earned };
  }

  async assign(id: string, dto: AssignDto) {
    const tenant = await this.tenant();
    const order = await this.get(id);
    if (!['RECIBIDO', 'EN_ESPERA', 'EN_PROCESO'].includes(order.status)) throw new BadRequestException('La orden ya no se puede asignar');
    if (tenant.payFirst && order.paymentStatus !== 'PAGADO') throw new BadRequestException('Primero pasa a caja: este negocio cobra antes de lavar');
    const washer = await this.db.user.findFirst({ where: { id: dto.washerId, role: Role.LAVADOR, active: true } });
    if (!washer) throw new BadRequestException('Lavador no válido');
    await this.db.$transaction(async (tx) => {
      await tx.order.update({
        where: { id },
        data: { washerId: washer.id, bay: dto.bay ?? order.bay, status: 'EN_PROCESO', startedAt: order.startedAt ?? new Date() },
      });
      await this.event(tx, id, 'EN_PROCESO', `${washer.name.split(' ')[0]} está lavando tu vehículo${dto.bay ? ` en la bahía ${dto.bay}` : ''}`);
    });
    await this.broadcast(id, 'assigned');
    return this.get(id);
  }

  /** Lavador marca terminado: se notifica al cliente por WhatsApp automáticamente. */
  async finish(id: string) {
    const ctx = currentTenant();
    const order = await this.get(id);
    if (order.status !== 'EN_PROCESO') throw new BadRequestException('Sólo se pueden terminar órdenes en proceso');
    if (ctx.role === Role.LAVADOR && order.washerId !== ctx.userId) throw new ForbiddenException('Esta orden está asignada a otro lavador');
    await this.db.$transaction(async (tx) => {
      await tx.order.update({ where: { id }, data: { status: 'TERMINADO', finishedAt: new Date() } });
      await this.event(tx, id, 'TERMINADO', '¡Tu vehículo está listo! Pasa a recogerlo');
    });
    await this.notifyReady(id);
    await this.broadcast(id, 'finished');
    return this.get(id);
  }

  async notifyReady(id: string) {
    const tenant = await this.tenant();
    const order = await this.get(id);
    const vehicle = [order.vehicle.brand, order.vehicle.model].filter(Boolean).join(' ') || order.vehicleType.name;
    const body = renderTemplate(tenant.readyMessage || DEFAULT_READY_MESSAGE, {
      cliente: order.customer.name.split(' ')[0],
      vehiculo: vehicle,
      placa: order.vehicle.plate,
      negocio: tenant.name,
      total: order.paymentStatus === 'PAGADO' ? `${mxn(n(order.total))} (pagado)` : mxn(n(order.total)),
      folio: String(order.folio),
      link: `${process.env.PUBLIC_WEB_URL ?? ''}/t/${order.publicToken}`,
    });
    return this.notifications.whatsapp(order.id, order.customer.phone, body);
  }

  async deliver(id: string) {
    const order = await this.get(id);
    if (order.status !== 'TERMINADO') throw new BadRequestException('Sólo se entregan vehículos terminados');
    if (order.paymentStatus !== 'PAGADO') throw new BadRequestException('Cobra la orden antes de entregar');
    await this.db.$transaction(async (tx) => {
      await tx.order.update({ where: { id }, data: { status: 'ENTREGADO', deliveredAt: new Date() } });
      await this.event(tx, id, 'ENTREGADO', 'Vehículo entregado. ¡Gracias por tu visita!');
    });
    await this.broadcast(id, 'delivered');
    return this.get(id);
  }

  async cancel(id: string, reason: string) {
    const order = await this.get(id);
    if (['ENTREGADO', 'CANCELADO'].includes(order.status)) throw new BadRequestException('La orden ya está cerrada');
    if (order.paymentStatus === 'PAGADO') throw new BadRequestException('La orden ya está pagada: entrégala o registra la devolución fuera del sistema');
    await this.db.$transaction(async (tx) => {
      await tx.order.update({ where: { id }, data: { status: 'CANCELADO' } });
      if (order.rewardId) await tx.reward.update({ where: { id: order.rewardId }, data: { status: 'DISPONIBLE', redeemedAt: null, usedOrderId: null } });
      await this.event(tx, id, 'CANCELADO', `Orden cancelada: ${reason}`);
    });
    await this.broadcast(id, 'cancelled');
    return this.get(id);
  }
}
