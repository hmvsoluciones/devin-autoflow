import { Roles } from '../../common/auth';
import { Role } from '@prisma/client';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { LoyaltyService } from '../loyalty/loyalty.service';

@Roles(Role.RECEPCION, Role.CAJA)
@Controller('customers')
export class CustomersController {
  constructor(private readonly prisma: PrismaService, private readonly loyalty: LoyaltyService) {}

  /** Búsqueda rápida en recepción por placa o teléfono. */
  @Get('lookup')
  async lookup(@Query('q') q = '') {
    const term = q.trim().toUpperCase().replace(/\s+/g, '');
    if (term.length < 3) return null;
    const digits = term.replace(/\D/g, '');
    const vehicle = await this.prisma.db.vehicle.findFirst({ where: { plate: term }, include: { customer: true } });
    const customer =
      vehicle?.customer ??
      (digits.length >= 7 ? await this.prisma.db.customer.findFirst({ where: { phone: { endsWith: digits.slice(-10) } } }) : null);
    if (!customer) return null;
    return this.profile(customer.id, vehicle?.id);
  }

  @Get()
  async list(@Query('q') q = '', @Query('page') page = '1') {
    const take = 25;
    const skip = (Math.max(1, Number(page)) - 1) * take;
    const where = q
      ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }, { vehicles: { some: { plate: { contains: q.toUpperCase() } } } }] }
      : {};
    const [rows, total] = await Promise.all([
      this.prisma.db.customer.findMany({
        where, take, skip, orderBy: { totalSpent: 'desc' },
        include: { vehicles: { include: { vehicleType: true } }, _count: { select: { rewards: { where: { status: 'DISPONIBLE' } } } } },
      }),
      this.prisma.db.customer.count({ where }),
    ]);
    return { rows, total, page: Number(page), pages: Math.ceil(total / take) };
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const profile = await this.profile(id);
    const orders = await this.prisma.db.order.findMany({
      where: { customerId: id }, orderBy: { receivedAt: 'desc' }, take: 30,
      include: { items: true, vehicle: true },
    });
    return { ...profile, orders };
  }

  private async profile(customerId: string, vehicleId?: string) {
    const customer = await this.prisma.db.customer.findUniqueOrThrow({
      where: { id: customerId },
      include: { vehicles: { include: { vehicleType: true }, orderBy: { createdAt: 'desc' } } },
    });
    const [loyalty, rewards] = await Promise.all([
      this.loyalty.progressFor(customerId),
      this.prisma.db.reward.findMany({
        where: { customerId, status: 'DISPONIBLE', expiresAt: { gt: new Date() } },
        include: { promotion: { select: { name: true } } }, orderBy: { expiresAt: 'asc' },
      }),
    ]);
    return { customer, matchedVehicleId: vehicleId ?? null, loyalty, rewards };
  }
}
