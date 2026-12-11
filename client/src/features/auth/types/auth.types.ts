// ─── Auth types shared across the frontend ─────────────────────────────────

export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  FACTORY_ADMIN = 'FACTORY_ADMIN',
  MANAGER = 'MANAGER',
  OPERATOR = 'OPERATOR',
  VIEWER = 'VIEWER',
  FABRIC_INSPECTOR = 'FABRIC_INSPECTOR',
}

export const ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.SUPER_ADMIN]: 'Super Admin',
  [UserRole.FACTORY_ADMIN]: 'Factory Admin',
  [UserRole.MANAGER]: 'Manager',
  [UserRole.OPERATOR]: 'Operator',
  [UserRole.VIEWER]: 'Viewer',
  [UserRole.FABRIC_INSPECTOR]: 'Mending / Folding Worker',
};

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  factoryId?: string;
  factoryName?: string;
  factoryTimezone?: string;
  factoryLogo?: string;
  modulePermissions?: Record<string, boolean>;
  modules?: Record<string, boolean>;
  factoryModules?: Record<string, boolean>;
  preferences?: {
    theme?: 'light' | 'dark' | 'system';
    language?: 'en' | 'gu' | 'hi';
  };
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoginFormData {
  email: string;
  password: string;
}

export interface RegisterFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (data: LoginFormData) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}
