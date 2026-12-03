import { Body, ConflictException, Controller, Get, Post, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { CurrentUser, JwtPayload, Public } from '../../common/auth';
import { PrismaService } from '../../common/prisma.service';
import { TenantContext } from '../../common/tenant-context';
import { LoginDto, SignupDto } from './auth.dto';
import { provisionTenant } from './provision';

@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  private async session(user: User) {
    const tenant = await this.prisma.raw.tenant.findUniqueOrThrow({ where: { id: user.tenantId } });
    const payload: JwtPayload = { sub: user.id, tid: user.tenantId, role: user.role, bid: user.branchId, name: user.name };
    return {
      token: this.jwt.sign(payload),
      user: { id: user.id, name: user.name, email: user.email, role: user.role, branchId: user.branchId },
      tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, plan: tenant.plan, status: tenant.status, payFirst: tenant.payFirst },
    };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('signup')
  async signup(@Body() dto: SignupDto) {
    const { admin } = await this.prisma.raw.$transaction((tx) => provisionTenant(tx, dto), { timeout: 20_000 });
    return this.session(admin);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  async login(@Body() dto: LoginDto) {
    const candidates = await this.prisma.raw.user.findMany({
      where: {
        email: dto.email.toLowerCase(),
        active: true,
        ...(dto.business ? { tenant: { slug: dto.business.toLowerCase() } } : {}),
      },
    });
    // Mismo error que una contraseña incorrecta: no revela en cuántos negocios existe el correo.
    if (!dto.business && candidates.length > 3) throw new UnauthorizedException('Correo o contraseña incorrectos');
    const valid: User[] = [];
    for (const u of candidates) if (await bcrypt.compare(dto.password, u.passwordHash)) valid.push(u);
    if (valid.length === 0) throw new UnauthorizedException('Correo o contraseña incorrectos');
    if (valid.length > 1) throw new ConflictException('Tu correo está en varios negocios: escribe el código del negocio');
    const tenant = await this.prisma.raw.tenant.findUniqueOrThrow({ where: { id: valid[0].tenantId } });
    if (tenant.status === 'SUSPENDIDO') throw new UnauthorizedException('La cuenta del negocio está suspendida');
    return this.session(valid[0]);
  }

  @Get('me')
  async me(@CurrentUser() ctx: TenantContext) {
    const user = await this.prisma.db.user.findUniqueOrThrow({ where: { id: ctx.userId } });
    return this.session(user);
  }
}
