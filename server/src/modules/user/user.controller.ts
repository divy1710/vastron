import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';

import { UserRole, toSafeUser, outranks } from './user.model';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';
import { auditService } from '../audit/audit.service';
import { isValidId } from '../../utils/decimal';
import {
  createUserSchema,
  updateUserSchema,
  statusChangeSchema,
  userListQuerySchema,
} from '../auth/auth.schemas';

const BCRYPT_ROUNDS = 12;

export const listUsers = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = userListQuerySchema.safeParse(req.query);
    if (!parsed.success) return next(ApiError.badRequest('Invalid query parameters'));
    const { page, limit, search, role, isActive } = parsed.data;

    const actor = req.user!;
    const where: Prisma.UserWhereInput = {};

    if (actor.role === UserRole.FACTORY_ADMIN) {
      where.factoryId = actor.factoryId ?? undefined;
    } else if (actor.role === UserRole.SUPER_ADMIN && isValidId(req.query.factoryId as string)) {
      where.factoryId = req.query.factoryId as string;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (role) where.role = role as UserRole;
    if (isActive !== undefined) where.isActive = isActive;

    const skip = (page - 1) * limit;
    const [users, total] = await Promise.all([
      prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: limit }),
      prisma.user.count({ where }),
    ]);

    res.status(200).json(
      new ApiResponse('Users retrieved', {
        users: users.map(toSafeUser),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      }).toJSON(),
    );
  } catch (err) {
    next(err);
  }
};

export const getUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    if (!isValidId(id)) return next(ApiError.notFound('User not found'));

    const actor = req.user!;
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return next(ApiError.notFound('User not found'));

    if (
      actor.role === UserRole.FACTORY_ADMIN &&
      user.factoryId !== actor.factoryId
    ) {
      return next(ApiError.notFound('User not found'));
    }

    res.status(200).json(new ApiResponse('User retrieved', { user: toSafeUser(user) }).toJSON());
  } catch (err) {
    next(err);
  }
};

export const createUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(ApiError.badRequest(parsed.error.issues.map((i) => i.message).join('; ')));
    }
    const { name, email, password, role: roleStr, factoryId } = parsed.data;
    const actor = req.user!;

    if (!Object.values(UserRole).includes(roleStr as UserRole)) {
      return next(ApiError.badRequest('Invalid role'));
    }
    const targetRole = roleStr as UserRole;

    if (!outranks(actor.role, targetRole) && actor.role !== targetRole) {
      if (actor.role !== UserRole.SUPER_ADMIN) {
        return next(new ApiError(403, 'Cannot assign a role equal to or higher than your own'));
      }
    }

    if (
      actor.role === UserRole.FACTORY_ADMIN &&
      (targetRole === UserRole.SUPER_ADMIN || targetRole === UserRole.FACTORY_ADMIN)
    ) {
      return next(new ApiError(403, 'Factory Admin cannot create administrative roles'));
    }

    let resolvedFactoryId: string | undefined = factoryId;
    if (actor.role === UserRole.FACTORY_ADMIN) {
      resolvedFactoryId = actor.factoryId ?? undefined;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) return next(new ApiError(409, 'Email already in use'));

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await prisma.user.create({
      data: {
        name,
        email: normalizedEmail,
        passwordHash,
        role: targetRole,
        factoryId: resolvedFactoryId || null,
        isActive: true,
      },
    });

    await auditService.logEvent({
      actor: { id: actor.id, name: actor.name, email: actor.email, role: actor.role },
      action: 'USER_CREATED',
      resourceType: 'USER',
      resourceId: user.id,
      factoryId: resolvedFactoryId,
      details: { name: user.name, email: user.email, role: user.role },
      ipAddress: req.ip,
    });

    res.status(201).json(new ApiResponse('User created', { user: toSafeUser(user) }).toJSON());
  } catch (err) {
    next(err);
  }
};

export const updateUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    if (!isValidId(id)) return next(ApiError.notFound('User not found'));

    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(ApiError.badRequest(parsed.error.issues.map((i) => i.message).join('; ')));
    }

    const actor = req.user!;
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return next(ApiError.notFound('User not found'));

    if (actor.role === UserRole.FACTORY_ADMIN && target.factoryId !== actor.factoryId) {
      return next(ApiError.notFound('User not found'));
    }

    if (target.id === actor.id) {
      return next(new ApiError(403, 'Use /auth/me to update your own profile'));
    }

    const { name, email, factoryId } = parsed.data;
    if (factoryId !== undefined && actor.role !== UserRole.SUPER_ADMIN) {
      return next(new ApiError(403, 'Only Super Admin can reassign user factories'));
    }

    const normalizedEmail = email?.toLowerCase().trim();
    if (normalizedEmail && normalizedEmail !== target.email) {
      const taken = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (taken) return next(new ApiError(409, 'Email already in use'));
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(name && { name }),
        ...(normalizedEmail && { email: normalizedEmail }),
        ...(factoryId !== undefined && { factoryId: factoryId || null }),
      },
    });

    await auditService.logEvent({
      actor: { id: actor.id, name: actor.name, email: actor.email, role: actor.role },
      action: 'USER_UPDATED',
      resourceType: 'USER',
      resourceId: target.id,
      factoryId: updated.factoryId ?? target.factoryId,
      details: { updatedFields: Object.keys(parsed.data) },
      ipAddress: req.ip,
    });

    res.status(200).json(new ApiResponse('User updated', { user: toSafeUser(updated) }).toJSON());
  } catch (err) {
    next(err);
  }
};

export const changeUserStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    if (!isValidId(id)) return next(ApiError.notFound('User not found'));

    const parsed = statusChangeSchema.safeParse(req.body);
    if (!parsed.success) return next(ApiError.badRequest('isActive must be a boolean'));

    const actor = req.user!;
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return next(ApiError.notFound('User not found'));

    if (target.id === actor.id) {
      return next(new ApiError(403, 'Cannot change your own active status'));
    }

    if (actor.role === UserRole.FACTORY_ADMIN && target.factoryId !== actor.factoryId) {
      return next(ApiError.notFound('User not found'));
    }

    if (!parsed.data.isActive && target.role === UserRole.FACTORY_ADMIN) {
      const activeAdminCount = await prisma.user.count({
        where: {
          factoryId: target.factoryId,
          role: UserRole.FACTORY_ADMIN,
          isActive: true,
          id: { not: target.id },
        },
      });
      if (activeAdminCount === 0) {
        return next(new ApiError(409, 'Cannot deactivate the last active factory administrator'));
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: parsed.data.isActive },
    });

    await auditService.logEvent({
      actor: { id: actor.id, name: actor.name, email: actor.email, role: actor.role },
      action: 'USER_STATUS_CHANGED',
      resourceType: 'USER',
      resourceId: target.id,
      factoryId: target.factoryId,
      details: { isActive: parsed.data.isActive },
      ipAddress: req.ip,
    });

    res.status(200).json(
      new ApiResponse(
        `User ${parsed.data.isActive ? 'activated' : 'deactivated'}`,
        { user: toSafeUser(updated) },
      ).toJSON(),
    );
  } catch (err) {
    next(err);
  }
};
