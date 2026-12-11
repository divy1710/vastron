import { User as PrismaUser, UserRole } from '@prisma/client';
import { ModuleKey } from '../../config/modules';

export { UserRole };

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  [UserRole.SUPER_ADMIN]: 5,
  [UserRole.FACTORY_ADMIN]: 4,
  [UserRole.MANAGER]: 3,
  [UserRole.OPERATOR]: 2,
  [UserRole.VIEWER]: 1,
  [UserRole.FABRIC_INSPECTOR]: 1,
};

/** Returns true if the actor role outranks the target role. */
export const outranks = (actor: UserRole, target: UserRole): boolean =>
  ROLE_HIERARCHY[actor] > ROLE_HIERARCHY[target];

export const USER_MANAGEMENT_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
];

export interface IUserPreferences {
  theme?: 'light' | 'dark' | 'system';
  language?: 'en' | 'gu' | 'hi';
}

export type IUserModulePermissions = Partial<Record<ModuleKey, boolean>>;

export interface IUser {
  id: string;
  _id: string;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  factoryId?: string | null;
  modulePermissions?: IUserModulePermissions;
  preferences?: IUserPreferences;
  isActive: boolean;
  lastLoginAt?: Date | null;
  passwordChangedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  factoryId?: string;
  factoryName?: string;
  factoryTimezone?: string;
  factoryLogo?: string;
  modulePermissions?: IUserModulePermissions;
  preferences?: IUserPreferences;
  isActive: boolean;
  lastLoginAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function toIUser(user: PrismaUser): IUser {
  return {
    id: user.id,
    _id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    passwordHash: user.passwordHash,
    role: user.role,
    factoryId: user.factoryId ?? undefined,
    modulePermissions: (user.modulePermissions as IUserModulePermissions) || {},
    preferences: (user.preferences as IUserPreferences) || { theme: 'dark', language: 'en' },
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    passwordChangedAt: user.passwordChangedAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function toSafeUser(user: IUser | PrismaUser): SafeUser {
  const perms = (user.modulePermissions as IUserModulePermissions) || {};
  const prefs = (user.preferences as IUserPreferences) || undefined;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    factoryId: user.factoryId ?? undefined,
    modulePermissions: perms,
    preferences: prefs,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
