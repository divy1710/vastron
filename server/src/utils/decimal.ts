import { Prisma } from '@prisma/client';

/**
 * Converts a Prisma Decimal, number, or string into a plain JS number.
 */
export function toNum(val: Prisma.Decimal | number | string | null | undefined, fallback = 0): number {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const parsed = Number(val);
    return Number.isNaN(parsed) ? fallback : parsed;
  }
  return val.toNumber();
}

export function toOptNum(val: Prisma.Decimal | number | string | null | undefined): number | undefined {
  if (val === null || val === undefined) return undefined;
  return toNum(val);
}

/**
 * Generates a 24-character hex string compatible with MongoDB ObjectId format
 * for new PostgreSQL records where ID format consistency is desired.
 */
export function isValidId(id: string | undefined | null): id is string {
  if (!id || typeof id !== 'string') return false;
  return id.trim().length > 0;
}
