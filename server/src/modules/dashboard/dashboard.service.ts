import { prisma } from '../../config/prisma';
import { LoomType, MachineStatus } from '../machine/machine.model';
import { ShiftType } from '../production/production.model';
import { IUser, UserRole } from '../user/user.model';
import { ApiError } from '../../utils/ApiError';
import { isValidId, toNum, toOptNum } from '../../utils/decimal';

export interface MachineOverviewItem {
  id: string;
  machineNumber: string;
  name: string;
  loomType: LoomType;
  status: MachineStatus;
  rpm: number;
  ppi: number;
  notes?: string;
  isActive: boolean;
  fabric: {
    id: string;
    name: string;
    code: string;
    ppi: number;
    panno: number;
    recommendedRpm?: number;
    wastagePercent?: number;
  } | null;
  yarn: {
    warpYarn: {
      id: string;
      name: string;
      denier: number;
      yarnType: string;
      rate?: number;
      rateUnit?: string;
    } | null;
    weftYarn: {
      id: string;
      name: string;
      denier: number;
      yarnType: string;
      rate?: number;
      rateUnit?: string;
    } | null;
  };
  beam: {
    id: string;
    beamNumber: string;
    pipeNumber?: string;
    originalLengthMeters: number;
    remainingLengthMeters: number;
    usedLengthMeters: number;
    ends?: number;
    widthInches?: number;
    status: string;
    isLowMeters: boolean;
  } | null;
  production: {
    todayMeters: number;
    currentShiftMeters: number;
    shift: ShiftType | null;
    efficiencyPercent: number | null;
    theoreticalMeters: number | null;
    machineStatusSnapshot?: string;
    productionDate?: string;
    hasRecordedData: boolean;
  };
}

export interface MachineOverviewResult {
  factory: {
    id: string;
    name: string;
    code: string;
  };
  summary: {
    totalMachines: number;
    running: number;
    stopped: number;
    maintenance: number;
    utilization: number;
    totalTodayProductionMeters: number;
    averageEfficiency: number | null;
    currentShift: ShiftType;
  };
  machines: MachineOverviewItem[];
  filters: {
    loomTypes: string[];
    fabrics: Array<{ id: string; name: string; code: string }>;
    yarns: Array<{ id: string; name: string; denier: number }>;
    beams: Array<{ id: string; beamNumber: string }>;
    rpms: number[];
    picks: number[];
  };
}

export class DashboardService {
  static async resolveFactory(actor: IUser, explicitFactoryId?: string) {
    let resolvedFactoryId: string | null = null;

    if (actor.role === UserRole.SUPER_ADMIN) {
      if (isValidId(explicitFactoryId)) {
        resolvedFactoryId = explicitFactoryId;
      } else if (actor.factoryId) {
        resolvedFactoryId = actor.factoryId;
      } else {
        const firstFactory = await prisma.factory.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
        });
        if (firstFactory) {
          resolvedFactoryId = firstFactory.id;
        } else {
          const anyFactory = await prisma.factory.findFirst({ orderBy: { createdAt: 'asc' } });
          if (anyFactory) resolvedFactoryId = anyFactory.id;
        }
      }
    } else {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      resolvedFactoryId = actor.factoryId;
    }

    if (!resolvedFactoryId) {
      throw new ApiError(404, 'No factory context found. Please ensure at least one factory is created.');
    }

    const factory = await prisma.factory.findUnique({ where: { id: resolvedFactoryId } });
    if (!factory) {
      throw new ApiError(404, 'Factory not found');
    }

    return factory;
  }

  static async getMachineOverview(
    actor: IUser,
    queryFactoryId?: string,
  ): Promise<MachineOverviewResult> {
    const factory = await this.resolveFactory(actor, queryFactoryId);
    const factoryId = factory.id;

    const machines = await prisma.machine.findMany({
      where: { factoryId, isActive: true },
      orderBy: { machineNumber: 'asc' },
      include: {
        fabric: {
          include: {
            warpYarn: true,
            weftYarn: true,
          },
        },
        loadedBeam: {
          include: {
            warpYarn: true,
          },
        },
      },
    });

    const machineIds = machines.map((m) => m.id);
    const reverseLoadedBeams =
      machineIds.length > 0
        ? await prisma.beam.findMany({
            where: {
              factoryId,
              loadedMachineId: { in: machineIds },
              isActive: true,
            },
            include: { warpYarn: true },
          })
        : [];

    const beamByMachineId = new Map(
      reverseLoadedBeams
        .filter((b) => b.loadedMachineId)
        .map((b) => [b.loadedMachineId!, b]),
    );

    const latestSheet = await prisma.productionSheet.findFirst({
      where: { factoryId },
      orderBy: [{ productionDate: 'desc' }, { shift: 'desc' }],
      include: { entries: true },
    });

    const productionByMachineId = new Map<string, (typeof latestSheet extends null ? never : NonNullable<typeof latestSheet>['entries'][number])>();
    let sheetShift: ShiftType = ShiftType.DAY;
    let sheetDateStr = '';

    if (latestSheet) {
      sheetShift = latestSheet.shift;
      sheetDateStr = latestSheet.productionDate.toISOString().split('T')[0] ?? '';
      for (const entry of latestSheet.entries) {
        productionByMachineId.set(entry.machineId, entry);
      }
    }

    const currentHour = new Date().getHours();
    const currentOperationalShift = currentHour >= 8 && currentHour < 20 ? ShiftType.DAY : ShiftType.NIGHT;

    let runningCount = 0;
    let stoppedCount = 0;
    let maintenanceCount = 0;
    let totalTodayMeters = 0;
    let efficiencySum = 0;
    let efficiencyCount = 0;

    const loomTypeSet = new Set<string>();
    const uniqueFabricsMap = new Map<string, { id: string; name: string; code: string }>();
    const uniqueYarnsMap = new Map<string, { id: string; name: string; denier: number }>();
    const uniqueBeamsMap = new Map<string, { id: string; beamNumber: string }>();
    const rpmSet = new Set<number>();
    const pickSet = new Set<number>();

    const overviewMachines: MachineOverviewItem[] = machines.map((machine) => {
      if (machine.status === MachineStatus.RUNNING) runningCount++;
      else if (machine.status === MachineStatus.MAINTENANCE) maintenanceCount++;
      else stoppedCount++;

      const resolvedLoomType = machine.loomType || LoomType.WATERJET;
      loomTypeSet.add(resolvedLoomType);

      const machinePpi = toNum(machine.ppi);
      if (machine.rpm > 0) rpmSet.add(machine.rpm);
      if (machinePpi > 0) pickSet.add(machinePpi);

      let fabricDetails: MachineOverviewItem['fabric'] = null;
      let warpYarnDetails: MachineOverviewItem['yarn']['warpYarn'] = null;
      let weftYarnDetails: MachineOverviewItem['yarn']['weftYarn'] = null;

      if (machine.fabric) {
        const f = machine.fabric;
        fabricDetails = {
          id: f.id,
          name: f.name,
          code: f.code,
          ppi: toNum(f.ppi),
          panno: toNum(f.panno),
          recommendedRpm: f.recommendedRpm ?? undefined,
          wastagePercent: toNum(f.wastagePercent),
        };
        uniqueFabricsMap.set(f.id, { id: f.id, name: f.name, code: f.code });

        if (f.warpYarn) {
          const w = f.warpYarn;
          warpYarnDetails = {
            id: w.id,
            name: w.name,
            denier: toNum(w.denier),
            yarnType: w.yarnType,
            rate: toNum(w.rate),
            rateUnit: w.rateUnit,
          };
          uniqueYarnsMap.set(w.id, { id: w.id, name: w.name, denier: toNum(w.denier) });
        }

        if (f.weftYarn) {
          const wf = f.weftYarn;
          weftYarnDetails = {
            id: wf.id,
            name: wf.name,
            denier: toNum(wf.denier),
            yarnType: wf.yarnType,
            rate: toNum(wf.rate),
            rateUnit: wf.rateUnit,
          };
          uniqueYarnsMap.set(wf.id, { id: wf.id, name: wf.name, denier: toNum(wf.denier) });
        }
      }

      let beamDetails: MachineOverviewItem['beam'] = null;
      const beamDoc = machine.loadedBeam || beamByMachineId.get(machine.id);

      if (beamDoc) {
        const original = toNum(beamDoc.originalLengthMeters);
        const remaining = toNum(beamDoc.remainingLengthMeters);
        const used = Math.max(0, original - remaining);
        const alertThreshold = toNum(beamDoc.alertAtMeters, 200);

        beamDetails = {
          id: beamDoc.id,
          beamNumber: beamDoc.beamNumber,
          pipeNumber: beamDoc.pipeNumber ?? undefined,
          originalLengthMeters: original,
          remainingLengthMeters: remaining,
          usedLengthMeters: used,
          ends: beamDoc.ends,
          widthInches: toOptNum(beamDoc.widthInches),
          status: beamDoc.status,
          isLowMeters: remaining <= alertThreshold,
        };
        uniqueBeamsMap.set(beamDoc.id, { id: beamDoc.id, beamNumber: beamDoc.beamNumber });

        if (!warpYarnDetails && beamDoc.warpYarn) {
          const bw = beamDoc.warpYarn;
          warpYarnDetails = {
            id: bw.id,
            name: bw.name,
            denier: toNum(bw.denier),
            yarnType: bw.yarnType,
            rate: toNum(bw.rate),
            rateUnit: bw.rateUnit,
          };
          uniqueYarnsMap.set(bw.id, { id: bw.id, name: bw.name, denier: toNum(bw.denier) });
        }
      }

      let prodDetails: MachineOverviewItem['production'] = {
        todayMeters: 0,
        currentShiftMeters: 0,
        shift: null,
        efficiencyPercent: null,
        theoreticalMeters: null,
        hasRecordedData: false,
      };

      const prodEntry = productionByMachineId.get(machine.id);
      if (prodEntry) {
        const actualMeters = toNum(prodEntry.actualProductionMeters);
        const eff = prodEntry.efficiencyPercent !== null ? toNum(prodEntry.efficiencyPercent) : null;

        totalTodayMeters += actualMeters;
        if (eff !== null && eff > 0) {
          efficiencySum += eff;
          efficiencyCount++;
        }

        prodDetails = {
          todayMeters: actualMeters,
          currentShiftMeters: actualMeters,
          shift: prodEntry.shift || sheetShift,
          efficiencyPercent: eff,
          theoreticalMeters: toOptNum(prodEntry.theoreticalProductionMeters) ?? null,
          machineStatusSnapshot: prodEntry.machineStatusSnapshot,
          productionDate: sheetDateStr,
          hasRecordedData: true,
        };
      }

      return {
        id: machine.id,
        machineNumber: machine.machineNumber,
        name: machine.name || `Loom ${machine.machineNumber}`,
        loomType: resolvedLoomType,
        status: machine.status || MachineStatus.STOPPED,
        rpm: machine.rpm || 0,
        ppi: machinePpi,
        notes: machine.notes ?? undefined,
        isActive: machine.isActive,
        fabric: fabricDetails,
        yarn: { warpYarn: warpYarnDetails, weftYarn: weftYarnDetails },
        beam: beamDetails,
        production: prodDetails,
      };
    });

    const totalMachines = overviewMachines.length;
    const utilization = totalMachines > 0 ? Math.round((runningCount / totalMachines) * 100) : 0;
    const averageEfficiency =
      efficiencyCount > 0 ? Math.round((efficiencySum / efficiencyCount) * 10) / 10 : null;

    return {
      factory: { id: factory.id, name: factory.name, code: factory.code },
      summary: {
        totalMachines,
        running: runningCount,
        stopped: stoppedCount,
        maintenance: maintenanceCount,
        utilization,
        totalTodayProductionMeters: Math.round(totalTodayMeters * 10) / 10,
        averageEfficiency,
        currentShift: currentOperationalShift,
      },
      machines: overviewMachines,
      filters: {
        loomTypes: Array.from(loomTypeSet),
        fabrics: Array.from(uniqueFabricsMap.values()),
        yarns: Array.from(uniqueYarnsMap.values()),
        beams: Array.from(uniqueBeamsMap.values()),
        rpms: Array.from(rpmSet).sort((a, b) => a - b),
        picks: Array.from(pickSet).sort((a, b) => a - b),
      },
    };
  }
}
