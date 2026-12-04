import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, NestMiddleware,
  SetMetadata, UnauthorizedException, createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import { PrismaService } from './prisma.service';
import { TenantContext, tenantStore } from './tenant-context';

export interface JwtPayload {
  sub: string;
  tid: string;
  role: Role;
  bid: string | null;
  name: string;
}

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest().user as TenantContext;
});

/** Decodifica el JWT y abre el contexto del negocio para toda la petición. */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async use(req: Request, _res: Response, next: NextFunction) {
    const header = req.headers.authorization;
    let ctx: TenantContext = {};
    if (header?.startsWith('Bearer ')) {
      try {
        const p = this.jwt.verify<JwtPayload>(header.slice(7));
        // Usuarios desactivados o negocios suspendidos pierden acceso aunque su token no haya vencido.
        const user = await this.prisma.raw.user.findFirst({
          where: { id: p.sub, tenantId: p.tid, active: true, tenant: { status: { not: 'SUSPENDIDO' } } },
          select: { role: true, branchId: true },
        });
        if (user) {
          ctx = { tenantId: p.tid, userId: p.sub, role: user.role, branchId: user.branchId ?? undefined, name: p.name };
          (req as any).user = ctx;
        }
      } catch {
        // token inválido: la ruta decidirá si requiere sesión
      }
    }
    tenantStore.run(ctx, () => next());
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    const user = context.switchToHttp().getRequest().user as TenantContext | undefined;
    if (!user?.tenantId) throw new UnauthorizedException('Inicia sesión para continuar');
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    if (roles?.length && !roles.includes(user.role!) && user.role !== Role.ADMIN) {
      throw new ForbiddenException('Tu rol no tiene acceso a esta acción');
    }
    return true;
  }
}
