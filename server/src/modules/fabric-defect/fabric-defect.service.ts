import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { IUser, UserRole } from '../user/user.model';
import { isValidId, toNum } from '../../utils/decimal';
import { auditService } from '../audit/audit.service';
import type {
  CreateDefectReportInput,
  UpdateDefectReportInput,
  ListDefectReportsQuery,
  DefectEntryInput,
} from './fabric-defect.validation';

export interface DefectReportTotals {
  totalPipes: number;
  totalPipeMeter: number;
  totalAkali: number;
  totalDhakli: number;
  totalCheera: number;
  totalBandpick: number;
  totalSatpick: number;
  totalNiloCut: number;
}

export interface SafeDefectEntry {
  id: string;
  _id: string;
  machineId: string;
  machineNumber: string;
  pipeMeter: number;
  akali: number;
  dhakli: number;
  cheera: number;
  bandpick: number;
  satpick: number;
  niloCut: number;
  remarks?: string | null;
  sortOrder: number;
}

export interface SafeDefectReport {
  id: string;
  _id: string;
  factoryId: string;
  reportDate: string;
  inspectorName?: string | null;
  entries: SafeDefectEntry[];
  totals: DefectReportTotals;
  createdBy: string;
  createdByName?: string | null;
  updatedBy: string;
  updatedByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

function normalizeDateUtc(dateStr: string): Date {
  const datePart = dateStr.trim().slice(0, 10);
  const d = new Date(`${datePart}T00:00:00.000Z`);
  if (isNaN(d.getTime())) {
    throw new ApiError(400, 'Invalid report date');
  }
  return d;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function calculateTotals(entries: SafeDefectEntry[]): DefectReportTotals {
  let totalPipeMeter = 0;
  let totalAkali = 0;
  let totalDhakli = 0;
  let totalCheera = 0;
  let totalBandpick = 0;
  let totalSatpick = 0;
  let totalNiloCut = 0;

  for (const e of entries) {
    totalPipeMeter += e.pipeMeter;
    totalAkali += e.akali;
    totalDhakli += e.dhakli;
    totalCheera += e.cheera;
    totalBandpick += e.bandpick;
    totalSatpick += e.satpick;
    totalNiloCut += e.niloCut;
  }

  return {
    totalPipes: entries.length,
    totalPipeMeter: round2(totalPipeMeter),
    totalAkali,
    totalDhakli,
    totalCheera: round2(totalCheera),
    totalBandpick,
    totalSatpick,
    totalNiloCut: round2(totalNiloCut),
  };
}

function toSafeReport(row: any): SafeDefectReport {
  const entries: SafeDefectEntry[] = (row.entries || []).map((e: any) => ({
    id: e.id,
    _id: e.id,
    machineId: e.machineId,
    machineNumber: e.machineNumber,
    pipeMeter: toNum(e.pipeMeter),
    akali: Number(e.akali || 0),
    dhakli: Number(e.dhakli || 0),
    cheera: toNum(e.cheera),
    bandpick: Number(e.bandpick || 0),
    satpick: Number(e.satpick || 0),
    niloCut: toNum(e.niloCut),
    remarks: e.remarks ?? null,
    sortOrder: Number(e.sortOrder || 0),
  }));

  return {
    id: row.id,
    _id: row.id,
    factoryId: row.factoryId,
    reportDate: row.reportDate.toISOString().slice(0, 10),
    inspectorName: row.inspectorName ?? null,
    entries,
    totals: calculateTotals(entries),
    createdBy: row.createdBy,
    createdByName: row.createdByName ?? null,
    updatedBy: row.updatedBy,
    updatedByName: row.updatedByName ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class FabricDefectService {
  private static resolveFactoryId(actor: IUser, explicitFactoryId?: string): string {
    if (actor.role === UserRole.SUPER_ADMIN) {
      if (explicitFactoryId && isValidId(explicitFactoryId)) return explicitFactoryId;
      if (actor.factoryId) return actor.factoryId;
      throw new ApiError(400, 'Super admin must specify factoryId context');
    }
    if (!actor.factoryId) {
      throw new ApiError(403, 'User is not assigned to any factory');
    }
    return actor.factoryId;
  }

  private static async resolveMachinesMap(
    factoryId: string,
    entries: DefectEntryInput[],
  ): Promise<Map<string, { id: string; machineNumber: string }>> {
    const machineIds = Array.from(new Set(entries.map((e) => e.machineId)));
    const machines = await prisma.machine.findMany({
      where: { id: { in: machineIds }, factoryId },
      select: { id: true, machineNumber: true },
    });

    const map = new Map(machines.map((m) => [m.id, m]));
    for (const mid of machineIds) {
      if (!map.has(mid)) {
        throw new ApiError(404, `Machine (${mid}) not found in your authorized factory`);
      }
    }
    return map;
  }

  static async listActiveMachinesForInspection(actor: IUser, explicitFactoryId?: string) {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    const machines = await prisma.machine.findMany({
      where: { factoryId, isActive: true },
      select: { id: true, machineNumber: true, name: true, status: true },
      orderBy: { normalizedMachineNumber: 'asc' },
    });
    return machines.map((m) => ({ ...m, _id: m.id }));
  }

  static async createReport(
    input: CreateDefectReportInput,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<SafeDefectReport> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    const reportDate = normalizeDateUtc(input.reportDate);
    const machineMap = await this.resolveMachinesMap(factoryId, input.entries);

    const created = await prisma.$transaction(async (tx) => {
      return tx.dailyFabricDefectReport.create({
        data: {
          factoryId,
          reportDate,
          inspectorName: input.inspectorName?.trim() || null,
          createdBy: actor.id,
          createdByName: actor.name,
          updatedBy: actor.id,
          updatedByName: actor.name,
          entries: {
            create: input.entries.map((e, index) => {
              const machine = machineMap.get(e.machineId)!;
              return {
                factoryId,
                machineId: machine.id,
                machineNumber: machine.machineNumber,
                pipeMeter: round2(e.pipeMeter),
                akali: e.akali ?? 0,
                dhakli: e.dhakli ?? 0,
                cheera: round2(e.cheera ?? 0),
                bandpick: e.bandpick ?? 0,
                satpick: e.satpick ?? 0,
                niloCut: round2(e.niloCut ?? 0),
                remarks: e.remarks?.trim() || null,
                sortOrder: index,
              };
            }),
          },
        },
        include: {
          entries: { orderBy: { sortOrder: 'asc' } },
        },
      });
    });

    await auditService.logEvent({
      actor,
      action: 'FABRIC_DEFECT_REPORT_CREATED',
      resourceType: 'FABRIC_DEFECT_REPORT',
      resourceId: created.id,
      factoryId,
      details: {
        reportDate: created.reportDate.toISOString().slice(0, 10),
        totalPipes: input.entries.length,
      },
    });

    return toSafeReport(created);
  }

  static async listReports(
    query: ListDefectReportsQuery,
    actor: IUser,
    explicitFactoryId?: string,
  ) {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.DailyFabricDefectReportWhereInput = { factoryId };

    if (query.reportDate) {
      const exact = normalizeDateUtc(query.reportDate);
      where.reportDate = exact;
    } else if (query.startDate || query.endDate) {
      where.reportDate = {
        ...(query.startDate ? { gte: normalizeDateUtc(query.startDate) } : {}),
        ...(query.endDate ? { lte: normalizeDateUtc(query.endDate) } : {}),
      };
    }

    if (query.inspectorName) {
      where.inspectorName = { contains: query.inspectorName, mode: 'insensitive' };
    }

    if (query.machineNumber) {
      where.entries = {
        some: {
          machineNumber: { contains: query.machineNumber, mode: 'insensitive' },
        },
      };
    }

    if (query.search) {
      const q = query.search;
      where.OR = [
        { inspectorName: { contains: q, mode: 'insensitive' } },
        { createdByName: { contains: q, mode: 'insensitive' } },
        { entries: { some: { machineNumber: { contains: q, mode: 'insensitive' } } } },
        { entries: { some: { remarks: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    const [totalItems, rows] = await Promise.all([
      prisma.dailyFabricDefectReport.count({ where }),
      prisma.dailyFabricDefectReport.findMany({
        where,
        include: {
          entries: { orderBy: { sortOrder: 'asc' } },
        },
        orderBy: [{ reportDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    return {
      reports: rows.map(toSafeReport),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  static async getReportById(
    id: string,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<SafeDefectReport> {
    if (!isValidId(id)) {
      throw new ApiError(404, 'Inspection report not found');
    }
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);

    const row = await prisma.dailyFabricDefectReport.findFirst({
      where: { id, factoryId },
      include: {
        entries: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!row) {
      throw new ApiError(404, 'Inspection report not found');
    }
    return toSafeReport(row);
  }

  static async updateReport(
    id: string,
    input: UpdateDefectReportInput,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<SafeDefectReport> {
    if (!isValidId(id)) {
      throw new ApiError(404, 'Inspection report not found');
    }
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);

    const existing = await prisma.dailyFabricDefectReport.findFirst({
      where: { id, factoryId },
    });
    if (!existing) {
      throw new ApiError(404, 'Inspection report not found');
    }

    const machineMap = await this.resolveMachinesMap(factoryId, input.entries);
    const reportDate = input.reportDate ? normalizeDateUtc(input.reportDate) : existing.reportDate;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.dailyFabricDefectEntry.deleteMany({
        where: { reportId: existing.id },
      });

      return tx.dailyFabricDefectReport.update({
        where: { id: existing.id },
        data: {
          reportDate,
          inspectorName:
            input.inspectorName !== undefined
              ? input.inspectorName?.trim() || null
              : existing.inspectorName,
          updatedBy: actor.id,
          updatedByName: actor.name,
          entries: {
            create: input.entries.map((e, index) => {
              const machine = machineMap.get(e.machineId)!;
              return {
                factoryId,
                machineId: machine.id,
                machineNumber: machine.machineNumber,
                pipeMeter: round2(e.pipeMeter),
                akali: e.akali ?? 0,
                dhakli: e.dhakli ?? 0,
                cheera: round2(e.cheera ?? 0),
                bandpick: e.bandpick ?? 0,
                satpick: e.satpick ?? 0,
                niloCut: round2(e.niloCut ?? 0),
                remarks: e.remarks?.trim() || null,
                sortOrder: index,
              };
            }),
          },
        },
        include: {
          entries: { orderBy: { sortOrder: 'asc' } },
        },
      });
    });

    await auditService.logEvent({
      actor,
      action: 'FABRIC_DEFECT_REPORT_UPDATED',
      resourceType: 'FABRIC_DEFECT_REPORT',
      resourceId: updated.id,
      factoryId,
      details: {
        reportDate: updated.reportDate.toISOString().slice(0, 10),
        totalPipes: input.entries.length,
      },
    });

    return toSafeReport(updated);
  }

  static async deleteReport(
    id: string,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<void> {
    if (!isValidId(id)) {
      throw new ApiError(404, 'Inspection report not found');
    }
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);

    const existing = await prisma.dailyFabricDefectReport.findFirst({
      where: { id, factoryId },
    });
    if (!existing) {
      throw new ApiError(404, 'Inspection report not found');
    }

    await prisma.dailyFabricDefectReport.delete({
      where: { id: existing.id },
    });

    await auditService.logEvent({
      actor,
      action: 'FABRIC_DEFECT_REPORT_DELETED',
      resourceType: 'FABRIC_DEFECT_REPORT',
      resourceId: existing.id,
      factoryId,
      details: {
        reportDate: existing.reportDate.toISOString().slice(0, 10),
      },
    });
  }
}
