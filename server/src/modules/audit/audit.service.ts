import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { AuditAction } from './audit.model';
import { UserRole } from '../user/user.model';

export interface LogEventParams {
  actor: {
    _id?: string;
    id?: string;
    name: string;
    email: string;
    role: UserRole;
  };
  action: AuditAction | string;
  resourceType: string;
  resourceId?: string;
  factoryId?: string | null;
  factoryName?: string;
  outcome?: 'SUCCESS' | 'FAILURE';
  details?: Record<string, unknown>;
  ipAddress?: string;
}

export interface AuditQueryOptions {
  page?: number;
  limit?: number;
  factoryId?: string;
  action?: string;
  actorId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export class AuditService {
  async logEvent(params: LogEventParams): Promise<void> {
    try {
      const actorId = params.actor.id || params.actor._id;
      if (!actorId) return;

      const sanitizedDetails = params.details ? { ...params.details } : undefined;
      if (sanitizedDetails) {
        delete sanitizedDetails.password;
        delete sanitizedDetails.passwordHash;
        delete sanitizedDetails.token;
        delete sanitizedDetails.refreshToken;
      }

      await prisma.auditLog.create({
        data: {
          actorId: actorId.toString(),
          actorName: params.actor.name,
          actorEmail: params.actor.email,
          actorRole: params.actor.role,
          factoryId: params.factoryId ? params.factoryId.toString() : null,
          factoryName: params.factoryName ?? null,
          action: params.action,
          resourceType: params.resourceType,
          resourceId: params.resourceId ?? null,
          outcome: params.outcome || 'SUCCESS',
          details: sanitizedDetails ? (sanitizedDetails as Prisma.InputJsonValue) : Prisma.JsonNull,
          ipAddress: params.ipAddress ?? null,
        },
      });
    } catch (err) {
      console.warn('[AuditService] Failed to record audit log event:', err);
    }
  }

  async listLogs(options: AuditQueryOptions) {
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.AuditLogWhereInput = {};

    if (options.factoryId) {
      where.factoryId = options.factoryId;
    }
    if (options.action) {
      where.action = options.action;
    }
    if (options.actorId) {
      where.actorId = options.actorId;
    }

    if (options.startDate || options.endDate) {
      const createdAt: Prisma.DateTimeFilter = {};
      if (options.startDate) {
        createdAt.gte = new Date(options.startDate);
      }
      if (options.endDate) {
        const end = new Date(options.endDate);
        end.setHours(23, 59, 59, 999);
        createdAt.lte = end;
      }
      where.createdAt = createdAt;
    }

    if (options.search) {
      const term = options.search.trim();
      where.OR = [
        { actorName: { contains: term, mode: 'insensitive' } },
        { actorEmail: { contains: term, mode: 'insensitive' } },
        { action: { contains: term, mode: 'insensitive' } },
        { resourceType: { contains: term, mode: 'insensitive' } },
        { factoryName: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return {
      logs: logs.map((l) => ({
        ...l,
        _id: l.id,
        id: l.id,
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}

export const auditService = new AuditService();
