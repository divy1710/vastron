import { Prisma, MachineStatus, BeamStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { IUser, UserRole } from '../user/user.model';
import { telegramService } from '../notifications/telegram.service';
import {
  SafeProductionSheet,
  toSafeProductionSheet,
  ShiftType,
  ProductionSheetStatus,
  EfficiencyMode,
  ProductionMachineStatus,
} from './production.model';
import {
  SaveProductionSheetInput,
  QueryProductionSheetInput,
} from './production.validation';
import {
  normalizeProductionDate,
  getShiftTimings,
  calculateTheoreticalProduction,
  calculateEfficiency,
  computeSheetTotals,
} from './production.utils';
import { isValidId, toNum } from '../../utils/decimal';

export interface ProductionSheetPaginationResult {
  sheets: SafeProductionSheet[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}

export class ProductionService {
  public static resolveFactoryId(actor: IUser, explicitFactoryId?: string): string {
    if (actor.role === UserRole.SUPER_ADMIN) {
      if (explicitFactoryId) {
        if (!isValidId(explicitFactoryId)) {
          throw new ApiError(400, 'Invalid factoryId format');
        }
        return explicitFactoryId;
      }
      if (actor.factoryId) return actor.factoryId;
      throw new ApiError(400, 'Super admin must specify factoryId context for production sheet operations');
    }

    if (!actor.factoryId) {
      throw new ApiError(403, 'User is not assigned to a factory');
    }
    return actor.factoryId;
  }

  static async getByDateAndShift(
    actor: IUser,
    dateStr: string,
    shift: ShiftType,
    explicitFactoryId?: string,
  ): Promise<SafeProductionSheet | null> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    const prodDate = normalizeProductionDate(dateStr);

    const sheet = await prisma.productionSheet.findUnique({
      where: {
        factoryId_productionDate_shift: {
          factoryId,
          productionDate: prodDate,
          shift,
        },
      },
      include: { entries: true },
    });

    if (!sheet) return null;
    return toSafeProductionSheet(sheet);
  }

  static async getSheetById(
    id: string,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<SafeProductionSheet> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);

    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid production sheet ID format');
    }

    const sheet = await prisma.productionSheet.findFirst({
      where: { id, factoryId },
      include: { entries: true },
    });

    if (!sheet) {
      throw new ApiError(404, 'Production sheet not found');
    }

    return toSafeProductionSheet(sheet);
  }

  static async saveSheet(
    input: SaveProductionSheetInput,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<SafeProductionSheet> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    const prodDate = normalizeProductionDate(input.productionDate);

    const maxFutureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
    if (prodDate > maxFutureDate) {
      throw new ApiError(400, 'Cannot record production for future dates');
    }

    const timings = getShiftTimings(input.productionDate, input.shift);

    const machineIdSet = new Set(input.entries.map((e) => e.machineId));
    if (machineIdSet.size !== input.entries.length) {
      throw new ApiError(400, 'Duplicate machine entries for the same machine in the same shift are not permitted');
    }

    const machineIds = Array.from(machineIdSet);
    const [machines, factoryRecord, existing] = await Promise.all([
      prisma.machine.findMany({
        where: { id: { in: machineIds }, factoryId },
        include: { fabric: true, loadedBeam: true },
      }),
      prisma.factory.findUnique({
        where: { id: factoryId },
        select: { productionPreferences: true },
      }),
      prisma.productionSheet.findUnique({
        where: {
          factoryId_productionDate_shift: {
            factoryId,
            productionDate: prodDate,
            shift: input.shift,
          },
        },
        include: { entries: true },
      }),
    ]);

    if (machines.length !== machineIds.length) {
      throw new ApiError(404, 'One or more referenced machines do not exist or belong to another factory');
    }

    const useBeamInDailyProduction = Boolean(
      (factoryRecord?.productionPreferences as Record<string, unknown> | null)?.useBeamInDailyProduction,
    );
    const existingEntryByMachine = new Map(
      (existing?.entries ?? []).map((e) => [e.machineId, e]),
    );

    const shiftBeamsMap = await this.resolveShiftBeamsMap(
      factoryId,
      machines,
      timings.shiftStart,
      timings.shiftEnd,
    );

    const machineMap = new Map(machines.map((m) => [m.id, m]));

    const requestedFabricIds = Array.from(
      new Set(
        input.entries
          .map((e) => e.fabricId)
          .filter((id): id is string => Boolean(id && typeof id === 'string')),
      ),
    );

    const fabricMap = new Map<string, Awaited<ReturnType<typeof prisma.fabric.findMany>>[number]>();
    if (requestedFabricIds.length > 0) {
      const fabrics = await prisma.fabric.findMany({
        where: { id: { in: requestedFabricIds }, factoryId },
      });
      for (const f of fabrics) {
        fabricMap.set(f.id, f);
      }
      for (const fId of requestedFabricIds) {
        const f = fabricMap.get(fId);
        if (!f) {
          throw new ApiError(404, `Referenced Fabric ID ${fId} does not exist or belongs to another factory`);
        }
        if (!f.isActive) {
          throw new ApiError(400, `Selected fabric quality "${f.name}" is deactivated or unavailable`);
        }
      }
    }

    const machineStatusUpdates: Array<{ id: string; status: MachineStatus }> = [];
    const processedEntries: Array<{
      factoryId: string;
      machineId: string;
      machineNumberSnapshot: string;
      machineNameSnapshot: string | null;
      fabricId: string | null;
      fabricNameSnapshot: string;
      fabricCodeSnapshot: string | null;
      isQualityUnlocked: boolean;
      shift: ShiftType;
      productionDate: Date;
      actualProductionMeters: number;
      efficiencyMode: EfficiencyMode;
      efficiencyPercent: number | null;
      rpmSnapshot: number;
      ppiSnapshot: number;
      shiftDurationHours: number;
      theoreticalProductionMeters: number | null;
      machineStatusSnapshot: ProductionMachineStatus;
      beamId: string | null;
      beamDeductedMeters: number;
      notes: string | null;
    }> = [];

    for (const entryInput of input.entries) {
      const machine = machineMap.get(entryInput.machineId);
      if (!machine) {
        throw new ApiError(404, `Machine ID ${entryInput.machineId} not found`);
      }

      let machineStatusSnapshot: ProductionMachineStatus = ProductionMachineStatus.RUNNING;
      if (entryInput.machineStatus) {
        machineStatusSnapshot = entryInput.machineStatus;
        if (machine.status !== (entryInput.machineStatus as unknown as MachineStatus)) {
          machineStatusUpdates.push({
            id: machine.id,
            status: entryInput.machineStatus as unknown as MachineStatus,
          });
        }
      } else {
        if (machine.status === 'STOPPED') {
          machineStatusSnapshot = ProductionMachineStatus.STOPPED;
        } else if (machine.status === 'MAINTENANCE') {
          machineStatusSnapshot = ProductionMachineStatus.MAINTENANCE;
        }
      }

      let fabricId: string | null = null;
      let fabricNameSnapshot = 'NOT_ASSIGNED';
      let fabricCodeSnapshot: string | null = null;
      let isQualityUnlocked = Boolean(entryInput.isQualityUnlocked);
      let ppiSnapshot = toNum(machine.ppi);
      const shiftBeam = shiftBeamsMap.get(machine.id);

      if (entryInput.fabricId) {
        const customFabric = fabricMap.get(entryInput.fabricId);
        if (customFabric) {
          fabricId = customFabric.id;
          fabricNameSnapshot = customFabric.name;
          fabricCodeSnapshot = customFabric.code;
          const customPpi = toNum(customFabric.ppi);
          if (customPpi > 0) ppiSnapshot = customPpi;
        }
      } else if (shiftBeam && shiftBeam.fabricId) {
        fabricId = shiftBeam.fabricId;
        fabricNameSnapshot = shiftBeam.fabricName || 'NOT_ASSIGNED';
        fabricCodeSnapshot = shiftBeam.fabricCode || null;
        if (shiftBeam.ppi > 0) ppiSnapshot = shiftBeam.ppi;
        isQualityUnlocked = false;
      } else if (machine.fabric) {
        fabricId = machine.fabric.id;
        fabricNameSnapshot = machine.fabric.name;
        fabricCodeSnapshot = machine.fabric.code;
        const fabPpi = toNum(machine.fabric.ppi);
        if (fabPpi > 0) ppiSnapshot = fabPpi;
        isQualityUnlocked = false;
      }

      if (!isQualityUnlocked && shiftBeam && shiftBeam.ppi > 0) {
        ppiSnapshot = shiftBeam.ppi;
      }

      if (typeof entryInput.ppi === 'number' && entryInput.ppi > 0) {
        ppiSnapshot = Number(entryInput.ppi.toFixed(2));
      }

      const rpmSnapshot = machine.rpm;
      const shiftDurationHours = timings.durationHours;
      const theoreticalProductionMeters = calculateTheoreticalProduction(
        rpmSnapshot,
        ppiSnapshot,
        shiftDurationHours,
      );

      let efficiencyPercent: number | null = null;
      if (entryInput.efficiencyMode === EfficiencyMode.MANUAL) {
        if (
          entryInput.efficiencyPercent === undefined ||
          entryInput.efficiencyPercent === null ||
          typeof entryInput.efficiencyPercent !== 'number'
        ) {
          throw new ApiError(
            400,
            `Manual efficiency percentage is required for machine ${machine.machineNumber} in MANUAL mode`,
          );
        }
        efficiencyPercent = Number(entryInput.efficiencyPercent.toFixed(2));
      } else {
        if (theoreticalProductionMeters === null || theoreticalProductionMeters <= 0) {
          throw new ApiError(
            400,
            `Machine ${machine.machineNumber} has invalid RPM (${rpmSnapshot}) or PPI (${ppiSnapshot}) for automatic calculation. Correct machine configuration or switch to MANUAL mode.`,
          );
        }
        efficiencyPercent = calculateEfficiency(
          entryInput.actualProductionMeters,
          theoreticalProductionMeters,
        );
      }

      if (efficiencyPercent !== null && efficiencyPercent > 100) {
        throw new ApiError(
          400,
          `Efficiency cannot exceed 100% for machine ${machine.machineNumber} (${efficiencyPercent}%). It is not possible to cross 100%.`,
        );
      }

      const roundedMeters = Number(entryInput.actualProductionMeters.toFixed(2));
      if (machineStatusSnapshot === ProductionMachineStatus.STOPPED && roundedMeters > 0) {
        throw new ApiError(
          400,
          `Cannot enter production meters for machine ${machine.machineNumber} while its status is STOPPED.`,
        );
      }
      const oldEntry = existingEntryByMachine.get(machine.id);
      let beamId: string | null = oldEntry?.beamId ?? null;
      let beamDeductedMeters = oldEntry ? toNum(oldEntry.beamDeductedMeters) : 0;

      if (useBeamInDailyProduction) {
        const isUnchangedExisting =
          Boolean(oldEntry && oldEntry.beamId) &&
          Math.abs(roundedMeters - toNum(oldEntry!.actualProductionMeters)) < 0.01;
        const shiftBeam = shiftBeamsMap.get(machine.id);

        if (roundedMeters > 0) {
          if (isUnchangedExisting) {
            beamId = oldEntry!.beamId;
            beamDeductedMeters = toNum(oldEntry!.beamDeductedMeters);
          } else if (!shiftBeam) {
            throw new ApiError(
              400,
              `Cannot enter production for machine ${machine.machineNumber}: no beam was mounted for this date/shift.`,
            );
          } else {
            beamId = shiftBeam.beamId;
            beamDeductedMeters = roundedMeters;
          }
        } else {
          beamId = null;
          beamDeductedMeters = 0;
        }
      }

      processedEntries.push({
        factoryId,
        machineId: machine.id,
        machineNumberSnapshot: machine.machineNumber,
        machineNameSnapshot: machine.name,
        fabricId,
        fabricNameSnapshot,
        fabricCodeSnapshot,
        isQualityUnlocked,
        shift: input.shift,
        productionDate: prodDate,
        actualProductionMeters: roundedMeters,
        efficiencyMode: entryInput.efficiencyMode,
        efficiencyPercent,
        rpmSnapshot,
        ppiSnapshot,
        shiftDurationHours,
        theoreticalProductionMeters,
        machineStatusSnapshot,
        beamId,
        beamDeductedMeters,
        notes: entryInput.notes?.trim() || null,
      });
    }

    const totals = computeSheetTotals(processedEntries as unknown as Parameters<typeof computeSheetTotals>[0]);

    // Compute net beam length adjustments per beamId
    const beamDeltaMap = new Map<string, number>();
    if (existing) {
      for (const oldE of existing.entries) {
        const oldDed = toNum(oldE.beamDeductedMeters);
        if (oldE.beamId && oldDed > 0) {
          beamDeltaMap.set(oldE.beamId, (beamDeltaMap.get(oldE.beamId) ?? 0) - oldDed);
        }
      }
    }
    for (const newE of processedEntries) {
      if (newE.beamId && newE.beamDeductedMeters > 0) {
        beamDeltaMap.set(newE.beamId, (beamDeltaMap.get(newE.beamId) ?? 0) + newE.beamDeductedMeters);
      }
    }

    if (existing) {
      if (existing.status === ProductionSheetStatus.COMPLETED) {
        if (actor.role === UserRole.VIEWER || actor.role === UserRole.OPERATOR) {
          throw new ApiError(
            403,
            'This production sheet has been completed and locked. An administrator or manager must reopen it for edits.',
          );
        }
      }

      const updatedSheet = await prisma.$transaction(async (tx) => {
        for (const upd of machineStatusUpdates) {
          await tx.machine.update({
            where: { id: upd.id },
            data: { status: upd.status },
          });
        }

        for (const [bId, delta] of beamDeltaMap.entries()) {
          if (Math.abs(delta) > 0.0001) {
            const beam = await tx.beam.findUnique({
              where: { id: bId },
              select: { id: true, remainingLengthMeters: true },
            });
            if (beam) {
              const nextRemaining = Math.max(
                0,
                Number((toNum(beam.remainingLengthMeters) - delta).toFixed(4)),
              );
              await tx.beam.update({
                where: { id: bId },
                data: { remainingLengthMeters: nextRemaining },
              });
            }
          }
        }

        await tx.productionEntry.deleteMany({ where: { sheetId: existing.id } });

        return tx.productionSheet.update({
          where: { id: existing.id },
          data: {
            totalProductionMeters: totals.totalProductionMeters,
            runningMachineCount: totals.runningMachineCount,
            stoppedMachineCount: totals.stoppedMachineCount,
            maintenanceMachineCount: totals.maintenanceMachineCount,
            averageEfficiency: totals.averageEfficiency,
            ...(input.notes !== undefined && { notes: input.notes.trim() || null }),
            updatedBy: actor.id,
            ...(input.status === ProductionSheetStatus.COMPLETED && {
              status: ProductionSheetStatus.COMPLETED,
              completedAt: new Date(),
              completedBy: actor.id,
            }),
            ...(input.status === ProductionSheetStatus.DRAFT && {
              status: ProductionSheetStatus.DRAFT,
            }),
            entries: { create: processedEntries },
          },
          include: { entries: true },
        });
      });

      if (beamDeltaMap.size > 0) {
        void telegramService.evaluateAndNotifyBeams(Array.from(beamDeltaMap.keys()));
      }

      return toSafeProductionSheet(updatedSheet);
    }

    const newSheet = await prisma.$transaction(async (tx) => {
      for (const upd of machineStatusUpdates) {
        await tx.machine.update({
          where: { id: upd.id },
          data: { status: upd.status },
        });
      }

      for (const [bId, delta] of beamDeltaMap.entries()) {
        if (Math.abs(delta) > 0.0001) {
          const beam = await tx.beam.findUnique({
            where: { id: bId },
            select: { id: true, remainingLengthMeters: true },
          });
          if (beam) {
            const nextRemaining = Math.max(
              0,
              Number((toNum(beam.remainingLengthMeters) - delta).toFixed(4)),
            );
            await tx.beam.update({
              where: { id: bId },
              data: { remainingLengthMeters: nextRemaining },
            });
          }
        }
      }

      return tx.productionSheet.create({
        data: {
          factoryId,
          productionDate: prodDate,
          shift: input.shift,
          shiftStart: timings.shiftStart,
          shiftEnd: timings.shiftEnd,
          shiftDurationHours: timings.durationHours,
          totalProductionMeters: totals.totalProductionMeters,
          runningMachineCount: totals.runningMachineCount,
          stoppedMachineCount: totals.stoppedMachineCount,
          maintenanceMachineCount: totals.maintenanceMachineCount,
          averageEfficiency: totals.averageEfficiency,
          notes: input.notes?.trim() || null,
          status: input.status || ProductionSheetStatus.DRAFT,
          createdBy: actor.id,
          updatedBy: actor.id,
          completedAt: input.status === ProductionSheetStatus.COMPLETED ? new Date() : null,
          completedBy: input.status === ProductionSheetStatus.COMPLETED ? actor.id : null,
          entries: { create: processedEntries },
        },
        include: { entries: true },
      });
    });

    if (beamDeltaMap.size > 0) {
      void telegramService.evaluateAndNotifyBeams(Array.from(beamDeltaMap.keys()));
    }

    return toSafeProductionSheet(newSheet);
  }

  static async completeSheet(
    id: string,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<SafeProductionSheet> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid production sheet ID format');
    }

    const existing = await prisma.productionSheet.findFirst({ where: { id, factoryId } });
    if (!existing) throw new ApiError(404, 'Production sheet not found');

    const sheet = await prisma.productionSheet.update({
      where: { id: existing.id },
      data: {
        status: ProductionSheetStatus.COMPLETED,
        completedAt: new Date(),
        completedBy: actor.id,
        updatedBy: actor.id,
      },
      include: { entries: true },
    });

    return toSafeProductionSheet(sheet);
  }

  static async reopenSheet(
    id: string,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<SafeProductionSheet> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid production sheet ID format');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN &&
      actor.role !== UserRole.MANAGER
    ) {
      throw new ApiError(403, 'Only administrators and managers are authorized to reopen a completed production sheet');
    }

    const existing = await prisma.productionSheet.findFirst({ where: { id, factoryId } });
    if (!existing) throw new ApiError(404, 'Production sheet not found');

    const sheet = await prisma.productionSheet.update({
      where: { id: existing.id },
      data: {
        status: ProductionSheetStatus.DRAFT,
        completedAt: null,
        completedBy: null,
        updatedBy: actor.id,
      },
      include: { entries: true },
    });

    return toSafeProductionSheet(sheet);
  }

  static async listSheets(
    query: QueryProductionSheetInput,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<ProductionSheetPaginationResult> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId || query.factoryId);
    const where: Prisma.ProductionSheetWhereInput = { factoryId };

    if (query.date) {
      where.productionDate = normalizeProductionDate(query.date);
    } else if (query.startDate || query.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.startDate) dateFilter.gte = normalizeProductionDate(query.startDate);
      if (query.endDate) dateFilter.lte = normalizeProductionDate(query.endDate);
      where.productionDate = dateFilter;
    }

    if (query.shift) where.shift = query.shift;
    if (query.status) where.status = query.status;

    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const sortDirection: Prisma.SortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const sortBy = query.sortBy || 'productionDate';

    const [sheets, totalItems] = await Promise.all([
      prisma.productionSheet.findMany({
        where,
        orderBy: [{ [sortBy]: sortDirection }, { id: 'desc' }],
        skip,
        take: limit,
        include: { entries: true },
      }),
      prisma.productionSheet.count({ where }),
    ]);

    const totalPages = Math.ceil(totalItems / limit) || 1;

    return {
      sheets: sheets.map((s) => toSafeProductionSheet(s)),
      pagination: { page, limit, totalItems, totalPages },
    };
  }

  static async deleteSheet(
    id: string,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<void> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Production Sheet ID format');
    }

    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    const sheet = await prisma.productionSheet.findFirst({
      where: { id, factoryId },
      include: { entries: true },
    });
    if (!sheet) {
      throw new ApiError(404, 'Production sheet not found');
    }

    if (sheet.status === ProductionSheetStatus.COMPLETED) {
      if (actor.role === UserRole.VIEWER || actor.role === UserRole.OPERATOR) {
        throw new ApiError(
          403,
          'Completed production sheet is locked. Only an administrator or manager can reset it.',
        );
      }
    }

    const restoreMap = new Map<string, number>();
    for (const entry of sheet.entries) {
      const deducted = toNum(entry.beamDeductedMeters);
      if (entry.beamId && deducted > 0) {
        restoreMap.set(entry.beamId, (restoreMap.get(entry.beamId) ?? 0) + deducted);
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const [bId, restoreAmt] of restoreMap.entries()) {
        const beam = await tx.beam.findUnique({
          where: { id: bId },
          select: { id: true, remainingLengthMeters: true, alertAtMeters: true },
        });
        if (beam) {
          const nextRemaining = Number((toNum(beam.remainingLengthMeters) + restoreAmt).toFixed(4));
          const alertAt = toNum(beam.alertAtMeters, 500);
          await tx.beam.update({
            where: { id: bId },
            data: {
              remainingLengthMeters: nextRemaining,
              ...(nextRemaining > alertAt
                ? { lowMeterNotifiedAt: null, lowMeterNotifiedRemaining: null }
                : {}),
            },
          });
        }
      }

      await tx.productionSheet.delete({ where: { id: sheet.id } });
    });
  }

  private static async resolveShiftBeamsMap(
    factoryId: string,
    machines: Array<{
      id: string;
      machineNumber: string;
      loadedBeamId: string | null;
      loadedBeam: {
        id: string;
        beamNumber: string;
        remainingLengthMeters: Prisma.Decimal;
        status: BeamStatus;
        loadedAt: Date | null;
        fabricId: string;
        ppi: Prisma.Decimal | null;
        fabric?: { id: string; name: string; code: string; ppi: Prisma.Decimal } | null;
      } | null;
    }>,
    shiftStart: Date,
    shiftEnd: Date,
  ) {
    const machineIds = machines.map((m) => m.id);
    const machineNumbers = machines.map((m) => m.machineNumber);

    const histories = await prisma.beamLoadingHistory.findMany({
      where: {
        factoryId,
        loadedAt: { lte: shiftEnd },
        AND: [
          {
            OR: [
              { machineId: { in: machineIds } },
              { machineNumber: { in: machineNumbers } },
            ],
          },
          {
            OR: [
              { unloadedAt: null },
              { unloadedAt: { gt: shiftStart } },
            ],
          },
        ],
      },
      orderBy: { loadedAt: 'desc' },
      include: {
        beam: {
          include: {
            fabric: { select: { id: true, name: true, code: true, ppi: true } },
          },
        },
      },
    });

    const machineByNumber = new Map(machines.map((m) => [m.machineNumber, m]));
    const result = new Map<
      string,
      {
        beamId: string;
        beamNumber: string;
        remainingLengthMeters: number;
        status: BeamStatus;
        loadedAt: Date;
        fabricId: string;
        fabricName: string;
        fabricCode: string;
        ppi: number;
      }
    >();

    for (const h of histories) {
      const targetMachineId = h.machineId || (h.machineNumber ? machineByNumber.get(h.machineNumber)?.id : undefined);
      if (!targetMachineId || result.has(targetMachineId) || !h.beam) continue;
      result.set(targetMachineId, {
        beamId: h.beam.id,
        beamNumber: h.beam.beamNumber,
        remainingLengthMeters: toNum(h.beam.remainingLengthMeters),
        status: h.beam.status,
        loadedAt: h.loadedAt,
        fabricId: h.beam.fabricId,
        fabricName: h.beam.fabric?.name || '',
        fabricCode: h.beam.fabric?.code || '',
        ppi:
          h.beam.ppi && toNum(h.beam.ppi) > 0
            ? toNum(h.beam.ppi)
            : h.beam.fabric
              ? toNum(h.beam.fabric.ppi)
              : 0,
      });
    }

    // Fallback for machines with a loadedBeam that has no BeamLoadingHistory entry
    for (const m of machines) {
      if (result.has(m.id)) continue;
      if (
        m.loadedBeam &&
        m.loadedBeam.status === BeamStatus.LOADED &&
        (!m.loadedBeam.loadedAt || m.loadedBeam.loadedAt <= shiftEnd)
      ) {
        result.set(m.id, {
          beamId: m.loadedBeam.id,
          beamNumber: m.loadedBeam.beamNumber,
          remainingLengthMeters: toNum(m.loadedBeam.remainingLengthMeters),
          status: m.loadedBeam.status,
          loadedAt: m.loadedBeam.loadedAt || new Date(0),
          fabricId: m.loadedBeam.fabricId,
          fabricName: m.loadedBeam.fabric?.name || '',
          fabricCode: m.loadedBeam.fabric?.code || '',
          ppi:
            m.loadedBeam.ppi && toNum(m.loadedBeam.ppi) > 0
              ? toNum(m.loadedBeam.ppi)
              : m.loadedBeam.fabric
                ? toNum(m.loadedBeam.fabric.ppi)
                : 0,
        });
      }
    }

    return result;
  }

  static async getShiftBeams(
    actor: IUser,
    dateStr: string,
    shift: ShiftType,
    explicitFactoryId?: string,
  ) {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    const timings = getShiftTimings(dateStr, shift);
    const machines = await prisma.machine.findMany({
      where: { factoryId, isActive: true },
      include: {
        loadedBeam: {
          include: {
            fabric: { select: { id: true, name: true, code: true, ppi: true } },
          },
        },
      },
    });

    const shiftBeamsMap = await this.resolveShiftBeamsMap(
      factoryId,
      machines,
      timings.shiftStart,
      timings.shiftEnd,
    );

    const out: Record<
      string,
      {
        beamId: string;
        beamNumber: string;
        remainingLengthMeters: number;
        status: BeamStatus;
        loadedAt: string;
        fabricId: string;
        fabricName: string;
        fabricCode: string;
        ppi: number;
      }
    > = {};

    for (const [mId, info] of shiftBeamsMap.entries()) {
      out[mId] = {
        ...info,
        loadedAt: info.loadedAt.toISOString(),
      };
    }

    return out;
  }
}
