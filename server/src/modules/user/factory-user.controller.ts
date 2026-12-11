import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { UserRole, toSafeUser, IUserModulePermissions } from './user.model';
import { getFactoryModuleAccess } from '../factory/factory.model';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';
import { auditService } from '../audit/audit.service';
import { isValidModuleKey, ModuleKey } from '../../config/modules';
import { isValidId } from '../../utils/decimal';
import {
  createFactoryUserSchema,
  updateFactoryUserSchema,
  resetPasswordSchema,
  statusChangeSchema,
  userListQuerySchema,
} from '../auth/auth.schemas';

const BCRYPT_ROUNDS = 12;

export class FactoryUserController {
  async listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = userListQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        return next(ApiError.badRequest('Invalid query parameters'));
      }
      const { page, limit, search, role, isActive } = parsed.data;
      const actor = req.user!;

      let targetFactoryId: string | undefined;
      if (actor.role === UserRole.SUPER_ADMIN && isValidId(req.query.factoryId as string)) {
        targetFactoryId = req.query.factoryId as string;
      } else {
        targetFactoryId = actor.factoryId ?? undefined;
      }

      if (!targetFactoryId) {
        return next(ApiError.forbidden('User does not belong to any factory'));
      }

      const where: Prisma.UserWhereInput = { factoryId: targetFactoryId };

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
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
        new ApiResponse('Factory users retrieved', {
          users: users.map(toSafeUser),
          pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        }).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }

  async getUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      if (!isValidId(id)) return next(ApiError.notFound('User not found'));

      const actor = req.user!;
      const where: Prisma.UserWhereInput = { id };
      if (actor.role !== UserRole.SUPER_ADMIN) {
        where.factoryId = actor.factoryId ?? undefined;
      }

      const user = await prisma.user.findFirst({ where });
      if (!user) return next(ApiError.notFound('User not found'));

      res.status(200).json(new ApiResponse('User retrieved', { user: toSafeUser(user) }).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async createUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = createFactoryUserSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const actor = req.user!;
      const { name, email, phone, password, role, modulePermissions, isActive } = parsed.data;

      if (role === (UserRole.SUPER_ADMIN as unknown)) {
        return next(ApiError.forbidden('Cannot create a Super Admin account'));
      }

      let factoryId: string | undefined;
      if (actor.role === UserRole.SUPER_ADMIN && req.body.factoryId) {
        factoryId = req.body.factoryId as string;
      } else {
        factoryId = actor.factoryId ?? undefined;
      }

      if (!factoryId) {
        return next(ApiError.forbidden('Factory assignment is required'));
      }

      const factory = await prisma.factory.findUnique({ where: { id: factoryId } });
      if (!factory) {
        return next(ApiError.notFound('Factory not found'));
      }

      const factoryModules = getFactoryModuleAccess(factory);
      const sanitizedPermissions: IUserModulePermissions = {};
      if (role === UserRole.FABRIC_INSPECTOR) {
        if (factoryModules.fabric_defect !== true) {
          return next(
            ApiError.badRequest(
              "Cannot create a Mending / Folding worker because 'fabric_defect' is disabled for this factory.",
            ),
          );
        }
        sanitizedPermissions.fabric_defect = true;
      } else if (modulePermissions && typeof modulePermissions === 'object') {
        for (const [modKey, isGranted] of Object.entries(modulePermissions)) {
          if (!isValidModuleKey(modKey)) {
            return next(ApiError.badRequest(`Invalid module key: ${modKey}`));
          }
          if (isGranted === true && factoryModules[modKey as ModuleKey] !== true) {
            return next(
              ApiError.badRequest(
                `Cannot grant module '${modKey}' because it is disabled for this factory. Contact Super Admin.`,
              ),
            );
          }
          sanitizedPermissions[modKey as ModuleKey] = Boolean(isGranted);
        }
      }

      const normalizedEmail = email.toLowerCase().trim();
      const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existingUser) {
        return next(new ApiError(409, 'Email already in use'));
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const newUser = await prisma.user.create({
        data: {
          name,
          email: normalizedEmail,
          phone: phone || '',
          passwordHash,
          role: role as UserRole,
          factoryId,
          modulePermissions: sanitizedPermissions as Prisma.InputJsonValue,
          isActive: isActive !== false,
        },
      });

      await auditService.logEvent({
        actor,
        action: 'USER_CREATED',
        resourceType: 'USER',
        resourceId: newUser.id,
        factoryId,
        factoryName: factory.name,
        details: {
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          modulePermissions: sanitizedPermissions,
        },
      });

      res.status(201).json(new ApiResponse('User created successfully', { user: toSafeUser(newUser) }).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async updateUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      if (!isValidId(id)) return next(ApiError.notFound('User not found'));

      const parsed = updateFactoryUserSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const actor = req.user!;
      const where: Prisma.UserWhereInput = { id };
      if (actor.role !== UserRole.SUPER_ADMIN) {
        where.factoryId = actor.factoryId ?? undefined;
      }

      const target = await prisma.user.findFirst({ where });
      if (!target) return next(ApiError.notFound('User not found'));

      if (target.role === UserRole.SUPER_ADMIN && actor.role !== UserRole.SUPER_ADMIN) {
        return next(ApiError.forbidden('Cannot modify Super Admin accounts'));
      }

      const { name, email, phone, role } = parsed.data;
      if (role && role === (UserRole.SUPER_ADMIN as unknown) && actor.role !== UserRole.SUPER_ADMIN) {
        return next(ApiError.forbidden('Cannot elevate user to Super Admin'));
      }

      const normalizedEmail = email?.toLowerCase().trim();
      if (normalizedEmail && normalizedEmail !== target.email) {
        const taken = await prisma.user.findFirst({
          where: { email: normalizedEmail, id: { not: target.id } },
        });
        if (taken) return next(new ApiError(409, 'Email already in use'));
      }

      const previousRole = target.role;
      const updated = await prisma.user.update({
        where: { id: target.id },
        data: {
          ...(name && { name }),
          ...(normalizedEmail && { email: normalizedEmail }),
          ...(phone !== undefined && { phone }),
          ...(role && { role: role as UserRole }),
          ...(role === UserRole.FABRIC_INSPECTOR && {
            modulePermissions: { fabric_defect: true } as Prisma.InputJsonValue,
          }),
        },
      });

      if (role && role !== previousRole) {
        await auditService.logEvent({
          actor,
          action: 'USER_ROLE_CHANGED',
          resourceType: 'USER',
          resourceId: updated.id,
          factoryId: updated.factoryId,
          details: { previousRole, newRole: role },
        });
      } else {
        await auditService.logEvent({
          actor,
          action: 'USER_UPDATED',
          resourceType: 'USER',
          resourceId: updated.id,
          factoryId: updated.factoryId,
          details: { updatedFields: Object.keys(parsed.data) },
        });
      }

      res.status(200).json(new ApiResponse('User updated successfully', { user: toSafeUser(updated) }).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async updateUserPermissions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      if (!isValidId(id)) return next(ApiError.notFound('User not found'));

      const body = req.body;
      const rawPermissions = body?.permissions && typeof body.permissions === 'object' ? body.permissions : body;

      if (!rawPermissions || typeof rawPermissions !== 'object' || Object.keys(rawPermissions).length === 0) {
        return next(ApiError.badRequest('Permissions payload is required'));
      }

      const actor = req.user!;
      const where: Prisma.UserWhereInput = { id };
      if (actor.role !== UserRole.SUPER_ADMIN) {
        where.factoryId = actor.factoryId ?? undefined;
      }

      const target = await prisma.user.findFirst({ where });
      if (!target) return next(ApiError.notFound('User not found'));

      const factory = target.factoryId
        ? await prisma.factory.findUnique({ where: { id: target.factoryId } })
        : null;
      const factoryModules = getFactoryModuleAccess(factory);

      const previousPermissions = { ...((target.modulePermissions as IUserModulePermissions) || {}) };
      const updatedPermissions: IUserModulePermissions = { ...previousPermissions };

      for (const [key, value] of Object.entries(rawPermissions)) {
        if (!isValidModuleKey(key)) {
          return next(ApiError.badRequest(`Invalid module key: ${key}`));
        }
        if (typeof value !== 'boolean') {
          return next(ApiError.badRequest(`Permission value for '${key}' must be a boolean`));
        }
        if (value === true && factoryModules[key as ModuleKey] !== true) {
          return next(
            ApiError.badRequest(
              `Cannot grant module '${key}' because it is disabled for this factory. Contact Super Admin.`,
            ),
          );
        }
        updatedPermissions[key as ModuleKey] = value;
      }

      const updated = await prisma.user.update({
        where: { id: target.id },
        data: { modulePermissions: updatedPermissions as Prisma.InputJsonValue },
      });

      await auditService.logEvent({
        actor,
        action: 'USER_MODULE_PERMISSIONS_CHANGED',
        resourceType: 'USER',
        resourceId: updated.id,
        factoryId: updated.factoryId,
        details: { previousPermissions, newPermissions: updatedPermissions },
      });

      res.status(200).json(
        new ApiResponse('User module permissions updated', { user: toSafeUser(updated) }).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }

  async changeUserStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      if (!isValidId(id)) return next(ApiError.notFound('User not found'));

      const parsed = statusChangeSchema.safeParse(req.body);
      if (!parsed.success) return next(ApiError.badRequest('isActive must be a boolean'));

      const actor = req.user!;
      const where: Prisma.UserWhereInput = { id };
      if (actor.role !== UserRole.SUPER_ADMIN) {
        where.factoryId = actor.factoryId ?? undefined;
      }

      const target = await prisma.user.findFirst({ where });
      if (!target) return next(ApiError.notFound('User not found'));

      if (target.id === actor.id) {
        return next(new ApiError(403, 'Cannot change your own active status'));
      }

      if (!parsed.data.isActive && target.role === UserRole.FACTORY_ADMIN) {
        const remainingAdmins = await prisma.user.count({
          where: {
            factoryId: target.factoryId,
            role: UserRole.FACTORY_ADMIN,
            isActive: true,
            id: { not: target.id },
          },
        });
        if (remainingAdmins === 0) {
          return next(new ApiError(409, 'Cannot deactivate the last active factory administrator.'));
        }
      }

      const updated = await prisma.user.update({
        where: { id: target.id },
        data: { isActive: parsed.data.isActive },
      });

      const action = parsed.data.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED';
      await auditService.logEvent({
        actor,
        action,
        resourceType: 'USER',
        resourceId: updated.id,
        factoryId: updated.factoryId,
        details: { isActive: parsed.data.isActive },
      });

      res.status(200).json(
        new ApiResponse(
          `User ${parsed.data.isActive ? 'activated' : 'deactivated'} successfully`,
          { user: toSafeUser(updated) },
        ).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      if (!isValidId(id)) return next(ApiError.notFound('User not found'));

      const parsed = resetPasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const actor = req.user!;
      const where: Prisma.UserWhereInput = { id };
      if (actor.role !== UserRole.SUPER_ADMIN) {
        where.factoryId = actor.factoryId ?? undefined;
      }

      const target = await prisma.user.findFirst({ where });
      if (!target) return next(ApiError.notFound('User not found'));

      if (target.role === UserRole.SUPER_ADMIN && actor.role !== UserRole.SUPER_ADMIN) {
        return next(ApiError.forbidden('Cannot reset Super Admin password'));
      }

      const passwordHash = await bcrypt.hash(parsed.data.newPassword, BCRYPT_ROUNDS);
      await prisma.user.update({
        where: { id: target.id },
        data: { passwordHash, passwordChangedAt: new Date() },
      });

      await auditService.logEvent({
        actor,
        action: 'USER_PASSWORD_RESET',
        resourceType: 'USER',
        resourceId: target.id,
        factoryId: target.factoryId,
        details: { targetEmail: target.email },
      });

      res.status(200).json(
        new ApiResponse('Password reset successfully. User must sign in with their new credentials.', {
          userId: target.id,
        }).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }
}

export const factoryUserController = new FactoryUserController();
