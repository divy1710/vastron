import { UserRole } from '@prisma/client';

export type AuditAction =
  | 'FACTORY_CREATED'
  | 'FACTORY_UPDATED'
  | 'FACTORY_ACTIVATED'
  | 'FACTORY_DEACTIVATED'
  | 'FACTORY_MODULE_ENABLED'
  | 'FACTORY_MODULE_DISABLED'
  | 'FACTORY_ADMIN_ASSIGNED'
  | 'FACTORY_ADMIN_REASSIGNED'
  | 'USER_CREATED'
  | 'USER_UPDATED'
  | 'USER_ACTIVATED'
  | 'USER_DEACTIVATED'
  | 'USER_MODULE_PERMISSIONS_CHANGED'
  | 'USER_ROLE_CHANGED'
  | 'USER_PASSWORD_RESET'
  | 'ROLE_ASSIGNED'
  | 'SETTINGS_UPDATED'
  | 'BACKUP_CREATED'
  | 'RESTORE_EXECUTED'
  | 'RESTORE_FAILED';

export interface IAuditLog {
  id: string;
  _id: string;
  timestamp: Date;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: UserRole;
  factoryId?: string | null;
  factoryName?: string | null;
  action: AuditAction | string;
  resourceType: string;
  resourceId?: string | null;
  outcome: 'SUCCESS' | 'FAILURE';
  details?: Record<string, unknown>;
  ipAddress?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
