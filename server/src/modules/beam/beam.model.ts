import { Beam as PrismaBeam, BeamStatus, Prisma } from '@prisma/client';
import { toNum, toOptNum } from '../../utils/decimal';

export { BeamStatus };

export interface PopulatedFabric {
  id: string;
  name: string;
  code: string;
  ppi: Prisma.Decimal | number;
  panno: Prisma.Decimal | number;
}

export interface PopulatedYarn {
  id: string;
  name: string;
  denier: Prisma.Decimal | number;
  yarnType: string;
}

export type BeamWithRelations = PrismaBeam & {
  fabric?: PopulatedFabric | null;
  warpYarn?: PopulatedYarn | null;
  histories?: Array<{ machineNumber: string | null }>;
};

export interface SafeBeam {
  id: string;
  beamNumber: string;
  pipeNumber?: string;
  factoryId: string;
  fabricId: string;
  fabric?: {
    id: string;
    name: string;
    code: string;
    ppi: number;
    panno: number;
  };
  warpYarnId: string;
  warpYarn?: {
    id: string;
    name: string;
    denier: number;
    yarnType: string;
  };
  originalLengthMeters: number;
  remainingLengthMeters: number;
  usedLengthMeters: number;
  isLowMeters: boolean;
  ends: number;
  ppi?: number;
  widthInches?: number;
  status: BeamStatus;
  loadedMachineId?: string;
  loadedMachineNumber?: string;
  lastLoadedMachineNumber?: string;
  loadedAt?: Date;
  unloadedAt?: Date;
  alertAtMeters: number;
  notes?: string;
  isActive: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export function normalizeBeamNumber(num: string): string {
  return num.trim().toUpperCase();
}

export function toSafeBeam(beam: BeamWithRelations): SafeBeam {
  const orig = toNum(beam.originalLengthMeters);
  const rem = toNum(beam.remainingLengthMeters);
  const alertAt = toNum(beam.alertAtMeters, 500);
  const usedLength = Math.max(0, orig - rem);
  const isLowMeters = rem <= alertAt;

  return {
    id: beam.id,
    beamNumber: beam.beamNumber,
    pipeNumber: beam.pipeNumber ?? undefined,
    factoryId: beam.factoryId,
    fabricId: beam.fabricId,
    fabric: beam.fabric
      ? {
          id: beam.fabric.id,
          name: beam.fabric.name,
          code: beam.fabric.code,
          ppi: toNum(beam.fabric.ppi),
          panno: toNum(beam.fabric.panno),
        }
      : undefined,
    warpYarnId: beam.warpYarnId,
    warpYarn: beam.warpYarn
      ? {
          id: beam.warpYarn.id,
          name: beam.warpYarn.name,
          denier: toNum(beam.warpYarn.denier),
          yarnType: beam.warpYarn.yarnType,
        }
      : undefined,
    originalLengthMeters: orig,
    remainingLengthMeters: rem,
    usedLengthMeters: usedLength,
    isLowMeters,
    ends: beam.ends,
    ppi:
      beam.ppi !== null && beam.ppi !== undefined
        ? toNum(beam.ppi)
        : beam.fabric
          ? toNum(beam.fabric.ppi)
          : undefined,
    widthInches: toOptNum(beam.widthInches),
    status: beam.status,
    loadedMachineId: beam.loadedMachineId ?? undefined,
    loadedMachineNumber: beam.loadedMachineNumber ?? undefined,
    lastLoadedMachineNumber:
      beam.loadedMachineNumber ?? beam.histories?.[0]?.machineNumber ?? undefined,
    loadedAt: beam.loadedAt ?? undefined,
    unloadedAt: beam.unloadedAt ?? undefined,
    alertAtMeters: alertAt,
    notes: beam.notes ?? undefined,
    isActive: beam.isActive,
    createdBy: beam.createdBy,
    updatedBy: beam.updatedBy,
    createdAt: beam.createdAt,
    updatedAt: beam.updatedAt,
  };
}
