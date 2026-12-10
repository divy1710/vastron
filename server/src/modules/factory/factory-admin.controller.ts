import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { UserRole, toSafeUser } from '../user/user.model';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';
import { auditService } from '../audit/audit.service';
import { isValidId } from '../../utils/decimal';
import { z } from 'zod';

const BCRYPT_ROUNDS = 12;

const createFactoryAdminSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().email('Invalid email address').toLowerCase().trim(),
  password: z.string().min(12, 'Password must be at least 12 characters').max(128),
  factoryId: z.string({ required_error: 'Factory assignment is required' }),
});

const assignFactoryAdminSchema = z.object({
  factoryId: z.string({ required_error: 'Target factory ID is required' }),
});

export class FactoryAdminController {
  async listFactoryAdmins(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const admins = await prisma.user.findMany({
        where: { role: UserRole.FACTORY_ADMIN },
        orderBy: { createdAt: 'desc' },
        include: {
          factory: {
            select: { id: true, name: true, code: true, status: true, isActive: true },
          },
        },
      });

      const enriched = admins.map((u) => ({
        ...toSafeUser(u),
        assignedFactory: u.factory
          ? {
              id: u.factory.id,
              name: u.factory.name,
              code: u.factory.code,
              status: u.factory.status || (u.factory.isActive ? 'ACTIVE' : 'INACTIVE'),
            }
          : null,
      }));

      res.status(200).json(new ApiResponse('Factory administrators retrieved', enriched).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async createFactoryAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = createFactoryAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const { name, email, password, factoryId } = parsed.data;
      if (!isValidId(factoryId)) {
        return next(ApiError.badRequest('Invalid factory identifier.'));
      }

      const factory = await prisma.factory.findUnique({ where: { id: factoryId } });
      if (!factory) {
        return next(ApiError.notFound('Target factory not found.'));
      }

      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return next(ApiError.badRequest('An account with this email already exists.'));
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

      const admin = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: UserRole.FACTORY_ADMIN,
          factoryId: factory.id,
          isActive: true,
        },
      });

      await auditService.logEvent({
        actor: req.user!,
        action: 'FACTORY_ADMIN_ASSIGNED',
        resourceType: 'User',
        resourceId: admin.id,
        factoryId: factory.id,
        factoryName: factory.name,
        details: {
          adminName: admin.name,
          adminEmail: admin.email,
          factoryCode: factory.code,
        },
      });

      res.status(201).json(new ApiResponse('Factory administrator created successfully', toSafeUser(admin)).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async assignFactoryAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const parsed = assignFactoryAdminSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const { factoryId } = parsed.data;
      if (!isValidId(id) || !isValidId(factoryId)) {
        return next(ApiError.badRequest('Invalid identifiers.'));
      }

      const [user, factory] = await Promise.all([
        prisma.user.findUnique({ where: { id } }),
        prisma.factory.findUnique({ where: { id: factoryId } }),
      ]);

      if (!user) return next(ApiError.notFound('User not found.'));
      if (!factory) return next(ApiError.notFound('Target factory not found.'));

      const previousFactoryId = user.factoryId;
      const updated = await prisma.user.update({
        where: { id },
        data: {
          factoryId: factory.id,
          role: UserRole.FACTORY_ADMIN,
        },
      });

      await auditService.logEvent({
        actor: req.user!,
        action: 'FACTORY_ADMIN_REASSIGNED',
        resourceType: 'User',
        resourceId: updated.id,
        factoryId: factory.id,
        factoryName: factory.name,
        details: {
          adminEmail: updated.email,
          previousFactoryId: previousFactoryId ?? undefined,
          newFactoryId: factory.id,
        },
      });

      res.status(200).json(new ApiResponse('Factory administrator reassigned successfully', toSafeUser(updated)).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async setFactoryAdminStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { isActive } = req.body;
      if (typeof isActive !== 'boolean') {
        return next(ApiError.badRequest('isActive must be a boolean.'));
      }

      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) return next(ApiError.notFound('User not found.'));

      const updated = await prisma.user.update({
        where: { id },
        data: { isActive },
      });

      const action = isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED';
      await auditService.logEvent({
        actor: req.user!,
        action,
        resourceType: 'User',
        resourceId: updated.id,
        factoryId: updated.factoryId,
        details: { adminEmail: updated.email, isActive },
      });

      res.status(200).json(new ApiResponse('Factory admin status updated', toSafeUser(updated)).toJSON());
    } catch (err) {
      next(err);
    }
  }
}

export const factoryAdminController = new FactoryAdminController();
