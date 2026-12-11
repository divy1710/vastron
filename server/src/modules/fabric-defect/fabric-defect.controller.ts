import { Request, Response, NextFunction } from 'express';
import { FabricDefectService } from './fabric-defect.service';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';
import type {
  CreateDefectReportInput,
  UpdateDefectReportInput,
  ListDefectReportsQuery,
} from './fabric-defect.validation';

export const listMachinesForInspection = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    const machines = await FabricDefectService.listActiveMachinesForInspection(
      req.user,
      req.query['factoryId'] as string | undefined,
    );
    res.status(200).json(new ApiResponse('Machines retrieved successfully', machines));
  } catch (err) {
    next(err);
  }
};

export const createDefectReport = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    const report = await FabricDefectService.createReport(
      req.body as CreateDefectReportInput,
      req.user,
      req.query['factoryId'] as string | undefined,
    );
    res.status(201).json(new ApiResponse('Fabric defect report created successfully', report));
  } catch (err) {
    next(err);
  }
};

export const listDefectReports = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    const result = await FabricDefectService.listReports(
      req.query as unknown as ListDefectReportsQuery,
      req.user,
      req.query['factoryId'] as string | undefined,
    );
    res.status(200).json(new ApiResponse('Fabric defect reports retrieved successfully', result));
  } catch (err) {
    next(err);
  }
};

export const getDefectReportById = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    const report = await FabricDefectService.getReportById(
      req.params['id'] as string,
      req.user,
      req.query['factoryId'] as string | undefined,
    );
    res.status(200).json(new ApiResponse('Fabric defect report retrieved successfully', report));
  } catch (err) {
    next(err);
  }
};

export const updateDefectReport = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    const report = await FabricDefectService.updateReport(
      req.params['id'] as string,
      req.body as UpdateDefectReportInput,
      req.user,
      req.query['factoryId'] as string | undefined,
    );
    res.status(200).json(new ApiResponse('Fabric defect report updated successfully', report));
  } catch (err) {
    next(err);
  }
};

export const deleteDefectReport = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    await FabricDefectService.deleteReport(
      req.params['id'] as string,
      req.user,
      req.query['factoryId'] as string | undefined,
    );
    res.status(200).json(new ApiResponse('Fabric defect report deleted successfully', null));
  } catch (err) {
    next(err);
  }
};
