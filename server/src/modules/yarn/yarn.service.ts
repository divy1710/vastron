import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import {
  SafeYarn,
  toSafeYarn,
  normalizeYarnName,
  YarnType,
} from './yarn.model';
import {
  CreateYarnInput,
  UpdateYarnInput,
  QueryYarnInput,
} from './yarn.validation';
import { IUser, UserRole } from '../user/user.model';
import { ApiError } from '../../utils/ApiError';
import { isValidId } from '../../utils/decimal';

export class YarnService {
  static async createYarn(input: CreateYarnInput, actor: IUser): Promise<SafeYarn> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN
    ) {
      throw new ApiError(403, 'Insufficient permissions to create yarn');
    }

    let targetFactoryId: string;
    if (actor.role === UserRole.SUPER_ADMIN) {
      const explicitFactoryId = input.factoryId || actor.factoryId;
      if (!explicitFactoryId) {
        throw ApiError.badRequest('Factory ID is required for Super Admin');
      }
      const factoryExists = await prisma.factory.findUnique({ where: { id: explicitFactoryId } });
      if (!factoryExists || !factoryExists.isActive) {
        throw ApiError.badRequest('Invalid or inactive factory');
      }
      targetFactoryId = factoryExists.id;
    } else {
      if (!actor.factoryId) {
        throw ApiError.badRequest('User is not assigned to a factory');
      }
      targetFactoryId = actor.factoryId;
    }

    const normalized = normalizeYarnName(input.name);

    const existing = await prisma.yarn.findFirst({
      where: {
        factoryId: targetFactoryId,
        normalizedName: normalized,
        denier: input.denier,
        yarnType: input.yarnType,
      },
    });

    if (existing) {
      throw new ApiError(
        409,
        'A yarn with the same name, denier, and type already exists in this factory',
      );
    }

    try {
      const yarn = await prisma.yarn.create({
        data: {
          name: input.name.trim(),
          normalizedName: normalized,
          denier: input.denier,
          yarnType: input.yarnType,
          rate: input.rate,
          rateUnit: input.rateUnit,
          description: input.description?.trim() ?? null,
          factoryId: targetFactoryId,
          isActive: true,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });

      return toSafeYarn(yarn);
    } catch (err: unknown) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ApiError(
          409,
          'A yarn with the same name, denier, and type already exists in this factory',
        );
      }
      throw err;
    }
  }

  static async getYarns(
    query: QueryYarnInput,
    actor: IUser,
  ): Promise<{
    items: SafeYarn[];
    pagination: {
      page: number;
      limit: number;
      totalItems: number;
      totalPages: number;
    };
  }> {
    const where: Prisma.YarnWhereInput = {};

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

    if (query.yarnType && Object.values(YarnType).includes(query.yarnType)) {
      where.yarnType = query.yarnType;
    }

    if (query.search && query.search.trim().length > 0) {
      const trimmedSearch = query.search.trim();
      const parsedNumber = parseFloat(trimmedSearch);

      if (!isNaN(parsedNumber) && Number.isFinite(parsedNumber)) {
        where.OR = [
          { name: { contains: trimmedSearch, mode: 'insensitive' } },
          { denier: parsedNumber },
        ];
      } else {
        where.name = { contains: trimmedSearch, mode: 'insensitive' };
      }
    }

    const page = Math.max(1, query.page);
    const limit = Math.min(100, Math.max(1, query.limit));
    const skip = (page - 1) * limit;

    const allowedSortFields = ['name', 'denier', 'rate', 'createdAt', 'updatedAt'] as const;
    const sortBy = allowedSortFields.includes(query.sortBy as typeof allowedSortFields[number])
      ? query.sortBy
      : 'updatedAt';
    const sortDirection: Prisma.SortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [totalItems, yarns] = await Promise.all([
      prisma.yarn.count({ where }),
      prisma.yarn.findMany({
        where,
        orderBy: { [sortBy]: sortDirection },
        skip,
        take: limit,
      }),
    ]);

    return {
      items: yarns.map(toSafeYarn),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  }

  static async getYarnById(id: string, actor: IUser): Promise<SafeYarn> {
    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid yarn ID');
    }

    const yarn = await prisma.yarn.findUnique({ where: { id } });
    if (!yarn) {
      throw ApiError.notFound('Yarn not found');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      (!actor.factoryId || yarn.factoryId !== actor.factoryId)
    ) {
      throw ApiError.notFound('Yarn not found');
    }

    if (
      (actor.role === UserRole.OPERATOR || actor.role === UserRole.VIEWER) &&
      !yarn.isActive
    ) {
      throw ApiError.notFound('Yarn not found');
    }

    return toSafeYarn(yarn);
  }

  static async updateYarn(
    id: string,
    input: UpdateYarnInput,
    actor: IUser,
  ): Promise<SafeYarn> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN
    ) {
      throw new ApiError(403, 'Insufficient permissions to update yarn');
    }

    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid yarn ID');
    }

    const yarn = await prisma.yarn.findUnique({ where: { id } });
    if (!yarn) {
      throw ApiError.notFound('Yarn not found');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      (!actor.factoryId || yarn.factoryId !== actor.factoryId)
    ) {
      throw ApiError.notFound('Yarn not found');
    }

    const newName = input.name !== undefined ? input.name.trim() : yarn.name;
    const newNormalizedName = normalizeYarnName(newName);
    const newDenier = input.denier !== undefined ? input.denier : yarn.denier;
    const newYarnType = input.yarnType !== undefined ? input.yarnType : yarn.yarnType;

    const duplicate = await prisma.yarn.findFirst({
      where: {
        id: { not: yarn.id },
        factoryId: yarn.factoryId,
        normalizedName: newNormalizedName,
        denier: newDenier,
        yarnType: newYarnType,
      },
    });

    if (duplicate) {
      throw new ApiError(
        409,
        'A yarn with the same name, denier, and type already exists in this factory',
      );
    }

    try {
      const updated = await prisma.yarn.update({
        where: { id: yarn.id },
        data: {
          ...(input.name !== undefined && { name: newName, normalizedName: newNormalizedName }),
          ...(input.denier !== undefined && { denier: input.denier }),
          ...(input.yarnType !== undefined && { yarnType: input.yarnType }),
          ...(input.rate !== undefined && { rate: input.rate }),
          ...(input.rateUnit !== undefined && { rateUnit: input.rateUnit }),
          ...(input.description !== undefined && { description: input.description.trim() }),
          updatedBy: actor.id,
        },
      });
      return toSafeYarn(updated);
    } catch (err: unknown) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ApiError(
          409,
          'A yarn with the same name, denier, and type already exists in this factory',
        );
      }
      throw err;
    }
  }

  static async updateYarnStatus(
    id: string,
    isActive: boolean,
    actor: IUser,
  ): Promise<SafeYarn> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN
    ) {
      throw new ApiError(403, 'Insufficient permissions to change yarn status');
    }

    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid yarn ID');
    }

    const yarn = await prisma.yarn.findUnique({ where: { id } });
    if (!yarn) {
      throw ApiError.notFound('Yarn not found');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      (!actor.factoryId || yarn.factoryId !== actor.factoryId)
    ) {
      throw ApiError.notFound('Yarn not found');
    }

    const updated = await prisma.yarn.update({
      where: { id: yarn.id },
      data: { isActive, updatedBy: actor.id },
    });
    return toSafeYarn(updated);
  }

  static async deleteYarn(id: string, actor: IUser): Promise<void> {
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN
    ) {
      throw new ApiError(403, 'Insufficient permissions to delete yarn');
    }

    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid yarn ID');
    }

    const yarn = await prisma.yarn.findUnique({ where: { id } });
    if (!yarn) {
      throw ApiError.notFound('Yarn not found');
    }

    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      (!actor.factoryId || yarn.factoryId !== actor.factoryId)
    ) {
      throw ApiError.notFound('Yarn not found');
    }

    const usingFabric = await prisma.fabric.findFirst({
      where: {
        OR: [{ warpYarnId: yarn.id }, { weftYarnId: yarn.id }],
      },
      select: { name: true, code: true },
    });
    if (usingFabric) {
      throw ApiError.badRequest(
        `Cannot delete yarn: It is currently used in fabric "${usingFabric.name}" (${usingFabric.code}).`,
      );
    }

    const usingBeam = await prisma.beam.findFirst({
      where: { warpYarnId: yarn.id },
      select: { beamNumber: true },
    });
    if (usingBeam) {
      throw ApiError.badRequest(
        `Cannot delete yarn: Beam #${usingBeam.beamNumber} is currently using this warp yarn.`,
      );
    }

    await prisma.yarn.delete({ where: { id: yarn.id } });
  }
}
