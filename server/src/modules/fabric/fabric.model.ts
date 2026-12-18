import { Fabric as PrismaFabric, Prisma } from '@prisma/client';
import { toNum } from '../../utils/decimal';

export interface IFabric {
  id: string;
  _id: string;
  name: string;
  normalizedName: string;
  code: string;
  normalizedCode: string;
  warpYarnId: string;
  weftYarnId: string;
  ppi: number;
  panno: number;
  wastagePercent: number;
  recommendedRpm?: number;
  description?: string;
  factoryId: string;
  isActive: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeFabricYarn {
  id: string;
  name: string;
  denier: number;
  yarnType: string;
}

export interface SafeFabric {
  id: string;
  name: string;
  code: string;
  warpYarnId: string;
  weftYarnId: string;
  warpYarn?: SafeFabricYarn;
  weftYarn?: SafeFabricYarn;
  ppi: number;
  panno: number;
  wastagePercent: number;
  recommendedRpm?: number;
  description?: string;
  factoryId: string;
  isActive: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

type PrismaFabricWithYarns = PrismaFabric & {
  warpYarn?: { id: string; name: string; denier: Prisma.Decimal | number; yarnType: string } | null;
  weftYarn?: { id: string; name: string; denier: Prisma.Decimal | number; yarnType: string } | null;
};

export function toSafeFabric(fabric: PrismaFabricWithYarns): SafeFabric {
  return {
    id: fabric.id,
    name: fabric.name,
    code: fabric.code,
    warpYarnId: fabric.warpYarnId,
    weftYarnId: fabric.weftYarnId,
    warpYarn: fabric.warpYarn
      ? {
          id: fabric.warpYarn.id,
          name: fabric.warpYarn.name,
          denier: toNum(fabric.warpYarn.denier),
          yarnType: fabric.warpYarn.yarnType,
        }
      : undefined,
    weftYarn: fabric.weftYarn
      ? {
          id: fabric.weftYarn.id,
          name: fabric.weftYarn.name,
          denier: toNum(fabric.weftYarn.denier),
          yarnType: fabric.weftYarn.yarnType,
        }
      : undefined,
    ppi: toNum(fabric.ppi),
    panno: toNum(fabric.panno),
    wastagePercent: toNum(fabric.wastagePercent),
    recommendedRpm: fabric.recommendedRpm ?? undefined,
    description: fabric.description ?? undefined,
    factoryId: fabric.factoryId,
    isActive: fabric.isActive,
    createdBy: fabric.createdBy,
    updatedBy: fabric.updatedBy,
    createdAt: fabric.createdAt,
    updatedAt: fabric.updatedAt,
  };
}

export function normalizeFabricName(name: string): string {
  return name.trim().toLowerCase();
}

export function normalizeFabricCode(code: string): string {
  return code.trim().toLowerCase();
}
