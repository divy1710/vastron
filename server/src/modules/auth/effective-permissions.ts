import { Factory as PrismaFactory } from '@prisma/client';
import { IUser, UserRole } from '../user/user.model';
import { IFactory, FactoryModuleAccess, getFactoryModuleAccess } from '../factory/factory.model';
import { ModuleKey, ALL_MODULE_KEYS } from '../../config/modules';

export interface EffectivePermissionsResult {
  factoryModules: FactoryModuleAccess;
  userPermissions: Record<ModuleKey, boolean>;
  effectiveModules: Record<ModuleKey, boolean>;
  canManageUsers: boolean;
  canManageFactory: boolean;
}

/**
 * Role default module permissions for users when not explicitly configured.
 */
export const ROLE_DEFAULT_MODULES: Record<UserRole, Record<ModuleKey, boolean>> = {
  [UserRole.SUPER_ADMIN]: {
    production: true,
    machines: true,
    beams: true,
    yarn: true,
    fabric: true,
    payroll: true,
    analytics: true,
    reports: true,
    tfo: true,
    sizing: true,
    sales_purchase: true,
    grey_delivery: true,
    fabric_defect: true,
  },
  [UserRole.FACTORY_ADMIN]: {
    production: true,
    machines: true,
    beams: true,
    yarn: true,
    fabric: true,
    payroll: true,
    analytics: true,
    reports: true,
    tfo: true,
    sizing: true,
    sales_purchase: true,
    grey_delivery: true,
    fabric_defect: true,
  },
  [UserRole.MANAGER]: {
    production: true,
    machines: true,
    beams: true,
    yarn: true,
    fabric: true,
    payroll: true,
    analytics: true,
    reports: true,
    tfo: true,
    sizing: true,
    sales_purchase: true,
    grey_delivery: true,
    fabric_defect: true,
  },
  [UserRole.OPERATOR]: {
    production: true,
    machines: true,
    beams: true,
    yarn: true,
    fabric: true,
    payroll: false,
    analytics: false,
    reports: false,
    tfo: true,
    sizing: true,
    sales_purchase: false,
    grey_delivery: true,
    fabric_defect: false,
  },
  [UserRole.VIEWER]: {
    production: true,
    machines: true,
    beams: true,
    yarn: true,
    fabric: true,
    payroll: false,
    analytics: true,
    reports: true,
    tfo: true,
    sizing: true,
    sales_purchase: true,
    grey_delivery: true,
    fabric_defect: false,
  },
  [UserRole.FABRIC_INSPECTOR]: {
    production: false,
    machines: false,
    beams: false,
    yarn: false,
    fabric: false,
    payroll: false,
    analytics: false,
    reports: false,
    tfo: false,
    sizing: false,
    sales_purchase: false,
    grey_delivery: false,
    fabric_defect: true,
  },
};

/**
 * Computes the centralized effective permissions for a user.
 * Access depends on:
 * 1. Factory module availability
 * 2. User-specific module permission
 * 3. Role/action authorization
 *
 * effectiveAccess = factoryModuleEnabled && userModuleEnabled && roleAllowsAction
 */
export function computeEffectivePermissions(
  user: IUser,
  factory: Partial<IFactory> | Partial<PrismaFactory> | null | undefined,
): EffectivePermissionsResult {
  // Super Admin has unrestricted platform access
  if (user.role === UserRole.SUPER_ADMIN) {
    const allTrue = ALL_MODULE_KEYS.reduce(
      (acc, key) => ({ ...acc, [key]: true }),
      {} as Record<ModuleKey, boolean>,
    );
    const factoryMods = factory ? getFactoryModuleAccess(factory) : allTrue;
    return {
      factoryModules: factoryMods,
      userPermissions: allTrue,
      effectiveModules: allTrue,
      canManageUsers: true,
      canManageFactory: true,
    };
  }

  const factoryModules = getFactoryModuleAccess(factory);
  const userPermissions: Record<ModuleKey, boolean> = {} as any;
  const effectiveModules: Record<ModuleKey, boolean> = {} as any;

  for (const mod of ALL_MODULE_KEYS) {
    const factoryEnabled = factoryModules[mod] === true;

    let userEnabled: boolean;
    if (user.role === UserRole.FABRIC_INSPECTOR) {
      // Fabric Inspection Worker is strictly restricted to fabric_defect only
      userEnabled = mod === 'fabric_defect';
    } else if (user.role === UserRole.FACTORY_ADMIN) {
      // Factory Admin has access to all factory-enabled modules
      userEnabled = true;
    } else if (
      user.modulePermissions &&
      typeof user.modulePermissions[mod] === 'boolean'
    ) {
      userEnabled = user.modulePermissions[mod] === true;
    } else {
      userEnabled = ROLE_DEFAULT_MODULES[user.role]?.[mod] ?? false;
    }

    userPermissions[mod] = userEnabled;
    // Effective access is the intersection of factory availability and user permission
    effectiveModules[mod] = factoryEnabled && userEnabled;
  }

  return {
    factoryModules,
    userPermissions,
    effectiveModules,
    canManageUsers: user.role === UserRole.FACTORY_ADMIN,
    canManageFactory: false,
  };
}

/**
 * Helper to check single module effective access.
 */
export function hasEffectiveModuleAccess(
  user: IUser,
  factory: Partial<IFactory> | Partial<PrismaFactory> | null | undefined,
  module: ModuleKey,
): boolean {
  if (user.role === UserRole.SUPER_ADMIN) return true;
  const { effectiveModules } = computeEffectivePermissions(user, factory);
  return effectiveModules[module] === true;
}

