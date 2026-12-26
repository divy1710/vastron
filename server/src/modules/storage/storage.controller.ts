import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../../utils/ApiError';
import { ApiResponse } from '../../utils/ApiResponse';
import { fileMetadataService } from './file-metadata.service';
import { neonStorageService, StorageModule } from './storage.service';

const VALID_MODULES = new Set<StorageModule>([
  'sales-purchase',
  'cheque-photos',
  'fabric-defect',
  'sizing',
  'tfo',
  'employees',
  'general',
]);

export class StorageController {
  getStatus = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const status = await neonStorageService.testConnection();
      res.status(200).json(new ApiResponse('Neon Object Storage status retrieved', status));
    } catch (err) {
      next(err);
    }
  };

  uploadFile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      if (!req.file) throw ApiError.badRequest('No file uploaded');

      const rawModule = (req.body.module as string) || 'general';
      const moduleName: StorageModule = VALID_MODULES.has(rawModule as StorageModule)
        ? (rawModule as StorageModule)
        : 'general';
      const entityType = (req.body.entityType as string) || 'attachment';
      const entityId = (req.body.entityId as string) || 'unlinked';
      const category = (req.body.category as string) || 'OTHER';
      const requestedFactoryId = req.body.factoryId as string | undefined;

      const factoryId = fileMetadataService.resolveFactoryId(req.user, requestedFactoryId);
      const record = await fileMetadataService.uploadAndRecord(
        {
          buffer: req.file.buffer,
          originalFileName: req.file.originalname,
          mimeType: req.file.mimetype,
          factoryId,
          module: moduleName,
          entityType,
          entityId,
          category,
        },
        req.user,
      );

      res.status(201).json(new ApiResponse('File uploaded successfully', record));
    } catch (err) {
      next(err);
    }
  };

  getPresignedViewUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const id = req.params['id'] as string;
      const result = await fileMetadataService.getPresignedViewUrl(id, req.user);
      res.status(200).json(
        new ApiResponse('Presigned view URL generated', {
          url: result.url,
          expiresInSeconds: result.expiresInSeconds,
          file: result.file,
        }),
      );
    } catch (err) {
      next(err);
    }
  };

  getPresignedDownloadUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const id = req.params['id'] as string;
      const result = await fileMetadataService.getPresignedDownloadUrl(id, req.user);
      res.status(200).json(
        new ApiResponse('Presigned download URL generated', {
          url: result.url,
          expiresInSeconds: result.expiresInSeconds,
          file: result.file,
        }),
      );
    } catch (err) {
      next(err);
    }
  };

  replaceFile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      if (!req.file) throw ApiError.badRequest('Replacement file is required');
      const id = req.params['id'] as string;

      const updated = await fileMetadataService.replaceFile(
        id,
        {
          buffer: req.file.buffer,
          originalFileName: req.file.originalname,
          mimeType: req.file.mimetype,
        },
        req.user,
      );

      res.status(200).json(new ApiResponse('File replaced successfully', updated));
    } catch (err) {
      next(err);
    }
  };

  deleteFile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const id = req.params['id'] as string;
      await fileMetadataService.deleteFile(id, req.user);
      res.status(200).json(new ApiResponse('File deleted successfully', null));
    } catch (err) {
      next(err);
    }
  };

  listEntityFiles = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw ApiError.unauthorized('Authentication required');
      const entityType = req.params['entityType'] as string;
      const entityId = req.params['entityId'] as string;
      const files = await fileMetadataService.listEntityFiles(
        entityType,
        entityId,
        req.user,
        req.query['factoryId'] as string | undefined,
      );
      res.status(200).json(new ApiResponse('Files retrieved successfully', files));
    } catch (err) {
      next(err);
    }
  };
}

export const storageController = new StorageController();
