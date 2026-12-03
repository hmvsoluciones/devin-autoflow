import { BadRequestException, Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Roles } from '../../common/auth';
import { n, round2 } from '../../common/money';
import { PrismaService } from '../../common/prisma.service';
import { currentTenant } from '../../common/tenant-context';

class OpenCashDto {
  @IsOptional() @IsString() branchId?: string;
  @IsNumber() @Min(0) openingAmount: number;
}

class CloseCashDto {
  @IsOptional() @IsString() branchId?: string;
  @IsNumber() @Min(0) countedCash: number;
}

/** Corte de caja por sucursal: apertura con fondo, pagos ligados y cierre con diferencia. */
@Roles(Role.CAJA)
@Controller('cash')
export class CashController {
  constructor(private readonly prisma: PrismaService) {}

  private async branchId(requested?: string) {
    return requested ?? currentTenant().branchId ?? (await this.prisma.db.branch.findFirstOrThrow({ where: { active: true } })).id;
  }

  private async summary(sessionId: string) {
    const session = await this.prisma.db.cashSession.findUniqueOrThrow({ where: { id: sessionId }, include: { payments: true } });
    const byMethod: Record<string, number> = { EFECTIVO: 0, TARJETA: 0, TRANSFERENCIA: 0 };
    for (const p of session.payments) byMethod[p.method] = round2((byMethod[p.method] ?? 0) + n(p.amount));
    const expectedCash = round2(n(session.openingAmount) + byMethod.EFECTIVO);
    const { payments, ...rest } = session;
    return {
      ...rest, byMethod, expectedCash, tickets: new Set(payments.map((p) => p.orderId)).size,
      total: round2(Object.values(byMethod).reduce((a, b) => a + b, 0)),
      difference: session.countedCash !== null ? round2(n(session.countedCash) - expectedCash) : null,
    };
  }

  @Get('current')
  async current(@Query('branchId') branchId?: string) {
    const session = await this.prisma.db.cashSession.findFirst({ where: { branchId: await this.branchId(branchId), closedAt: null } });
    return session ? this.summary(session.id) : null;
  }

  @Get('history')
  async history() {
    const rows = await this.prisma.db.cashSession.findMany({ where: { closedAt: { not: null } }, orderBy: { closedAt: 'desc' }, take: 30, include: { branch: { select: { name: true } } } });
    return Promise.all(rows.map(async (r) => ({ ...(await this.summary(r.id)), branch: r.branch })));
  }

  @Post('open')
  async open(@Body() dto: OpenCashDto) {
    const branchId = await this.branchId(dto.branchId);
    const existing = await this.prisma.db.cashSession.findFirst({ where: { branchId, closedAt: null } });
    if (existing) throw new BadRequestException('Ya hay una caja abierta en esta sucursal');
    const s = await this.prisma.db.cashSession.create({ data: { branchId, openedById: currentTenant().userId!, openingAmount: dto.openingAmount } as any });
    return this.summary(s.id);
  }

  @Post('close')
  async close(@Body() dto: CloseCashDto) {
    const branchId = await this.branchId(dto.branchId);
    const s = await this.prisma.db.cashSession.findFirst({ where: { branchId, closedAt: null } });
    if (!s) throw new BadRequestException('No hay caja abierta');
    const { expectedCash } = await this.summary(s.id);
    await this.prisma.db.cashSession.update({
      where: { id: s.id },
      data: { closedAt: new Date(), closedById: currentTenant().userId, countedCash: dto.countedCash, expectedCash },
    });
    return this.summary(s.id);
  }
}
