import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../config/prisma';
import { payrollService } from './payroll.service';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';
import { EmployeeRole, EmploymentStatus, AttendanceStatus, PayrollShift } from './payroll.types';
import { validateImageMagicBytes } from '../../utils/file-upload';
import { cloudinaryService } from '../../services/cloudinary.service';
import { isValidId } from '../../utils/decimal';

export class PayrollController {
  private getFactoryId(req: Request): string {
    if (req.user?.role === UserRole.SUPER_ADMIN && req.query['factoryId']) {
      const fid = String(req.query['factoryId']);
      if (isValidId(fid)) return fid;
    }
    if (req.user?.factoryId) {
      return req.user.factoryId;
    }
    throw ApiError.badRequest('Factory context required');
  }

  // ── Employee Controllers ────────────────────────────────────────────────────

  createEmployee = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const employee = await payrollService.createEmployee(factoryId, req.body, req.user!._id);
      res.status(201).json({
        success: true,
        data: employee,
        message: 'Employee registered successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  uploadEmployeePhoto = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        throw ApiError.badRequest('No image file uploaded');
      }

      // Validate magic bytes to prevent forged extensions / arbitrary files
      const { isValid } = validateImageMagicBytes(req.file.buffer);
      if (!isValid) {
        throw ApiError.badRequest('Uploaded file is not a valid image (must be valid JPEG, PNG, or WebP).');
      }

      const factoryId = this.getFactoryId(req);
      const targetEmployeeId =
        (Array.isArray(req.params['id']) ? req.params['id'][0] : req.params['id']) ||
        (req.query['employeeId'] as string | undefined) ||
        (req.body?.employeeId as string | undefined);

      let targetEmployee = null;
      if (targetEmployeeId) {
        targetEmployee = await prisma.employee.findFirst({
          where: { id: targetEmployeeId, factoryId, isActive: true },
        });
        if (!targetEmployee) {
          throw ApiError.notFound('Employee not found in your authorized factory');
        }
      }

      // Upload to Cloudinary using stable employee identifier if available
      const uploadResult = await cloudinaryService.uploadEmployeePhoto(req.file.buffer, {
        employeeIdentifier: targetEmployee ? targetEmployee.employeeId : undefined,
      });

      // If an existing employee was targeted, update their PostgreSQL record
      if (targetEmployee) {
        const oldPublicId = targetEmployee.photoPublicId;
        try {
          await prisma.employee.update({
            where: { id: targetEmployee.id },
            data: {
              photo: uploadResult.secureUrl,
              photoUrl: uploadResult.secureUrl,
              photoPublicId: uploadResult.publicId,
              updatedBy: req.user!.id,
            },
          });

          // Delete previous Cloudinary image ONLY after the new reference is saved successfully in MongoDB
          if (oldPublicId && oldPublicId !== uploadResult.publicId) {
            await cloudinaryService.deleteImage(oldPublicId);
          }
        } catch (dbErr) {
          // If the database update fails, attempt to clean up the newly uploaded orphan image safely
          await cloudinaryService.deleteImage(uploadResult.publicId);
          throw dbErr;
        }

        res.status(200).json({
          success: true,
          data: {
            url: uploadResult.secureUrl,
            photoUrl: uploadResult.secureUrl,
            photoPublicId: uploadResult.publicId,
            employee: targetEmployee,
          },
          message: 'Employee profile photo updated successfully',
        });
        return;
      }

      // Standalone upload for new employee registration (prior to employee creation)
      res.status(200).json({
        success: true,
        data: {
          url: uploadResult.secureUrl,
          photoUrl: uploadResult.secureUrl,
          photoPublicId: uploadResult.publicId,
        },
        message: 'Employee profile photo uploaded successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  getEmployees = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const result = await payrollService.getEmployees(factoryId, {
        search: req.query['search'] as string | undefined,
        role: req.query['role'] as EmployeeRole | undefined,
        employmentStatus: req.query['employmentStatus'] as EmploymentStatus | undefined,
        page: req.query['page'] ? Number(req.query['page']) : undefined,
        limit: req.query['limit'] ? Number(req.query['limit']) : undefined,
      });
      res.status(200).json({
        success: true,
        data: result.items,
        pagination: {
          total: result.total,
          page: result.page,
          limit: result.limit,
          totalPages: result.totalPages,
        },
      });
    } catch (err) {
      next(err);
    }
  };

  getEmployeeById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const employee = await payrollService.getEmployeeById(factoryId, String(req.params.id));
      res.status(200).json({
        success: true,
        data: employee,
      });
    } catch (err) {
      next(err);
    }
  };

  updateEmployee = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const employee = await payrollService.updateEmployee(factoryId, String(req.params.id), req.body, req.user!._id);
      res.status(200).json({
        success: true,
        data: employee,
        message: 'Employee updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  deactivateEmployee = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const employee = await payrollService.deactivateEmployee(
        factoryId,
        String(req.params.id),
        req.body.inactiveDate,
        req.user!._id,
      );
      res.status(200).json({
        success: true,
        data: employee,
        message: 'Employee deactivated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  reactivateEmployee = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const employee = await payrollService.reactivateEmployee(factoryId, String(req.params.id), req.user!._id);
      res.status(200).json({
        success: true,
        data: employee,
        message: 'Employee reactivated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  deleteEmployee = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      await payrollService.deleteEmployee(factoryId, String(req.params.id), req.user!._id);
      res.status(200).json({
        success: true,
        message: 'Employee removed successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  // ── Attendance Controllers ──────────────────────────────────────────────────

  getEligibleEmployees = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const date = (req.query['date'] as string) || new Date().toISOString();
      const employees = await payrollService.getEligibleEmployees(factoryId, date);
      res.status(200).json({
        success: true,
        data: employees,
      });
    } catch (err) {
      next(err);
    }
  };

  getAttendanceSheet = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const date = (req.query['date'] as string) || new Date().toISOString().slice(0, 10);
      const shiftQuery = req.query['shift'] as string | undefined;
      const shift = shiftQuery ? (shiftQuery.toUpperCase() as PayrollShift) : undefined;

      const sheet = await payrollService.getAttendanceSheet(factoryId, date, shift);
      res.status(200).json({
        success: true,
        data: sheet,
      });
    } catch (err) {
      next(err);
    }
  };

  saveAttendanceSheet = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const sheet = await payrollService.saveAttendanceSheet(factoryId, req.body, req.user!._id);
      res.status(200).json({
        success: true,
        data: sheet,
        message: 'Attendance sheet saved successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  getAttendanceHistory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const history = await payrollService.getAttendanceHistory(factoryId, {
        startDate: req.query['startDate'] as string | undefined,
        endDate: req.query['endDate'] as string | undefined,
        employeeId: req.query['employeeId'] as string | undefined,
        role: req.query['role'] as EmployeeRole | undefined,
        status: req.query['status'] as AttendanceStatus | undefined,
        shift: req.query['shift'] as PayrollShift | undefined,
      });
      res.status(200).json({
        success: true,
        data: history,
      });
    } catch (err) {
      next(err);
    }
  };

  getIndividualAttendanceReport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const employeeId = req.query['employeeId'] as string;
      const startDate = req.query['startDate'] as string;
      const endDate = req.query['endDate'] as string;

      if (!employeeId || !startDate || !endDate) {
        throw ApiError.badRequest('employeeId, startDate, and endDate query parameters are required.');
      }

      const report = await payrollService.getIndividualAttendanceReport(
        factoryId,
        employeeId,
        startDate,
        endDate,
      );
      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (err) {
      next(err);
    }
  };

  // ── Advance Controllers ─────────────────────────────────────────────────────

  createAdvance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const advance = await payrollService.createAdvance(factoryId, req.body, req.user!._id);
      res.status(201).json({
        success: true,
        data: advance,
        message: 'Advance recorded successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  getAdvances = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const advances = await payrollService.getAdvances(factoryId, {
        employeeId: req.query['employeeId'] as string | undefined,
        isAllocated:
          req.query['isAllocated'] !== undefined ? req.query['isAllocated'] === 'true' : undefined,
        startDate: req.query['startDate'] as string | undefined,
        endDate: req.query['endDate'] as string | undefined,
        period: req.query['period'] as string | undefined,
        includeCancelled: req.query['includeCancelled'] === 'true',
        status: req.query['status'] as any,
      });
      res.status(200).json({
        success: true,
        data: advances,
      });
    } catch (err) {
      next(err);
    }
  };

  allocateAdvances = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const result = await payrollService.allocateAdvances(factoryId, req.body.advanceIds, req.body.period);
      res.status(200).json({
        success: true,
        data: result,
        message: `Allocated ${result.modifiedCount} advances to period ${req.body.period}`,
      });
    } catch (err) {
      next(err);
    }
  };

  unallocateAdvance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      await payrollService.unallocateAdvance(factoryId, String(req.params.id));
      res.status(200).json({
        success: true,
        message: 'Advance unallocated from salary period',
      });
    } catch (err) {
      next(err);
    }
  };

  deleteAdvance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      await payrollService.deleteAdvance(factoryId, String(req.params.id));
      res.status(200).json({
        success: true,
        message: 'Advance entry deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  // ── Salary Controllers ──────────────────────────────────────────────────────

  getSalaryReport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const period = (req.query['period'] as string) || new Date().toISOString().slice(0, 7);
      const role = req.query['role'] as EmployeeRole | undefined;
      const employeeId = req.query['employeeId'] as string | undefined;

      const report = await payrollService.getSalaryReport(factoryId, period, { role, employeeId });
      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (err) {
      next(err);
    }
  };

  setSalaryGrossOverride = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const override = await payrollService.setSalaryGrossOverride(factoryId, req.body, req.user!._id);
      res.status(200).json({
        success: true,
        data: override,
        message: 'Gross salary override saved successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  resetSalaryGrossOverride = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      await payrollService.resetSalaryGrossOverride(factoryId, req.body.employeeId, req.body.period);
      res.status(200).json({
        success: true,
        message: 'Gross salary override reset to calculated value',
      });
    } catch (err) {
      next(err);
    }
  };

  // ── Salary Payment Controllers ──────────────────────────────────────────────

  recordSalaryPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const result = await payrollService.recordSalaryPayment(factoryId, req.body, req.user!._id);
      res.status(201).json({
        success: true,
        data: result,
        message: 'Salary payment recorded successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  getCombinedSalarySummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const employeeId = String(req.query['employeeId'] || '');
      const periodsRaw = String(req.query['periods'] || '');
      if (!employeeId || !periodsRaw) {
        throw ApiError.badRequest('employeeId and periods query parameters are required');
      }
      const periods = periodsRaw
        .split(',')
        .map((p) => p.trim())
        .filter((p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p));
      if (periods.length === 0) {
        throw ApiError.badRequest('At least one valid YYYY-MM period is required');
      }
      const summary = await payrollService.getCombinedSalarySummary(factoryId, employeeId, periods);
      res.status(200).json({
        success: true,
        data: summary,
      });
    } catch (err) {
      next(err);
    }
  };

  recordCombinedSalaryPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const result = await payrollService.recordCombinedSalaryPayment(factoryId, req.body, req.user!._id);
      res.status(201).json({
        success: true,
        data: result,
        message: 'Combined salary payment recorded successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  updateEmployeeAttendanceOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const result = await payrollService.updateEmployeeAttendanceOrder(
        factoryId,
        req.body.orderedEmployeeIds,
      );
      res.status(200).json({
        success: true,
        data: result,
        message: 'Employee attendance order updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  getSalaryPayments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const employeeId = req.query['employeeId'] as string;
      const period = req.query['period'] as string;
      if (!employeeId || !period) {
        throw ApiError.badRequest('employeeId and period are required query parameters');
      }
      const payments = await payrollService.getSalaryPayments(factoryId, employeeId, period);
      res.status(200).json({
        success: true,
        data: payments,
      });
    } catch (err) {
      next(err);
    }
  };

  deleteSalaryPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      await payrollService.deleteSalaryPayment(factoryId, String(req.params.id));
      res.status(200).json({
        success: true,
        message: 'Salary payment reversed successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  // ── Settings Controllers ────────────────────────────────────────────────────

  getSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const settings = await payrollService.getSettings(factoryId);
      res.status(200).json({
        success: true,
        data: settings,
      });
    } catch (err) {
      next(err);
    }
  };

  updateSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = this.getFactoryId(req);
      const settings = await payrollService.updateSettings(factoryId, req.body, req.user!._id);
      res.status(200).json({
        success: true,
        data: settings,
        message: 'Payroll settings updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };
}

export const payrollController = new PayrollController();
