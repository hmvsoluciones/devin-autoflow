import { Prisma } from '@prisma/client';

export const n = (v: Prisma.Decimal | number | string | null | undefined): number =>
  v === null || v === undefined ? 0 : Number(v);

export const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
