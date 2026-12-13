import { Router } from 'express';
import { payrollController } from './payroll.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';
import { requireFactoryModule } from '../../middleware/factory-module.middleware';
import { validate } from '../../middleware/validate';
import { UserRole } from '../user/user.model';
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  deactivateEmployeeSchema,
  saveAttendanceSheetSchema,
  createAdvanceSchema,
  allocateAdvanceSchema,
  updatePayrollSettingsSchema,
  salaryGrossOverrideSchema,
  resetSalaryGrossOverrideSchema,
  recordSalaryPaymentSchema,
  recordCombinedSalaryPaymentSchema,
  updateEmployeeAttendanceOrderSchema,
} from './payroll.validation';
import { uploadEmployeePhotoMiddleware } from '../../utils/file-upload';

const router = Router();

// All payroll routes require authentication
router.use(authenticate);
router.use(requireFactoryModule('payroll'));

// Authorized roles for Payroll & Attendance
const PAYROLL_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.FACTORY_ADMIN,
  UserRole.MANAGER,
];

router.use(authorize(...PAYROLL_ROLES));

// ── Employee Routes ──────────────────────────────────────────────────────────
router.post('/employees/upload-photo', uploadEmployeePhotoMiddleware, payrollController.uploadEmployeePhoto);
router.post('/employees/:id/photo', uploadEmployeePhotoMiddleware, payrollController.uploadEmployeePhoto);
router.put('/employees/:id/photo', uploadEmployeePhotoMiddleware, payrollController.uploadEmployeePhoto);
router.post('/employees', validate(createEmployeeSchema), payrollController.createEmployee);
router.get('/employees', payrollController.getEmployees);
router.get('/employees/:id', payrollController.getEmployeeById);
router.put('/employees/:id', validate(updateEmployeeSchema), payrollController.updateEmployee);
router.post('/employees/:id/deactivate', validate(deactivateEmployeeSchema), payrollController.deactivateEmployee);
router.post('/employees/:id/reactivate', payrollController.reactivateEmployee);
router.delete('/employees/:id', payrollController.deleteEmployee);

// ── Attendance Routes ────────────────────────────────────────────────────────
router.get('/attendance/eligible', payrollController.getEligibleEmployees);
router.put('/attendance/employee-order', validate(updateEmployeeAttendanceOrderSchema), payrollController.updateEmployeeAttendanceOrder);
router.get('/attendance/sheet', payrollController.getAttendanceSheet);
router.post('/attendance/sheet', validate(saveAttendanceSheetSchema), payrollController.saveAttendanceSheet);
router.get('/attendance/history', payrollController.getAttendanceHistory);
router.get('/attendance/reports/individual', requireFactoryModule('reports'), payrollController.getIndividualAttendanceReport);

// ── Advance / Upad Ledger Routes ─────────────────────────────────────────────
router.get('/advances', payrollController.getAdvances);
router.post('/advances', validate(createAdvanceSchema), payrollController.createAdvance);
router.post('/advances/allocate', validate(allocateAdvanceSchema), payrollController.allocateAdvances);
router.post('/advances/:id/unallocate', payrollController.unallocateAdvance);
router.delete('/advances/:id', payrollController.deleteAdvance);

// ── Salary Routes ────────────────────────────────────────────────────────────
router.get('/salary/report', requireFactoryModule('reports'), payrollController.getSalaryReport);
router.put('/salary/override', validate(salaryGrossOverrideSchema), payrollController.setSalaryGrossOverride);
router.post('/salary/override/reset', validate(resetSalaryGrossOverrideSchema), payrollController.resetSalaryGrossOverride);

// ── Salary Payment Routes ───────────────────────────────────────────────────
router.post('/salary/payments', validate(recordSalaryPaymentSchema), payrollController.recordSalaryPayment);
router.get('/salary/combined-summary', payrollController.getCombinedSalarySummary);
router.post('/salary/combined-payment', validate(recordCombinedSalaryPaymentSchema), payrollController.recordCombinedSalaryPayment);
router.get('/salary/payments', payrollController.getSalaryPayments);
router.delete('/salary/payments/:id', payrollController.deleteSalaryPayment);

// ── Settings Routes ──────────────────────────────────────────────────────────
router.get('/settings', payrollController.getSettings);
router.put('/settings', validate(updatePayrollSettingsSchema), payrollController.updateSettings);

export default router;
