import { BadRequestException, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { n } from '../../common/money';
import { PrismaService, Tx } from '../../common/prisma.service';
import { accrue, LineItem, progressLabel, rewardDiscount } from './engine';

@Injectable()
export class LoyaltyService {
  constructor(private readonly prisma: PrismaService) {}

  async progressFor(customerId: string) {
    const [promos, progress] = await Promise.all([
      this.prisma.db.promotion.findMany({ where: { active: true }, orderBy: { createdAt: 'asc' } }),
      this.prisma.db.loyaltyProgress.findMany({ where: { customerId } }),
    ]);
    return promos.map((p) => {
      const acc = n(progress.find((x) => x.promotionId === p.id)?.accumulated);
      return {
        promotionId: p.id, name: p.name, description: p.description, kind: p.kind,
        threshold: n(p.threshold), accumulated: acc, ...progressLabel(p.kind, n(p.threshold), acc),
      };
    });
  }

  /** Valida un cupón contra el cliente y los servicios del ticket; devuelve el descuento. */
  async quoteReward(tx: Tx, code: string, customerId: string, items: LineItem[]) {
    const reward = await tx.reward.findFirst({ where: { code: code.toUpperCase().trim() } });
    if (!reward || reward.customerId !== customerId) throw new BadRequestException('El cupón no pertenece a este cliente');
    if (reward.status !== 'DISPONIBLE' || reward.expiresAt < new Date()) throw new BadRequestException('El cupón ya fue usado o venció');
    const discount = rewardDiscount({ rewardType: reward.rewardType, rewardValue: n(reward.rewardValue), serviceId: reward.serviceId }, items);
    if (discount <= 0) throw new BadRequestException('El cupón no aplica a los servicios de este ticket');
    return { reward, discount };
  }

  /** Se ejecuta al cobrar: avanza cada promoción activa y emite cupones ganados. */
  async accrueForOrder(tx: Tx, customerId: string, orderId: string, total: number) {
    const promos = await tx.promotion.findMany({ where: { active: true } });
    const earned: { code: string; name: string }[] = [];
    for (const p of promos) {
      const current = await tx.loyaltyProgress.findFirst({ where: { customerId, promotionId: p.id } });
      const r = accrue(p.kind, n(p.threshold), n(current?.accumulated), total);
      if (current) {
        await tx.loyaltyProgress.update({ where: { id: current.id }, data: { accumulated: r.accumulated } });
      } else {
        await tx.loyaltyProgress.create({ data: { customerId, promotionId: p.id, accumulated: r.accumulated } as any });
      }
      for (let i = 0; i < r.earned; i++) {
        const code = randomBytes(4).toString('hex').toUpperCase().slice(0, 7);
        await tx.reward.create({
          data: {
            customerId, promotionId: p.id, code, rewardType: p.rewardType, rewardValue: p.rewardValue,
            serviceId: p.rewardServiceId, expiresAt: new Date(Date.now() + p.rewardValidDays * 864e5), earnedOrderId: orderId,
          } as any,
        });
        earned.push({ code, name: p.name });
      }
    }
    return earned;
  }
}
