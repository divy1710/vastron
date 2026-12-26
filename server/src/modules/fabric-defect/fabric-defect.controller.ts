import { Request, Response, NextFunction } from 'express';
import { FabricDefectService } from './fabric-defect.service';
import { fileMetadataService } from '../storage/file-metadata.service';
import { prisma } from '../../config/prisma';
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

export const uploadDefectReportPdf = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    if (!req.file) return next(new ApiError(400, 'PDF file is required'));

    const reportId = req.params['id'] as string;
    const report = await FabricDefectService.getReportById(
      reportId,
      req.user,
      req.query['factoryId'] as string | undefined,
    );

    const existing = await prisma.storedFile.findFirst({
      where: {
        factoryId: report.factoryId,
        module: 'fabric-defect',
        entityType: 'defect_report',
        entityId: report.id,
      },
      orderBy: { createdAt: 'desc' },
    });

    const stored = existing
      ? await fileMetadataService.replaceFile(
          existing.id,
          {
            buffer: req.file.buffer,
            originalFileName: req.file.originalname,
            mimeType: req.file.mimetype,
            allowedMimeTypes: ['application/pdf'],
          },
          req.user,
        )
      : await fileMetadataService.uploadAndRecord(
          {
            buffer: req.file.buffer,
            originalFileName: req.file.originalname,
            mimeType: req.file.mimetype,
            factoryId: report.factoryId,
            module: 'fabric-defect',
            entityType: 'defect_report',
            entityId: report.id,
            category: 'DEFECT_REPORT_PDF',
            allowedMimeTypes: ['application/pdf'],
          },
          req.user,
        );

    res.status(201).json(new ApiResponse('Defect report PDF saved to Neon Object Storage', stored));
  } catch (err) {
    next(err);
  }
};

export const getDefectReportPdfViewUrl = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    const reportId = req.params['id'] as string;
    const report = await FabricDefectService.getReportById(
      reportId,
      req.user,
      req.query['factoryId'] as string | undefined,
    );

    const file = await prisma.storedFile.findFirst({
      where: {
        factoryId: report.factoryId,
        module: 'fabric-defect',
        entityType: 'defect_report',
        entityId: report.id,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!file) {
      return next(new ApiError(404, 'No saved PDF found for this fabric defect report'));
    }

    const result = await fileMetadataService.getPresignedViewUrl(file.id, req.user);
    res.status(200).json(new ApiResponse('Presigned view URL generated', result));
  } catch (err) {
    next(err);
  }
};

export const getDefectReportPdfDownloadUrl = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    const reportId = req.params['id'] as string;
    const report = await FabricDefectService.getReportById(
      reportId,
      req.user,
      req.query['factoryId'] as string | undefined,
    );

    const file = await prisma.storedFile.findFirst({
      where: {
        factoryId: report.factoryId,
        module: 'fabric-defect',
        entityType: 'defect_report',
        entityId: report.id,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!file) {
      return next(new ApiError(404, 'No saved PDF found for this fabric defect report'));
    }

    const result = await fileMetadataService.getPresignedDownloadUrl(file.id, req.user);
    res.status(200).json(new ApiResponse('Presigned download URL generated', result));
  } catch (err) {
    next(err);
  }
};

export const deleteDefectReportPdf = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) return next(new ApiError(401, 'Authentication required'));
    const reportId = req.params['id'] as string;
    const report = await FabricDefectService.getReportById(
      reportId,
      req.user,
      req.query['factoryId'] as string | undefined,
    );

    const file = await prisma.storedFile.findFirst({
      where: {
        factoryId: report.factoryId,
        module: 'fabric-defect',
        entityType: 'defect_report',
        entityId: report.id,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!file) {
      return next(new ApiError(404, 'No saved PDF found for this fabric defect report'));
    }

    await fileMetadataService.deleteFile(file.id, req.user);
    res.status(200).json(new ApiResponse('Defect report PDF deleted successfully', null));
  } catch (err) {
    next(err);
  }
};
