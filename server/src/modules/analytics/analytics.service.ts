import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { IUser, UserRole } from '../user/user.model';
import { ShiftType } from '../production/production.model';
import { normalizeProductionDate } from '../production/production.utils';
import { isValidId, toNum } from '../../utils/decimal';
import {
  BaseAnalyticsQuery,
  MachineAnalyticsQuery,
  MachinePerformanceQuery,
  EfficiencyRankingQuery,
  MachineEfficiencyDetailsQuery,
  AnalyticsShiftFilter,
} from './analytics.validation';

export interface SmartInsight {
  id: string;
  type: 'TREND_UP' | 'TREND_DOWN' | 'SHIFT_COMPARE' | 'TOP_FABRIC' | 'TOP_MACHINE' | 'ANOMALY' | 'INFO';
  title: string;
  description: string;
  metric?: string;
}

export class AnalyticsService {
  public static resolveFactoryId(actor: IUser, explicitFactoryId?: string): string {
    if (actor.role === UserRole.SUPER_ADMIN) {
      if (explicitFactoryId) {
        if (!isValidId(explicitFactoryId)) {
          throw new ApiError(400, 'Invalid factoryId format');
        }
        return explicitFactoryId;
      }
      if (actor.factoryId) return actor.factoryId;
      throw new ApiError(400, 'Super admin must specify factoryId context for analytics');
    }

    if (!actor.factoryId) {
      throw new ApiError(403, 'User is not assigned to a factory');
    }
    return actor.factoryId;
  }

  // ─── 1. Production Analysis Summary ─────────────────────────────────────────
  static async getProductionSummary(actor: IUser, query: BaseAnalyticsQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const periodSheets = await prisma.productionSheet.findMany({
      where: {
        factoryId,
        productionDate: { gte: startDate, lte: endDate },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      include: { entries: true },
    });

    let periodProduction = 0;
    const dateMap = new Map<string, number>();
    const shiftMetersMap = { DAY: 0, NIGHT: 0 };
    const machineMetersMap = new Map<string, { machineNumber: string; meters: number; fabricName: string }>();
    const fabricMetersMap = new Map<string, number>();

    for (const sheet of periodSheets) {
      const sheetMeters = toNum(sheet.totalProductionMeters);
      periodProduction += sheetMeters;
      const dStr = sheet.productionDate.toISOString().split('T')[0] ?? '';
      dateMap.set(dStr, (dateMap.get(dStr) || 0) + sheetMeters);

      if (sheet.shift === ShiftType.DAY) shiftMetersMap.DAY += sheetMeters;
      else if (sheet.shift === ShiftType.NIGHT) shiftMetersMap.NIGHT += sheetMeters;

      for (const entry of sheet.entries) {
        const entryMeters = toNum(entry.actualProductionMeters);
        const mKey = entry.machineNumberSnapshot;
        const currentM = machineMetersMap.get(mKey) || {
          machineNumber: mKey,
          meters: 0,
          fabricName: entry.fabricNameSnapshot || '',
        };
        currentM.meters += entryMeters;
        machineMetersMap.set(mKey, currentM);

        const fName = entry.fabricNameSnapshot || 'Unassigned';
        fabricMetersMap.set(fName, (fabricMetersMap.get(fName) || 0) + entryMeters);
      }
    }

    const durationMs = endDate.getTime() - startDate.getTime();
    const prevEndDate = new Date(startDate.getTime() - 24 * 60 * 60 * 1000);
    const prevStartDate = new Date(prevEndDate.getTime() - durationMs);

    const now = new Date();
    const dayOfWeek = now.getUTCDay() || 7;
    const weekStartDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - dayOfWeek + 1));
    const monthStartDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [prevAgg, weekAgg, monthAgg] = await Promise.all([
      prisma.productionSheet.aggregate({
        where: {
          factoryId,
          productionDate: { gte: prevStartDate, lte: prevEndDate },
          ...(shiftFilter && { shift: shiftFilter }),
        },
        _sum: { totalProductionMeters: true },
      }),
      prisma.productionSheet.aggregate({
        where: {
          factoryId,
          productionDate: { gte: weekStartDate },
          ...(shiftFilter && { shift: shiftFilter }),
        },
        _sum: { totalProductionMeters: true },
      }),
      prisma.productionSheet.aggregate({
        where: {
          factoryId,
          productionDate: { gte: monthStartDate },
          ...(shiftFilter && { shift: shiftFilter }),
        },
        _sum: { totalProductionMeters: true },
      }),
    ]);

    const previousPeriodProduction = toNum(prevAgg._sum.totalProductionMeters);
    const weekProduction = toNum(weekAgg._sum.totalProductionMeters);
    const monthProduction = toNum(monthAgg._sum.totalProductionMeters);

    const percentageChange =
      previousPeriodProduction > 0
        ? Number((((periodProduction - previousPeriodProduction) / previousPeriodProduction) * 100).toFixed(1))
        : null;

    let bestDay: { date: string; meters: number } | null = null;
    let lowestDay: { date: string; meters: number } | null = null;

    for (const [dStr, meters] of dateMap.entries()) {
      const roundedMeters = Number(meters.toFixed(1));
      if (!bestDay || roundedMeters > bestDay.meters) bestDay = { date: dStr, meters: roundedMeters };
      if (!lowestDay || roundedMeters < lowestDay.meters) lowestDay = { date: dStr, meters: roundedMeters };
    }

    let bestMachine: { machineNumber: string; fabricName: string; meters: number } | null = null;
    for (const m of machineMetersMap.values()) {
      const rounded = Number(m.meters.toFixed(1));
      if (!bestMachine || rounded > bestMachine.meters) {
        bestMachine = { machineNumber: m.machineNumber, fabricName: m.fabricName, meters: rounded };
      }
    }

    const distinctDaysCount = dateMap.size;
    const avgDailyProduction =
      distinctDaysCount > 0 ? Number((periodProduction / distinctDaysCount).toFixed(1)) : 0;

    const insights: SmartInsight[] = [];
    if (distinctDaysCount > 0) {
      if (percentageChange !== null) {
        if (percentageChange > 0) {
          insights.push({
            id: 'ins-trend-up',
            type: 'TREND_UP',
            title: `Production Increased by ${percentageChange}%`,
            description: `Output rose to ${periodProduction.toLocaleString('en-IN')} m compared with ${previousPeriodProduction.toLocaleString('en-IN')} m in the previous equivalent period.`,
            metric: `+${percentageChange}%`,
          });
        } else if (percentageChange < 0) {
          insights.push({
            id: 'ins-trend-down',
            type: 'TREND_DOWN',
            title: `Production Decreased by ${Math.abs(percentageChange)}%`,
            description: `Output dropped by ${Math.abs(percentageChange)}% compared with the previous equivalent period (${previousPeriodProduction.toLocaleString('en-IN')} m).`,
            metric: `${percentageChange}%`,
          });
        }
      }

      const totalShift = shiftMetersMap.DAY + shiftMetersMap.NIGHT;
      if (totalShift > 0 && query.shift === AnalyticsShiftFilter.ALL) {
        const dayPct = Math.round((shiftMetersMap.DAY / totalShift) * 100);
        const nightPct = 100 - dayPct;
        insights.push({
          id: 'ins-shift-split',
          type: 'SHIFT_COMPARE',
          title: `Shift Production Share: Day ${dayPct}% vs Night ${nightPct}%`,
          description: `Day shift contributed ${shiftMetersMap.DAY.toLocaleString('en-IN')} m (${dayPct}%) while Night shift contributed ${shiftMetersMap.NIGHT.toLocaleString('en-IN')} m (${nightPct}%).`,
        });
      }

      if (fabricMetersMap.size > 0 && periodProduction > 0) {
        let topFab = '';
        let topFabMeters = 0;
        for (const [f, m] of fabricMetersMap.entries()) {
          if (m > topFabMeters) {
            topFabMeters = m;
            topFab = f;
          }
        }
        const fabShare = Number(((topFabMeters / periodProduction) * 100).toFixed(1));
        if (fabShare >= 20) {
          insights.push({
            id: 'ins-top-fabric',
            type: 'TOP_FABRIC',
            title: `${topFab} Dominates with ${fabShare}% of Total Volume`,
            description: `Quality "${topFab}" accounted for ${topFabMeters.toLocaleString('en-IN')} m across all recorded shifts in this period.`,
            metric: `${fabShare}%`,
          });
        }
      }

      if (bestMachine && periodProduction > 0) {
        const mShare = Number(((bestMachine.meters / periodProduction) * 100).toFixed(1));
        insights.push({
          id: 'ins-top-machine',
          type: 'TOP_MACHINE',
          title: `Top Performer: Loom ${bestMachine.machineNumber}`,
          description: `Machine ${bestMachine.machineNumber} produced ${bestMachine.meters.toLocaleString('en-IN')} m (${mShare}% of total output) running quality ${bestMachine.fabricName}.`,
        });
      }
    }

    return {
      periodProduction: Number(periodProduction.toFixed(1)),
      previousPeriodProduction: Number(previousPeriodProduction.toFixed(1)),
      percentageChange,
      weekProduction: Number(weekProduction.toFixed(1)),
      monthProduction: Number(monthProduction.toFixed(1)),
      avgDailyProduction,
      distinctDaysCount,
      totalSheets: periodSheets.length,
      bestDay,
      lowestDay,
      bestMachine,
      insights,
      comparisonPeriod: {
        startDate: prevStartDate.toISOString().split('T')[0],
        endDate: prevEndDate.toISOString().split('T')[0],
      },
    };
  }

  // ─── 2. Production Trend Graph ──────────────────────────────────────────────
  static async getProductionTrend(actor: IUser, query: BaseAnalyticsQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const sheets = await prisma.productionSheet.findMany({
      where: {
        factoryId,
        productionDate: { gte: startDate, lte: endDate },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      orderBy: [{ productionDate: 'asc' }, { shift: 'asc' }],
    });

    const dailyMap = new Map<
      string,
      {
        date: string;
        dayMeters: number;
        nightMeters: number;
        totalMeters: number;
        runningMachines: number;
        efficiencies: number[];
      }
    >();

    for (const s of sheets) {
      const dStr = s.productionDate.toISOString().split('T')[0] ?? '';
      const current = dailyMap.get(dStr) || {
        date: dStr,
        dayMeters: 0,
        nightMeters: 0,
        totalMeters: 0,
        runningMachines: 0,
        efficiencies: [],
      };

      const meters = toNum(s.totalProductionMeters);
      if (s.shift === ShiftType.DAY) current.dayMeters += meters;
      else current.nightMeters += meters;
      current.totalMeters += meters;
      current.runningMachines = Math.max(current.runningMachines, s.runningMachineCount || 0);

      if (s.averageEfficiency !== null) {
        current.efficiencies.push(toNum(s.averageEfficiency));
      }
      dailyMap.set(dStr, current);
    }

    return Array.from(dailyMap.values()).map((item) => ({
      date: item.date,
      dayMeters: Number(item.dayMeters.toFixed(1)),
      nightMeters: Number(item.nightMeters.toFixed(1)),
      totalMeters: Number(item.totalMeters.toFixed(1)),
      runningMachines: item.runningMachines,
      averageEfficiency:
        item.efficiencies.length > 0
          ? Number((item.efficiencies.reduce((a, b) => a + b, 0) / item.efficiencies.length).toFixed(2))
          : null,
    }));
  }

  // ─── 3. Machine Analytics ───────────────────────────────────────────────────
  static async getMachineAnalytics(actor: IUser, query: MachineAnalyticsQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);
    const machineId = query.machineId;

    const machine = await prisma.machine.findFirst({
      where: { id: machineId, factoryId },
      include: { fabric: { select: { name: true, code: true } } },
    });
    if (!machine) {
      throw new ApiError(404, 'Machine not found in this factory');
    }

    const currentConfig = {
      machineNumber: machine.machineNumber,
      name: machine.name,
      status: machine.status,
      rpm: machine.rpm,
      ppi: toNum(machine.ppi),
      fabricName: machine.fabric?.name || 'Unassigned',
      fabricCode: machine.fabric?.code || '',
    };

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const entries = await prisma.productionEntry.findMany({
      where: {
        factoryId,
        machineId,
        productionDate: { gte: startDate, lte: endDate },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      orderBy: [{ productionDate: 'asc' }, { shift: 'asc' }],
    });

    let totalProductionMeters = 0;
    let dayMetersTotal = 0;
    let dayCount = 0;
    let nightMetersTotal = 0;
    let nightCount = 0;

    const dailyCombinedMap = new Map<
      string,
      {
        date: string;
        dayMeters: number;
        nightMeters: number;
        totalMeters: number;
        fabricName: string;
        efficiencyPercent: number | null;
        rpm: number;
        ppi: number;
      }
    >();

    for (const entry of entries) {
      const dStr = entry.productionDate.toISOString().split('T')[0] ?? '';
      const m = toNum(entry.actualProductionMeters);
      totalProductionMeters += m;

      if (entry.shift === ShiftType.DAY) {
        dayMetersTotal += m;
        dayCount++;
      } else {
        nightMetersTotal += m;
        nightCount++;
      }

      const curDay = dailyCombinedMap.get(dStr) || {
        date: dStr,
        dayMeters: 0,
        nightMeters: 0,
        totalMeters: 0,
        fabricName: entry.fabricNameSnapshot || '',
        efficiencyPercent: entry.efficiencyPercent !== null ? toNum(entry.efficiencyPercent) : null,
        rpm: entry.rpmSnapshot || machine.rpm,
        ppi: toNum(entry.ppiSnapshot) || toNum(machine.ppi),
      };

      if (entry.shift === ShiftType.DAY) curDay.dayMeters += m;
      else curDay.nightMeters += m;
      curDay.totalMeters += m;
      dailyCombinedMap.set(dStr, curDay);
    }

    const distinctDaysCount = dailyCombinedMap.size;
    const avgDailyProduction =
      distinctDaysCount > 0 ? Number((totalProductionMeters / distinctDaysCount).toFixed(1)) : 0;
    const avgDayShiftProduction = dayCount > 0 ? Number((dayMetersTotal / dayCount).toFixed(1)) : 0;
    const avgNightShiftProduction = nightCount > 0 ? Number((nightMetersTotal / nightCount).toFixed(1)) : 0;
    const avgCombinedDailyProduction =
      distinctDaysCount > 0
        ? Number(
            (
              Array.from(dailyCombinedMap.values()).reduce((sum, d) => sum + d.totalMeters, 0) /
              distinctDaysCount
            ).toFixed(1),
          )
        : 0;

    let bestDay: { date: string; meters: number } | null = null;
    let lowestDay: { date: string; meters: number } | null = null;
    for (const d of dailyCombinedMap.values()) {
      const rounded = Number(d.totalMeters.toFixed(1));
      if (!bestDay || rounded > bestDay.meters) bestDay = { date: d.date, meters: rounded };
      if (!lowestDay || rounded < lowestDay.meters) lowestDay = { date: d.date, meters: rounded };
    }

    const trend = Array.from(dailyCombinedMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    return {
      currentConfig,
      totalProductionMeters: Number(totalProductionMeters.toFixed(1)),
      recordCount: dayCount + nightCount,
      distinctDaysCount,
      avgDailyProduction,
      avgDayShiftProduction,
      avgNightShiftProduction,
      avgCombinedDailyProduction,
      bestDay,
      lowestDay,
      trend,
    };
  }

  // ─── 4. Fabric Quality Analytics ────────────────────────────────────────────
  static async getFabricQualityAnalytics(actor: IUser, query: BaseAnalyticsQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const grouped = await prisma.productionEntry.groupBy({
      by: ['fabricNameSnapshot'],
      where: {
        factoryId,
        productionDate: { gte: startDate, lte: endDate },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      _sum: { actualProductionMeters: true },
      _count: { _all: true },
      _min: { fabricCodeSnapshot: true },
      orderBy: { _sum: { actualProductionMeters: 'desc' } },
    });

    const grandTotal = grouped.reduce((sum, r) => sum + toNum(r._sum.actualProductionMeters), 0);

    const fabrics = grouped.map((r) => {
      const meters = Number(toNum(r._sum.actualProductionMeters).toFixed(1));
      const percentageShare = grandTotal > 0 ? Number(((meters / grandTotal) * 100).toFixed(1)) : 0;
      const entriesCount = r._count._all;
      const avgPerEntry = entriesCount > 0 ? Number((meters / entriesCount).toFixed(1)) : 0;

      return {
        fabricName: r.fabricNameSnapshot || 'Unassigned',
        fabricCode: r._min.fabricCodeSnapshot || '',
        totalProductionMeters: meters,
        percentageShare,
        entriesCount,
        avgProductionPerEntry: avgPerEntry,
      };
    });

    return {
      grandTotalProduction: Number(grandTotal.toFixed(1)),
      fabricsCount: fabrics.length,
      topFabric: fabrics.length > 0 ? fabrics[0] : null,
      fabrics,
    };
  }

  // ─── 5. Machine Performance Analytics ───────────────────────────────────────
  static async getMachinePerformance(actor: IUser, query: MachinePerformanceQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);

    const totalActiveCount = await prisma.machine.count({ where: { factoryId, isActive: true } });

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const grouped = await prisma.productionEntry.groupBy({
      by: ['machineId'],
      where: {
        factoryId,
        productionDate: { gte: startDate, lte: endDate },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      _sum: { actualProductionMeters: true },
      _count: { _all: true },
      _min: { machineNumberSnapshot: true, fabricNameSnapshot: true },
      orderBy: { _sum: { actualProductionMeters: 'desc' } },
    });

    const recordedMachineIds = new Set(grouped.map((r) => r.machineId));
    const unrecordedMachinesCount = Math.max(0, totalActiveCount - recordedMachineIds.size);

    const formattedList = grouped.map((r) => {
      const total = Number(toNum(r._sum.actualProductionMeters).toFixed(1));
      const entriesCount = r._count._all;
      const avgPerShift = entriesCount > 0 ? Number((total / entriesCount).toFixed(1)) : 0;
      return {
        machineId: r.machineId,
        machineNumber: r._min.machineNumberSnapshot || '',
        fabricName: r._min.fabricNameSnapshot || 'Unassigned',
        totalProductionMeters: total,
        entriesCount,
        avgProductionPerShift: avgPerShift,
      };
    });

    const top5 = formattedList.slice(0, 5).map((m, idx) => ({ rank: idx + 1, ...m }));
    const reversed = [...formattedList].reverse();
    const bottom5 = reversed.slice(0, 5).map((m, idx) => ({ rank: formattedList.length - idx, ...m }));

    const thresholdVal = query.threshold;
    const belowThreshold = formattedList
      .filter((m) =>
        query.thresholdType === 'TOTAL'
          ? m.totalProductionMeters < thresholdVal
          : m.avgProductionPerShift < thresholdVal,
      )
      .map((m) => ({
        ...m,
        deficitMeters: Number(
          (
            thresholdVal -
            (query.thresholdType === 'TOTAL' ? m.totalProductionMeters : m.avgProductionPerShift)
          ).toFixed(1),
        ),
      }));

    return {
      top5,
      bottom5,
      totalActiveMachines: totalActiveCount,
      recordedMachinesCount: recordedMachineIds.size,
      unrecordedMachinesCount,
      threshold: thresholdVal,
      thresholdType: query.thresholdType,
      belowThreshold,
      comparison: formattedList,
    };
  }

  // ─── 6. Efficiency Summary Analytics ───────────────────────────────────────
  static async getEfficiencySummary(actor: IUser, query: BaseAnalyticsQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const entries = await prisma.productionEntry.findMany({
      where: {
        factoryId,
        productionDate: { gte: startDate, lte: endDate },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      select: {
        shift: true,
        efficiencyPercent: true,
        efficiencyMode: true,
      },
    });

    const overallEfficiencies: number[] = [];
    const dayEfficiencies: number[] = [];
    const nightEfficiencies: number[] = [];
    let autoCount = 0;
    let manualCount = 0;
    let below70 = 0;
    let between70And84 = 0;
    let above85 = 0;

    for (const e of entries) {
      if (e.efficiencyPercent !== null) {
        const eff = toNum(e.efficiencyPercent);
        if (isFinite(eff)) {
          overallEfficiencies.push(eff);
          if (e.shift === ShiftType.DAY) dayEfficiencies.push(eff);
          else nightEfficiencies.push(eff);

          if (e.efficiencyMode === 'MANUAL') manualCount++;
          else autoCount++;

          if (eff < 70) below70++;
          else if (eff < 85) between70And84++;
          else above85++;
        }
      }
    }

    const calcAvg = (arr: number[]) =>
      arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null;

    return {
      overallAvgEfficiency: calcAvg(overallEfficiencies),
      overallEntriesCount: overallEfficiencies.length,
      dayAvgEfficiency: calcAvg(dayEfficiencies),
      dayEntriesCount: dayEfficiencies.length,
      nightAvgEfficiency: calcAvg(nightEfficiencies),
      nightEntriesCount: nightEfficiencies.length,
      autoCount,
      manualCount,
      distribution: {
        below70,
        between70And84,
        above85,
        total: overallEfficiencies.length,
      },
    };
  }

  // ─── 7. Machine Efficiency Trend ────────────────────────────────────────────
  static async getMachineEfficiencyTrend(actor: IUser, query: MachineAnalyticsQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);
    const machineId = query.machineId;

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const entries = await prisma.productionEntry.findMany({
      where: {
        factoryId,
        machineId,
        productionDate: { gte: startDate, lte: endDate },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      orderBy: [{ productionDate: 'asc' }, { shift: 'asc' }],
    });

    const points: Array<{
      date: string;
      shift: string;
      efficiencyPercent: number | null;
      efficiencyMode: string;
      actualMeters: number;
      theoreticalMeters: number | null;
      rpm: number;
      ppi: number;
      fabricName: string;
    }> = [];

    const dailyAutoMap = new Map<
      string,
      { actual: number; theoretical: number; dayEff: number | null; nightEff: number | null }
    >();

    for (const entry of entries) {
      const dStr = entry.productionDate.toISOString().split('T')[0] ?? '';
      const eff = entry.efficiencyPercent !== null ? toNum(entry.efficiencyPercent) : null;
      const actualMeters = toNum(entry.actualProductionMeters);
      const theoreticalMeters =
        entry.theoreticalProductionMeters !== null ? toNum(entry.theoreticalProductionMeters) : null;

      points.push({
        date: dStr,
        shift: entry.shift,
        efficiencyPercent: eff,
        efficiencyMode: entry.efficiencyMode,
        actualMeters,
        theoreticalMeters,
        rpm: entry.rpmSnapshot,
        ppi: toNum(entry.ppiSnapshot),
        fabricName: entry.fabricNameSnapshot,
      });

      const curDay = dailyAutoMap.get(dStr) || { actual: 0, theoretical: 0, dayEff: null, nightEff: null };
      if (entry.efficiencyMode === 'AUTO' && theoreticalMeters && theoreticalMeters > 0) {
        curDay.actual += actualMeters;
        curDay.theoretical += theoreticalMeters;
      }
      if (entry.shift === ShiftType.DAY) curDay.dayEff = eff;
      else curDay.nightEff = eff;

      dailyAutoMap.set(dStr, curDay);
    }

    const combinedDaily = Array.from(dailyAutoMap.entries()).map(([date, d]) => ({
      date,
      dayEfficiency: d.dayEff,
      nightEfficiency: d.nightEff,
      combinedEfficiency:
        d.theoretical > 0 ? Number(((d.actual / d.theoretical) * 100).toFixed(2)) : null,
    }));

    return { points, combinedDaily };
  }

  // ─── 8. Machine Detailed Efficiency Table ───────────────────────────────────
  static async getMachineEfficiencyDetails(actor: IUser, query: MachineEfficiencyDetailsQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);
    const machineId = query.machineId;

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const entries = await prisma.productionEntry.findMany({
      where: {
        factoryId,
        machineId,
        productionDate: { gte: startDate, lte: endDate },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      orderBy: [{ productionDate: 'desc' }, { shift: 'asc' }],
    });

    const allEntries = entries.map((entry) => ({
      productionDate: entry.productionDate.toISOString().split('T')[0] ?? '',
      shift: entry.shift,
      fabricQuality: entry.fabricNameSnapshot,
      fabricCode: entry.fabricCodeSnapshot ?? undefined,
      actualProductionMeters: toNum(entry.actualProductionMeters),
      efficiencyPercent: entry.efficiencyPercent !== null ? toNum(entry.efficiencyPercent) : null,
      efficiencyMode: entry.efficiencyMode,
      rpmSnapshot: entry.rpmSnapshot,
      ppiSnapshot: toNum(entry.ppiSnapshot),
      theoreticalProductionMeters:
        entry.theoreticalProductionMeters !== null ? toNum(entry.theoreticalProductionMeters) : null,
      machineStatusSnapshot: entry.machineStatusSnapshot,
      notes: entry.notes ?? undefined,
    }));

    const sortKey = query.sortBy;
    const isAsc = query.sortOrder === 'asc';
    allEntries.sort((a, b) => {
      const va = a[sortKey as keyof typeof a];
      const vb = b[sortKey as keyof typeof b];
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      if (typeof va === 'string') {
        return isAsc ? va.localeCompare(vb as string) : (vb as string).localeCompare(va);
      }
      return isAsc ? (va as number) - (vb as number) : (vb as number) - (va as number);
    });

    const page = query.page;
    const limit = query.limit;
    const totalItems = allEntries.length;
    const totalPages = Math.ceil(totalItems / limit) || 1;
    const paginated = allEntries.slice((page - 1) * limit, page * limit);

    return {
      items: paginated,
      pagination: { page, limit, totalItems, totalPages },
    };
  }

  // ─── 9. Machine Efficiency Ranking ──────────────────────────────────────────
  static async getEfficiencyRanking(actor: IUser, query: EfficiencyRankingQuery) {
    const factoryId = this.resolveFactoryId(actor, query.factoryId);
    const startDate = normalizeProductionDate(query.startDate);
    const endDate = normalizeProductionDate(query.endDate);

    const allActiveMachines = await prisma.machine.findMany({
      where: { factoryId, isActive: true },
      select: { id: true, machineNumber: true, name: true },
    });
    const totalActiveLooms = allActiveMachines.length;

    const shiftFilter: ShiftType | undefined =
      query.shift && query.shift !== AnalyticsShiftFilter.ALL
        ? (query.shift as unknown as ShiftType)
        : undefined;

    const entries = await prisma.productionEntry.findMany({
      where: {
        factoryId,
        productionDate: { gte: startDate, lte: endDate },
        efficiencyPercent: { not: null },
        ...(shiftFilter && { shift: shiftFilter }),
      },
      select: {
        machineId: true,
        machineNumberSnapshot: true,
        shift: true,
        efficiencyPercent: true,
      },
    });

    const machineEffMap = new Map<
      string,
      {
        machineId: string;
        machineNumber: string;
        allEff: number[];
        dayEff: number[];
        nightEff: number[];
      }
    >();

    for (const entry of entries) {
      const eff = toNum(entry.efficiencyPercent);
      if (isFinite(eff)) {
        const cur = machineEffMap.get(entry.machineId) || {
          machineId: entry.machineId,
          machineNumber: entry.machineNumberSnapshot,
          allEff: [],
          dayEff: [],
          nightEff: [],
        };
        cur.allEff.push(eff);
        if (entry.shift === ShiftType.DAY) cur.dayEff.push(eff);
        else cur.nightEff.push(eff);
        machineEffMap.set(entry.machineId, cur);
      }
    }

    const calcAvg = (arr: number[]) =>
      arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2)) : null;

    const ranking = Array.from(machineEffMap.values()).map((m) => ({
      machineId: m.machineId,
      machineNumber: m.machineNumber,
      avgEfficiency: calcAvg(m.allEff)!,
      dayAvgEfficiency: calcAvg(m.dayEff),
      nightAvgEfficiency: calcAvg(m.nightEff),
      validEntriesCount: m.allEff.length,
    }));

    const sortField = query.sortBy;
    const isAsc = query.sortOrder === 'asc';
    ranking.sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'string') {
        return isAsc ? valA.localeCompare(valB as string) : (valB as string).localeCompare(valA);
      }
      return isAsc ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
    });

    const rankedList = ranking.map((item, idx) => ({ rank: idx + 1, ...item }));
    const minThreshold = query.minEfficiencyThreshold;
    const belowThreshold = rankedList.filter((m) => m.avgEfficiency < minThreshold);

    const recordedIds = new Set(machineEffMap.keys());
    const missingDataMachines = allActiveMachines
      .filter((m) => !recordedIds.has(m.id))
      .map((m) => ({
        machineId: m.id,
        machineNumber: m.machineNumber,
        name: m.name,
      }));

    return {
      ranking: rankedList,
      totalActiveLooms,
      recordedLoomsCount: rankedList.length,
      missingDataLoomsCount: missingDataMachines.length,
      missingDataMachines,
      minEfficiencyThreshold: minThreshold,
      belowThreshold,
    };
  }

  // ─── 10. Cross-Factory Analytics (Super Admin) ──────────────────────────────
  public static async getCrossFactoryAnalytics(): Promise<{
    factories: Array<{
      id: string;
      name: string;
      code: string;
      totalMeters: number;
      machineCount: number;
      userCount: number;
      averageEfficiency: number;
      completedSheetsCount: number;
    }>;
    totals: {
      totalPlatformMeters: number;
      totalPlatformMachines: number;
      totalPlatformUsers: number;
      overallPlatformEfficiency: number;
      totalActiveFactories: number;
    };
  }> {
    const activeFactories = await prisma.factory.findMany({
      where: {
        status: { not: 'INACTIVE' },
        isActive: true,
      },
      orderBy: { name: 'asc' },
    });

    let totalPlatformMeters = 0;
    let totalPlatformMachines = 0;
    let totalPlatformUsers = 0;
    let efficiencySum = 0;
    let factoriesWithEffCount = 0;

    const factoryStats = await Promise.all(
      activeFactories.map(async (f) => {
        const [meterAgg, machineCount, userCount, effAgg] = await Promise.all([
          prisma.productionSheet.aggregate({
            where: { factoryId: f.id },
            _sum: { totalProductionMeters: true },
          }),
          prisma.machine.count({ where: { factoryId: f.id, isActive: true } }),
          prisma.user.count({ where: { factoryId: f.id, isActive: true } }),
          prisma.productionSheet.aggregate({
            where: { factoryId: f.id, averageEfficiency: { not: null } },
            _avg: { averageEfficiency: true },
            _count: { _all: true },
          }),
        ]);

        const totalMeters = toNum(meterAgg._sum.totalProductionMeters);
        const avgEffRaw = effAgg._avg.averageEfficiency !== null ? toNum(effAgg._avg.averageEfficiency) : 0;
        const averageEfficiency = avgEffRaw > 0 ? Math.round(avgEffRaw * 10) / 10 : 0;
        const completedSheetsCount = effAgg._count._all || 0;

        totalPlatformMeters += totalMeters;
        totalPlatformMachines += machineCount;
        totalPlatformUsers += userCount;
        if (averageEfficiency > 0) {
          efficiencySum += averageEfficiency;
          factoriesWithEffCount++;
        }

        return {
          id: f.id,
          name: f.name,
          code: f.code,
          totalMeters,
          machineCount,
          userCount,
          averageEfficiency,
          completedSheetsCount,
        };
      }),
    );

    const overallPlatformEfficiency =
      factoriesWithEffCount > 0 ? Math.round((efficiencySum / factoriesWithEffCount) * 10) / 10 : 0;

    return {
      factories: factoryStats,
      totals: {
        totalPlatformMeters,
        totalPlatformMachines,
        totalPlatformUsers,
        overallPlatformEfficiency,
        totalActiveFactories: activeFactories.length,
      },
    };
  }
}
