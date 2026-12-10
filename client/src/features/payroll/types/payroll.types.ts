export enum EmployeeRole {
  MASTER = 'MASTER',
  RUNNING_MASTER = 'RUNNING_MASTER',
  BEAM_GETTER = 'BEAM_GETTER',
  KARIGAR = 'KARIGAR',
  OTHER = 'OTHER',
}

export const ROLE_DISPLAY_NAMES: Record<EmployeeRole, string> = {
  [EmployeeRole.MASTER]: 'Master',
  [EmployeeRole.RUNNING_MASTER]: 'Running Master',
  [EmployeeRole.BEAM_GETTER]: 'Beam Getter',
  [EmployeeRole.KARIGAR]: 'Karigar',
  [EmployeeRole.OTHER]: 'Other Staff',
};

export enum SalaryType {
  DAILY_FIXED = 'DAILY_FIXED',
  KARIGAR_MACHINE_BASED = 'KARIGAR_MACHINE_BASED',
}

export const SALARY_TYPE_DISPLAY_NAMES: Record<SalaryType, string> = {
  [SalaryType.DAILY_FIXED]: 'Daily Fixed Rate',
  [SalaryType.KARIGAR_MACHINE_BASED]: 'Karigar Machine-Based Rate',
};

export enum EmploymentStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export enum AttendanceStatus {
  D = 'D',   // Day shift present
  N = 'N',   // Night shift present
  DH = 'DH', // Day half-day
  NH = 'NH', // Night half-day
  A = 'A',   // Absent
}

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, { label: string; short: string; color: string; bg: string }> = {
  [AttendanceStatus.D]: { label: 'Day Present', short: 'D', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' },
  [AttendanceStatus.N]: { label: 'Night Present', short: 'N', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/30 text-blue-300' },
  [AttendanceStatus.DH]: { label: 'Day Half-Day', short: 'DH', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30 text-amber-300' },
  [AttendanceStatus.NH]: { label: 'Night Half-Day', short: 'NH', color: 'text-purple-400', bg: 'bg-purple-500/10 border-purple-500/30 text-purple-300' },
  [AttendanceStatus.A]: { label: 'Absent', short: 'A', color: 'text-rose-400', bg: 'bg-rose-500/10 border-rose-500/30 text-rose-300' },
};

export enum PayrollShift {
  DAY = 'DAY',
  NIGHT = 'NIGHT',
}

export interface ISalaryConfig {
  salaryType: SalaryType;
  dailyRate?: number;
  perMachineRate?: number;
}

export interface Employee {
  _id: string;
  factoryId: string;
  employeeId: string;
  name: string;
  photo?: string;
  photoUrl?: string;
  photoPublicId?: string;
  mobileNumber?: string;
  emergencyContact?: string;
  role: EmployeeRole;
  joiningDate: string;
  employmentStatus: EmploymentStatus;
  inactiveDate?: string;
  salaryConfig: ISalaryConfig;
  bankDetails?: {
    accountNumber?: string;
    ifscCode?: string;
    bankName?: string;
    upiId?: string;
  };
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEmployeeInput {
  name: string;
  photo?: string;
  photoUrl?: string;
  photoPublicId?: string;
  mobileNumber?: string;
  emergencyContact?: string;
  role: EmployeeRole;
  joiningDate: string;
  salaryConfig: ISalaryConfig;
  bankDetails?: {
    accountNumber?: string;
    ifscCode?: string;
    bankName?: string;
    upiId?: string;
  };
  notes?: string;
}

export interface UpdateEmployeeInput {
  name?: string;
  photo?: string;
  photoUrl?: string;
  photoPublicId?: string;
  mobileNumber?: string;
  emergencyContact?: string;
  role?: EmployeeRole;
  joiningDate?: string;
  salaryConfig?: ISalaryConfig;
  bankDetails?: {
    accountNumber?: string;
    ifscCode?: string;
    bankName?: string;
    upiId?: string;
  };
  notes?: string;
}

export interface DeactivateEmployeeInput {
  inactiveDate: string;
  notes?: string;
}

export interface AttendanceEntryItem {
  employeeId: string;
  status: AttendanceStatus;
  machineCount?: number;
  upadAmount?: number;
  grossEarned?: number;
  isGrossOverridden?: boolean;
  notes?: string;
}

export interface AttendanceSheetEntryResponse {
  _id: string;
  employeeId: string;
  employeeIdSnapshot: string;
  employeeNameSnapshot: string;
  roleSnapshot: EmployeeRole;
  status: AttendanceStatus;
  machineCount?: number;
  upadAmount: number;
  salaryRateSnapshot: {
    salaryType: SalaryType;
    rate: number;
  };
  calculatedGrossSalary: number;
  isGrossOverridden?: boolean;
  notes?: string;
}

export interface AttendanceSheetResponse {
  _id?: string;
  factoryId: string;
  attendanceDate: string;
  shift: PayrollShift;
  totalEligible: number;
  presentCount: number;
  absentCount: number;
  halfDayCount: number;
  totalMachineCount?: number;
  totalDailyGrossSalary: number;
  totalUpadIssued: number;
  notes?: string;
  entries: AttendanceSheetEntryResponse[];
}

export interface AttendanceHistoryRecord {
  sheetId: string;
  date: string;
  shift: PayrollShift;
  employeeId: string;
  employeeCode: string;
  employeeIdSnapshot?: string;
  name: string;
  employeeName?: string;
  photoUrl?: string;
  photo?: string;
  role: EmployeeRole;
  status: AttendanceStatus;
  machineCount?: number;
  calculatedGross: number;
  grossSalary?: number;
  upad: number;
  upadAmount?: number;
  notes?: string;
}

export interface IndividualAttendanceReport {
  employee: {
    id: string;
    employeeId: string;
    name: string;
    photoUrl?: string;
    photo?: string;
    mobileNumber?: string;
    joiningDate: string;
    role: EmployeeRole;
    employmentStatus: EmploymentStatus;
    salaryConfig: ISalaryConfig;
  };
  summary: {
    totalRecords: number;
    dayPresent: number;
    nightPresent: number;
    dayHalf: number;
    nightHalf: number;
    absent: number;
    totalPresentDays: number;
    totalMachineCount?: number;
    totalGrossSalary: number;
    totalUpad: number;
  };
  dateRecords: Array<{
    date: string;
    shift: PayrollShift | string;
    status: AttendanceStatus | string;
    machineCount?: number;
    grossSalary: number;
    upad: number;
    notes?: string;
  }>;
}

export interface AdvanceRecord {
  _id: string;
  factoryId: string;
  employeeId: {
    _id: string;
    employeeId: string;
    name: string;
    role: EmployeeRole;
  } | string;
  advanceDate: string;
  amount: number;
  source: 'DAILY_ATTENDANCE' | 'STANDALONE';
  status?: 'ACTIVE' | 'CANCELLED';
  attendanceDate?: string;
  shift?: PayrollShift;
  isAllocated: boolean;
  allocatedSalaryPeriod?: string; // YYYY-MM
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAdvanceInput {
  employeeId: string;
  advanceDate: string;
  amount: number;
  notes?: string;
  allocatedSalaryPeriod?: string;
}

export interface SalaryReportItem {
  employeeId: string;
  employeeCode: string;
  name: string;
  photoUrl?: string;
  photo?: string;
  role: EmployeeRole;
  salaryConfig: ISalaryConfig;
  employmentStatus: EmploymentStatus;
  attendance: {
    dayPresent: number;
    nightPresent: number;
    dayHalf: number;
    nightHalf: number;
    absent: number;
    totalPresentEquivalent: number;
    totalMachineCount?: number;
  };
  salary: {
    grossSalary: number;
    calculatedGrossSalary: number;
    isGrossOverridden: boolean;
    grossEarnedOverride?: number;
    grossEarnedOverrideEnabled?: boolean;
    grossEarnedOverrideBy?: string;
    grossEarnedOverrideAt?: string;
    overrideNotes?: string;
    upadPaidInPeriod: number;
    advanceDeduction: number;
    advanceDeductions?: Array<{
      _id: string;
      amount: number;
      advanceDate: string;
      notes?: string;
      source?: string;
    }>;
    otherDeductions: number;
    netPayable: number;
    totalPaid?: number;
    remainingBalance?: number;
    paymentStatus?: 'UNPAID' | 'PARTIALLY PAID' | 'PAID';
    payments?: SalaryPaymentItem[];
  };
}

export enum SalaryPaymentMethod {
  CASH = 'CASH',
  BANK_TRANSFER = 'BANK_TRANSFER',
  UPI = 'UPI',
  CHEQUE = 'CHEQUE',
  OTHER = 'OTHER',
}

export type SalaryPaymentStatus = 'UNPAID' | 'PARTIALLY PAID' | 'PAID';

export interface SalaryPaymentItem {
  _id: string;
  paymentDate: string;
  paymentMethod: SalaryPaymentMethod | string;
  amount: number;
  transactionReference?: string;
  chequeNumber?: string;
  notes?: string;
  recordedByName?: string;
  createdAt?: string;
}

export interface RecordSalaryPaymentInput {
  employeeId: string;
  period: string; // YYYY-MM
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: SalaryPaymentMethod | string;
  amount: number;
  transactionReference?: string;
  chequeNumber?: string;
  notes?: string;
}

export interface SalaryReportResponse {
  period: string; // YYYY-MM
  summary: {
    totalEmployees: number;
    totalGross: number;
    totalDeductions: number;
    totalNet: number;
    totalUpadPaidInPeriod: number;
    totalPaidInPeriod?: number;
    totalOutstanding?: number;
    paidCount?: number;
    partiallyPaidCount?: number;
    unpaidCount?: number;
  };
  employees: SalaryReportItem[];
}

export interface PayrollSettings {
  _id?: string;
  factoryId: string;
  defaultKarigarRatePerMachine: number;
  defaultMasterDailyRate: number;
  currencySymbol: string;
  currencyCode: string;
}
