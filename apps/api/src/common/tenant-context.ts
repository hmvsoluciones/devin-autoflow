import { AsyncLocalStorage } from 'node:async_hooks';
import { Role } from '@prisma/client';

export interface TenantContext {
  tenantId?: string;
  userId?: string;
  role?: Role;
  branchId?: string | null;
  name?: string;
}

export const tenantStore = new AsyncLocalStorage<TenantContext>();

export function currentTenant(): TenantContext {
  return tenantStore.getStore() ?? {};
}

export function tid(): string {
  const id = tenantStore.getStore()?.tenantId;
  if (!id) throw new Error('Contexto de negocio no disponible');
  return id;
}

/** Ejecuta código con el contexto de un negocio (jobs, rutas públicas). */
export function runInTenant<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
  return tenantStore.run({ tenantId }, fn);
}
