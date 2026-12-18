import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import {
  SafeFabric,
  toSafeFabric,
  normalizeFabricName,
  normalizeFabricCode,
} from './fabric.model';
import { BeamStatus } from '../beam/beam.model';
import {
  CreateFabricInput,
  UpdateFabricInput,
  QueryFabricInput,
} from './fabric.validation';
import { IUser, UserRole } from '../user/user.model';
import { ApiError } from '../../utils/ApiError';
import { isValidId } from '../../utils/decimal';

const FABRIC_YARN_INCLUDE = {
  warpYarn: { select: { id: true, name: true, denier: true, yarnType: true } },
  weftYarn: { select: { id: true, name: true, denier: true, yarnType: true } },
} as const;

async function validateYarnForFactory(
  yarnId: string,
  factoryId: string,
  role: string,
): Promise<void> {
  if (!isValidId(yarnId)) {
    throw ApiError.badRequest(`Invalid yarn ID: ${yarnId}`);
  }
  const yarn = await prisma.yarn.findUnique({ where: { id: yarnId } });
  if (!yarn) {
    throw ApiError.badRequest(`Yarn not found: ${yarnId}`);
  }
  if (yarn.factoryId !== factoryId) {
    throw ApiError.badRequest('Yarn does not belong to this factory');
  }
  if (!yarn.isActive && role !== UserRole.SUPER_ADMIN) {
    throw ApiError.badRequest('Selected yarn is inactive');
  }
}

export class FabricService {
  static async createFabric(input: CreateFabricInput, actor: IUser): Promise<SafeFabric> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN
    ) {
      throw new ApiError(403, 'Insufficient permissions to create fabric');
    }

    let targetFactoryId: string;
    if (actor.role === UserRole.SUPER_ADMIN) {
      const explicitFactoryId = input.factoryId ?? actor.factoryId;
      if (!explicitFactoryId) {
        throw ApiError.badRequest('Factory ID is required for Super Admin');
      }
      const factory = await prisma.factory.findUnique({ where: { id: explicitFactoryId } });
      if (!factory || !factory.isActive) {
        throw ApiError.badRequest('Invalid or inactive factory');
      }
      targetFactoryId = factory.id;
    } else {
      if (!actor.factoryId) {
        throw ApiError.badRequest('User is not assigned to a factory');
      }
      targetFactoryId = actor.factoryId;
    }

    await validateYarnForFactory(input.warpYarnId, targetFactoryId, actor.role);
    await validateYarnForFactory(input.weftYarnId, targetFactoryId, actor.role);

    const normalizedName = normalizeFabricName(input.name);
    const normalizedCode = normalizeFabricCode(input.code);

    const dupCode = await prisma.fabric.findFirst({
      where: { factoryId: targetFactoryId, normalizedCode },
    });
    if (dupCode) {
      throw new ApiError(409, `Fabric code "${input.code}" already exists in this factory`);
    }

    const dupName = await prisma.fabric.findFirst({
      where: { factoryId: targetFactoryId, normalizedName },
    });
    if (dupName) {
      throw new ApiError(409, `Fabric name "${input.name}" already exists in this factory`);
    }

    try {
      const fabric = await prisma.fabric.create({
        data: {
          name: input.name.trim(),
          normalizedName,
          code: input.code.trim().toUpperCase(),
          normalizedCode,
          warpYarnId: input.warpYarnId,
          weftYarnId: input.weftYarnId,
          ppi: input.ppi,
          panno: input.panno,
          wastagePercent: input.wastagePercent,
          recommendedRpm: input.recommendedRpm ?? null,
          description: input.description?.trim() ?? null,
          factoryId: targetFactoryId,
          isActive: true,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        include: FABRIC_YARN_INCLUDE,
      });

      return toSafeFabric(fabric);
    } catch (err: unknown) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ApiError(409, 'A fabric with the same name or code already exists in this factory');
      }
      throw err;
    }
  }

  static async getFabrics(
    query: QueryFabricInput,
    actor: IUser,
  ): Promise<{
    items: SafeFabric[];
    pagination: {
      page: number;
      limit: number;
      totalItems: number;
      totalPages: number;
    };
  }> {
    const where: Prisma.FabricWhereInput = {};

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

    if (query.search && query.search.trim().length > 0) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { code: { contains: term, mode: 'insensitive' } },
      ];
    }

    const page = Math.max(1, query.page);
    const limit = Math.min(100, Math.max(1, query.limit));
    const skip = (page - 1) * limit;

    const allowedSortFields = ['name', 'code', 'ppi', 'panno', 'createdAt', 'updatedAt'] as const;
    const sortBy = allowedSortFields.includes(query.sortBy as typeof allowedSortFields[number])
      ? query.sortBy
      : 'updatedAt';
    const sortDirection: Prisma.SortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [totalItems, fabrics] = await Promise.all([
      prisma.fabric.count({ where }),
      prisma.fabric.findMany({
        where,
        orderBy: { [sortBy]: sortDirection },
        skip,
        take: limit,
        include: FABRIC_YARN_INCLUDE,
      }),
    ]);

    return {
      items: fabrics.map(toSafeFabric),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  }

  static async getFabricById(id: string, actor: IUser): Promise<SafeFabric> {
    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid fabric ID');
    }

    const fabric = await prisma.fabric.findUnique({ where: { id }, include: FABRIC_YARN_INCLUDE });
    if (!fabric) {
      throw ApiError.notFound('Fabric not found');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      (!actor.factoryId || fabric.factoryId !== actor.factoryId)
    ) {
      throw ApiError.notFound('Fabric not found');
    }

    if (
      (actor.role === UserRole.OPERATOR || actor.role === UserRole.VIEWER) &&
      !fabric.isActive
    ) {
      throw ApiError.notFound('Fabric not found');
    }

    return toSafeFabric(fabric);
  }

  static async updateFabric(
    id: string,
    input: UpdateFabricInput,
    actor: IUser,
  ): Promise<SafeFabric> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN
    ) {
      throw new ApiError(403, 'Insufficient permissions to update fabric');
    }

    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid fabric ID');
    }

    const fabric = await prisma.fabric.findUnique({ where: { id }, include: FABRIC_YARN_INCLUDE });
    if (!fabric) {
      throw ApiError.notFound('Fabric not found');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      (!actor.factoryId || fabric.factoryId !== actor.factoryId)
    ) {
      throw ApiError.notFound('Fabric not found');
    }

    if (input.warpYarnId !== undefined) {
      await validateYarnForFactory(input.warpYarnId, fabric.factoryId, actor.role);
    }
    if (input.weftYarnId !== undefined) {
      await validateYarnForFactory(input.weftYarnId, fabric.factoryId, actor.role);
    }

    const data: Prisma.FabricUpdateInput = { updatedBy: actor.id };

    if (input.code !== undefined) {
      const newNormalizedCode = normalizeFabricCode(input.code);
      const dupCode = await prisma.fabric.findFirst({
        where: {
          id: { not: fabric.id },
          factoryId: fabric.factoryId,
          normalizedCode: newNormalizedCode,
        },
      });
      if (dupCode) {
        throw new ApiError(409, `Fabric code "${input.code}" already exists in this factory`);
      }
      data.code = input.code.trim().toUpperCase();
      data.normalizedCode = newNormalizedCode;
    }

    if (input.name !== undefined) {
      const newNormalizedName = normalizeFabricName(input.name);
      const dupName = await prisma.fabric.findFirst({
        where: {
          id: { not: fabric.id },
          factoryId: fabric.factoryId,
          normalizedName: newNormalizedName,
        },
      });
      if (dupName) {
        throw new ApiError(409, `Fabric name "${input.name}" already exists in this factory`);
      }
      data.name = input.name.trim();
      data.normalizedName = newNormalizedName;
    }

    if (input.warpYarnId !== undefined) data.warpYarn = { connect: { id: input.warpYarnId } };
    if (input.weftYarnId !== undefined) data.weftYarn = { connect: { id: input.weftYarnId } };
    if (input.ppi !== undefined) data.ppi = input.ppi;
    if (input.panno !== undefined) data.panno = input.panno;
    if (input.wastagePercent !== undefined) data.wastagePercent = input.wastagePercent;
    if (input.recommendedRpm !== undefined) data.recommendedRpm = input.recommendedRpm;
    if (input.description !== undefined) data.description = input.description.trim();

    try {
      const updated = await prisma.fabric.update({ where: { id: fabric.id }, data, include: FABRIC_YARN_INCLUDE });
      return toSafeFabric(updated);
    } catch (err: unknown) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ApiError(409, 'A fabric with the same name or code already exists in this factory');
      }
      throw err;
    }
  }

  static async updateFabricStatus(
    id: string,
    isActive: boolean,
    actor: IUser,
  ): Promise<SafeFabric> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN
    ) {
      throw new ApiError(403, 'Insufficient permissions to change fabric status');
    }

    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid fabric ID');
    }

    const fabric = await prisma.fabric.findUnique({ where: { id }, include: FABRIC_YARN_INCLUDE });
    if (!fabric) {
      throw ApiError.notFound('Fabric not found');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      (!actor.factoryId || fabric.factoryId !== actor.factoryId)
    ) {
      throw ApiError.notFound('Fabric not found');
    }

    const updated = await prisma.fabric.update({
      where: { id: fabric.id },
      data: { isActive, updatedBy: actor.id },
      include: FABRIC_YARN_INCLUDE,
    });
    return toSafeFabric(updated);
  }

  static async deleteFabric(id: string, actor: IUser): Promise<void> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN
    ) {
      throw new ApiError(403, 'Insufficient permissions to delete fabric');
    }

    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid fabric ID');
    }

    const fabric = await prisma.fabric.findUnique({ where: { id }, include: FABRIC_YARN_INCLUDE });
    if (!fabric) {
      throw ApiError.notFound('Fabric not found');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      (!actor.factoryId || fabric.factoryId !== actor.factoryId)
    ) {
      throw ApiError.notFound('Fabric not found');
    }

    const usingMachine = await prisma.machine.findFirst({
      where: { fabricId: fabric.id, isActive: true },
      select: { machineNumber: true },
    });
    if (usingMachine) {
      throw ApiError.badRequest(
        `Cannot delete fabric: It is currently assigned to Machine #${usingMachine.machineNumber}.`,
      );
    }

    const usingBeam = await prisma.beam.findFirst({
      where: {
        fabricId: fabric.id,
        status: { in: [BeamStatus.IN_GODOWN, BeamStatus.LOADED] },
      },
      select: { beamNumber: true, status: true },
    });
    if (usingBeam) {
      throw ApiError.badRequest(
        `Cannot delete fabric: Beam #${usingBeam.beamNumber} (${usingBeam.status}) is currently assigned to this fabric.`,
      );
    }

    await prisma.fabric.delete({ where: { id: fabric.id } });
  }
}
