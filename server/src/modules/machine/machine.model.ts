import { Machine as PrismaMachine, MachineStatus, LoomType, Prisma } from '@prisma/client';
import { toNum } from '../../utils/decimal';

export { MachineStatus, LoomType };

export interface PopulatedMachineFabric {
  id: string;
  name: string;
  code: string;
  ppi: Prisma.Decimal | number;
  panno: Prisma.Decimal | number;
  recommendedRpm?: number | null;
}

export interface PopulatedMachineBeam {
  id: string;
  beamNumber: string;
  originalLengthMeters: Prisma.Decimal | number;
  remainingLengthMeters: Prisma.Decimal | number;
  status: string;
}

export type MachineWithRelations = PrismaMachine & {
  fabric?: PopulatedMachineFabric | null;
  loadedBeam?: PopulatedMachineBeam | null;
};

export interface SafeMachine {
  id: string;
  machineNumber: string;
  name: string;
  factoryId: string;
  fabricId: string;
  fabric?: {
    id: string;
    name: string;
    code: string;
    ppi: number;
    panno: number;
    recommendedRpm?: number;
  };
  loadedBeamId?: string;
  loadedBeam?: {
    id: string;
    beamNumber: string;
    originalLengthMeters: number;
    remainingLengthMeters: number;
    status: string;
  };
  loomType: LoomType;
  rpm: number;
  ppi: number;
  status: MachineStatus;
  notes?: string;
  isActive: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export function normalizeMachineNumber(machineNumber: string): string {
  return machineNumber.trim().toUpperCase();
}

export function toSafeMachine(machine: MachineWithRelations): SafeMachine {
  return {
    id: machine.id,
    machineNumber: machine.machineNumber,
    name: machine.name,
    factoryId: machine.factoryId,
    fabricId: machine.fabricId,
    fabric: machine.fabric
      ? {
          id: machine.fabric.id,
          name: machine.fabric.name,
          code: machine.fabric.code,
          ppi: toNum(machine.fabric.ppi),
          panno: toNum(machine.fabric.panno),
          recommendedRpm: machine.fabric.recommendedRpm ?? undefined,
        }
      : undefined,
    loadedBeamId: machine.loadedBeamId ?? undefined,
    loadedBeam: machine.loadedBeam
      ? {
          id: machine.loadedBeam.id,
          beamNumber: machine.loadedBeam.beamNumber,
          originalLengthMeters: toNum(machine.loadedBeam.originalLengthMeters),
          remainingLengthMeters: toNum(machine.loadedBeam.remainingLengthMeters),
          status: machine.loadedBeam.status,
        }
      : undefined,
    loomType: machine.loomType || LoomType.WATERJET,
    rpm: machine.rpm,
    ppi: toNum(machine.ppi),
    status: machine.status,
    notes: machine.notes ?? undefined,
    isActive: machine.isActive,
    createdBy: machine.createdBy,
    updatedBy: machine.updatedBy,
    createdAt: machine.createdAt,
    updatedAt: machine.updatedAt,
  };
}
