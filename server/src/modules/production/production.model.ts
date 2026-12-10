import {
  ProductionSheet as PrismaProductionSheet,
  ProductionEntry as PrismaProductionEntry,
  ShiftType,
  ProductionSheetStatus,
  EfficiencyMode,
  ProductionMachineStatus,
} from '@prisma/client';
import { toNum, toOptNum } from '../../utils/decimal';

export {
  ShiftType,
  ProductionSheetStatus,
  EfficiencyMode,
  ProductionMachineStatus,
};

export interface IProductionEntry {
  id?: string;
  _id?: string;
  machineId: string;
  machineNumberSnapshot: string;
  machineNameSnapshot?: string;
  fabricId?: string;
  fabricNameSnapshot: string;
  fabricCodeSnapshot?: string;
  isQualityUnlocked?: boolean;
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
  notes?: string;
}

export type ProductionSheetWithEntries = PrismaProductionSheet & {
  entries: PrismaProductionEntry[];
};

export interface SafeProductionEntry {
  id: string;
  machineId: string;
  machineNumberSnapshot: string;
  machineNameSnapshot?: string;
  fabricId?: string;
  fabricNameSnapshot: string;
  fabricCodeSnapshot?: string;
  isQualityUnlocked?: boolean;
  shift: ShiftType;
  productionDate: string; // 'YYYY-MM-DD'
  actualProductionMeters: number;
  efficiencyMode: EfficiencyMode;
  efficiencyPercent: number | null;
  rpmSnapshot: number;
  ppiSnapshot: number;
  shiftDurationHours: number;
  theoreticalProductionMeters: number | null;
  machineStatusSnapshot: ProductionMachineStatus;
  notes?: string;
}

export interface SafeProductionSheet {
  id: string;
  factoryId: string;
  productionDate: string; // 'YYYY-MM-DD'
  shift: ShiftType;
  shiftStart: string; // ISO
  shiftEnd: string; // ISO
  shiftDurationHours: number;
  entries: SafeProductionEntry[];
  totalProductionMeters: number;
  runningMachineCount: number;
  stoppedMachineCount: number;
  maintenanceMachineCount: number;
  averageEfficiency: number | null;
  notes?: string;
  status: ProductionSheetStatus;
  createdBy: string;
  updatedBy: string;
  completedAt?: string;
  completedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export function toSafeProductionEntry(entry: PrismaProductionEntry): SafeProductionEntry {
  const d = entry.productionDate;
  const dateFormatted = d ? d.toISOString().split('T')[0] ?? '' : '';
  return {
    id: entry.id,
    machineId: entry.machineId,
    machineNumberSnapshot: entry.machineNumberSnapshot,
    machineNameSnapshot: entry.machineNameSnapshot ?? undefined,
    fabricId: entry.fabricId ?? undefined,
    fabricNameSnapshot: entry.fabricNameSnapshot,
    fabricCodeSnapshot: entry.fabricCodeSnapshot ?? undefined,
    isQualityUnlocked: entry.isQualityUnlocked ?? false,
    shift: entry.shift,
    productionDate: dateFormatted,
    actualProductionMeters: toNum(entry.actualProductionMeters),
    efficiencyMode: entry.efficiencyMode,
    efficiencyPercent: entry.efficiencyPercent !== null ? toNum(entry.efficiencyPercent) : null,
    rpmSnapshot: entry.rpmSnapshot,
    ppiSnapshot: toNum(entry.ppiSnapshot),
    shiftDurationHours: toNum(entry.shiftDurationHours),
    theoreticalProductionMeters:
      entry.theoreticalProductionMeters !== null
        ? toNum(entry.theoreticalProductionMeters)
        : null,
    machineStatusSnapshot: entry.machineStatusSnapshot,
    notes: entry.notes ?? undefined,
  };
}

export function toSafeProductionSheet(sheet: ProductionSheetWithEntries): SafeProductionSheet {
  const d = sheet.productionDate;
  const dateFormatted = d ? d.toISOString().split('T')[0] ?? '' : '';

  return {
    id: sheet.id,
    factoryId: sheet.factoryId,
    productionDate: dateFormatted,
    shift: sheet.shift,
    shiftStart: sheet.shiftStart.toISOString(),
    shiftEnd: sheet.shiftEnd.toISOString(),
    shiftDurationHours: toNum(sheet.shiftDurationHours),
    entries: (sheet.entries || []).map((e) => toSafeProductionEntry(e)),
    totalProductionMeters: toNum(sheet.totalProductionMeters),
    runningMachineCount: sheet.runningMachineCount,
    stoppedMachineCount: sheet.stoppedMachineCount,
    maintenanceMachineCount: sheet.maintenanceMachineCount,
    averageEfficiency: toOptNum(sheet.averageEfficiency) ?? null,
    notes: sheet.notes ?? undefined,
    status: sheet.status,
    createdBy: sheet.createdBy,
    updatedBy: sheet.updatedBy,
    completedAt: sheet.completedAt ? sheet.completedAt.toISOString() : undefined,
    completedBy: sheet.completedBy ?? undefined,
    createdAt: sheet.createdAt.toISOString(),
    updatedAt: sheet.updatedAt.toISOString(),
  };
}
