import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { tenantStore } from './tenant-context';

/** Modelos que pertenecen a un negocio: todas sus consultas se filtran por tenantId. */
const TENANT_MODELS = new Set<string>([
  'Branch', 'User', 'VehicleType', 'Service', 'ServicePrice', 'Customer', 'Vehicle',
  'Promotion', 'LoyaltyProgress', 'Reward', 'Order', 'OrderItem', 'CashSession',
  'Payment', 'OrderEvent', 'Notification',
]);

function scoped(base: PrismaClient) {
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!TENANT_MODELS.has(model)) return query(args);
          const tenantId = tenantStore.getStore()?.tenantId;
          if (!tenantId) {
            throw new Error(`Consulta a ${model} sin contexto de negocio`);
          }
          const a = (args ?? {}) as any;
          switch (operation) {
            case 'create':
              a.data = { ...a.data, tenantId };
              break;
            case 'createMany':
              a.data = (Array.isArray(a.data) ? a.data : [a.data]).map((d: any) => ({ ...d, tenantId }));
              break;
            case 'upsert':
              a.where = { ...a.where, tenantId };
              a.create = { ...a.create, tenantId };
              if (a.update) delete a.update.tenantId;
              break;
            case 'update':
            case 'updateMany':
              a.where = { ...(a.where ?? {}), tenantId };
              if (a.data) delete a.data.tenantId;
              break;
            default:
              a.where = { ...(a.where ?? {}), tenantId };
          }
          return query(a);
        },
      },
    },
  });
}

export type ScopedClient = ReturnType<typeof scoped>;
export type Tx = Omit<ScopedClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>;

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  /** Cliente sin filtro: sólo para registro, login y búsqueda por token público. */
  readonly raw = new PrismaClient();
  /** Cliente con aislamiento por negocio. Úsalo por defecto. */
  readonly db: ScopedClient = scoped(this.raw);

  async onModuleInit() {
    await this.raw.$connect();
  }

  async onModuleDestroy() {
    await this.raw.$disconnect();
  }
}

export { Prisma };
