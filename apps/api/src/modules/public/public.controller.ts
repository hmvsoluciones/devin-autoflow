import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/auth';
import { n } from '../../common/money';
import { PrismaService } from '../../common/prisma.service';
import { runInTenant } from '../../common/tenant-context';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { RatingDto } from '../orders/orders.dto';
import { RealtimeGateway } from '../realtime/realtime.gateway';

const STEPS = ['RECIBIDO', 'EN_ESPERA', 'EN_PROCESO', 'TERMINADO', 'ENTREGADO'] as const;

/** Seguimiento del cliente: sin cuenta ni app, sólo el enlace que recibe por WhatsApp o QR del ticket. */
@Public()
@Controller('public')
export class PublicController {
  constructor(private readonly prisma: PrismaService, private readonly loyalty: LoyaltyService, private readonly realtime: RealtimeGateway) {}

  private async findTenant(token: string) {
    const o = await this.prisma.raw.order.findUnique({ where: { publicToken: token }, select: { tenantId: true } });
    if (!o) throw new NotFoundException('No encontramos este servicio');
    return o.tenantId;
  }

  @Get('track/:token')
  async track(@Param('token') token: string) {
    const tenantId = await this.findTenant(token);
    return runInTenant(tenantId, async () => {
      const db = this.prisma.db;
      const order = await db.order.findUniqueOrThrow({
        where: { publicToken: token },
        include: {
          items: true, vehicle: true, vehicleType: true, customer: true,
          washer: { select: { name: true } }, branch: true,
          events: { orderBy: { createdAt: 'asc' }, select: { type: true, message: true, createdAt: true } },
        },
      });
      const tenant = await this.prisma.raw.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { name: true, whatsappPhone: true } });
      const ahead = ['RECIBIDO', 'EN_ESPERA'].includes(order.status)
        ? await db.order.count({ where: { branchId: order.branchId, status: { in: ['RECIBIDO', 'EN_ESPERA'] }, receivedAt: { lt: order.receivedAt } } })
        : 0;
      const [loyalty, rewards] = await Promise.all([
        this.loyalty.progressFor(order.customerId),
        db.reward.findMany({
          where: { customerId: order.customerId, status: 'DISPONIBLE', expiresAt: { gt: new Date() } },
          select: { code: true, rewardType: true, rewardValue: true, expiresAt: true, promotion: { select: { name: true } } },
        }),
      ]);
      const readyAt = new Date(order.receivedAt.getTime() + order.etaMinutes * 60000);
      return {
        business: { name: tenant.name, phone: order.branch.phone ?? tenant.whatsappPhone, branch: order.branch.name, address: order.branch.address },
        folio: order.folio, status: order.status, paymentStatus: order.paymentStatus,
        step: order.status === 'CANCELADO' ? -1 : STEPS.indexOf(order.status as (typeof STEPS)[number]),
        customer: order.customer.name.split(' ')[0],
        vehicle: { plate: order.vehicle.plate, brand: order.vehicle.brand, model: order.vehicle.model, color: order.vehicle.color, type: order.vehicleType.name },
        items: order.items.map((i) => ({ name: i.name, price: n(i.price) })),
        subtotal: n(order.subtotal), discount: n(order.discount), total: n(order.total),
        washer: order.washer?.name.split(' ')[0] ?? null, bay: order.bay,
        receivedAt: order.receivedAt, startedAt: order.startedAt, finishedAt: order.finishedAt, deliveredAt: order.deliveredAt,
        readyAt, ahead, events: order.events, rating: order.rating, feedback: order.feedback,
        loyalty, rewards,
      };
    });
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('track/:token/rating')
  async rate(@Param('token') token: string, @Body() dto: RatingDto) {
    const tenantId = await this.findTenant(token);
    return runInTenant(tenantId, async () => {
      const order = await this.prisma.db.order.findUniqueOrThrow({ where: { publicToken: token } });
      if (!['TERMINADO', 'ENTREGADO'].includes(order.status)) throw new BadRequestException('Podrás calificar cuando tu vehículo esté listo');
      if (order.rating) throw new BadRequestException('Ya calificaste este servicio. ¡Gracias!');
      await this.prisma.db.order.update({ where: { id: order.id }, data: { rating: dto.rating, feedback: dto.feedback } });
      await this.prisma.db.orderEvent.create({ data: { orderId: order.id, type: 'CALIFICACION', message: `Calificaste con ${dto.rating} de 5` } as any });
      this.realtime.orderChanged(tenantId, token, { id: order.id, action: 'rated' });
      return { ok: true };
    });
  }
}
