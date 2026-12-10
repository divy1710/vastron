import { Fabric as PrismaFabric } from '@prisma/client';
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

export interface SafeFabric {
  id: string;
  name: string;
  code: string;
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

export function toSafeFabric(fabric: PrismaFabric): SafeFabric {
  return {
    id: fabric.id,
    name: fabric.name,
    code: fabric.code,
    warpYarnId: fabric.warpYarnId,
    weftYarnId: fabric.weftYarnId,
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
