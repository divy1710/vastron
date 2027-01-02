import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import {
  BeamStatus,
  normalizeBeamNumber,
  toSafeBeam,
  SafeBeam,
} from './beam.model';
import {
  toSafeBeamHistory,
  SafeBeamHistory,
} from './beam-history.model';
import { MachineStatus } from '../machine/machine.model';
import { IUser, UserRole } from '../user/user.model';
import { ApiError } from '../../utils/ApiError';
import { telegramService } from '../notifications/telegram.service';
import { isValidId, toNum } from '../../utils/decimal';
import {
  CreateBeamInput,
  UpdateBeamInput,
  UpdateBeamStatusInput,
  LoadBeamInput,
  UnloadBeamInput,
  QueryBeamInput,
} from './beam.validation';

const BEAM_INCLUDE = {
  fabric: { select: { id: true, name: true, code: true, ppi: true, panno: true } },
  warpYarn: { select: { id: true, name: true, denier: true, yarnType: true } },
  histories: {
    orderBy: { loadedAt: 'desc' as const },
    take: 1,
    select: { machineNumber: true },
  },
} as const;

export class BeamService {
  static async createBeam(input: CreateBeamInput, actor: IUser): Promise<SafeBeam> {
    const targetFactoryId =
      actor.role === UserRole.SUPER_ADMIN && input.factoryId
        ? input.factoryId
        : actor.factoryId;

    if (!targetFactoryId) {
      throw new ApiError(400, 'User is not assigned to a factory');
    }

    const fabric = await prisma.fabric.findFirst({
      where: { id: input.fabricId, factoryId: targetFactoryId },
    });
    if (!fabric) {
      throw new ApiError(404, 'Referenced Fabric does not exist or belongs to another factory');
    }
    if (!fabric.isActive) {
      throw new ApiError(400, 'Cannot create beam with an inactive fabric quality');
    }

    const warpYarn = await prisma.yarn.findFirst({
      where: { id: input.warpYarnId, factoryId: targetFactoryId },
    });
    if (!warpYarn) {
      throw new ApiError(404, 'Referenced Warp Yarn does not exist or belongs to another factory');
    }
    if (!warpYarn.isActive) {
      throw new ApiError(400, 'Cannot create beam with an inactive warp yarn');
    }

    const normalizedBeamNumber = normalizeBeamNumber(input.beamNumber);
    const existing = await prisma.beam.findFirst({
      where: { factoryId: targetFactoryId, normalizedBeamNumber },
    });
    if (existing) {
      throw new ApiError(409, `Beam number "${input.beamNumber}" already exists in this factory`);
    }

    const remainingLengthMeters =
      input.remainingLengthMeters !== undefined
        ? input.remainingLengthMeters
        : input.originalLengthMeters;

    if (remainingLengthMeters > input.originalLengthMeters) {
      throw new ApiError(400, 'Remaining length cannot exceed original length');
    }

    try {
      const beam = await prisma.beam.create({
        data: {
          beamNumber: input.beamNumber.trim().toUpperCase(),
          normalizedBeamNumber,
          pipeNumber: input.pipeNumber?.trim() || null,
          factoryId: targetFactoryId,
          fabricId: fabric.id,
          warpYarnId: warpYarn.id,
          originalLengthMeters: input.originalLengthMeters,
          remainingLengthMeters,
          ends: input.ends,
          ppi: input.ppi ?? fabric.ppi,
          widthInches: input.widthInches ?? null,
          status: BeamStatus.IN_GODOWN,
          alertAtMeters: input.alertAtMeters ?? 500,
          notes: input.notes?.trim() || null,
          isActive: true,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        include: BEAM_INCLUDE,
      });

      return toSafeBeam(beam);
    } catch (err: unknown) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ApiError(409, `Beam number "${input.beamNumber}" already exists in this factory`);
      }
      throw err;
    }
  }

  static async getBeams(
    query: QueryBeamInput,
    actor: IUser,
  ): Promise<{
    items: SafeBeam[];
    pagination: {
      page: number;
      limit: number;
      totalItems: number;
      totalPages: number;
    };
  }> {
    const where: Prisma.BeamWhereInput = {};

    if (actor.role === UserRole.SUPER_ADMIN) {
      if (query.factoryId) {
        where.factoryId = query.factoryId;
      } else if (actor.factoryId) {
        where.factoryId = actor.factoryId;
      }
    } else {
      if (!actor.factoryId) {
        return {
          items: [],
          pagination: { page: query.page, limit: query.limit, totalItems: 0, totalPages: 0 },
        };
      }
      where.factoryId = actor.factoryId;
    }

    if (actor.role === UserRole.OPERATOR || actor.role === UserRole.VIEWER) {
      where.isActive = true;
    } else {
      if (query.isActive === 'true' || query.isActive === true) {
        where.isActive = true;
      } else if (query.isActive === 'false' || query.isActive === false) {
        where.isActive = false;
      }
    }

    if (query.status && Object.values(BeamStatus).includes(query.status)) {
      where.status = query.status;
    }
    if (query.fabricId) {
      where.fabricId = query.fabricId;
    }
    if (query.warpYarnId) {
      where.warpYarnId = query.warpYarnId;
    }

    if (query.lowMeters === 'true' || query.lowMeters === true) {
      const lowRows = await prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM beams
        WHERE "remainingLengthMeters" <= "alertAtMeters"
        ${where.factoryId ? Prisma.sql`AND "factoryId" = ${where.factoryId}` : Prisma.empty}
      `;
      where.id = { in: lowRows.map((r) => r.id) };
    }

    const andConditions: Prisma.BeamWhereInput[] = [];

    if (query.machineNumber && query.machineNumber.trim().length > 0) {
      const normalizedMc = query.machineNumber.trim().toUpperCase();
      andConditions.push({
        OR: [
          { loadedMachineNumber: { equals: normalizedMc, mode: 'insensitive' } },
          { histories: { some: { machineNumber: { equals: normalizedMc, mode: 'insensitive' } } } },
        ],
      });
    }

    if (query.loadedDate && /^\d{4}-\d{2}-\d{2}$/.test(query.loadedDate)) {
      const startOfDay = new Date(`${query.loadedDate}T00:00:00.000+05:30`);
      const endOfDay = new Date(`${query.loadedDate}T23:59:59.999+05:30`);
      andConditions.push({
        OR: [
          { loadedAt: { gte: startOfDay, lte: endOfDay } },
          { histories: { some: { loadedAt: { gte: startOfDay, lte: endOfDay } } } },
        ],
      });
    }

    if (query.search && query.search.trim().length > 0) {
      const term = query.search.trim();
      andConditions.push({
        OR: [
          { beamNumber: { contains: term, mode: 'insensitive' } },
          { pipeNumber: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const page = Math.max(1, query.page);
    const limit = Math.min(100, Math.max(1, query.limit));
    const skip = (page - 1) * limit;

    const allowedSortFields = [
      'beamNumber',
      'machineNumber',
      'originalLengthMeters',
      'remainingLengthMeters',
      'ends',
      'status',
      'createdAt',
      'updatedAt',
    ] as const;
    const sortBy = allowedSortFields.includes(query.sortBy as typeof allowedSortFields[number])
      ? query.sortBy
      : 'updatedAt';
    const sortDirection: Prisma.SortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    if (sortBy === 'machineNumber') {
      const allBeams = await prisma.beam.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        include: BEAM_INCLUDE,
      });

      allBeams.sort((a, b) => {
        const mcA = a.loadedMachineNumber?.trim() || '';
        const mcB = b.loadedMachineNumber?.trim() || '';
        if (mcA && !mcB) return -1;
        if (!mcA && mcB) return 1;
        if (mcA && mcB) {
          const cmp = mcA.localeCompare(mcB, undefined, { numeric: true, sensitivity: 'base' });
          if (cmp !== 0) return sortDirection === 'asc' ? cmp : -cmp;
        }
        return a.beamNumber.localeCompare(b.beamNumber, undefined, { numeric: true, sensitivity: 'base' });
      });

      const totalItems = allBeams.length;
      const pagedBeams = allBeams.slice(skip, skip + limit);

      return {
        items: pagedBeams.map(toSafeBeam),
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.ceil(totalItems / limit),
        },
      };
    }

    const [totalItems, beams] = await Promise.all([
      prisma.beam.count({ where }),
      prisma.beam.findMany({
        where,
        orderBy: { [sortBy]: sortDirection },
        skip,
        take: limit,
        include: BEAM_INCLUDE,
      }),
    ]);

    return {
      items: beams.map(toSafeBeam),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  }

  static async getBeamById(id: string, actor: IUser): Promise<SafeBeam> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Beam ID format');
    }

    const where: Prisma.BeamWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const beam = await prisma.beam.findFirst({ where, include: BEAM_INCLUDE });
    if (!beam) {
      throw new ApiError(404, 'Beam not found');
    }

    if (
      !beam.isActive &&
      (actor.role === UserRole.OPERATOR || actor.role === UserRole.VIEWER)
    ) {
      throw new ApiError(404, 'Beam not found');
    }

    return toSafeBeam(beam);
  }

  static async updateBeam(
    id: string,
    input: UpdateBeamInput,
    actor: IUser,
  ): Promise<SafeBeam> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Beam ID format');
    }

    const where: Prisma.BeamWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const beam = await prisma.beam.findFirst({ where });
    if (!beam) {
      throw new ApiError(404, 'Beam not found');
    }

    const data: Prisma.BeamUpdateInput = { updatedBy: actor.id };

    if (input.beamNumber && input.beamNumber.trim() !== beam.beamNumber) {
      const normalizedBeamNumber = normalizeBeamNumber(input.beamNumber);
      const dup = await prisma.beam.findFirst({
        where: {
          factoryId: beam.factoryId,
          normalizedBeamNumber,
          id: { not: beam.id },
        },
      });
      if (dup) {
        throw new ApiError(409, `Beam number "${input.beamNumber}" already exists in this factory`);
      }
      data.beamNumber = input.beamNumber.trim().toUpperCase();
      data.normalizedBeamNumber = normalizedBeamNumber;
    }

    if (input.fabricId && input.fabricId !== beam.fabricId) {
      const fabric = await prisma.fabric.findFirst({
        where: { id: input.fabricId, factoryId: beam.factoryId },
      });
      if (!fabric) {
        throw new ApiError(404, 'Referenced Fabric does not exist or belongs to another factory');
      }
      data.fabric = { connect: { id: fabric.id } };
    }

    if (input.warpYarnId && input.warpYarnId !== beam.warpYarnId) {
      const yarn = await prisma.yarn.findFirst({
        where: { id: input.warpYarnId, factoryId: beam.factoryId },
      });
      if (!yarn) {
        throw new ApiError(404, 'Referenced Warp Yarn does not exist or belongs to another factory');
      }
      data.warpYarn = { connect: { id: yarn.id } };
    }

    const newOriginalLength =
      input.originalLengthMeters !== undefined
        ? input.originalLengthMeters
        : toNum(beam.originalLengthMeters);
    const newRemainingLength =
      input.remainingLengthMeters !== undefined
        ? input.remainingLengthMeters
        : toNum(beam.remainingLengthMeters);

    if (newRemainingLength > newOriginalLength) {
      throw new ApiError(400, 'Remaining length cannot exceed original length');
    }

    const newAlertAt =
      input.alertAtMeters !== undefined
        ? input.alertAtMeters
        : toNum(beam.alertAtMeters, 500);

    if (input.originalLengthMeters !== undefined) data.originalLengthMeters = input.originalLengthMeters;
    if (input.remainingLengthMeters !== undefined) {
      data.remainingLengthMeters = input.remainingLengthMeters;
      // Only reset notification eligibility if remaining meters are legitimately restored above threshold
      if (newRemainingLength > newAlertAt) {
        data.lowMeterNotifiedAt = null;
        data.lowMeterNotifiedRemaining = null;
      }
    }
    if (input.pipeNumber !== undefined) data.pipeNumber = input.pipeNumber.trim() || null;
    if (input.ends !== undefined) data.ends = input.ends;
    if (input.ppi !== undefined) data.ppi = input.ppi;
    if (input.widthInches !== undefined) data.widthInches = input.widthInches;
    if (input.alertAtMeters !== undefined) data.alertAtMeters = input.alertAtMeters;
    if (input.notes !== undefined) data.notes = input.notes.trim() || null;

    const updated = await prisma.beam.update({
      where: { id: beam.id },
      data,
      include: BEAM_INCLUDE,
    });

    if (
      updated.status === BeamStatus.LOADED &&
      updated.isActive &&
      newRemainingLength <= newAlertAt
    ) {
      void telegramService.evaluateAndNotifyBeams([updated.id]);
    }

    return toSafeBeam(updated);
  }

  static async updateBeamStatus(
    id: string,
    input: UpdateBeamStatusInput,
    actor: IUser,
  ): Promise<SafeBeam> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Beam ID format');
    }

    const where: Prisma.BeamWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const beam = await prisma.beam.findFirst({ where, include: BEAM_INCLUDE });
    if (!beam) {
      throw new ApiError(404, 'Beam not found');
    }

    const currentStatus = beam.status;
    const targetStatus = input.status;

    if (currentStatus === targetStatus) {
      return toSafeBeam(beam);
    }

    if (currentStatus === BeamStatus.FINISHED && targetStatus === BeamStatus.LOADED) {
      throw new ApiError(
        409,
        'Cannot directly load a FINISHED beam. Transition to IN_GODOWN first to verify inventory.',
      );
    }
    if (currentStatus === BeamStatus.SHORTAGE && targetStatus === BeamStatus.LOADED) {
      throw new ApiError(
        409,
        'Cannot directly load a SHORTAGE beam. Return to IN_GODOWN first to verify usable meters.',
      );
    }

    const data: Prisma.BeamUpdateInput = {
      status: targetStatus,
      updatedBy: actor.id,
    };

    if (targetStatus === BeamStatus.FINISHED) {
      data.unloadedAt = new Date();
    } else if (targetStatus === BeamStatus.IN_GODOWN) {
      if (toNum(beam.remainingLengthMeters) > toNum(beam.alertAtMeters, 500)) {
        data.lowMeterNotifiedAt = null;
        data.lowMeterNotifiedRemaining = null;
      }
      data.loadedMachineId = null;
      data.loadedMachineNumber = null;
    }

    if (input.notes) {
      data.notes = beam.notes ? `${beam.notes} | ${input.notes}` : input.notes;
    }

    const updated = await prisma.beam.update({
      where: { id: beam.id },
      data,
      include: BEAM_INCLUDE,
    });

    return toSafeBeam(updated);
  }

  static async loadBeam(id: string, input: LoadBeamInput, actor: IUser): Promise<SafeBeam> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Beam ID format');
    }

    const where: Prisma.BeamWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const beam = await prisma.beam.findFirst({ where });
    if (!beam) {
      throw new ApiError(404, 'Beam not found');
    }

    if (beam.status === BeamStatus.LOADED) {
      throw new ApiError(
        409,
        `Beam "${beam.beamNumber}" is already loaded${
          beam.loadedMachineNumber ? ` on machine ${beam.loadedMachineNumber}` : ''
        }`,
      );
    }

    if (beam.status === BeamStatus.FINISHED) {
      throw new ApiError(409, 'Cannot load a FINISHED beam. Beam has completed its production.');
    }

    if (toNum(beam.remainingLengthMeters) <= 0) {
      throw new ApiError(400, 'Cannot load beam with 0 remaining meters.');
    }

    const updatedBeam = await prisma.$transaction(async (tx) => {
      let targetMachineId: string | null = null;
      let machineNumberNormalized: string | null = null;

      if (input.machineNumber) {
        machineNumberNormalized = input.machineNumber.trim().toUpperCase();
        const existingOnMachine = await tx.beam.findFirst({
          where: {
            factoryId: beam.factoryId,
            status: BeamStatus.LOADED,
            loadedMachineNumber: machineNumberNormalized,
            id: { not: beam.id },
          },
        });
        if (existingOnMachine) {
          throw new ApiError(
            409,
            `Machine ${machineNumberNormalized} already has beam "${existingOnMachine.beamNumber}" loaded`,
          );
        }

        const targetMachine = await tx.machine.findFirst({
          where: {
            factoryId: beam.factoryId,
            normalizedMachineNumber: machineNumberNormalized,
          },
        });
        if (targetMachine) {
          if (!targetMachine.isActive) {
            throw new ApiError(400, `Cannot load beam onto inactive machine "${targetMachine.machineNumber}"`);
          }
          if (targetMachine.status === MachineStatus.MAINTENANCE) {
            throw new ApiError(
              400,
              `Cannot load beam onto machine "${targetMachine.machineNumber}" while in MAINTENANCE status`,
            );
          }
          if (targetMachine.loadedBeamId && targetMachine.loadedBeamId !== beam.id) {
            throw new ApiError(409, `Machine "${targetMachine.machineNumber}" already has another beam loaded`);
          }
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
          await tx.machine.update({
            where: { id: targetMachine.id },
            data: {
              loadedBeamId: beam.id,
              fabricId: beam.fabricId,
              ...(beamPpi !== undefined ? { ppi: beamPpi } : {}),
              updatedBy: actor.id,
            },
          });
          targetMachineId = targetMachine.id;
        }
      }

      const loadDate = input.loadedAt ? new Date(input.loadedAt) : new Date();
      if (Number.isNaN(loadDate.getTime())) {
        throw new ApiError(400, 'Invalid mount date and time');
      }
      const remMeters = toNum(beam.remainingLengthMeters);
      const alertAt = toNum(beam.alertAtMeters, 500);
      const updated = await tx.beam.update({
        where: { id: beam.id },
        data: {
          status: BeamStatus.LOADED,
          loadedMachineId: targetMachineId,
          loadedMachineNumber: machineNumberNormalized,
          loadedAt: loadDate,
          unloadedAt: null,
          ...(remMeters > alertAt
            ? { lowMeterNotifiedAt: null, lowMeterNotifiedRemaining: null }
            : {}),
          updatedBy: actor.id,
        },
        include: BEAM_INCLUDE,
      });

      await tx.beamLoadingHistory.create({
        data: {
          factoryId: beam.factoryId,
          beamId: beam.id,
          machineId: targetMachineId,
          machineNumber: machineNumberNormalized,
          loadedAt: loadDate,
          startingMeters: beam.remainingLengthMeters,
          status: BeamStatus.LOADED,
          notes: input.notes?.trim() || null,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });

      return updated;
    });

    if (toNum(updatedBeam.remainingLengthMeters) <= toNum(updatedBeam.alertAtMeters, 500)) {
      void telegramService.evaluateAndNotifyBeams([updatedBeam.id]);
    }

    return toSafeBeam(updatedBeam);
  }

  static async unloadBeam(
    id: string,
    input: UnloadBeamInput,
    actor: IUser,
  ): Promise<SafeBeam> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Beam ID format');
    }

    const where: Prisma.BeamWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const beam = await prisma.beam.findFirst({ where });
    if (!beam) {
      throw new ApiError(404, 'Beam not found');
    }

    if (beam.status !== BeamStatus.LOADED) {
      throw new ApiError(409, `Beam "${beam.beamNumber}" is not currently in LOADED status`);
    }

    const startingMeters = toNum(beam.remainingLengthMeters);
    const endingMeters =
      input.endingMeters !== undefined ? input.endingMeters : startingMeters;

    if (endingMeters > startingMeters) {
      throw new ApiError(
        400,
        `Ending meters (${endingMeters}) cannot exceed current remaining meters (${startingMeters})`,
      );
    }

    const usedMeters = Math.max(0, startingMeters - endingMeters);
    const unloadDate = input.unloadedAt ? new Date(input.unloadedAt) : new Date();
    if (Number.isNaN(unloadDate.getTime())) {
      throw new ApiError(400, 'Invalid unload date and time');
    }
    const outcomeStatus = input.outcomeStatus || BeamStatus.IN_GODOWN;
    const previousMachine = beam.loadedMachineNumber;
    const previousMachineId = beam.loadedMachineId;

    const updatedBeam = await prisma.$transaction(async (tx) => {
      const updated = await tx.beam.update({
        where: { id: beam.id },
        data: {
          remainingLengthMeters: endingMeters,
          status: outcomeStatus,
          unloadedAt: unloadDate,
          loadedMachineId: null,
          loadedMachineNumber: null,
          updatedBy: actor.id,
        },
        include: BEAM_INCLUDE,
      });

      if (previousMachineId) {
        await tx.machine.updateMany({
          where: { id: previousMachineId },
          data: { loadedBeamId: null, updatedBy: actor.id },
        });
      } else if (previousMachine) {
        await tx.machine.updateMany({
          where: {
            factoryId: beam.factoryId,
            normalizedMachineNumber: previousMachine.trim().toUpperCase(),
          },
          data: { loadedBeamId: null, updatedBy: actor.id },
        });
      }

      await tx.beamLoadingHistory.create({
        data: {
          factoryId: beam.factoryId,
          beamId: beam.id,
          machineId: previousMachineId,
          machineNumber: previousMachine,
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

      return updated;
    });

    if (toNum(updatedBeam.remainingLengthMeters) <= toNum(updatedBeam.alertAtMeters, 500)) {
      void telegramService.evaluateAndNotifyBeams([updatedBeam.id]);
    }

    return toSafeBeam(updatedBeam);
  }

  static async getBeamHistory(beamId: string, actor: IUser): Promise<SafeBeamHistory[]> {
    if (!isValidId(beamId)) {
      throw new ApiError(400, 'Invalid Beam ID format');
    }

    const where: Prisma.BeamWhereInput = { id: beamId };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const beam = await prisma.beam.findFirst({ where });
    if (!beam) {
      throw new ApiError(404, 'Beam not found');
    }

    const history = await prisma.beamLoadingHistory.findMany({
      where: { beamId: beam.id, factoryId: beam.factoryId },
      orderBy: { createdAt: 'desc' },
    });

    return history.map(toSafeBeamHistory);
  }

  static async toggleBeamActive(
    id: string,
    isActive: boolean,
    actor: IUser,
  ): Promise<SafeBeam> {
    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Beam ID format');
    }

    const where: Prisma.BeamWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const beam = await prisma.beam.findFirst({ where });
    if (!beam) {
      throw new ApiError(404, 'Beam not found');
    }

    const updated = await prisma.beam.update({
      where: { id: beam.id },
      data: { isActive, updatedBy: actor.id },
      include: BEAM_INCLUDE,
    });

    return toSafeBeam(updated);
  }

  static async deleteBeam(id: string, actor: IUser): Promise<void> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN &&
      actor.role !== UserRole.MANAGER
    ) {
      throw new ApiError(403, 'Insufficient permissions to delete beam');
    }

    if (!isValidId(id)) {
      throw new ApiError(400, 'Invalid Beam ID format');
    }

    const where: Prisma.BeamWhereInput = { id };
    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId) {
        throw new ApiError(403, 'User is not assigned to a factory');
      }
      where.factoryId = actor.factoryId;
    }

    const beam = await prisma.beam.findFirst({ where });
    if (!beam) {
      throw new ApiError(404, 'Beam not found');
    }

    if (beam.status === BeamStatus.LOADED) {
      throw new ApiError(
        400,
        `Cannot delete beam: It is currently loaded on Machine #${beam.loadedMachineNumber || 'unknown'}. Please unload the beam first.`,
      );
    }

    const machineUsingBeam = await prisma.machine.findFirst({
      where: { loadedBeamId: beam.id },
      select: { machineNumber: true },
    });
    if (machineUsingBeam) {
      throw new ApiError(
        400,
        `Cannot delete beam: Machine #${machineUsingBeam.machineNumber} is currently assigned to this beam.`,
      );
    }

    await prisma.$transaction([
      prisma.beamLoadingHistory.deleteMany({ where: { beamId: beam.id } }),
      prisma.beam.delete({ where: { id: beam.id } }),
    ]);
  }
}
