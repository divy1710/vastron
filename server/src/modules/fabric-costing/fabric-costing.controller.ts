import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';
import { fabricCostingService } from './fabric-costing.service';
import {
  createFabricCostingSchema,
  listFabricCostingsQuerySchema,
} from './fabric-costing.validation';

function getScopedFactoryId(req: Request): string {
  const user = req.user;
  if (!user) throw ApiError.unauthorized('Authentication required');
  if (user.role === UserRole.SUPER_ADMIN) {
    const explicit =
      (req.query.factoryId as string | undefined) ||
      (req.body?.factoryId as string | undefined) ||
      user.factoryId?.toString();
    if (!explicit) {
      throw ApiError.badRequest('factoryId is required for Super Admin');
    }
    return explicit;
  }
  if (!user.factoryId) {
    throw ApiError.forbidden('User is not assigned to any factory');
  }
  return user.factoryId.toString();
}

export class FabricCostingController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = listFabricCostingsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const msg = parsed.error.issues.map((i) => i.message).join('; ');
        return next(ApiError.badRequest(msg));
      }
      const factoryId = getScopedFactoryId(req);
      const data = await fabricCostingService.listCostings(factoryId, parsed.data);
      res.status(200).json(new ApiResponse('Fabric costings retrieved', data).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const factoryId = getScopedFactoryId(req);
      const data = await fabricCostingService.getCostingById(factoryId, id);
      res.status(200).json(new ApiResponse('Fabric costing retrieved', data).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = createFabricCostingSchema.safeParse(req.body);
      if (!parsed.success) {
        const msg = parsed.error.issues.map((i) => i.message).join('; ');
        return next(ApiError.badRequest(msg));
      }
      const factoryId = getScopedFactoryId(req);
      const data = await fabricCostingService.createCosting(
        factoryId,
        req.user!._id.toString(),
        req.user!.name,
        parsed.data,
      );
      res.status(201).json(new ApiResponse('Fabric costing saved successfully', data).toJSON());
    } catch (err) {
      next(err);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = String(req.params.id);
      const factoryId = getScopedFactoryId(req);
      await fabricCostingService.deleteCosting(factoryId, id);
      res.status(200).json(new ApiResponse('Fabric costing deleted successfully').toJSON());
    } catch (err) {
      next(err);
    }
  }
}

export const fabricCostingController = new FabricCostingController();
