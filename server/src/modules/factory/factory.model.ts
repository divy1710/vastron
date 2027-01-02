import { Factory as PrismaFactory, FactoryStatus } from '@prisma/client';
import { ModuleKey } from '../../config/modules';

export { FactoryStatus };
export type FactoryModuleAccess = Record<ModuleKey, boolean>;

export const DEFAULT_FACTORY_MODULE_ACCESS: FactoryModuleAccess = {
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
};

export interface IProductionPreferences {
  dayShiftDurationHours: number;
  nightShiftDurationHours: number;
  dayShiftStartTime: string;
  nightShiftStartTime: string;
  defaultEfficiencyMode: 'AUTO' | 'CUSTOM';
  lowBeamMeterAlertThreshold: number;
  useBeamInDailyProduction?: boolean;
}

export interface IFactory {
  id: string;
  _id: string;
  name: string;
  code: string;
  factoryName?: string;
  factoryCode?: string;
  address?: string | null;
  city?: string;
  state?: string;
  country?: string;
  gstin?: string;
  phone?: string | null;
  contactNumber?: string | null;
  email?: string | null;
  contactEmail?: string | null;
  logo?: string | null;
  timezone: string;
  productionPreferences?: IProductionPreferences;
  moduleAccess: FactoryModuleAccess;
  telegramEnabled: boolean;
  telegramChatId?: string | null;
  status: FactoryStatus;
  isActive: boolean;
  createdBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export function getFactoryModuleAccess(
  factory: Partial<IFactory> | Partial<PrismaFactory> | null | undefined,
): FactoryModuleAccess {
  if (!factory) {
    return {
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
      fabric_defect: false,
    };
  }
  const ma = (factory as { moduleAccess?: Record<string, unknown> | null }).moduleAccess;
  if (!ma || typeof ma !== 'object') {
    return { ...DEFAULT_FACTORY_MODULE_ACCESS };
  }
  return {
    production: ma.production === true,
    machines: ma.machines === true,
    beams: ma.beams === true,
    yarn: ma.yarn === true,
    fabric: ma.fabric === true,
    payroll: ma.payroll === true,
    analytics: ma.analytics === true,
    reports: ma.reports === true,
    tfo: ma.tfo === true,
    sizing: ma.sizing === true,
    sales_purchase: ma.sales_purchase !== undefined ? ma.sales_purchase === true : true,
    grey_delivery: ma.grey_delivery !== undefined ? ma.grey_delivery === true : true,
    fabric_defect: ma.fabric_defect !== undefined ? ma.fabric_defect === true : true,
  };
}

export function toFactoryDTO(f: PrismaFactory): IFactory {
  return {
    id: f.id,
    _id: f.id,
    name: f.name,
    code: f.code,
    factoryName: f.name,
    factoryCode: f.code,
    address: f.address ?? undefined,
    city: f.city,
    state: f.state,
    country: f.country,
    gstin: f.gstin,
    phone: f.phone ?? undefined,
    contactNumber: f.phone ?? undefined,
    email: f.email ?? undefined,
    contactEmail: f.email ?? undefined,
    logo: f.logo ?? undefined,
    timezone: f.timezone,
    productionPreferences: (f.productionPreferences as unknown as IProductionPreferences) ?? {
      dayShiftDurationHours: 11,
      nightShiftDurationHours: 13,
      dayShiftStartTime: '08:00',
      nightShiftStartTime: '19:00',
      defaultEfficiencyMode: 'AUTO',
      lowBeamMeterAlertThreshold: 200,
      useBeamInDailyProduction: false,
    },
    moduleAccess: getFactoryModuleAccess(f),
    telegramEnabled: Boolean((f as { telegramEnabled?: boolean }).telegramEnabled),
    telegramChatId: (f as { telegramChatId?: string | null }).telegramChatId ?? null,
    status: f.status,
    isActive: f.isActive,
    createdBy: f.createdBy ?? undefined,
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
  };
}
