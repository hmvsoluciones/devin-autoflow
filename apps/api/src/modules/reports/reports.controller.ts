import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../../common/auth';
import { n, round2 } from '../../common/money';
import { PrismaService } from '../../common/prisma.service';

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const minutes = (a?: Date | null, b?: Date | null) => (a && b ? (b.getTime() - a.getTime()) / 60000 : null);
const avg = (xs: number[]) => (xs.length ? round2(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

/** Tablero del dueño. Para cadenas grandes se mueve a tablas de resumen diarias / réplica de lectura. */
@Roles(Role.ADMIN)
@Controller('reports')
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('dashboard')
  async dashboard(@Query('days') daysQ = '14', @Query('branchId') branchId?: string) {
    const days = Math.min(Math.max(Number(daysQ) || 14, 1), 90);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const from = new Date(today.getTime() - (days - 1) * 864e5);
    const prevFrom = new Date(from.getTime() - days * 864e5);
    const branch = branchId ? { branchId } : {};

    const [orders, prevOrders, washers, activeNow, availableRewards] = await Promise.all([
      this.prisma.db.order.findMany({
        where: { ...branch, receivedAt: { gte: from }, status: { not: 'CANCELADO' } },
        include: { items: true, payments: true, vehicleType: true, customer: { select: { createdAt: true } } },
      }),
      this.prisma.db.order.findMany({
        where: { ...branch, receivedAt: { gte: prevFrom, lt: from }, status: { not: 'CANCELADO' }, paymentStatus: 'PAGADO' },
        select: { total: true },
      }),
      this.prisma.db.user.findMany({ where: { role: 'LAVADOR' }, select: { id: true, name: true, commissionPct: true, active: true } }),
      this.prisma.db.order.groupBy({ by: ['status'], where: { ...branch, status: { in: ['RECIBIDO', 'EN_ESPERA', 'EN_PROCESO', 'TERMINADO'] } }, _count: true }),
      this.prisma.db.reward.count({ where: { status: 'DISPONIBLE', expiresAt: { gt: new Date() } } }),
    ]);

    const paid = orders.filter((o) => o.paymentStatus === 'PAGADO');
    const revenue = round2(paid.reduce((s, o) => s + n(o.total), 0));
    const prevRevenue = round2(prevOrders.reduce((s, o) => s + n(o.total), 0));
    const todayPaid = paid.filter((o) => o.receivedAt >= today);

    const series = Array.from({ length: days }, (_, i) => {
      const d = new Date(from.getTime() + i * 864e5);
      return { date: dayKey(d), revenue: 0, cars: 0 };
    });
    for (const o of paid) {
      const s = series.find((x) => x.date === dayKey(o.receivedAt));
      if (s) { s.revenue = round2(s.revenue + n(o.total)); s.cars++; }
    }

    const byMethod: Record<string, number> = {};
    for (const o of paid) for (const p of o.payments) byMethod[p.method] = round2((byMethod[p.method] ?? 0) + n(p.amount));

    const byVehicle = new Map<string, { name: string; cars: number; revenue: number }>();
    for (const o of paid) {
      const v = byVehicle.get(o.vehicleTypeId) ?? { name: o.vehicleType.name, cars: 0, revenue: 0 };
      v.cars++; v.revenue = round2(v.revenue + n(o.total));
      byVehicle.set(o.vehicleTypeId, v);
    }

    const services = new Map<string, { name: string; count: number; revenue: number }>();
    for (const o of paid) for (const it of o.items) {
      const s = services.get(it.serviceId) ?? { name: it.name, count: 0, revenue: 0 };
      s.count++; s.revenue = round2(s.revenue + n(it.price));
      services.set(it.serviceId, s);
    }

    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, cars: 0 }));
    for (const o of orders) hours[o.receivedAt.getHours()].cars++;

    const washerStats = washers.map((w) => {
      const mine = paid.filter((o) => o.washerId === w.id);
      const wash = mine.map((o) => minutes(o.startedAt, o.finishedAt)).filter((x): x is number => x !== null);
      const rev = round2(mine.reduce((s, o) => s + n(o.total), 0));
      const ratings = mine.map((o) => o.rating).filter((r): r is number => !!r);
      return {
        id: w.id, name: w.name, active: w.active, cars: mine.length, revenue: rev,
        avgWashMin: avg(wash), commission: round2((rev * n(w.commissionPct)) / 100), rating: avg(ratings),
      };
    }).sort((a, b) => b.cars - a.cars);

    const cycle = paid.map((o) => minutes(o.receivedAt, o.finishedAt)).filter((x): x is number => x !== null);
    const ratings = orders.map((o) => o.rating).filter((r): r is number => !!r);
    const returning = paid.filter((o) => o.customer.createdAt < from).length;

    return {
      range: { from: dayKey(from), to: dayKey(today), days },
      kpis: {
        revenue, prevRevenue, growthPct: prevRevenue > 0 ? round2(((revenue - prevRevenue) / prevRevenue) * 100) : null,
        cars: paid.length, avgTicket: paid.length ? round2(revenue / paid.length) : 0,
        todayRevenue: round2(todayPaid.reduce((s, o) => s + n(o.total), 0)), todayCars: todayPaid.length,
        avgCycleMin: avg(cycle), rating: avg(ratings), ratingsCount: ratings.length,
        returningPct: paid.length ? Math.round((returning / paid.length) * 100) : 0,
        discounts: round2(paid.reduce((s, o) => s + n(o.discount), 0)), availableRewards,
        pendingCollection: round2(orders.filter((o) => o.paymentStatus === 'PENDIENTE').reduce((s, o) => s + n(o.total), 0)),
      },
      live: Object.fromEntries(activeNow.map((a) => [a.status, a._count])),
      series, byMethod,
      byVehicle: [...byVehicle.values()].sort((a, b) => b.revenue - a.revenue),
      topServices: [...services.values()].sort((a, b) => b.revenue - a.revenue),
      hours: hours.filter((h) => h.hour >= 7 && h.hour <= 21),
      washers: washerStats,
    };
  }
}
