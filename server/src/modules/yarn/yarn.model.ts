import { Yarn as PrismaYarn, YarnType, RateUnit } from '@prisma/client';
import { toNum } from '../../utils/decimal';

export { YarnType, RateUnit };

export interface IYarn {
  id: string;
  _id: string;
  name: string;
  normalizedName: string;
  denier: number;
  yarnType: YarnType;
  rate: number;
  rateUnit: RateUnit;
  description?: string;
  factoryId: string;
  isActive: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeYarn {
  id: string;
  name: string;
  denier: number;
  yarnType: YarnType;
  rate: number;
  rateUnit: RateUnit;
  description?: string;
  factoryId: string;
  isActive: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toSafeYarn(yarn: PrismaYarn): SafeYarn {
  return {
    id: yarn.id,
    name: yarn.name,
    denier: toNum(yarn.denier),
    yarnType: yarn.yarnType,
    rate: toNum(yarn.rate),
    rateUnit: yarn.rateUnit,
    description: yarn.description ?? undefined,
    factoryId: yarn.factoryId,
    isActive: yarn.isActive,
    createdBy: yarn.createdBy,
    updatedBy: yarn.updatedBy,
    createdAt: yarn.createdAt,
    updatedAt: yarn.updatedAt,
  };
}

export function normalizeYarnName(name: string): string {
  return name.trim().toLowerCase();
}
