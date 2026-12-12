import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { toNum } from '../../utils/decimal';
import {
  CreateFabricCostingInput,
  ListFabricCostingsQuery,
} from './fabric-costing.validation';

export interface FabricCostingCalculationResult {
  warpKg: number;
  weftKg: number;
  warpCost: number;
  weftCost: number;
  totalYarnKg: number;
  totalYarnCost: number;
  costPerMeter: number;
}

/**
 * Pure textile costing calculation:
 *   Warp KG = (Denier × Ends × ((100 + Shortage%) / 100) × Length) / 9,000,000
 *   Weft KG = (Denier × Panno × Pick × ((100 + Wastage%) / 100) × Length) / 9,000,000
 */
export function computeFabricCosting(input: {
  warpDenier: number;
  weftDenier: number;
  warpRate: number;
  weftRate: number;
  warpShortagePercent: number;
  weftWastagePercent: number;
  ends: number;
  panno: number;
  pick: number;
  calculationLength: number;
}): FabricCostingCalculationResult {
  const warpMultiplier = (100 + input.warpShortagePercent) / 100;
  const weftMultiplier = (100 + input.weftWastagePercent) / 100;

  const rawWarpKg =
    (input.warpDenier * input.ends * warpMultiplier * input.calculationLength) /
    9_000_000;
  const rawWeftKg =
    (input.weftDenier *
      input.panno *
      input.pick *
      weftMultiplier *
      input.calculationLength) /
    9_000_000;

  const warpKg = Math.round(rawWarpKg * 10000) / 10000;
  const weftKg = Math.round(rawWeftKg * 10000) / 10000;
  const warpCost = Math.round(warpKg * input.warpRate * 100) / 100;
  const weftCost = Math.round(weftKg * input.weftRate * 100) / 100;
  const totalYarnKg = Math.round((warpKg + weftKg) * 10000) / 10000;
  const totalYarnCost = Math.round((warpCost + weftCost) * 100) / 100;
  const costPerMeter =
    input.calculationLength > 0
      ? Math.round((totalYarnCost / input.calculationLength) * 10000) / 10000
      : 0;

  return {
    warpKg,
    weftKg,
    warpCost,
    weftCost,
    totalYarnKg,
    totalYarnCost,
    costPerMeter,
  };
}

function serializeCosting(row: any) {
  return {
    id: row.id,
    factoryId: row.factoryId,
    fabricId: row.fabricId,
    fabricNameSnapshot: row.fabricNameSnapshot,
    fabricCodeSnapshot: row.fabricCodeSnapshot,
    warpYarnId: row.warpYarnId,
    warpYarnNameSnapshot: row.warpYarnNameSnapshot,
    weftYarnId: row.weftYarnId,
    weftYarnNameSnapshot: row.weftYarnNameSnapshot,
    warpDenier: toNum(row.warpDenier),
    weftDenier: toNum(row.weftDenier),
    warpRate: toNum(row.warpRate),
    weftRate: toNum(row.weftRate),
    warpShortagePercent: toNum(row.warpShortagePercent),
    weftWastagePercent: toNum(row.weftWastagePercent),
    ends: Number(row.ends),
    panno: toNum(row.panno),
    pick: toNum(row.pick),
    calculationLength: toNum(row.calculationLength),
    warpKg: toNum(row.warpKg),
    weftKg: toNum(row.weftKg),
    warpCost: toNum(row.warpCost),
    weftCost: toNum(row.weftCost),
    totalYarnKg: toNum(row.totalYarnKg),
    totalYarnCost: toNum(row.totalYarnCost),
    costPerMeter: toNum(row.costPerMeter),
    notes: row.notes ?? null,
    createdBy: row.createdBy,
    createdByName: row.createdByName ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class FabricCostingService {
  async listCostings(factoryId: string, query: ListFabricCostingsQuery) {
    const { page, limit, fabricId, search } = query;
    const where: Prisma.FabricCostingWhereInput = { factoryId };

    if (fabricId) {
      where.fabricId = fabricId;
    }

    if (search) {
      where.OR = [
        { fabricNameSnapshot: { contains: search, mode: 'insensitive' } },
        { fabricCodeSnapshot: { contains: search, mode: 'insensitive' } },
        { warpYarnNameSnapshot: { contains: search, mode: 'insensitive' } },
        { weftYarnNameSnapshot: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [rows, totalItems] = await Promise.all([
      prisma.fabricCosting.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.fabricCosting.count({ where }),
    ]);

    return {
      costings: rows.map(serializeCosting),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  async getCostingById(factoryId: string, id: string) {
    const row = await prisma.fabricCosting.findFirst({
      where: { id, factoryId },
    });
    if (!row) {
      throw ApiError.notFound('Fabric costing record not found');
    }
    return serializeCosting(row);
  }

  async createCosting(
    factoryId: string,
    actorId: string,
    actorName: string | undefined,
    input: CreateFabricCostingInput,
  ) {
    const [fabric, warpYarn, weftYarn] = await Promise.all([
      prisma.fabric.findFirst({
        where: { id: input.fabricId, factoryId },
        select: { id: true, name: true, code: true },
      }),
      prisma.yarn.findFirst({
        where: { id: input.warpYarnId, factoryId },
        select: { id: true, name: true },
      }),
      prisma.yarn.findFirst({
        where: { id: input.weftYarnId, factoryId },
        select: { id: true, name: true },
      }),
    ]);

    if (!fabric) {
      throw ApiError.notFound('Selected fabric quality not found in this factory');
    }
    if (!warpYarn) {
      throw ApiError.notFound('Selected warp yarn not found in this factory');
    }
    if (!weftYarn) {
      throw ApiError.notFound('Selected weft yarn not found in this factory');
    }

    const calc = computeFabricCosting(input);

    const created = await prisma.fabricCosting.create({
      data: {
        factoryId,
        fabricId: fabric.id,
        fabricNameSnapshot: fabric.name,
        fabricCodeSnapshot: fabric.code,
        warpYarnId: warpYarn.id,
        warpYarnNameSnapshot: warpYarn.name,
        weftYarnId: weftYarn.id,
        weftYarnNameSnapshot: weftYarn.name,
        warpDenier: input.warpDenier,
        weftDenier: input.weftDenier,
        warpRate: input.warpRate,
        weftRate: input.weftRate,
        warpShortagePercent: input.warpShortagePercent,
        weftWastagePercent: input.weftWastagePercent,
        ends: input.ends,
        panno: input.panno,
        pick: input.pick,
        calculationLength: input.calculationLength,
        warpKg: calc.warpKg,
        weftKg: calc.weftKg,
        warpCost: calc.warpCost,
        weftCost: calc.weftCost,
        totalYarnKg: calc.totalYarnKg,
        totalYarnCost: calc.totalYarnCost,
        costPerMeter: calc.costPerMeter,
        notes: input.notes || null,
        createdBy: actorId,
        createdByName: actorName || null,
      },
    });

    return serializeCosting(created);
  }

  async deleteCosting(factoryId: string, id: string) {
    const existing = await prisma.fabricCosting.findFirst({
      where: { id, factoryId },
      select: { id: true },
    });
    if (!existing) {
      throw ApiError.notFound('Fabric costing record not found');
    }
    await prisma.fabricCosting.delete({ where: { id } });
  }
}

export const fabricCostingService = new FabricCostingService();
