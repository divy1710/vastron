import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { IUser, UserRole } from '../user/user.model';
import { BeamStatus } from '../beam/beam.model';
import {
  SafeMachine,
  toSafeMachine,
  normalizeMachineNumber,
  MachineStatus,
  LoomType,
} from './machine.model';
import { isValidId, toNum } from '../../utils/decimal';
import {
  CreateMachineInput,
  BulkCreateMachineInput,
  UpdateMachineInput,
  UpdateMachineStatusInput,
  BatchUpdateMachineInput,
  MachineQueryParams,
  MachineLoadBeamInput,
  MachineUnloadBeamInput,
} from './machine.validation';

export interface MachinePaginationResult {
  machines: SafeMachine[];
  pagination: {
    page: number;
    limit: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface BatchUpdateResult {
  updatedCount: number;
  failedCount: number;
  successfulIds: string[];
  errors?: Array<{ machineId: string; error: string }>;
}

const MACHINE_INCLUDE = {
  fabric: { select: { id: true, name: true, code: true, ppi: true, panno: true, recommendedRpm: true } },
  loadedBeam: { select: { id: true, beamNumber: true, originalLengthMeters: true, remainingLengthMeters: true, status: true } },
} as const;

export class MachineService {
  private static resolveFactoryId(actor: IUser, explicitFactoryId?: string): string {
    if (actor.role === UserRole.SUPER_ADMIN) {
      if (explicitFactoryId) {
        if (!isValidId(explicitFactoryId)) {
          throw new ApiError(400, 'Invalid factoryId format');
        }
        return explicitFactoryId;
      }
      if (actor.factoryId) return actor.factoryId;
      throw new ApiError(400, 'Super admin must specify factoryId context for machine operations');
    }

    if (!actor.factoryId) {
      throw new ApiError(403, 'User is not assigned to a factory');
    }
    return actor.factoryId;
  }

  static async createMachine(
    input: CreateMachineInput,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<SafeMachine> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);
    const normalizedNumber = normalizeMachineNumber(input.machineNumber);

    const existing = await prisma.machine.findFirst({
      where: { factoryId, normalizedMachineNumber: normalizedNumber },
    });
    if (existing) {
      throw new ApiError(409, `Machine number "${input.machineNumber}" already exists in this factory`);
    }

    const fabric = await prisma.fabric.findFirst({
      where: { id: input.fabricId, factoryId },
    });
    if (!fabric) {
      throw new ApiError(404, 'Referenced Fabric does not exist or belongs to another factory');
    }
    if (!fabric.isActive) {
      throw new ApiError(400, 'Cannot assign an inactive fabric to a new machine');
    }

    const machine = await prisma.machine.create({
      data: {
        machineNumber: input.machineNumber.trim().toUpperCase(),
        normalizedMachineNumber: normalizedNumber,
        name: input.name.trim(),
        factoryId,
        fabricId: fabric.id,
        loadedBeamId: null,
        loomType: (input.loomType as LoomType) || LoomType.WATERJET,
        rpm: input.rpm,
        ppi: input.ppi,
        status: input.status || MachineStatus.STOPPED,
        notes: input.notes?.trim() || null,
        isActive: true,
        createdBy: actor.id,
        updatedBy: actor.id,
      },
      include: MACHINE_INCLUDE,
    });

    return toSafeMachine(machine);
  }

  static generateMachineNumbers(startingNumber: string, count: number): string[] {
    const trimmed = startingNumber.trim().toUpperCase();
    const match = trimmed.match(/^(.*?)(\d+)$/);
    const numbers: string[] = [];

    if (match) {
      const prefix = match[1];
      const numStr = match[2];
      const startNum = parseInt(numStr, 10);
      const padLen = numStr.length;
      for (let i = 0; i < count; i++) {
        const nextNum = startNum + i;
        numbers.push(`${prefix}${String(nextNum).padStart(padLen, '0')}`);
      }
    } else {
      for (let i = 0; i < count; i++) {
        numbers.push(`${trimmed}-${String(i + 1).padStart(2, '0')}`);
      }
    }
    return numbers;
  }

  static async bulkCreateMachines(
    input: BulkCreateMachineInput,
    actor: IUser,
    explicitFactoryId?: string,
  ): Promise<{ createdCount: number; machines: SafeMachine[] }> {
    const factoryId = this.resolveFactoryId(actor, explicitFactoryId);

    const fabric = await prisma.fabric.findFirst({
      where: { id: input.fabricId, factoryId },
    });
    if (!fabric) {
      throw new ApiError(404, 'Referenced Fabric does not exist or belongs to another factory');
    }
    if (!fabric.isActive) {
      throw new ApiError(400, 'Cannot assign an inactive fabric to new machines');
    }

    const generatedNumbers = this.generateMachineNumbers(input.startingMachineNumber, input.count);
    const normalizedNumbers = generatedNumbers.map((n) => normalizeMachineNumber(n));

    const existing = await prisma.machine.findMany({
      where: { factoryId, normalizedMachineNumber: { in: normalizedNumbers } },
      select: { machineNumber: true },
    });
    if (existing.length > 0) {
      const conflicts = existing.map((e) => e.machineNumber).slice(0, 8).join(', ');
      const suffix = existing.length > 8 ? ` (+${existing.length - 8} more)` : '';
      throw new ApiError(409, `Machine number(s) already exist in this factory: ${conflicts}${suffix}`);
    }

    const prefix = input.namePrefix?.trim();
    const created = await prisma.$transaction(async (tx) => {
      const rows = [];
      for (const machineNumber of generatedNumbers) {
        const name = prefix ? `${prefix} ${machineNumber}` : machineNumber;
        const m = await tx.machine.create({
          data: {
            machineNumber,
            normalizedMachineNumber: normalizeMachineNumber(machineNumber),
            name,
            factoryId,
            fabricId: fabric.id,
            loadedBeamId: null,
            loomType: (input.loomType as LoomType) || LoomType.WATERJET,
            rpm: input.rpm,
            ppi: input.ppi,
            status: input.status || MachineStatus.STOPPED,
            notes: input.notes?.trim() || null,
            isActive: true,
            createdBy: actor.id,
            updatedBy: actor.id,
          },
          include: MACHINE_INCLUDE,
        });
        rows.push(toSafeMachine(m));
      }
      return rows;
    });

    return { createdCount: created.length, machines: created };
  }

  static async getMachines(
    query: MachineQueryParams,
    actor: IUser,
  ): Promise<MachinePaginationResult> {
    const where: Prisma.MachineWhereInput = {};

    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    if (actor.role === UserRole.OPERATOR || actor.role === UserRole.VIEWER) {
      where.isActive = true;
    } else if (query.isActive !== undefined && query.isActive !== 'all') {
      where.isActive = query.isActive === true || query.isActive === 'true';
    }

    if (query.status) where.status = query.status;
    if (query.loomType) where.loomType = query.loomType as LoomType;
    if (query.fabricId) where.fabricId = query.fabricId;

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      where.OR = [
        { machineNumber: { contains: term, mode: 'insensitive' } },
        { name: { contains: term, mode: 'insensitive' } },
      ];
    }

    const page = query.page;
    const limit = query.limit;
    const skip = (page - 1) * limit;

    const sortDirection: Prisma.SortOrder = query.sortOrder === 'desc' ? 'desc' : 'asc';
    const sortField = query.sortBy || 'machineNumber';

    const [machines, totalItems] = await Promise.all([
      prisma.machine.findMany({
        where,
        orderBy: { [sortField]: sortDirection },
        skip,
        take: limit,
        include: MACHINE_INCLUDE,
      }),
      prisma.machine.count({ where }),
    ]);

    const totalPages = Math.ceil(totalItems / limit) || 1;

    return {
      machines: machines.map(toSafeMachine),
      pagination: { page, limit, totalItems, totalPages },
    };
  }

  static async getMachineById(id: string, actor: IUser): Promise<SafeMachine> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Machine ID format');
    }

    const where: Prisma.MachineWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const machine = await prisma.machine.findFirst({ where, include: MACHINE_INCLUDE });
    if (!machine) {
      throw new ApiError(404, 'Machine not found');
    }

    if (
      !machine.isActive &&
      (actor.role === UserRole.OPERATOR || actor.role === UserRole.VIEWER)
    ) {
      throw new ApiError(404, 'Machine not found');
    }

    return toSafeMachine(machine);
  }

  static async updateMachine(
    id: string,
    input: UpdateMachineInput,
    actor: IUser,
  ): Promise<SafeMachine> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Machine ID format');
    }

    const where: Prisma.MachineWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const machine = await prisma.machine.findFirst({ where });
    if (!machine) {
      throw new ApiError(404, 'Machine not found');
    }

    const data: Prisma.MachineUpdateInput = { updatedBy: actor.id };

    if (input.machineNumber && input.machineNumber.trim() !== machine.machineNumber) {
      const normalizedNumber = normalizeMachineNumber(input.machineNumber);
      const dup = await prisma.machine.findFirst({
        where: {
          factoryId: machine.factoryId,
          normalizedMachineNumber: normalizedNumber,
          id: { not: machine.id },
        },
      });
      if (dup) {
        throw new ApiError(409, `Machine number "${input.machineNumber}" already exists in this factory`);
      }
      data.machineNumber = input.machineNumber.trim().toUpperCase();
      data.normalizedMachineNumber = normalizedNumber;
    }

    if (input.fabricId && input.fabricId !== machine.fabricId) {
      const fabric = await prisma.fabric.findFirst({
        where: { id: input.fabricId, factoryId: machine.factoryId },
      });
      if (!fabric) {
        throw new ApiError(404, 'Referenced Fabric does not exist or belongs to another factory');
      }
      if (!fabric.isActive) {
        throw new ApiError(400, 'Cannot assign an inactive fabric to machine');
      }
      data.fabric = { connect: { id: fabric.id } };
    }

    if (input.name !== undefined) data.name = input.name.trim();
    if (input.loomType !== undefined) data.loomType = input.loomType as LoomType;
    if (input.rpm !== undefined) data.rpm = input.rpm;
    if (input.ppi !== undefined) data.ppi = input.ppi;
    if (input.notes !== undefined) data.notes = input.notes.trim() || null;

    const updated = await prisma.machine.update({
      where: { id: machine.id },
      data,
      include: MACHINE_INCLUDE,
    });

    return toSafeMachine(updated);
  }

  static async updateMachineStatus(
    id: string,
    input: UpdateMachineStatusInput,
    actor: IUser,
  ): Promise<SafeMachine> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Machine ID format');
    }

    const where: Prisma.MachineWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const machine = await prisma.machine.findFirst({ where });
    if (!machine) {
      throw new ApiError(404, 'Machine not found');
    }

    const updated = await prisma.machine.update({
      where: { id: machine.id },
      data: {
        status: input.status,
        ...(input.notes && {
          notes: machine.notes ? `${machine.notes} | ${input.notes}` : input.notes,
        }),
        updatedBy: actor.id,
      },
      include: MACHINE_INCLUDE,
    });

    return toSafeMachine(updated);
  }

  static async toggleMachineActive(id: string, actor: IUser): Promise<SafeMachine> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Machine ID format');
    }

    const where: Prisma.MachineWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const machine = await prisma.machine.findFirst({ where });
    if (!machine) {
      throw new ApiError(404, 'Machine not found');
    }

    if (machine.isActive && machine.loadedBeamId) {
      throw new ApiError(
        400,
        `Cannot deactivate machine "${machine.machineNumber}" while a beam is loaded. Please unload the beam first.`,
      );
    }

    const updated = await prisma.machine.update({
      where: { id: machine.id },
      data: { isActive: !machine.isActive, updatedBy: actor.id },
      include: MACHINE_INCLUDE,
    });

    return toSafeMachine(updated);
  }

  static async batchUpdateMachines(
    input: BatchUpdateMachineInput,
    actor: IUser,
  ): Promise<BatchUpdateResult> {
    const factoryId = this.resolveFactoryId(actor);
    const { machineIds, updates } = input;

    let validFabricId: string | undefined;
    if (updates.fabricId) {
      const fabric = await prisma.fabric.findFirst({
        where: { id: updates.fabricId, factoryId },
      });
      if (!fabric) {
        throw new ApiError(404, 'Referenced Fabric does not exist or belongs to another factory');
      }
      if (!fabric.isActive) {
        throw new ApiError(400, 'Cannot batch assign an inactive fabric');
      }
      validFabricId = fabric.id;
    }

    const successfulIds: string[] = [];
    const errors: Array<{ machineId: string; error: string }> = [];

    for (const idStr of machineIds) {
      try {
        if (!isValidId(idStr)) {
          errors.push({ machineId: idStr, error: 'Invalid Machine ID format' });
          continue;
        }

        const machine = await prisma.machine.findFirst({
          where: { id: idStr, factoryId },
        });
        if (!machine) {
          errors.push({ machineId: idStr, error: 'Machine not found in authorized factory' });
          continue;
        }
        if (!machine.isActive) {
          errors.push({ machineId: idStr, error: 'Cannot batch update an inactive machine' });
          continue;
        }

        await prisma.machine.update({
          where: { id: machine.id },
          data: {
            ...(validFabricId && { fabricId: validFabricId }),
            ...(updates.rpm !== undefined && { rpm: updates.rpm }),
            ...(updates.ppi !== undefined && { ppi: updates.ppi }),
            ...(updates.status !== undefined && { status: updates.status }),
            ...(updates.notes !== undefined && { notes: updates.notes.trim() || null }),
            updatedBy: actor.id,
          },
        });
        successfulIds.push(machine.id);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown error during batch update';
        errors.push({ machineId: idStr, error: message });
      }
    }

    return {
      updatedCount: successfulIds.length,
      failedCount: errors.length,
      successfulIds,
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  static async loadBeam(
    machineId: string,
    input: MachineLoadBeamInput,
    actor: IUser,
  ): Promise<SafeMachine> {
    if (!isValidId(machineId)) {
      throw new ApiError(400, 'Invalid Machine ID format');
    }

    const factoryId = this.resolveFactoryId(actor);

    const machine = await prisma.machine.findFirst({ where: { id: machineId, factoryId } });
    if (!machine) throw new ApiError(404, 'Machine not found');
    if (!machine.isActive) throw new ApiError(400, 'Cannot load beam onto an inactive machine');
    if (machine.status === MachineStatus.MAINTENANCE) {
      throw new ApiError(
        400,
        `Cannot load beam onto machine "${machine.machineNumber}" while in MAINTENANCE status`,
      );
    }
    if (machine.loadedBeamId) {
      throw new ApiError(
        409,
        `Machine "${machine.machineNumber}" already has a beam loaded. Unload current beam first.`,
      );
    }

    const beam = await prisma.beam.findFirst({ where: { id: input.beamId, factoryId } });
    if (!beam) throw new ApiError(404, 'Beam not found in this factory');
    if (!beam.isActive) throw new ApiError(400, 'Cannot load an inactive beam');
    if (beam.status === BeamStatus.LOADED) {
      throw new ApiError(
        409,
        `Beam "${beam.beamNumber}" is already loaded${
          beam.loadedMachineNumber ? ` on machine ${beam.loadedMachineNumber}` : ''
        }`,
      );
    }
    if (beam.status === BeamStatus.FINISHED) {
      throw new ApiError(409, 'Cannot load a FINISHED beam.');
    }
    if (toNum(beam.remainingLengthMeters) <= 0) {
      throw new ApiError(400, 'Cannot load beam with 0 remaining meters.');
    }

    const loadDate = input.loadedAt ? new Date(input.loadedAt) : new Date();
    if (Number.isNaN(loadDate.getTime())) {
      throw new ApiError(400, 'Invalid mount date and time');
    }
    const updatedMachine = await prisma.$transaction(async (tx) => {
      const beamFabric = await tx.fabric.findUnique({
        where: { id: beam.fabricId },
        select: { id: true, ppi: true },
      });

      const beamPpi =
        beam.ppi && toNum(beam.ppi) > 0
          ? beam.ppi
          : beamFabric && toNum(beamFabric.ppi) > 0
            ? beamFabric.ppi
            : undefined;

      const m = await tx.machine.update({
        where: { id: machine.id },
        data: {
          loadedBeamId: beam.id,
          fabricId: beam.fabricId,
          ...(beamPpi !== undefined ? { ppi: beamPpi } : {}),
          updatedBy: actor.id,
        },
        include: MACHINE_INCLUDE,
      });

      await tx.beam.update({
        where: { id: beam.id },
        data: {
          status: BeamStatus.LOADED,
          loadedMachineId: machine.id,
          loadedMachineNumber: machine.machineNumber,
          loadedAt: loadDate,
          unloadedAt: null,
          updatedBy: actor.id,
        },
      });

      await tx.beamLoadingHistory.create({
        data: {
          factoryId,
          beamId: beam.id,
          machineId: machine.id,
          machineNumber: machine.machineNumber,
          loadedAt: loadDate,
          startingMeters: beam.remainingLengthMeters,
          status: BeamStatus.LOADED,
          notes: input.notes?.trim() || null,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });

      return m;
    });

    return toSafeMachine(updatedMachine);
  }

  static async unloadBeam(
    machineId: string,
    input: MachineUnloadBeamInput,
    actor: IUser,
  ): Promise<SafeMachine> {
    if (!isValidId(machineId)) {
      throw new ApiError(400, 'Invalid Machine ID format');
    }

    const factoryId = this.resolveFactoryId(actor);

    const machine = await prisma.machine.findFirst({ where: { id: machineId, factoryId } });
    if (!machine) throw new ApiError(404, 'Machine not found');
    if (!machine.loadedBeamId) {
      throw new ApiError(400, `Machine "${machine.machineNumber}" does not have any beam loaded`);
    }

    const beam = await prisma.beam.findFirst({
      where: { id: machine.loadedBeamId, factoryId },
    });
    if (!beam) {
      await prisma.machine.update({
        where: { id: machine.id },
        data: { loadedBeamId: null, updatedBy: actor.id },
      });
      throw new ApiError(404, 'Loaded beam record not found');
    }

    const startingMeters = toNum(beam.remainingLengthMeters);
    const endingMeters =
      input.endingMeters !== undefined ? input.endingMeters : startingMeters;

    if (endingMeters > startingMeters) {
      throw new ApiError(
        400,
        `Ending meters (${endingMeters}) cannot exceed remaining meters (${startingMeters})`,
      );
    }

    const usedMeters = Math.max(0, startingMeters - endingMeters);
    const unloadDate = input.unloadedAt ? new Date(input.unloadedAt) : new Date();
    if (Number.isNaN(unloadDate.getTime())) {
      throw new ApiError(400, 'Invalid unload date and time');
    }
    const outcomeStatus = input.outcomeStatus || BeamStatus.IN_GODOWN;

    const updatedMachine = await prisma.$transaction(async (tx) => {
      await tx.beam.update({
        where: { id: beam.id },
        data: {
          remainingLengthMeters: endingMeters,
          status: outcomeStatus,
          unloadedAt: unloadDate,
          loadedMachineId: null,
          loadedMachineNumber: null,
          updatedBy: actor.id,
        },
      });

      const m = await tx.machine.update({
        where: { id: machine.id },
        data: { loadedBeamId: null, updatedBy: actor.id },
        include: MACHINE_INCLUDE,
      });

      await tx.beamLoadingHistory.create({
        data: {
          factoryId,
          beamId: beam.id,
          machineId: machine.id,
          machineNumber: machine.machineNumber,
          loadedAt: beam.loadedAt || unloadDate,
          unloadedAt: unloadDate,
          startingMeters,
          endingMeters,
          usedMeters,
          status: outcomeStatus,
          notes: input.notes?.trim() || null,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });

      return m;
    });

    return toSafeMachine(updatedMachine);
  }
}
