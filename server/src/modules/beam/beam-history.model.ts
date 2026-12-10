import { BeamLoadingHistory as PrismaBeamLoadingHistory, BeamStatus } from '@prisma/client';
import { toNum, toOptNum } from '../../utils/decimal';

export interface SafeBeamHistory {
  id: string;
  factoryId: string;
  beamId: string;
  machineId?: string;
  machineNumber?: string;
  loadedAt: Date;
  unloadedAt?: Date;
  startingMeters: number;
  endingMeters?: number;
  usedMeters?: number;
  status: BeamStatus;
  notes?: string;
  createdBy: string;
  createdAt: Date;
}

export function toSafeBeamHistory(history: PrismaBeamLoadingHistory): SafeBeamHistory {
  const start = toNum(history.startingMeters);
  const end = toOptNum(history.endingMeters);
  const used = end !== undefined ? Math.max(0, start - end) : undefined;

  return {
    id: history.id,
    factoryId: history.factoryId,
    beamId: history.beamId,
    machineId: history.machineId ?? undefined,
    machineNumber: history.machineNumber ?? undefined,
    loadedAt: history.loadedAt,
    unloadedAt: history.unloadedAt ?? undefined,
    startingMeters: start,
    endingMeters: end,
    usedMeters: used,
    status: history.status,
    notes: history.notes ?? undefined,
    createdBy: history.createdBy,
    createdAt: history.createdAt,
  };
}
