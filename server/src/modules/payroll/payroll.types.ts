
export enum EmployeeRole {
  MASTER = 'MASTER',
  RUNNING_MASTER = 'RUNNING_MASTER',
  BEAM_GETTER = 'BEAM_GETTER',
  KARIGAR = 'KARIGAR',
  OTHER = 'OTHER',
}

export enum SalaryType {
  DAILY_FIXED = 'DAILY_FIXED',
  KARIGAR_MACHINE_BASED = 'KARIGAR_MACHINE_BASED',
}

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

export enum PayrollShift {
  DAY = 'DAY',
  NIGHT = 'NIGHT',
}

export interface ISalaryConfig {
  salaryType: SalaryType;
  dailyRate?: number;
  perMachineRate?: number;
}

export enum AdvanceSource {
  DAILY_ATTENDANCE = 'DAILY_ATTENDANCE',
  STANDALONE = 'STANDALONE',
}

export enum AdvanceStatus {
  ACTIVE = 'ACTIVE',
  CANCELLED = 'CANCELLED',
}
