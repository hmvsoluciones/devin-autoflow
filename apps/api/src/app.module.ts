import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { RolesGuard, TenantMiddleware } from './common/auth';
import { HealthController } from './common/health.controller';
import { PrismaService } from './common/prisma.service';
import { SerializeInterceptor } from './common/serialize.interceptor';
import { AuthController } from './modules/auth/auth.controller';
import { CashController } from './modules/cash/cash.controller';
import { CatalogController } from './modules/catalog/catalog.controller';
import { CustomersController } from './modules/customers/customers.controller';
import { LoyaltyService } from './modules/loyalty/loyalty.service';
import { PromotionsController } from './modules/loyalty/promotions.controller';
import { NotificationsService } from './modules/notifications/notifications.service';
import { OrdersController } from './modules/orders/orders.controller';
import { OrdersService } from './modules/orders/orders.service';
import { PublicController } from './modules/public/public.controller';
import { RealtimeGateway } from './modules/realtime/realtime.gateway';
import { ReportsController } from './modules/reports/reports.controller';
import { StaffController } from './modules/staff/staff.controller';

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: (() => {
        const s = process.env.JWT_SECRET ?? '';
        if (s.length < 32 || /cambia|secret|changeme/i.test(s)) throw new Error('Define JWT_SECRET con al menos 32 caracteres aleatorios (openssl rand -hex 32)');
        return process.env.JWT_SECRET;
      })(),
      signOptions: { expiresIn: '12h' },
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
  ],
  controllers: [
    HealthController, AuthController, CatalogController, CustomersController, OrdersController, CashController,
    PromotionsController, StaffController, ReportsController, PublicController,
  ],
  providers: [
    PrismaService, LoyaltyService, NotificationsService, OrdersService, RealtimeGateway,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: SerializeInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
