import { Request, Response, NextFunction } from 'express';
import { DashboardService } from './dashboard.service';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';

export const getMachineOverview = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const factoryId = typeof req.query['factoryId'] === 'string' ? req.query['factoryId'] : undefined;
    const data = await DashboardService.getMachineOverview(req.user, factoryId);

    res.status(200).json(new ApiResponse('Machine overview retrieved successfully', data));
  } catch (err) {
    next(err);
  }
};

