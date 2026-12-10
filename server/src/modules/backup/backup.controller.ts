import { Request, Response, NextFunction } from 'express';
import { backupService } from './backup.service';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';
import { prisma } from '../../config/prisma';

export class BackupController {
  /**
   * Helper to resolve target factory ID based on user authorization
   */
  private async resolveTargetFactoryId(req: Request): Promise<string> {
    const user = req.user;
    if (!user) throw ApiError.unauthorized('Authentication required.');

    // FACTORY_ADMIN can only operate on their own factory
    if (user.role === UserRole.FACTORY_ADMIN) {
      if (!user.factoryId) {
        throw ApiError.forbidden('Factory Admin must be assigned to a factory.');
      }
      return user.factoryId.toString();
    }

    // SUPER_ADMIN can specify factoryId via query/body or fallback to user factory or first factory
    if (user.role === UserRole.SUPER_ADMIN) {
      const explicitId =
        (req.query.factoryId as string) ||
        (req.body.factoryId as string) ||
        user.factoryId?.toString();
      if (explicitId) return explicitId;

      const first = await prisma.factory.findFirst({ orderBy: { createdAt: 'asc' } });
      if (!first) throw ApiError.notFound('No factory found.');
      return first.id;
    }

    throw ApiError.forbidden('Insufficient permissions to manage backups.');
  }

  /**
   * Helper to parse modules list from query or body
   */
  private parseModulesParam(val: any): string[] | undefined {
    if (!val) return undefined;
    if (Array.isArray(val)) {
      return val.map((s) => String(s).trim()).filter(Boolean);
    }
    if (typeof val === 'string') {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.map((s) => String(s).trim()).filter(Boolean);
      } catch {
        // Fallback to comma-separated
      }
      return val.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return undefined;
  }

  /**
   * GET /api/v1/backup/export
   * Creates and downloads company backup archive (Full or Selected Modules)
   */
  async exportBackup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factoryId = await this.resolveTargetFactoryId(req);
      const selectedModules = this.parseModulesParam(
        req.query.modules || req.query.module || req.body?.modules,
      );

      const { buffer, filename, manifest } = await backupService.createBackup(
        factoryId,
        req.user!.role,
        selectedModules,
      );

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', buffer.length);
      res.setHeader('X-SBKT-Backup-Format', manifest.backupFormat);
      res.setHeader('X-SBKT-Backup-Scope', manifest.scope || 'FULL');
      res.setHeader('X-SBKT-Total-Records', manifest.totalRecords.toString());
      if (manifest.modules) {
        res.setHeader('X-SBKT-Backup-Modules', manifest.modules.join(','));
      }

      res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/backup/validate
   * Validates archive integrity, schema, and checksums without modifying data
   */
  async validateBackup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file || !req.file.buffer) {
        throw ApiError.badRequest('No backup archive file provided.');
      }

      const factoryId = await this.resolveTargetFactoryId(req);
      const result = await backupService.validateBackupArchive(req.file.buffer, factoryId);

      res.status(200).json(
        new ApiResponse(
          result.valid
            ? 'Backup archive validation passed'
            : 'Backup archive validation failed',
          result,
        ).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/backup/restore/replace
   * Mode A: Replace Restore (Full or Selected Modules)
   */
  async restoreFullReplace(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file || !req.file.buffer) {
        throw ApiError.badRequest('No backup archive file provided.');
      }

      const confirmationPhrase = req.body.confirmationPhrase;
      if (confirmationPhrase !== 'RESTORE COMPANY DATA') {
        throw ApiError.badRequest(
          'Confirmation phrase must exactly match "RESTORE COMPANY DATA".',
        );
      }

      const factoryId = await this.resolveTargetFactoryId(req);
      const selectedModules = this.parseModulesParam(
        req.body.selectedModules || req.body.modules,
      );

      const summary = await backupService.restoreFullReplace(
        req.file.buffer,
        factoryId,
        req.user!.id,
        confirmationPhrase,
        selectedModules,
      );

      res.status(200).json(
        new ApiResponse('Replace Restore completed successfully', summary).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/backup/restore/merge
   * Mode B: Merge Import (Full or Selected Modules)
   */
  async restoreMerge(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.file || !req.file.buffer) {
        throw ApiError.badRequest('No backup archive file provided.');
      }

      const factoryId = await this.resolveTargetFactoryId(req);
      const selectedModules = this.parseModulesParam(
        req.body.selectedModules || req.body.modules,
      );

      const summary = await backupService.restoreMerge(
        req.file.buffer,
        factoryId,
        req.user!.id,
        selectedModules,
      );

      res.status(200).json(
        new ApiResponse('Merge Import completed successfully', summary).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }
}

export const backupController = new BackupController();
