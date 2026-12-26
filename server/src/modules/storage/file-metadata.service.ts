import type { StoredFile } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { IUser, UserRole } from '../user/user.model';
import {
  neonStorageService,
  StorageModule,
  DEFAULT_PRESIGNED_TTL_SECONDS,
} from './storage.service';

export type FileAccessAction = 'view' | 'download' | 'upload' | 'replace' | 'delete';

export interface UploadMetadataInput {
  buffer: Buffer;
  originalFileName: string;
  mimeType: string;
  factoryId: string;
  module: StorageModule;
  entityType: string;
  entityId: string;
  category?: string;
  date?: Date;
  allowedMimeTypes?: readonly string[];
  maxSizeBytes?: number;
}

const CHEQUE_ALLOWED_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
]);

const WRITE_ALLOWED_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
]);

const DELETE_ALLOWED_ROLES = new Set<UserRole>([
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
]);

export class FileMetadataService {
  /**
   * Resolves and verifies the target factoryId for an actor.
   */
  public resolveFactoryId(actor: IUser, requestedFactoryId?: string): string {
    if (actor.role === UserRole.SUPER_ADMIN) {
      const fid = requestedFactoryId || actor.factoryId;
      if (!fid) {
        throw ApiError.badRequest('factoryId is required for Super Admin file operations.');
      }
      return fid;
    }

    if (!actor.factoryId) {
      throw ApiError.forbidden('User is not assigned to any factory.');
    }

    if (requestedFactoryId && requestedFactoryId !== actor.factoryId) {
      throw ApiError.forbidden('Access restricted to your own factory files.');
    }

    return actor.factoryId;
  }

  /**
   * Enforces factory isolation, role-based access, and worker/cheque restrictions.
   */
  public assertModulePermission(
    module: string,
    actor: IUser,
    action: FileAccessAction,
  ): void {
    // Cheque photos are strictly restricted to admin/manager roles
    if (module === 'cheque-photos') {
      if (!CHEQUE_ALLOWED_ROLES.has(actor.role)) {
        throw ApiError.forbidden(
          'Insufficient permissions to access sensitive cheque photo attachments.',
        );
      }
    }

    // Fabric Inspector (worker) can only access fabric-defect files (view/download/upload/replace)
    if (actor.role === UserRole.FABRIC_INSPECTOR) {
      if (module !== 'fabric-defect') {
        throw ApiError.forbidden(
          'Fabric Inspection workers can only access fabric defect report files.',
        );
      }
      if (action === 'delete') {
        throw ApiError.forbidden(
          'Fabric Inspection workers are not authorized to delete stored files.',
        );
      }
      return;
    }

    if (action === 'delete' && !DELETE_ALLOWED_ROLES.has(actor.role)) {
      throw ApiError.forbidden('Only Managers or Admins can delete stored files.');
    }

    if ((action === 'upload' || action === 'replace') && !WRITE_ALLOWED_ROLES.has(actor.role)) {
      throw ApiError.forbidden('Insufficient permissions to upload or replace files.');
    }

    // Check per-user module permissions when configured
    if (
      actor.role !== UserRole.SUPER_ADMIN &&
      actor.role !== UserRole.FACTORY_ADMIN &&
      actor.modulePermissions
    ) {
      if (
        (module === 'sales-purchase' || module === 'cheque-photos') &&
        actor.modulePermissions.sales_purchase === false
      ) {
        throw ApiError.forbidden('Sales & Purchase module access is disabled for this user.');
      }
      if (module === 'fabric-defect' && actor.modulePermissions.fabric_defect === false) {
        throw ApiError.forbidden('Fabric Defect module access is disabled for this user.');
      }
    }
  }

  public async authorizeStoredFile(
    fileId: string,
    actor: IUser,
    action: FileAccessAction,
  ): Promise<StoredFile> {
    const record = await prisma.storedFile.findUnique({ where: { id: fileId } });
    if (!record) {
      throw ApiError.notFound('File record not found.');
    }

    if (actor.role !== UserRole.SUPER_ADMIN) {
      if (!actor.factoryId || actor.factoryId !== record.factoryId) {
        throw ApiError.forbidden('Access restricted to your own factory files.');
      }
    }

    this.assertModulePermission(record.module, actor, action);

    // Extra check for fabric-defect workers: verify the referenced defect report exists in this factory
    if (record.module === 'fabric-defect' && record.entityType === 'defect_report') {
      const report = await prisma.dailyFabricDefectReport.findFirst({
        where: { id: record.entityId, factoryId: record.factoryId },
        select: { id: true },
      });
      if (!report) {
        throw ApiError.notFound('Associated fabric defect report was not found.');
      }
    }

    return record;
  }

  public async uploadAndRecord(
    input: UploadMetadataInput,
    actor: IUser,
  ): Promise<StoredFile> {
    const factoryId = this.resolveFactoryId(actor, input.factoryId);
    this.assertModulePermission(input.module, actor, 'upload');

    // 1. Upload to Neon Object Storage first — never create DB record if upload fails
    const uploaded = await neonStorageService.uploadFile({
      ...input,
      factoryId,
    });

    // 2. Persist metadata in PostgreSQL; rollback S3 object if DB insert fails
    try {
      return await prisma.storedFile.create({
        data: {
          factoryId,
          module: input.module,
          entityType: input.entityType,
          entityId: input.entityId,
          originalFileName: uploaded.originalFileName,
          objectKey: uploaded.objectKey,
          bucket: uploaded.bucket,
          mimeType: uploaded.mimeType,
          fileSize: uploaded.fileSize,
          category: input.category || 'OTHER',
          uploadedBy: actor._id || actor.id,
        },
      });
    } catch (dbErr) {
      await neonStorageService.deleteFile(uploaded.objectKey).catch(() => {});
      throw dbErr;
    }
  }

  public async getPresignedViewUrl(
    fileId: string,
    actor: IUser,
    expiresInSeconds = DEFAULT_PRESIGNED_TTL_SECONDS,
  ): Promise<{ url: string; file: StoredFile; expiresInSeconds: number }> {
    const file = await this.authorizeStoredFile(fileId, actor, 'view');
    const url = await neonStorageService.getPresignedViewUrl(
      file.objectKey,
      file.originalFileName,
      file.mimeType,
      expiresInSeconds,
    );
    return { url, file, expiresInSeconds };
  }

  public async getPresignedDownloadUrl(
    fileId: string,
    actor: IUser,
    expiresInSeconds = DEFAULT_PRESIGNED_TTL_SECONDS,
  ): Promise<{ url: string; file: StoredFile; expiresInSeconds: number }> {
    const file = await this.authorizeStoredFile(fileId, actor, 'download');
    const url = await neonStorageService.getPresignedDownloadUrl(
      file.objectKey,
      file.originalFileName,
      file.mimeType,
      expiresInSeconds,
    );
    return { url, file, expiresInSeconds };
  }

  public async replaceFile(
    fileId: string,
    newFile: {
      buffer: Buffer;
      originalFileName: string;
      mimeType: string;
      allowedMimeTypes?: readonly string[];
      maxSizeBytes?: number;
    },
    actor: IUser,
  ): Promise<StoredFile> {
    const existing = await this.authorizeStoredFile(fileId, actor, 'replace');
    const oldObjectKey = existing.objectKey;

    const uploaded = await neonStorageService.uploadFile({
      buffer: newFile.buffer,
      originalFileName: newFile.originalFileName,
      mimeType: newFile.mimeType,
      factoryId: existing.factoryId,
      module: existing.module as StorageModule,
      entityType: existing.entityType,
      entityId: existing.entityId,
      allowedMimeTypes: newFile.allowedMimeTypes,
      maxSizeBytes: newFile.maxSizeBytes,
    });

    try {
      const updated = await prisma.storedFile.update({
        where: { id: existing.id },
        data: {
          originalFileName: uploaded.originalFileName,
          objectKey: uploaded.objectKey,
          bucket: uploaded.bucket,
          mimeType: uploaded.mimeType,
          fileSize: uploaded.fileSize,
          uploadedBy: actor._id || actor.id,
        },
      });

      if (oldObjectKey && oldObjectKey !== uploaded.objectKey) {
        await neonStorageService.deleteFile(oldObjectKey).catch(() => {});
      }
      return updated;
    } catch (dbErr) {
      await neonStorageService.deleteFile(uploaded.objectKey).catch(() => {});
      throw dbErr;
    }
  }

  public async deleteFile(fileId: string, actor: IUser): Promise<void> {
    const existing = await this.authorizeStoredFile(fileId, actor, 'delete');

    await neonStorageService.deleteFile(existing.objectKey);
    await prisma.storedFile.delete({ where: { id: existing.id } });
  }

  public async listEntityFiles(
    entityType: string,
    entityId: string,
    actor: IUser,
    requestedFactoryId?: string,
  ): Promise<StoredFile[]> {
    const factoryId = this.resolveFactoryId(actor, requestedFactoryId);
    const files = await prisma.storedFile.findMany({
      where: { factoryId, entityType, entityId },
      orderBy: { createdAt: 'desc' },
    });

    return files.filter((f) => {
      try {
        this.assertModulePermission(f.module, actor, 'view');
        return true;
      } catch {
        return false;
      }
    });
  }
}

export const fileMetadataService = new FileMetadataService();
