import { Request, Response, NextFunction } from 'express';
import { settingsService } from './settings.service';
import { telegramService } from '../notifications/telegram.service';
import { prisma } from '../../config/prisma';
import { z } from 'zod';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';
import {
  updateFactoryProfileSchema,
  updateProductionPreferencesSchema,
  updateUserProfileSchema,
  updateUserPreferencesSchema,
  changePasswordSchema,
} from './settings.validation';

export class SettingsController {
  /**
   * GET /api/v1/settings/factory
   */
  async getFactory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factoryId = req.user?.factoryId?.toString();
      const profile = await settingsService.getFactoryProfile(factoryId);
      res.status(200).json(new ApiResponse('Factory profile retrieved', profile).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /api/v1/settings/factory
   */
  async updateFactory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = updateFactoryProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i: { message: string }) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const factoryId = req.user?.factoryId?.toString();
      const updated = await settingsService.updateFactoryProfile(factoryId, parsed.data);
      res.status(200).json(new ApiResponse('Factory profile updated successfully', updated).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/settings/production
   */
  async getProductionPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factoryId = req.user?.factoryId?.toString();
      const prefs = await settingsService.getProductionPreferences(factoryId);
      res.status(200).json(new ApiResponse('Production preferences retrieved', prefs).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /api/v1/settings/production
   */
  async updateProductionPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = updateProductionPreferencesSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i: { message: string }) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const factoryId = req.user?.factoryId?.toString();
      const updated = await settingsService.updateProductionPreferences(factoryId, parsed.data);
      res.status(200).json(new ApiResponse('Production preferences updated successfully', updated).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /api/v1/settings/account/profile
   */
  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = updateUserProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i: { message: string }) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const userId = req.user!._id.toString();
      const updated = await settingsService.updateUserProfile(userId, parsed.data);
      res.status(200).json(new ApiResponse('Profile updated successfully', { user: updated }).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /api/v1/settings/account/preferences
   */
  async updatePreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = updateUserPreferencesSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i: { message: string }) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const userId = req.user!._id.toString();
      const updated = await settingsService.updateUserPreferences(userId, parsed.data);
      res.status(200).json(new ApiResponse('Preferences updated successfully', { user: updated }).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/settings/account/change-password
   */
  async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        const errorMsg = parsed.error.issues.map((i: { message: string }) => i.message).join('; ');
        return next(ApiError.badRequest(errorMsg));
      }

      const userId = req.user!._id.toString();
      await settingsService.changePassword(
        userId,
        parsed.data.currentPassword,
        parsed.data.newPassword,
      );

      res.status(200).json(new ApiResponse('Password changed successfully').toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/settings/system
   */
  async getSystemDiagnostics(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const diagnostics = await settingsService.getSystemDiagnostics();
      res.status(200).json(new ApiResponse('System diagnostics retrieved', diagnostics).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/settings/telegram
   */
  async getTelegramSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factory = await settingsService.resolveFactory(req.user?.factoryId?.toString());
      const row = await prisma.factory.findUnique({
        where: { id: factory.id },
        select: { id: true, name: true, telegramEnabled: true, telegramChatId: true },
      });
      const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
      res.status(200).json(
        new ApiResponse('Telegram settings retrieved', {
          botConfigured: telegramService.isBotConfigured(),
          telegramEnabled: row?.telegramEnabled ?? false,
          telegramChatIdConfigured: Boolean(row?.telegramChatId?.trim()),
          ...(isSuperAdmin ? { telegramChatId: row?.telegramChatId ?? '' } : {}),
          factoryName: row?.name ?? factory.name,
        }).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }

  /**
   * PATCH /api/v1/settings/telegram
   * Only SUPER_ADMIN can modify telegramChatId; FACTORY_ADMIN can only enable/disable.
   */
  async updateTelegramSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const schema = z.object({
        telegramEnabled: z.boolean(),
        telegramChatId: z.string().trim().max(100).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return next(ApiError.badRequest(parsed.error.issues.map((i) => i.message).join('; ')));
      }

      const factory = await settingsService.resolveFactory(req.user?.factoryId?.toString());
      const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';

      const current = await prisma.factory.findUnique({
        where: { id: factory.id },
        select: { telegramChatId: true },
      });

      const effectiveChatId = isSuperAdmin && parsed.data.telegramChatId !== undefined
        ? (parsed.data.telegramChatId || null)
        : (current?.telegramChatId ?? null);

      if (parsed.data.telegramEnabled && !effectiveChatId?.trim()) {
        return next(
          ApiError.badRequest(
            'Telegram Chat ID is not configured for this factory yet. Please ask Super Admin to configure it.',
          ),
        );
      }

      const updated = await prisma.factory.update({
        where: { id: factory.id },
        data: {
          telegramEnabled: parsed.data.telegramEnabled,
          ...(isSuperAdmin && parsed.data.telegramChatId !== undefined
            ? { telegramChatId: effectiveChatId }
            : {}),
        },
        select: { id: true, name: true, telegramEnabled: true, telegramChatId: true },
      });

      res.status(200).json(
        new ApiResponse('Telegram notification settings updated', {
          botConfigured: telegramService.isBotConfigured(),
          telegramEnabled: updated.telegramEnabled,
          telegramChatIdConfigured: Boolean(updated.telegramChatId?.trim()),
          ...(isSuperAdmin ? { telegramChatId: updated.telegramChatId ?? '' } : {}),
          factoryName: updated.name,
        }).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/settings/telegram/test
   */
  async testTelegramSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factory = await settingsService.resolveFactory(req.user?.factoryId?.toString());
      const isSuperAdmin = req.user?.role === 'SUPER_ADMIN';
      const chatId =
        isSuperAdmin && typeof req.body?.chatId === 'string' ? req.body.chatId : undefined;
      const result = await telegramService.sendTestNotification(factory.id, chatId);
      res.status(200).json(
        new ApiResponse('Test Telegram notification delivered successfully', result).toJSON(),
      );
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/settings/telegram/send-current-low-beams
   */
  async sendCurrentLowBeamAlerts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factory = await settingsService.resolveFactory(req.user?.factoryId?.toString());
      const result = await telegramService.sendCurrentLowBeamAlerts(factory.id);
      res.status(200).json(new ApiResponse(result.message, result).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/settings/telegram/history
   */
  async getTelegramAlertHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factory = await settingsService.resolveFactory(req.user?.factoryId?.toString());
      const limit = Number(req.query['limit'] || 50);
      const logs = await telegramService.getAlertHistory(factory.id, limit);
      res.status(200).json(new ApiResponse('Telegram alert history retrieved', logs).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * GET /api/v1/settings/telegram/scheduled-history
   */
  async getScheduledReportHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factory = await settingsService.resolveFactory(req.user?.factoryId?.toString());
      const limit = Math.min(100, Math.max(1, Number(req.query['limit'] || 30)));
      const logs = await prisma.scheduledBeamReportLog.findMany({
        where: { factoryId: factory.id },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
      res.status(200).json(new ApiResponse('Scheduled report history retrieved', logs).toJSON());
    } catch (err) {
      next(err);
    }
  }

  /**
   * POST /api/v1/settings/telegram/retry/:alertId
   */
  async retryTelegramAlert(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const factory = await settingsService.resolveFactory(req.user?.factoryId?.toString());
      const alertId = req.params['alertId'] as string;
      const logs = await telegramService.retryFailedAlert(alertId, factory.id);
      res.status(200).json(new ApiResponse('Alert retry processed', logs).toJSON());
    } catch (err) {
      next(err);
    }
  }
}

export const settingsController = new SettingsController();
