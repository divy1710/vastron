import { z } from 'zod';
import { EmployeeRole, SalaryType, AttendanceStatus, PayrollShift } from './payroll.types';

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^[0-9+\s-]{8,15}$/, 'Invalid mobile number format'),
  joiningDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid joining date format',
  }),
  role: z.nativeEnum(EmployeeRole),
  otherRoleDescription: z.string().trim().max(100).optional(),
  address: z.string().trim().max(300).optional(),
  photo: z.string().optional(),
  photoUrl: z.string().optional(),
  photoPublicId: z.string().optional(),
  customEmployeeId: z.string().trim().toUpperCase().optional(),
  salaryConfig: z
    .object({
      salaryType: z.nativeEnum(SalaryType),
      dailyRate: z.number().min(0, 'Daily rate cannot be negative').optional(),
      perMachineRate: z.number().min(0, 'Per machine rate cannot be negative').optional(),
    })
    .refine(
      (data) => {
        if (data.salaryType === SalaryType.DAILY_FIXED) {
          return typeof data.dailyRate === 'number' && data.dailyRate >= 0;
        }
        if (data.salaryType === SalaryType.KARIGAR_MACHINE_BASED) {
          return typeof data.perMachineRate === 'number' && data.perMachineRate >= 0;
        }
        return true;
      },
      {
        message:
          'Must provide dailyRate for DAILY_FIXED or perMachineRate for KARIGAR_MACHINE_BASED',
      },
    ),
});

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^[0-9+\s-]{8,15}$/, 'Invalid mobile number format')
    .optional(),
  joiningDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: 'Invalid joining date format',
    })
    .optional(),
  role: z.nativeEnum(EmployeeRole).optional(),
  otherRoleDescription: z.string().trim().max(100).optional(),
  address: z.string().trim().max(300).optional(),
  photo: z.string().optional(),
  photoUrl: z.string().optional(),
  photoPublicId: z.string().optional(),
  salaryConfig: z
    .object({
      salaryType: z.nativeEnum(SalaryType),
      dailyRate: z.number().min(0).optional(),
      perMachineRate: z.number().min(0).optional(),
    })
    .optional(),
});

export const deactivateEmployeeSchema = z.object({
  inactiveDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid inactive date format',
  }),
});

export const saveAttendanceSheetSchema = z.object({
  attendanceDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid attendance date format',
  }),
  shift: z.nativeEnum(PayrollShift).optional().default(PayrollShift.DAY),
  notes: z.string().trim().max(500).optional(),
  entries: z.array(
    z.object({
      employeeId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid employee ID'),
      status: z.nativeEnum(AttendanceStatus),
      machineCount: z
        .number()
        .int('Machine count must be an integer')
        .min(0, 'Machine count cannot be negative')
        .optional(),
      upadAmount: z.number().min(0, 'Upad cannot be negative').optional(),
      grossEarned: z.number().min(0, 'Gross earned cannot be negative').optional(),
      isGrossOverridden: z.boolean().optional(),
      notes: z.string().trim().max(200).optional(),
    }),
  ),
});

export const createAdvanceSchema = z.object({
  employeeId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid employee ID'),
  amount: z.number().min(1, 'Advance amount must be greater than zero'),
  advanceDate: z.string().refine((val) => !isNaN(Date.parse(val)), {
    message: 'Invalid advance date format',
  }),
  notes: z.string().trim().max(300).optional(),
});

export const allocateAdvanceSchema = z.object({
  advanceIds: z.array(z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid advance ID')),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Period format must be YYYY-MM'),
});

export const updatePayrollSettingsSchema = z.object({
  defaultKarigarRatePerMachine: z.number().min(0).optional(),
  defaultMasterDailyRate: z.number().min(0).optional(),
  currencySymbol: z.string().trim().max(5).optional(),
  currencyCode: z.string().trim().max(10).optional(),
});

export const salaryGrossOverrideSchema = z.object({
  employeeId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid employee ID'),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Period format must be YYYY-MM'),
  grossEarned: z.number().refine((n) => Number.isFinite(n) && n >= 0, {
    message: 'Gross earned must be a finite, non-negative number',
  }),
  notes: z.string().trim().max(300).optional(),
});

export const resetSalaryGrossOverrideSchema = z.object({
  employeeId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid employee ID'),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Period format must be YYYY-MM'),
});

export const recordSalaryPaymentSchema = z.object({
  employeeId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid employee ID'),
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Period format must be YYYY-MM'),
  paymentDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Payment date format must be YYYY-MM-DD'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'UPI', 'CHEQUE', 'OTHER']),
  amount: z.number().refine((n) => Number.isFinite(n) && n > 0, {
    message: 'Payment amount must be a finite number greater than zero',
  }),
  transactionReference: z.string().trim().max(100).optional(),
  chequeNumber: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const recordCombinedSalaryPaymentSchema = z.object({
  employeeId: z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid employee ID'),
  periods: z
    .array(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Each period must be YYYY-MM'))
    .min(2, 'Select at least 2 months for combined salary payment')
    .max(24, 'Cannot combine more than 24 months at once'),
  paymentDate: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'Payment date format must be YYYY-MM-DD'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'UPI', 'CHEQUE', 'OTHER']),
  amount: z.number().refine((n) => Number.isFinite(n) && n > 0, {
    message: 'Payment amount must be a finite number greater than zero',
  }),
  transactionReference: z.string().trim().max(100).optional(),
  chequeNumber: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const updateEmployeeAttendanceOrderSchema = z.object({
  orderedEmployeeIds: z
    .array(z.string().regex(/^[a-zA-Z0-9_-]{20,36}$/, 'Invalid employee ID'))
    .min(1, 'At least one employee ID is required'),
});


