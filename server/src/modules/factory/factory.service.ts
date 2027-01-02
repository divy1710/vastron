import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { FactoryStatus, DEFAULT_FACTORY_MODULE_ACCESS, getFactoryModuleAccess, toFactoryDTO } from './factory.model';
import { isValidModuleKey, ModuleKey } from '../../config/modules';
import { UserRole } from '../user/user.model';
import { auditService } from '../audit/audit.service';
import { ApiError } from '../../utils/ApiError';
import { isValidId } from '../../utils/decimal';

export interface CreateFactoryInput {
  name: string;
  code: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  phone?: string;
  email?: string;
  logo?: string | null;
  timezone?: string;
  status?: FactoryStatus;
  telegramChatId?: string | null;
  telegramEnabled?: boolean;
}

export interface UpdateFactoryInput {
  name?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  phone?: string;
  email?: string;
  logo?: string | null;
  timezone?: string;
  status?: FactoryStatus;
  telegramChatId?: string | null;
  telegramEnabled?: boolean;
}

export interface ListFactoriesQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'ACTIVE' | 'INACTIVE' | 'ALL';
}

export class FactoryService {
  async listFactories(query: ListFactoriesQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.FactoryWhereInput = {};
    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.search) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { code: { contains: term, mode: 'insensitive' } },
        { city: { contains: term, mode: 'insensitive' } },
        { state: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [factories, total] = await Promise.all([
      prisma.factory.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          _count: { select: { users: true, machines: true } },
          users: {
            where: { role: UserRole.FACTORY_ADMIN },
            take: 1,
            select: { id: true, name: true, email: true, lastLoginAt: true },
          },
        },
      }),
      prisma.factory.count({ where }),
    ]);

    const enrichedFactories = factories.map((f) => {
      const adminUser = f.users[0] ?? null;
      return {
        id: f.id,
        name: f.name,
        code: f.code,
        factoryName: f.name,
        factoryCode: f.code,
        address: f.address,
        city: f.city || '',
        state: f.state || '',
        country: f.country || 'India',
        phone: f.phone,
        contactNumber: f.phone,
        email: f.email,
        contactEmail: f.email,
        logo: f.logo,
        timezone: f.timezone,
        status: f.status || (f.isActive ? 'ACTIVE' : 'INACTIVE'),
        isActive: f.isActive,
        userCount: f._count.users,
        machineCount: f._count.machines,
        admin: adminUser
          ? {
              id: adminUser.id,
              name: adminUser.name,
              email: adminUser.email,
              lastLoginAt: adminUser.lastLoginAt,
            }
          : null,
        createdAt: f.createdAt,
        updatedAt: f.updatedAt,
      };
    });

    return {
      factories: enrichedFactories,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async createFactory(input: CreateFactoryInput, actor: { id?: string; _id?: string; name: string; email: string; role: UserRole }) {
    const normalizedCode = input.code.trim().toUpperCase();
    const existing = await prisma.factory.findUnique({ where: { code: normalizedCode } });
    if (existing) {
      throw ApiError.badRequest(`Factory with code "${normalizedCode}" already exists.`);
    }

    const status = input.status || 'ACTIVE';
    const factory = await prisma.factory.create({
      data: {
        name: input.name.trim(),
        code: normalizedCode,
        address: input.address?.trim() ?? null,
        city: input.city?.trim() || '',
        state: input.state?.trim() || '',
        country: input.country?.trim() || 'India',
        phone: input.phone?.trim() ?? null,
        email: input.email ? input.email.trim().toLowerCase() : null,
        logo: input.logo ?? null,
        timezone: input.timezone?.trim() || 'Asia/Kolkata',
        moduleAccess: DEFAULT_FACTORY_MODULE_ACCESS,
        status,
        isActive: status === 'ACTIVE',
        createdBy: actor.id || actor._id || null,
      },
    });

    await auditService.logEvent({
      actor,
      action: 'FACTORY_CREATED',
      resourceType: 'Factory',
      resourceId: factory.id,
      factoryId: factory.id,
      factoryName: factory.name,
      details: { name: factory.name, code: factory.code, status: factory.status },
    });

    return toFactoryDTO(factory);
  }

  async getFactoryDetails(id: string) {
    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid factory identifier.');
    }

    const factory = await prisma.factory.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            machines: true,
            yarns: true,
            fabrics: true,
            beams: true,
            productionSheets: true,
          },
        },
        users: {
          where: { role: UserRole.FACTORY_ADMIN },
          select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true },
        },
        auditLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            createdAt: true,
            timestamp: true,
            actorName: true,
            action: true,
            resourceType: true,
            outcome: true,
          },
        },
      },
    });

    if (!factory) {
      throw ApiError.notFound('Factory not found.');
    }

    return {
      id: factory.id,
      name: factory.name,
      code: factory.code,
      factoryName: factory.name,
      factoryCode: factory.code,
      address: factory.address,
      city: factory.city || '',
      state: factory.state || '',
      country: factory.country || 'India',
      phone: factory.phone,
      contactNumber: factory.phone,
      email: factory.email,
      contactEmail: factory.email,
      logo: factory.logo,
      timezone: factory.timezone,
      status: factory.status || (factory.isActive ? 'ACTIVE' : 'INACTIVE'),
      isActive: factory.isActive,
      productionPreferences: factory.productionPreferences,
      counts: {
        users: factory._count.users,
        machines: factory._count.machines,
        yarns: factory._count.yarns,
        fabrics: factory._count.fabrics,
        beams: factory._count.beams,
        productionSheets: factory._count.productionSheets,
      },
      admins: factory.users,
      recentActivity: factory.auditLogs.map((log) => ({
        id: log.id,
        timestamp: log.createdAt || log.timestamp,
        actorName: log.actorName,
        action: log.action,
        resourceType: log.resourceType,
        outcome: log.outcome,
      })),
      createdAt: factory.createdAt,
      updatedAt: factory.updatedAt,
    };
  }

  async updateFactory(id: string, input: UpdateFactoryInput, actor: { id?: string; _id?: string; name: string; email: string; role: UserRole }) {
    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid factory identifier.');
    }

    const existing = await prisma.factory.findUnique({ where: { id } });
    if (!existing) {
      throw ApiError.notFound('Factory not found.');
    }

    const data: Prisma.FactoryUpdateInput = {};
    if (input.name) data.name = input.name.trim();
    if (input.address !== undefined) data.address = input.address.trim();
    if (input.city !== undefined) data.city = input.city.trim();
    if (input.state !== undefined) data.state = input.state.trim();
    if (input.country !== undefined) data.country = input.country.trim();
    if (input.phone !== undefined) data.phone = input.phone.trim();
    if (input.email !== undefined) {
      data.email = input.email ? input.email.trim().toLowerCase() : null;
    }
    if (input.logo !== undefined) data.logo = input.logo || null;
    if (input.timezone) data.timezone = input.timezone.trim();
    if (input.status) {
      data.status = input.status;
      data.isActive = input.status === 'ACTIVE';
    }
    if (input.telegramChatId !== undefined) {
      data.telegramChatId = input.telegramChatId ? input.telegramChatId.trim() : null;
    }
    if (input.telegramEnabled !== undefined) {
      data.telegramEnabled = input.telegramEnabled;
    }

    const factory = await prisma.factory.update({ where: { id }, data });

    await auditService.logEvent({
      actor,
      action: 'FACTORY_UPDATED',
      resourceType: 'Factory',
      resourceId: factory.id,
      factoryId: factory.id,
      factoryName: factory.name,
      details: { name: factory.name, status: factory.status },
    });

    return toFactoryDTO(factory);
  }

  async setFactoryStatus(id: string, status: FactoryStatus, actor: { id?: string; _id?: string; name: string; email: string; role: UserRole }) {
    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid factory identifier.');
    }

    const existing = await prisma.factory.findUnique({ where: { id } });
    if (!existing) {
      throw ApiError.notFound('Factory not found.');
    }

    const factory = await prisma.factory.update({
      where: { id },
      data: { status, isActive: status === 'ACTIVE' },
    });

    const action = status === 'ACTIVE' ? 'FACTORY_ACTIVATED' : 'FACTORY_DEACTIVATED';
    await auditService.logEvent({
      actor,
      action,
      resourceType: 'Factory',
      resourceId: factory.id,
      factoryId: factory.id,
      factoryName: factory.name,
      details: { status },
    });

    return toFactoryDTO(factory);
  }

  async getFactoryModules(id: string) {
    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid factory identifier.');
    }

    const factory = await prisma.factory.findUnique({ where: { id } });
    if (!factory) {
      throw ApiError.notFound('Factory not found.');
    }

    return {
      factoryId: factory.id,
      factoryName: factory.name,
      factoryCode: factory.code,
      factoryStatus: factory.status,
      modules: getFactoryModuleAccess(factory),
    };
  }

  async updateFactoryModules(id: string, moduleUpdates: Record<string, boolean>, actor: { id?: string; _id?: string; name: string; email: string; role: UserRole }) {
    if (!isValidId(id)) {
      throw ApiError.badRequest('Invalid factory identifier.');
    }

    const factory = await prisma.factory.findUnique({ where: { id } });
    if (!factory) {
      throw ApiError.notFound('Factory not found.');
    }

    for (const [key, value] of Object.entries(moduleUpdates)) {
      if (!isValidModuleKey(key)) {
        throw ApiError.badRequest(`Invalid module identifier: '${key}'.`);
      }
      if (typeof value !== 'boolean') {
        throw ApiError.badRequest(`Module '${key}' value must be a boolean.`);
      }
    }

    const previousAccess = getFactoryModuleAccess(factory);
    const updatedAccess = { ...previousAccess };

    for (const [key, value] of Object.entries(moduleUpdates)) {
      updatedAccess[key as ModuleKey] = value;
    }

    await prisma.factory.update({
      where: { id },
      data: { moduleAccess: updatedAccess as unknown as Prisma.InputJsonValue },
    });

    for (const [key, newValue] of Object.entries(moduleUpdates)) {
      const prevValue = previousAccess[key as ModuleKey];
      if (prevValue !== newValue) {
        const action = newValue ? 'FACTORY_MODULE_ENABLED' : 'FACTORY_MODULE_DISABLED';
        await auditService.logEvent({
          actor,
          action,
          resourceType: 'FACTORY',
          resourceId: factory.id,
          factoryId: factory.id,
          factoryName: factory.name,
          details: { module: key, previousValue: prevValue, newValue },
        });
      }
    }

    return {
      factoryId: factory.id,
      factoryName: factory.name,
      factoryCode: factory.code,
      factoryStatus: factory.status,
      modules: updatedAccess,
    };
  }
}

export const factoryService = new FactoryService();
