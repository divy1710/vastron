import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { IProductionPreferences, DEFAULT_FACTORY_MODULE_ACCESS, toFactoryDTO } from '../factory/factory.model';
import { toSafeUser, SafeUser, IUserPreferences } from '../user/user.model';
import { ApiError } from '../../utils/ApiError';
import { checkDbConnection, getDbState } from '../../config/database';
import { isValidId } from '../../utils/decimal';
import {
  UpdateFactoryProfileInput,
  UpdateProductionPreferencesInput,
  UpdateUserProfileInput,
  UpdateUserPreferencesInput,
} from './settings.validation';

const BCRYPT_ROUNDS = 12;

const DEFAULT_FACTORY_NAME = 'Shree Brahmanikrupa Textile';
const DEFAULT_FACTORY_CODE = 'SBKT-01';

const DEFAULT_PRODUCTION_PREFERENCES: IProductionPreferences = {
  dayShiftDurationHours: 11,
  nightShiftDurationHours: 13,
  dayShiftStartTime: '08:00',
  nightShiftStartTime: '19:00',
  defaultEfficiencyMode: 'AUTO',
  lowBeamMeterAlertThreshold: 200,
  useBeamInDailyProduction: false,
};

export class SettingsService {
  async resolveFactory(factoryId?: string) {
    if (isValidId(factoryId)) {
      const existing = await prisma.factory.findUnique({ where: { id: factoryId } });
      if (existing) return toFactoryDTO(existing);
    }

    const firstFactory = await prisma.factory.findFirst({ orderBy: { createdAt: 'asc' } });
    if (firstFactory) return toFactoryDTO(firstFactory);

    const created = await prisma.factory.create({
      data: {
        name: DEFAULT_FACTORY_NAME,
        code: DEFAULT_FACTORY_CODE,
        timezone: 'Asia/Kolkata',
        productionPreferences: DEFAULT_PRODUCTION_PREFERENCES as unknown as Prisma.InputJsonValue,
        moduleAccess: DEFAULT_FACTORY_MODULE_ACCESS as unknown as Prisma.InputJsonValue,
        isActive: true,
      },
    });
    return toFactoryDTO(created);
  }

  async getFactoryProfile(factoryId?: string) {
    const factory = await this.resolveFactory(factoryId);
    return {
      id: factory.id,
      name: factory.name,
      code: factory.code,
      address: factory.address ?? '',
      phone: factory.phone ?? '',
      email: factory.email ?? '',
      logo: factory.logo ?? null,
      timezone: factory.timezone || 'Asia/Kolkata',
      createdAt: factory.createdAt,
      updatedAt: factory.updatedAt,
    };
  }

  async updateFactoryProfile(factoryId: string | undefined, input: UpdateFactoryProfileInput) {
    const factory = await this.resolveFactory(factoryId);
    const data: Prisma.FactoryUpdateInput = {};

    if (input.name !== undefined && input.name.trim().length > 0) {
      data.name = input.name.trim();
    }
    if (input.address !== undefined) data.address = input.address.trim();
    if (input.phone !== undefined) data.phone = input.phone.trim();
    if (input.email !== undefined) data.email = input.email.trim();
    if (input.logo !== undefined) data.logo = input.logo ?? null;

    const updated = await prisma.factory.update({
      where: { id: factory.id },
      data,
    });

    return {
      id: updated.id,
      name: updated.name,
      code: updated.code,
      address: updated.address ?? '',
      phone: updated.phone ?? '',
      email: updated.email ?? '',
      logo: updated.logo ?? null,
      timezone: updated.timezone || 'Asia/Kolkata',
      updatedAt: updated.updatedAt,
    };
  }

  async getProductionPreferences(factoryId?: string): Promise<IProductionPreferences> {
    const factory = await this.resolveFactory(factoryId);
    if (!factory.productionPreferences) {
      return DEFAULT_PRODUCTION_PREFERENCES;
    }
    return {
      dayShiftDurationHours: factory.productionPreferences.dayShiftDurationHours ?? 11,
      nightShiftDurationHours: factory.productionPreferences.nightShiftDurationHours ?? 13,
      dayShiftStartTime: factory.productionPreferences.dayShiftStartTime ?? '08:00',
      nightShiftStartTime: factory.productionPreferences.nightShiftStartTime ?? '19:00',
      defaultEfficiencyMode: factory.productionPreferences.defaultEfficiencyMode ?? 'AUTO',
      lowBeamMeterAlertThreshold: factory.productionPreferences.lowBeamMeterAlertThreshold ?? 200,
      useBeamInDailyProduction: factory.productionPreferences.useBeamInDailyProduction ?? false,
    };
  }

  async updateProductionPreferences(factoryId: string | undefined, input: UpdateProductionPreferencesInput) {
    const factory = await this.resolveFactory(factoryId);

    const prefs: IProductionPreferences = {
      dayShiftDurationHours: input.dayShiftDurationHours,
      nightShiftDurationHours: input.nightShiftDurationHours,
      dayShiftStartTime: input.dayShiftStartTime,
      nightShiftStartTime: input.nightShiftStartTime,
      defaultEfficiencyMode: input.defaultEfficiencyMode,
      lowBeamMeterAlertThreshold: input.lowBeamMeterAlertThreshold,
      useBeamInDailyProduction: input.useBeamInDailyProduction ?? false,
    };

    await prisma.factory.update({
      where: { id: factory.id },
      data: { productionPreferences: prefs as unknown as Prisma.InputJsonValue },
    });

    return prefs;
  }

  async updateUserProfile(userId: string, input: UpdateUserProfileInput): Promise<SafeUser> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ApiError(404, 'User not found');

    const data: Prisma.UserUpdateInput = {};
    if (input.email && input.email.toLowerCase() !== user.email.toLowerCase()) {
      const emailTaken = await prisma.user.findFirst({
        where: { email: input.email.toLowerCase(), id: { not: user.id } },
      });
      if (emailTaken) {
        throw new ApiError(409, 'Email address is already in use by another account');
      }
      data.email = input.email.toLowerCase();
    }

    if (input.name && input.name.trim().length >= 2) {
      data.name = input.name.trim();
    }

    const updated = await prisma.user.update({ where: { id: user.id }, data });
    return toSafeUser(updated);
  }

  async updateUserPreferences(userId: string, input: UpdateUserPreferencesInput): Promise<SafeUser> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ApiError(404, 'User not found');

    const prefs: IUserPreferences = { ...((user.preferences as IUserPreferences) || {}) };
    if (input.theme) prefs.theme = input.theme;
    if (input.language) prefs.language = input.language;

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { preferences: prefs as unknown as Prisma.InputJsonValue },
    });
    return toSafeUser(updated);
  }

  async changePassword(userId: string, currentPass: string, newPass: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new ApiError(404, 'User not found');

    const matches = await bcrypt.compare(currentPass, user.passwordHash);
    if (!matches) throw new ApiError(400, 'Current password is incorrect');

    const passwordHash = await bcrypt.hash(newPass, BCRYPT_ROUNDS);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, passwordChangedAt: new Date() },
    });
  }

  async getSystemDiagnostics() {
    const start = Date.now();
    const dbConnected = await checkDbConnection();
    const dbLatencyMs = dbConnected ? Date.now() - start : null;
    const dbState = getDbState();

    return {
      application: {
        name: 'VASTRON — Textile Manufacturing Management System',
        version: '1.0.0',
        environment: process.env['NODE_ENV'] ?? 'development',
      },
      server: {
        status: 'ONLINE',
        nodeVersion: process.version,
        uptimeSeconds: Math.floor(process.uptime()),
        serverTime: new Date().toISOString(),
      },
      database: {
        status: dbConnected ? 'CONNECTED' : 'DISCONNECTED',
        provider: 'PostgreSQL (Neon + Prisma)',
        state: dbState,
        latencyMs: dbLatencyMs,
      },
      features: [
        { id: 'phase1', name: 'Project Foundation', active: true },
        { id: 'phase2', name: 'Authentication & User Management', active: true },
        { id: 'phase3', name: 'Yarn Master', active: true },
        { id: 'phase4', name: 'Fabric Master', active: true },
        { id: 'phase5', name: 'Beam Master', active: true },
        { id: 'phase6', name: 'Machine Management', active: true },
        { id: 'phase7', name: 'Production Sheet', active: true },
        { id: 'phase8', name: 'Analytics & Reporting', active: true },
        { id: 'phase9', name: 'Settings & System Configuration', active: true },
      ],
    };
  }
}

export const settingsService = new SettingsService();
