import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { UserRole } from '../modules/user/user.model';
import { getFactoryModuleAccess } from '../modules/factory/factory.model';
import { ModuleKey } from '../config/modules';
import { computeEffectivePermissions } from '../modules/auth/effective-permissions';

export const requireFactoryModule = (module: ModuleKey) => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        return next(new ApiError(401, 'Authentication required'));
      }

      if (user.role === UserRole.SUPER_ADMIN) {
        return next();
      }

      if (!user.factoryId) {
        return next(new ApiError(403, 'User is not assigned to any factory'));
      }

      const factory = await prisma.factory.findUnique({
        where: { id: user.factoryId },
        select: { id: true, name: true, code: true, isActive: true, status: true, moduleAccess: true },
      });

      if (!factory || factory.isActive === false || factory.status === 'INACTIVE') {
        return next(
          new ApiError(
            403,
            'Your factory has been deactivated. Please contact the platform administrator.',
          ),
        );
      }

      const factoryModules = getFactoryModuleAccess(factory);
      if (!factoryModules[module]) {
        return next(
          new ApiError(
            403,
            `The '${module}' module is disabled for your factory. Please contact Super Admin.`,
          ),
        );
      }

      if (user.role !== UserRole.FACTORY_ADMIN) {
        const { effectiveModules } = computeEffectivePermissions(user, factory);
        if (!effectiveModules[module]) {
          return next(
            new ApiError(
              403,
              `You do not have permission to access the '${module}' module. Contact your factory administrator.`,
            ),
          );
        }
      }

      next();
    } catch (err) {
      next(err);
    }
  };
};
