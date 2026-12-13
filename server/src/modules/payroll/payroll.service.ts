import {
  Prisma,
  Employee as PrismaEmployee,
  AttendanceSheet as PrismaAttendanceSheet,
  AttendanceEntry as PrismaAttendanceEntry,
  AdvanceLedger as PrismaAdvanceLedger,
  PayrollSettings as PrismaPayrollSettings,
  SalaryOverride as PrismaSalaryOverride,
  SalaryPayment as PrismaSalaryPayment,
  SalaryPaymentMethod,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import {
  EmployeeRole,
  SalaryType,
  EmploymentStatus,
  AttendanceStatus,
  PayrollShift,
  ISalaryConfig,
  AdvanceSource,
  AdvanceStatus,
} from './payroll.types';
import { ApiError } from '../../utils/ApiError';
import { cloudinaryService } from '../../services/cloudinary.service';
import { isValidId, toNum, toOptNum } from '../../utils/decimal';

export function toEmployeeDTO(emp: PrismaEmployee) {
  return {
    id: emp.id,
    _id: emp.id,
    factoryId: emp.factoryId,
    employeeId: emp.employeeId,
    name: emp.name,
    mobileNumber: emp.mobileNumber,
    joiningDate: emp.joiningDate,
    address: emp.address ?? undefined,
    photo: emp.photo ?? undefined,
    photoUrl: emp.photoUrl ?? emp.photo ?? undefined,
    photoPublicId: emp.photoPublicId ?? undefined,
    role: emp.role as EmployeeRole,
    otherRoleDescription: emp.otherRoleDescription ?? undefined,
    employmentStatus: emp.employmentStatus as EmploymentStatus,
    inactiveDate: emp.inactiveDate ?? undefined,
    salaryConfig: {
      salaryType: emp.salaryType as SalaryType,
      dailyRate: toOptNum(emp.dailyRate),
      perMachineRate: toOptNum(emp.perMachineRate),
    },
    isActive: emp.isActive,
    createdBy: emp.createdBy,
    updatedBy: emp.updatedBy,
    createdAt: emp.createdAt,
    updatedAt: emp.updatedAt,
  };
}

export function toAttendanceEntryDTO(e: PrismaAttendanceEntry) {
  return {
    id: e.id,
    _id: e.id,
    employeeId: e.employeeId,
    employeeIdSnapshot: e.employeeIdSnapshot,
    employeeNameSnapshot: e.employeeNameSnapshot,
    roleSnapshot: e.roleSnapshot as EmployeeRole,
    status: e.status as AttendanceStatus,
    machineCount: e.machineCount ?? undefined,
    upadAmount: toNum(e.upadAmount),
    salaryRateSnapshot: e.salaryRateType
      ? {
          salaryType: e.salaryRateType as SalaryType,
          rate: toNum(e.salaryRateValue),
        }
      : undefined,
    calculatedGrossSalary: toNum(e.calculatedGrossSalary),
    isGrossOverridden: e.isGrossOverridden,
    notes: e.notes ?? undefined,
  };
}

export function toAttendanceSheetDTO(
  sheet: PrismaAttendanceSheet & { entries: PrismaAttendanceEntry[] },
) {
  return {
    id: sheet.id,
    _id: sheet.id,
    factoryId: sheet.factoryId,
    attendanceDate: sheet.attendanceDate,
    shift: sheet.shift as PayrollShift,
    entries: (sheet.entries || []).map(toAttendanceEntryDTO),
    totalEligible: sheet.totalEligible,
    presentCount: sheet.presentCount,
    absentCount: sheet.absentCount,
    halfDayCount: sheet.halfDayCount,
    totalUpad: toNum(sheet.totalUpad),
    notes: sheet.notes ?? undefined,
    createdBy: sheet.createdBy,
    updatedBy: sheet.updatedBy,
    createdAt: sheet.createdAt,
    updatedAt: sheet.updatedAt,
  };
}

export function toAdvanceDTO(
  adv: PrismaAdvanceLedger & {
    employee?: { id: string; employeeId: string; name: string; role: string } | null;
  },
) {
  return {
    id: adv.id,
    _id: adv.id,
    factoryId: adv.factoryId,
    employeeId: adv.employee
      ? {
          _id: adv.employee.id,
          id: adv.employee.id,
          employeeId: adv.employee.employeeId,
          name: adv.employee.name,
          role: adv.employee.role,
        }
      : adv.employeeId,
    amount: toNum(adv.amount),
    advanceDate: adv.advanceDate,
    attendanceDate: adv.attendanceDate ?? undefined,
    shift: (adv.shift as PayrollShift) ?? undefined,
    attendanceSheetId: adv.attendanceSheetId ?? undefined,
    attendanceEntryId: adv.attendanceEntryId ?? undefined,
    source: adv.source || (adv.attendanceSheetId ? AdvanceSource.DAILY_ATTENDANCE : AdvanceSource.STANDALONE),
    status: adv.status || AdvanceStatus.ACTIVE,
    cancelledAt: adv.cancelledAt ?? undefined,
    cancelledReason: adv.cancelledReason ?? undefined,
    notes: adv.notes ?? undefined,
    allocatedSalaryPeriod: adv.allocatedSalaryPeriod ?? undefined,
    isAllocated: adv.isAllocated,
    createdBy: adv.createdBy,
    createdAt: adv.createdAt,
    updatedAt: adv.updatedAt,
  };
}

export function toSalaryOverrideDTO(ov: PrismaSalaryOverride) {
  return {
    id: ov.id,
    _id: ov.id,
    factoryId: ov.factoryId,
    employeeId: ov.employeeId,
    period: ov.period,
    calculatedGrossSalary: toNum(ov.calculatedGrossSalary),
    grossEarnedOverride: toNum(ov.grossEarnedOverride),
    grossEarnedOverrideEnabled: ov.grossEarnedOverrideEnabled,
    grossEarnedOverrideBy: ov.grossEarnedOverrideBy ?? undefined,
    grossEarnedOverrideAt: ov.grossEarnedOverrideAt ?? undefined,
    notes: ov.notes ?? undefined,
    createdAt: ov.createdAt,
    updatedAt: ov.updatedAt,
  };
}

export function toSalaryPaymentDTO(sp: PrismaSalaryPayment) {
  return {
    id: sp.id,
    _id: sp.id,
    factoryId: sp.factoryId,
    employeeId: sp.employeeId,
    period: sp.period,
    paymentDate: sp.paymentDate,
    paymentMethod: sp.paymentMethod,
    amount: toNum(sp.amount),
    transactionReference: sp.transactionReference ?? undefined,
    chequeNumber: sp.chequeNumber ?? undefined,
    notes: sp.notes ?? undefined,
    recordedBy: sp.recordedBy,
    recordedByName: sp.recordedByName ?? undefined,
    createdAt: sp.createdAt,
    updatedAt: sp.updatedAt,
  };
}

export function toPayrollSettingsDTO(ps: PrismaPayrollSettings) {
  return {
    id: ps.id,
    _id: ps.id,
    factoryId: ps.factoryId,
    defaultKarigarRatePerMachine: toNum(ps.defaultKarigarRatePerMachine),
    defaultMasterDailyRate: toNum(ps.defaultMasterDailyRate),
    currencySymbol: ps.currencySymbol,
    currencyCode: ps.currencyCode,
    updatedBy: ps.updatedBy ?? undefined,
    createdAt: ps.createdAt,
    updatedAt: ps.updatedAt,
  };
}

export class PayrollService {
  // ─────────────────────────────────────────────────────────────────────────────
  // 1. EMPLOYEE MANAGEMENT
  // ─────────────────────────────────────────────────────────────────────────────

  async generateEmployeeId(factoryId: string): Promise<string> {
    const latest = await prisma.employee.findFirst({
      where: { factoryId },
      orderBy: { createdAt: 'desc' },
      select: { employeeId: true },
    });

    if (!latest) return 'EMP-001';

    const match = latest.employeeId.match(/^EMP-(\d+)$/i);
    if (match) {
      const nextNum = parseInt(match[1], 10) + 1;
      return `EMP-${String(nextNum).padStart(3, '0')}`;
    }

    const count = await prisma.employee.count({ where: { factoryId } });
    return `EMP-${String(count + 1).padStart(3, '0')}`;
  }

  async createEmployee(
    factoryId: string,
    data: {
      name: string;
      mobileNumber: string;
      joiningDate: string | Date;
      role: EmployeeRole;
      otherRoleDescription?: string;
      address?: string;
      photo?: string;
      photoUrl?: string;
      photoPublicId?: string;
      customEmployeeId?: string;
      salaryConfig: ISalaryConfig;
    },
    userId: string,
  ) {
    let employeeId = data.customEmployeeId?.trim().toUpperCase();
    if (!employeeId) {
      employeeId = await this.generateEmployeeId(factoryId);
    } else {
      const existing = await prisma.employee.findFirst({
        where: { factoryId, employeeId, isActive: true },
      });
      if (existing) {
        throw ApiError.badRequest(`Employee ID "${employeeId}" already exists in this factory.`);
      }
    }

    const joiningDate = new Date(data.joiningDate);
    joiningDate.setUTCHours(0, 0, 0, 0);

    const resolvedPhoto = data.photo || data.photoUrl || null;
    const photoUrl = data.photoUrl || resolvedPhoto;

    const employee = await prisma.employee.create({
      data: {
        factoryId,
        employeeId,
        name: data.name.trim(),
        mobileNumber: data.mobileNumber.trim(),
        joiningDate,
        role: data.role,
        otherRoleDescription:
          data.role === EmployeeRole.OTHER ? data.otherRoleDescription?.trim() ?? null : null,
        address: data.address?.trim() ?? null,
        photo: resolvedPhoto,
        photoUrl,
        photoPublicId: data.photoPublicId || null,
        salaryType: data.salaryConfig.salaryType,
        dailyRate: data.salaryConfig.dailyRate ?? null,
        perMachineRate: data.salaryConfig.perMachineRate ?? null,
        employmentStatus: EmploymentStatus.ACTIVE,
        isActive: true,
        createdBy: userId,
        updatedBy: userId,
      },
    });

    return toEmployeeDTO(employee);
  }

  async getEmployees(
    factoryId: string,
    query: {
      search?: string;
      role?: EmployeeRole;
      employmentStatus?: EmploymentStatus;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 50));
    const skip = (page - 1) * limit;

    const where: Prisma.EmployeeWhereInput = { factoryId, isActive: true };
    if (query.role) where.role = query.role;
    if (query.employmentStatus) where.employmentStatus = query.employmentStatus;
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { mobileNumber: { contains: s, mode: 'insensitive' } },
        { employeeId: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        orderBy: { employeeId: 'asc' },
        skip,
        take: limit,
      }),
      prisma.employee.count({ where }),
    ]);

    return {
      items: items.map(toEmployeeDTO),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getEmployeeById(factoryId: string, id: string) {
    if (!isValidId(id)) throw ApiError.notFound('Employee not found');
    const employee = await prisma.employee.findFirst({
      where: { id, factoryId, isActive: true },
    });
    if (!employee) throw ApiError.notFound('Employee not found');
    return toEmployeeDTO(employee);
  }

  async updateEmployee(
    factoryId: string,
    id: string,
    data: Partial<{
      name: string;
      mobileNumber: string;
      joiningDate: string | Date;
      role: EmployeeRole;
      otherRoleDescription?: string;
      address?: string;
      photo?: string;
      photoUrl?: string;
      photoPublicId?: string;
      salaryConfig: ISalaryConfig;
    }>,
    userId: string,
  ) {
    const employee = await this.getEmployeeById(factoryId, id);
    const updateData: Prisma.EmployeeUpdateInput = { updatedBy: userId };

    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.mobileNumber !== undefined) updateData.mobileNumber = data.mobileNumber.trim();
    if (data.joiningDate !== undefined) {
      const d = new Date(data.joiningDate);
      d.setUTCHours(0, 0, 0, 0);
      updateData.joiningDate = d;
    }
    if (data.role !== undefined) {
      updateData.role = data.role;
      updateData.otherRoleDescription =
        data.role === EmployeeRole.OTHER ? data.otherRoleDescription?.trim() ?? null : null;
    }
    if (data.address !== undefined) updateData.address = data.address.trim();

    const oldPublicId = employee.photoPublicId;
    let shouldDeleteOldPhoto = false;
    let newPublicId = oldPublicId;

    if (data.photo !== undefined || data.photoUrl !== undefined) {
      const resolvedPhoto = data.photo !== undefined ? data.photo : data.photoUrl;
      updateData.photo = resolvedPhoto || null;
      updateData.photoUrl = resolvedPhoto || null;
      if (data.photoPublicId !== undefined) {
        newPublicId = data.photoPublicId || undefined;
        updateData.photoPublicId = data.photoPublicId || null;
      } else if (!resolvedPhoto) {
        newPublicId = undefined;
        updateData.photoPublicId = null;
      }
      if (oldPublicId && oldPublicId !== newPublicId) {
        shouldDeleteOldPhoto = true;
      }
    }

    if (data.salaryConfig !== undefined) {
      updateData.salaryType = data.salaryConfig.salaryType;
      updateData.dailyRate = data.salaryConfig.dailyRate ?? null;
      updateData.perMachineRate = data.salaryConfig.perMachineRate ?? null;
    }

    const updated = await prisma.employee.update({
      where: { id: employee.id },
      data: updateData,
    });

    if (shouldDeleteOldPhoto && oldPublicId) {
      await cloudinaryService.deleteImage(oldPublicId);
    }

    return toEmployeeDTO(updated);
  }

  async deactivateEmployee(
    factoryId: string,
    id: string,
    inactiveDateStr: string | Date,
    userId: string,
  ) {
    const employee = await this.getEmployeeById(factoryId, id);
    const inactiveDate = new Date(inactiveDateStr);
    inactiveDate.setUTCHours(0, 0, 0, 0);

    if (inactiveDate < employee.joiningDate) {
      throw ApiError.badRequest('Inactive date cannot be earlier than employee joining date.');
    }

    const updated = await prisma.employee.update({
      where: { id: employee.id },
      data: {
        employmentStatus: EmploymentStatus.INACTIVE,
        inactiveDate,
        updatedBy: userId,
      },
    });
    return toEmployeeDTO(updated);
  }

  async reactivateEmployee(factoryId: string, id: string, userId: string) {
    const employee = await this.getEmployeeById(factoryId, id);
    const updated = await prisma.employee.update({
      where: { id: employee.id },
      data: {
        employmentStatus: EmploymentStatus.ACTIVE,
        inactiveDate: null,
        updatedBy: userId,
      },
    });
    return toEmployeeDTO(updated);
  }

  async deleteEmployee(factoryId: string, id: string, userId: string): Promise<void> {
    const employee = await this.getEmployeeById(factoryId, id);

    const [attendanceCount, advanceCount] = await Promise.all([
      prisma.attendanceEntry.count({ where: { employeeId: employee.id } }),
      prisma.advanceLedger.count({ where: { factoryId, employeeId: employee.id } }),
    ]);

    if (attendanceCount > 0 || advanceCount > 0) {
      await prisma.employee.update({
        where: { id: employee.id },
        data: {
          isActive: false,
          employmentStatus: EmploymentStatus.INACTIVE,
          updatedBy: userId,
        },
      });
    } else {
      const photoPublicIdToDelete = employee.photoPublicId;
      await prisma.employee.delete({ where: { id: employee.id } });
      if (photoPublicIdToDelete) {
        await cloudinaryService.deleteImage(photoPublicIdToDelete);
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. ATTENDANCE SHEET & DAILY RECORDING
  // ─────────────────────────────────────────────────────────────────────────────

  async getEligibleEmployees(factoryId: string, dateStr: string | Date) {
    const targetDate = new Date(dateStr);
    targetDate.setUTCHours(23, 59, 59, 999);

    const normalizedTarget = new Date(dateStr);
    normalizedTarget.setUTCHours(0, 0, 0, 0);

    const rows = await prisma.employee.findMany({
      where: {
        factoryId,
        isActive: true,
        joiningDate: { lte: targetDate },
        OR: [
          { employmentStatus: EmploymentStatus.ACTIVE },
          {
            employmentStatus: EmploymentStatus.INACTIVE,
            inactiveDate: { gt: normalizedTarget },
          },
        ],
      },
      orderBy: [{ attendanceOrder: 'asc' }, { employeeId: 'asc' }],
    });

    return rows.map(toEmployeeDTO);
  }

  async updateEmployeeAttendanceOrder(factoryId: string, orderedEmployeeIds: string[]) {
    const uniqueIds = Array.from(new Set(orderedEmployeeIds));
    await prisma.$transaction(
      uniqueIds.map((empId, idx) =>
        prisma.employee.updateMany({
          where: { id: empId, factoryId },
          data: { attendanceOrder: idx + 1 },
        }),
      ),
    );
    return { updatedCount: uniqueIds.length };
  }

  async getAttendanceSheet(
    factoryId: string,
    dateStr: string | Date,
    shift?: PayrollShift,
  ) {
    const d = new Date(dateStr);
    d.setUTCHours(0, 0, 0, 0);

    if (shift) {
      const sheet = await prisma.attendanceSheet.findUnique({
        where: {
          factoryId_attendanceDate_shift: { factoryId, attendanceDate: d, shift },
        },
        include: { entries: true },
      });
      return sheet ? toAttendanceSheetDTO(sheet) : null;
    }

    const sheets = await prisma.attendanceSheet.findMany({
      where: { factoryId, attendanceDate: d },
      orderBy: { createdAt: 'asc' },
      include: { entries: true },
    });

    if (sheets.length === 0) return null;
    if (sheets.length === 1) return toAttendanceSheetDTO(sheets[0]);

    const mergedEntriesMap = new Map<string, ReturnType<typeof toAttendanceEntryDTO>>();
    for (const s of sheets) {
      for (const e of s.entries) {
        mergedEntriesMap.set(e.employeeId, toAttendanceEntryDTO(e));
      }
    }

    const mergedEntries = Array.from(mergedEntriesMap.values());
    let presentCount = 0;
    let absentCount = 0;
    let halfDayCount = 0;
    let totalUpad = 0;

    for (const e of mergedEntries) {
      if (e.status === AttendanceStatus.D || e.status === AttendanceStatus.N) presentCount++;
      else if (e.status === AttendanceStatus.DH || e.status === AttendanceStatus.NH) halfDayCount++;
      else if (e.status === AttendanceStatus.A) absentCount++;
      totalUpad += e.upadAmount || 0;
    }

    const first = toAttendanceSheetDTO(sheets[0]);
    return {
      ...first,
      entries: mergedEntries,
      totalEligible: mergedEntries.length,
      presentCount,
      absentCount,
      halfDayCount,
      totalUpad,
      notes: sheets.map((s) => s.notes).filter(Boolean).join(' | '),
    };
  }

  async saveAttendanceSheet(
    factoryId: string,
    data: {
      attendanceDate: string | Date;
      shift?: PayrollShift;
      notes?: string;
      entries: Array<{
        employeeId: string;
        status: AttendanceStatus;
        machineCount?: number;
        upadAmount?: number;
        grossEarned?: number;
        isGrossOverridden?: boolean;
        notes?: string;
      }>;
    },
    userId: string,
  ) {
    const attendanceDate = new Date(data.attendanceDate);
    attendanceDate.setUTCHours(0, 0, 0, 0);
    const targetShift = data.shift || PayrollShift.DAY;

    const employeeIds = data.entries.map((e) => e.employeeId);
    const employees = await prisma.employee.findMany({
      where: { id: { in: employeeIds }, factoryId, isActive: true },
    });
    const empMap = new Map(employees.map((emp) => [emp.id, emp]));

    let existingSheet = await prisma.attendanceSheet.findUnique({
      where: {
        factoryId_attendanceDate_shift: { factoryId, attendanceDate, shift: targetShift },
      },
      include: { entries: true },
    });
    if (!existingSheet) {
      existingSheet = await prisma.attendanceSheet.findFirst({
        where: { factoryId, attendanceDate },
        include: { entries: true },
      });
    }

    const existingEntryMap = new Map<string, PrismaAttendanceEntry>();
    if (existingSheet) {
      for (const e of existingSheet.entries) {
        existingEntryMap.set(e.employeeId, e);
      }
    }

    const processedEntries: Array<{
      id?: string;
      employeeId: string;
      employeeIdSnapshot: string;
      employeeNameSnapshot: string;
      roleSnapshot: EmployeeRole;
      status: AttendanceStatus;
      machineCount: number | null;
      upadAmount: number;
      salaryRateType: SalaryType;
      salaryRateValue: number;
      calculatedGrossSalary: number;
      isGrossOverridden: boolean;
      notes: string | null;
    }> = [];

    for (const item of data.entries) {
      const emp = empMap.get(item.employeeId);
      if (!emp) {
        throw ApiError.badRequest(`Employee ${item.employeeId} not found in this factory.`);
      }
      if (emp.joiningDate > attendanceDate) {
        throw ApiError.badRequest(
          `Employee ${emp.name} (${emp.employeeId}) cannot be marked for attendance before joining date ${emp.joiningDate.toISOString().slice(0, 10)}.`,
        );
      }
      if (
        emp.employmentStatus === EmploymentStatus.INACTIVE &&
        emp.inactiveDate &&
        attendanceDate >= emp.inactiveDate
      ) {
        throw ApiError.badRequest(
          `Employee ${emp.name} (${emp.employeeId}) is inactive since ${emp.inactiveDate.toISOString().slice(0, 10)}.`,
        );
      }

      const upad = Math.max(0, Number(item.upadAmount) || 0);
      let calculatedGross = 0;
      let rateSnapshot = 0;

      if (emp.salaryType === SalaryType.KARIGAR_MACHINE_BASED) {
        rateSnapshot = toOptNum(emp.perMachineRate) || 100;
        const mc = Math.max(0, Number(item.machineCount) || 0);
        if (item.status === AttendanceStatus.D || item.status === AttendanceStatus.N) {
          calculatedGross = mc * rateSnapshot;
        } else if (item.status === AttendanceStatus.DH || item.status === AttendanceStatus.NH) {
          calculatedGross = mc * rateSnapshot * 0.5;
        }
      } else {
        rateSnapshot = toOptNum(emp.dailyRate) || 0;
        if (item.status === AttendanceStatus.D || item.status === AttendanceStatus.N) {
          calculatedGross = rateSnapshot;
        } else if (item.status === AttendanceStatus.DH || item.status === AttendanceStatus.NH) {
          calculatedGross = rateSnapshot * 0.5;
        }
      }

      const isOverridden = item.isGrossOverridden === true;
      const effectiveGross =
        isOverridden && item.grossEarned !== undefined && Number(item.grossEarned) >= 0
          ? Number(Number(item.grossEarned).toFixed(2))
          : Number(calculatedGross.toFixed(2));

      const existingEntry = existingEntryMap.get(emp.id);

      processedEntries.push({
        ...(existingEntry ? { id: existingEntry.id } : {}),
        employeeId: emp.id,
        employeeIdSnapshot: emp.employeeId,
        employeeNameSnapshot: emp.name,
        roleSnapshot: emp.role as EmployeeRole,
        status: item.status,
        machineCount: emp.role === EmployeeRole.KARIGAR ? Math.max(0, Number(item.machineCount) || 0) : null,
        upadAmount: upad,
        salaryRateType: emp.salaryType as SalaryType,
        salaryRateValue: rateSnapshot,
        calculatedGrossSalary: effectiveGross,
        isGrossOverridden: isOverridden,
        notes: item.notes?.trim() || null,
      });
    }

    // Non-destructive merge with untouched entries
    const newEntryMap = new Map(processedEntries.map((e) => [e.employeeId, e]));
    const mergedEntries: typeof processedEntries = [];
    const updatedEmpIds = new Set<string>();

    if (existingSheet) {
      for (const existing of existingSheet.entries) {
        if (newEntryMap.has(existing.employeeId)) {
          mergedEntries.push(newEntryMap.get(existing.employeeId)!);
          updatedEmpIds.add(existing.employeeId);
        } else {
          mergedEntries.push({
            id: existing.id,
            employeeId: existing.employeeId,
            employeeIdSnapshot: existing.employeeIdSnapshot,
            employeeNameSnapshot: existing.employeeNameSnapshot,
            roleSnapshot: existing.roleSnapshot as EmployeeRole,
            status: existing.status as AttendanceStatus,
            machineCount: existing.machineCount,
            upadAmount: toNum(existing.upadAmount),
            salaryRateType: (existing.salaryRateType as SalaryType) || SalaryType.DAILY_FIXED,
            salaryRateValue: toNum(existing.salaryRateValue),
            calculatedGrossSalary: toNum(existing.calculatedGrossSalary),
            isGrossOverridden: existing.isGrossOverridden,
            notes: existing.notes,
          });
        }
      }
    }

    for (const entry of processedEntries) {
      if (!updatedEmpIds.has(entry.employeeId)) {
        mergedEntries.push(entry);
      }
    }

    const totalEligible = mergedEntries.length;
    let computedPresent = 0;
    let computedAbsent = 0;
    let computedHalfDay = 0;
    let computedTotalUpad = 0;

    for (const entry of mergedEntries) {
      if (entry.status === AttendanceStatus.D || entry.status === AttendanceStatus.N) computedPresent++;
      else if (entry.status === AttendanceStatus.DH || entry.status === AttendanceStatus.NH) computedHalfDay++;
      else if (entry.status === AttendanceStatus.A) computedAbsent++;
      if (entry.upadAmount > 0) computedTotalUpad += entry.upadAmount;
    }

    const savedSheet = await prisma.$transaction(async (tx) => {
      let sheet: PrismaAttendanceSheet & { entries: PrismaAttendanceEntry[] };

      if (existingSheet) {
        await tx.attendanceEntry.deleteMany({ where: { sheetId: existingSheet.id } });
        sheet = await tx.attendanceSheet.update({
          where: { id: existingSheet.id },
          data: {
            totalEligible,
            presentCount: computedPresent,
            absentCount: computedAbsent,
            halfDayCount: computedHalfDay,
            totalUpad: computedTotalUpad,
            notes: data.notes?.trim() || null,
            updatedBy: userId,
            entries: { create: mergedEntries },
          },
          include: { entries: true },
        });
      } else {
        sheet = await tx.attendanceSheet.create({
          data: {
            factoryId,
            attendanceDate,
            shift: targetShift,
            totalEligible,
            presentCount: computedPresent,
            absentCount: computedAbsent,
            halfDayCount: computedHalfDay,
            totalUpad: computedTotalUpad,
            notes: data.notes?.trim() || null,
            createdBy: userId,
            updatedBy: userId,
            entries: { create: mergedEntries },
          },
          include: { entries: true },
        });
      }

      // Idempotently reconcile advances to AdvanceLedger
      for (const item of data.entries) {
        const emp = empMap.get(item.employeeId);
        if (!emp) continue;

        const upad = Math.max(0, Number(item.upadAmount) || 0);
        const savedEntry = sheet.entries.find((e) => e.employeeId === emp.id);
        const entryId = savedEntry?.id;

        const advanceShift =
          item.status === AttendanceStatus.N || item.status === AttendanceStatus.NH
            ? PayrollShift.NIGHT
            : targetShift;

        const existingAdvance = await tx.advanceLedger.findFirst({
          where: {
            factoryId,
            OR: [
              ...(entryId ? [{ attendanceEntryId: entryId }] : []),
              { attendanceSheetId: sheet.id, employeeId: emp.id },
              {
                employeeId: emp.id,
                attendanceDate,
                shift: advanceShift,
                source: AdvanceSource.DAILY_ATTENDANCE,
              },
            ],
          },
        });

        if (existingAdvance) {
          if (upad > 0) {
            await tx.advanceLedger.update({
              where: { id: existingAdvance.id },
              data: {
                amount: upad,
                status: AdvanceStatus.ACTIVE,
                advanceDate: attendanceDate,
                attendanceDate,
                shift: advanceShift,
                attendanceSheetId: sheet.id,
                ...(entryId && { attendanceEntryId: entryId }),
                source: AdvanceSource.DAILY_ATTENDANCE,
                notes:
                  item.notes?.trim() ||
                  existingAdvance.notes ||
                  `Daily Upad from attendance (${attendanceDate.toISOString().slice(0, 10)})`,
                cancelledAt: null,
                cancelledReason: null,
              },
            });
          } else if (existingAdvance.status !== AdvanceStatus.CANCELLED) {
            await tx.advanceLedger.update({
              where: { id: existingAdvance.id },
              data: {
                status: AdvanceStatus.CANCELLED,
                amount: 0,
                cancelledAt: new Date(),
                cancelledReason: 'Cleared/cancelled in attendance sheet',
                isAllocated: false,
                allocatedSalaryPeriod: null,
              },
            });
          }
        } else if (upad > 0) {
          await tx.advanceLedger.create({
            data: {
              factoryId,
              employeeId: emp.id,
              amount: upad,
              advanceDate: attendanceDate,
              attendanceDate,
              shift: advanceShift,
              attendanceSheetId: sheet.id,
              attendanceEntryId: entryId ?? null,
              source: AdvanceSource.DAILY_ATTENDANCE,
              status: AdvanceStatus.ACTIVE,
              isAllocated: false,
              notes:
                item.notes?.trim() ||
                `Daily Upad from attendance (${attendanceDate.toISOString().slice(0, 10)})`,
              createdBy: userId,
            },
          });
        }
      }

      return sheet;
    });

    return toAttendanceSheetDTO(savedSheet);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. ATTENDANCE HISTORY & INDIVIDUAL REPORTS
  // ─────────────────────────────────────────────────────────────────────────────

  async getAttendanceHistory(
    factoryId: string,
    query: {
      startDate?: string;
      endDate?: string;
      employeeId?: string;
      role?: EmployeeRole;
      status?: AttendanceStatus;
      shift?: PayrollShift;
    },
  ) {
    const where: Prisma.AttendanceSheetWhereInput = { factoryId };

    if (query.startDate || query.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.startDate) {
        const s = new Date(query.startDate);
        s.setUTCHours(0, 0, 0, 0);
        dateFilter.gte = s;
      }
      if (query.endDate) {
        const e = new Date(query.endDate);
        e.setUTCHours(23, 59, 59, 999);
        dateFilter.lte = e;
      }
      where.attendanceDate = dateFilter;
    }
    if (query.shift) where.shift = query.shift;

    const sheets = await prisma.attendanceSheet.findMany({
      where,
      orderBy: [{ attendanceDate: 'desc' }, { shift: 'asc' }],
      include: {
        entries: {
          include: {
            employee: { select: { id: true, employeeId: true, name: true, role: true, photo: true } },
          },
        },
      },
    });

    const rows: Array<{
      sheetId: string;
      date: string;
      shift: PayrollShift;
      employeeId: string;
      employeeCode: string;
      employeeIdSnapshot: string;
      name: string;
      employeeName: string;
      photoUrl?: string;
      photo?: string;
      role: EmployeeRole;
      status: AttendanceStatus;
      machineCount?: number;
      upad: number;
      upadAmount: number;
      calculatedGross: number;
      grossSalary: number;
      notes?: string;
    }> = [];

    for (const s of sheets) {
      const dateStr = s.attendanceDate.toISOString().slice(0, 10);
      for (const e of s.entries) {
        const resolvedName = e.employee?.name || e.employeeNameSnapshot || 'Employee unavailable';
        const resolvedCode = e.employee?.employeeId || e.employeeIdSnapshot || '—';
        const resolvedRole = (e.employee?.role || e.roleSnapshot || EmployeeRole.OTHER) as EmployeeRole;
        const resolvedPhoto = e.employee?.photo || undefined;

        if (query.employeeId && e.employeeId !== query.employeeId) continue;
        if (query.role && resolvedRole !== query.role) continue;
        if (query.status && e.status !== query.status) continue;

        const upad = toNum(e.upadAmount);
        const gross = toNum(e.calculatedGrossSalary);

        rows.push({
          sheetId: s.id,
          date: dateStr,
          shift: s.shift as PayrollShift,
          employeeId: e.employeeId,
          employeeCode: resolvedCode,
          employeeIdSnapshot: resolvedCode,
          name: resolvedName,
          employeeName: resolvedName,
          photoUrl: resolvedPhoto,
          photo: resolvedPhoto,
          role: resolvedRole,
          status: e.status as AttendanceStatus,
          machineCount: e.machineCount ?? undefined,
          upad,
          upadAmount: upad,
          calculatedGross: gross,
          grossSalary: gross,
          notes: e.notes ?? undefined,
        });
      }
    }

    return rows;
  }

  async getIndividualAttendanceReport(
    factoryId: string,
    employeeId: string,
    startDateStr: string,
    endDateStr: string,
  ) {
    const employee = await this.getEmployeeById(factoryId, employeeId);

    const s = new Date(startDateStr);
    s.setUTCHours(0, 0, 0, 0);
    const e = new Date(endDateStr);
    e.setUTCHours(23, 59, 59, 999);

    const sheets = await prisma.attendanceSheet.findMany({
      where: {
        factoryId,
        attendanceDate: { gte: s, lte: e },
        entries: { some: { employeeId: employee.id } },
      },
      orderBy: [{ attendanceDate: 'asc' }, { shift: 'asc' }],
      include: {
        entries: { where: { employeeId: employee.id } },
      },
    });

    const standaloneAdvances = await prisma.advanceLedger.findMany({
      where: {
        factoryId,
        employeeId: employee.id,
        status: { not: AdvanceStatus.CANCELLED },
        amount: { gt: 0 },
        advanceDate: { gte: s, lte: e },
        OR: [
          { source: AdvanceSource.STANDALONE },
          {
            attendanceSheetId: null,
            source: { not: AdvanceSource.DAILY_ATTENDANCE },
          },
        ],
      },
      orderBy: [{ advanceDate: 'asc' }, { createdAt: 'asc' }],
    });

    const standaloneByDate = new Map<string, Array<{ amount: number; notes?: string }>>();
    for (const adv of standaloneAdvances) {
      const dateStr = adv.advanceDate.toISOString().slice(0, 10);
      const list = standaloneByDate.get(dateStr) || [];
      list.push({ amount: toNum(adv.amount), notes: adv.notes ?? undefined });
      standaloneByDate.set(dateStr, list);
    }

    let dayPresent = 0;
    let nightPresent = 0;
    let dayHalf = 0;
    let nightHalf = 0;
    let absent = 0;
    let totalMachineCount = 0;
    let totalGrossSalary = 0;
    let totalUpad = 0;

    const dateRecords: Array<{
      date: string;
      shift: PayrollShift | string;
      status: AttendanceStatus | string;
      machineCount?: number;
      grossSalary: number;
      upad: number;
      notes?: string;
    }> = [];

    const processedDatesWithAttendance = new Set<string>();

    for (const sheet of sheets) {
      const entry = sheet.entries[0];
      if (!entry) continue;

      if (entry.status === AttendanceStatus.D) dayPresent++;
      else if (entry.status === AttendanceStatus.N) nightPresent++;
      else if (entry.status === AttendanceStatus.DH) dayHalf++;
      else if (entry.status === AttendanceStatus.NH) nightHalf++;
      else if (entry.status === AttendanceStatus.A) absent++;

      if (entry.machineCount) totalMachineCount += entry.machineCount;
      const entryGross = toNum(entry.calculatedGrossSalary);
      totalGrossSalary += entryGross;

      const dateStr = sheet.attendanceDate.toISOString().slice(0, 10);
      let upad = toNum(entry.upadAmount);
      let notes = entry.notes?.trim() || '';

      if (!processedDatesWithAttendance.has(dateStr)) {
        const standalones = standaloneByDate.get(dateStr);
        if (standalones && standalones.length > 0) {
          const standaloneTotal = standalones.reduce((sum, item) => sum + item.amount, 0);
          upad += standaloneTotal;
          const standaloneNotesList = standalones
            .map((item) => item.notes?.trim())
            .filter(Boolean)
            .join(', ');
          const standaloneText = standaloneNotesList
            ? `Standalone: ${standaloneNotesList}`
            : 'Standalone Upad';
          notes = notes ? `${notes} | ${standaloneText}` : standaloneText;
          processedDatesWithAttendance.add(dateStr);
        }
      }

      totalUpad += upad;
      dateRecords.push({
        date: dateStr,
        shift: sheet.shift,
        status: entry.status,
        machineCount: entry.machineCount ?? undefined,
        grossSalary: entryGross,
        upad,
        notes: notes || undefined,
      });
    }

    for (const [dateStr, standalones] of standaloneByDate.entries()) {
      if (processedDatesWithAttendance.has(dateStr)) continue;
      const standaloneTotal = standalones.reduce((sum, item) => sum + item.amount, 0);
      totalUpad += standaloneTotal;
      const standaloneNotesList = standalones
        .map((item) => item.notes?.trim())
        .filter(Boolean)
        .join(', ');

      dateRecords.push({
        date: dateStr,
        shift: '—',
        status: 'UPAD',
        machineCount: undefined,
        grossSalary: 0,
        upad: standaloneTotal,
        notes: standaloneNotesList ? `Standalone: ${standaloneNotesList}` : 'Standalone Upad',
      });
    }

    dateRecords.sort((a, b) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
      return (a.shift || '').localeCompare(b.shift || '');
    });

    return {
      employee: {
        id: employee.id,
        employeeId: employee.employeeId,
        name: employee.name,
        mobileNumber: employee.mobileNumber,
        joiningDate: employee.joiningDate.toISOString().slice(0, 10),
        role: employee.role,
        photo: employee.photo,
        photoUrl: employee.photo,
        employmentStatus: employee.employmentStatus,
        salaryConfig: employee.salaryConfig,
      },
      summary: {
        totalRecords: dateRecords.length,
        dayPresent,
        nightPresent,
        dayHalf,
        nightHalf,
        absent,
        totalPresentDays: dayPresent + nightPresent + (dayHalf + nightHalf) * 0.5,
        totalMachineCount: employee.role === EmployeeRole.KARIGAR ? totalMachineCount : undefined,
        totalGrossSalary: Number(totalGrossSalary.toFixed(2)),
        totalUpad,
      },
      dateRecords,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. ADVANCE / UPAD LEDGER & ALLOCATIONS
  // ─────────────────────────────────────────────────────────────────────────────

  async createAdvance(
    factoryId: string,
    data: {
      employeeId: string;
      amount: number;
      advanceDate: string | Date;
      notes?: string;
    },
    userId: string,
  ) {
    const employee = await this.getEmployeeById(factoryId, data.employeeId);
    const advanceDate = new Date(data.advanceDate);
    advanceDate.setUTCHours(0, 0, 0, 0);

    const created = await prisma.advanceLedger.create({
      data: {
        factoryId,
        employeeId: employee.id,
        amount: data.amount,
        advanceDate,
        source: AdvanceSource.STANDALONE,
        status: AdvanceStatus.ACTIVE,
        notes: data.notes?.trim() || null,
        isAllocated: false,
        createdBy: userId,
      },
    });
    return toAdvanceDTO(created);
  }

  async getAdvances(
    factoryId: string,
    query: {
      employeeId?: string;
      isAllocated?: boolean;
      startDate?: string;
      endDate?: string;
      period?: string;
      status?: AdvanceStatus;
      includeCancelled?: boolean;
    },
  ) {
    const where: Prisma.AdvanceLedgerWhereInput = { factoryId };

    if (!query.includeCancelled) {
      where.status = { not: AdvanceStatus.CANCELLED };
    } else if (query.status) {
      where.status = query.status;
    }

    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.isAllocated !== undefined) where.isAllocated = query.isAllocated;
    if (query.period) where.allocatedSalaryPeriod = query.period;

    if (query.startDate || query.endDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.startDate) {
        const s = new Date(query.startDate);
        s.setUTCHours(0, 0, 0, 0);
        dateFilter.gte = s;
      }
      if (query.endDate) {
        const e = new Date(query.endDate);
        e.setUTCHours(23, 59, 59, 999);
        dateFilter.lte = e;
      }
      where.advanceDate = dateFilter;
    }

    const advances = await prisma.advanceLedger.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeId: true, name: true, role: true } },
      },
      orderBy: [{ advanceDate: 'desc' }, { createdAt: 'desc' }],
    });

    return advances.map(toAdvanceDTO);
  }

  async allocateAdvances(
    factoryId: string,
    advanceIds: string[],
    period: string,
  ): Promise<{ modifiedCount: number }> {
    const res = await prisma.advanceLedger.updateMany({
      where: {
        id: { in: advanceIds },
        factoryId,
        status: { not: AdvanceStatus.CANCELLED },
      },
      data: { isAllocated: true, allocatedSalaryPeriod: period },
    });
    return { modifiedCount: res.count };
  }

  async unallocateAdvance(factoryId: string, advanceId: string): Promise<void> {
    await prisma.advanceLedger.updateMany({
      where: { id: advanceId, factoryId },
      data: { isAllocated: false, allocatedSalaryPeriod: null },
    });
  }

  async deleteAdvance(factoryId: string, advanceId: string): Promise<void> {
    const advance = await prisma.advanceLedger.findFirst({
      where: { id: advanceId, factoryId },
    });
    if (!advance) throw ApiError.notFound('Advance entry not found');

    await prisma.$transaction(async (tx) => {
      if (advance.attendanceSheetId) {
        const sheet = await tx.attendanceSheet.findFirst({
          where: { id: advance.attendanceSheetId, factoryId },
          include: { entries: true },
        });
        if (sheet) {
          const entry = sheet.entries.find(
            (e) =>
              (advance.attendanceEntryId && e.id === advance.attendanceEntryId) ||
              e.employeeId === advance.employeeId,
          );
          if (entry && toNum(entry.upadAmount) > 0) {
            await tx.attendanceEntry.update({
              where: { id: entry.id },
              data: { upadAmount: 0 },
            });
            const newTotalUpad = Number(
              sheet.entries
                .reduce((sum, item) => sum + (item.id === entry.id ? 0 : toNum(item.upadAmount)), 0)
                .toFixed(2),
            );
            await tx.attendanceSheet.update({
              where: { id: sheet.id },
              data: { totalUpad: newTotalUpad },
            });
          }
        }
      }
      await tx.advanceLedger.delete({ where: { id: advance.id } });
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. SALARY REPORT & CALCULATION ENGINE
  // ─────────────────────────────────────────────────────────────────────────────

  async getSalaryReport(
    factoryId: string,
    period: string,
    query?: { role?: EmployeeRole; employeeId?: string },
  ) {
    const [year, month] = period.split('-').map(Number);
    const startDate = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const empWhere: Prisma.EmployeeWhereInput = {
      factoryId,
      isActive: true,
      joiningDate: { lte: endDate },
      OR: [
        { employmentStatus: EmploymentStatus.ACTIVE },
        { employmentStatus: EmploymentStatus.INACTIVE, inactiveDate: { gte: startDate } },
      ],
    };
    if (query?.role) empWhere.role = query.role;
    if (query?.employeeId) empWhere.id = query.employeeId;

    const employees = await prisma.employee.findMany({
      where: empWhere,
      orderBy: { employeeId: 'asc' },
    });
    const empIds = employees.map((e) => e.id);

    const [attendanceEntries, allocatedAdvances, paidAdvancesInMonth, salaryOverrides, salaryPayments] =
      empIds.length > 0
        ? await Promise.all([
            prisma.attendanceEntry.findMany({
              where: {
                employeeId: { in: empIds },
                sheet: {
                  factoryId,
                  attendanceDate: { gte: startDate, lte: endDate },
                },
              },
            }),
            prisma.advanceLedger.findMany({
              where: {
                factoryId,
                employeeId: { in: empIds },
                isAllocated: true,
                allocatedSalaryPeriod: period,
                status: { not: AdvanceStatus.CANCELLED },
              },
            }),
            prisma.advanceLedger.findMany({
              where: {
                factoryId,
                employeeId: { in: empIds },
                advanceDate: { gte: startDate, lte: endDate },
                status: { not: AdvanceStatus.CANCELLED },
              },
            }),
            prisma.salaryOverride.findMany({
              where: { factoryId, period, employeeId: { in: empIds } },
            }),
            prisma.salaryPayment.findMany({
              where: { factoryId, period, employeeId: { in: empIds } },
              orderBy: [{ paymentDate: 'asc' }, { createdAt: 'asc' }],
            }),
          ])
        : [[], [], [], [], []];

    const entriesByEmp = new Map<string, PrismaAttendanceEntry[]>();
    for (const e of attendanceEntries) {
      const list = entriesByEmp.get(e.employeeId) || [];
      list.push(e);
      entriesByEmp.set(e.employeeId, list);
    }

    const allocatedDeductionMap = new Map<string, number>();
    const allocatedAdvancesListMap = new Map<
      string,
      Array<{ _id: string; amount: number; advanceDate: Date; notes?: string; source?: string }>
    >();
    for (const adv of allocatedAdvances) {
      const amt = toNum(adv.amount);
      allocatedDeductionMap.set(adv.employeeId, (allocatedDeductionMap.get(adv.employeeId) || 0) + amt);
      const list = allocatedAdvancesListMap.get(adv.employeeId) || [];
      list.push({
        _id: adv.id,
        amount: amt,
        advanceDate: adv.advanceDate,
        notes: adv.notes ?? undefined,
        source: adv.source,
      });
      allocatedAdvancesListMap.set(adv.employeeId, list);
    }

    const paidInMonthMap = new Map<string, number>();
    for (const adv of paidAdvancesInMonth) {
      paidInMonthMap.set(adv.employeeId, (paidInMonthMap.get(adv.employeeId) || 0) + toNum(adv.amount));
    }

    const overrideMap = new Map(salaryOverrides.map((ov) => [ov.employeeId, ov]));
    const paymentMap = new Map<string, PrismaSalaryPayment[]>();
    for (const sp of salaryPayments) {
      const list = paymentMap.get(sp.employeeId) || [];
      list.push(sp);
      paymentMap.set(sp.employeeId, list);
    }

    const employeeReports = employees.map((emp) => {
      const empEntries = entriesByEmp.get(emp.id) || [];
      let dayPresent = 0;
      let nightPresent = 0;
      let dayHalf = 0;
      let nightHalf = 0;
      let absent = 0;
      let totalMachineCount = 0;
      let calculatedGross = 0;

      for (const entry of empEntries) {
        if (entry.status === AttendanceStatus.D) dayPresent++;
        else if (entry.status === AttendanceStatus.N) nightPresent++;
        else if (entry.status === AttendanceStatus.DH) dayHalf++;
        else if (entry.status === AttendanceStatus.NH) nightHalf++;
        else if (entry.status === AttendanceStatus.A) absent++;

        if (entry.machineCount) totalMachineCount += entry.machineCount;
        calculatedGross += toNum(entry.calculatedGrossSalary);
      }

      calculatedGross = Number(calculatedGross.toFixed(2));
      const override = overrideMap.get(emp.id);
      const isGrossOverridden = Boolean(override && override.grossEarnedOverrideEnabled);
      const effectiveGross =
        isGrossOverridden && override
          ? Number(toNum(override.grossEarnedOverride).toFixed(2))
          : calculatedGross;

      const upadPaidInPeriod = paidInMonthMap.get(emp.id) || 0;
      const advanceDeduction = allocatedDeductionMap.get(emp.id) || 0;
      const netPayable = Math.max(0, Number((effectiveGross - advanceDeduction).toFixed(2)));

      const empPayments = paymentMap.get(emp.id) || [];
      const totalPaid = Number(empPayments.reduce((sum, p) => sum + toNum(p.amount), 0).toFixed(2));
      const remainingBalance = Math.max(0, Number((netPayable - totalPaid).toFixed(2)));

      let paymentStatus: 'UNPAID' | 'PARTIALLY PAID' | 'PAID' = 'UNPAID';
      if (totalPaid <= 0) paymentStatus = 'UNPAID';
      else if (remainingBalance <= 0.01) paymentStatus = 'PAID';
      else paymentStatus = 'PARTIALLY PAID';

      return {
        employeeId: emp.id,
        employeeCode: emp.employeeId,
        name: emp.name,
        photo: emp.photo ?? undefined,
        photoUrl: emp.photo ?? undefined,
        role: emp.role,
        salaryConfig: {
          salaryType: emp.salaryType,
          dailyRate: toOptNum(emp.dailyRate),
          perMachineRate: toOptNum(emp.perMachineRate),
        },
        employmentStatus: emp.employmentStatus,
        attendance: {
          dayPresent,
          nightPresent,
          dayHalf,
          nightHalf,
          absent,
          totalPresentEquivalent: dayPresent + nightPresent + (dayHalf + nightHalf) * 0.5,
          totalMachineCount: emp.role === EmployeeRole.KARIGAR ? totalMachineCount : undefined,
        },
        salary: {
          grossSalary: effectiveGross,
          calculatedGrossSalary: calculatedGross,
          isGrossOverridden,
          grossEarnedOverride: override ? toNum(override.grossEarnedOverride) : undefined,
          grossEarnedOverrideEnabled: override ? override.grossEarnedOverrideEnabled : false,
          grossEarnedOverrideBy: override?.grossEarnedOverrideBy ?? undefined,
          grossEarnedOverrideAt: override?.grossEarnedOverrideAt ?? undefined,
          overrideNotes: override?.notes ?? undefined,
          upadPaidInPeriod,
          advanceDeduction,
          advanceDeductions: (allocatedAdvancesListMap.get(emp.id) || []).sort(
            (a, b) => new Date(a.advanceDate).getTime() - new Date(b.advanceDate).getTime(),
          ),
          otherDeductions: 0,
          netPayable,
          totalPaid,
          remainingBalance,
          paymentStatus,
          payments: empPayments.map((p) => ({
            _id: p.id,
            paymentDate: p.paymentDate,
            paymentMethod: p.paymentMethod,
            amount: toNum(p.amount),
            transactionReference: p.transactionReference ?? undefined,
            chequeNumber: p.chequeNumber ?? undefined,
            notes: p.notes ?? undefined,
            recordedByName: p.recordedByName ?? undefined,
            createdAt: p.createdAt ? p.createdAt.toISOString() : undefined,
          })),
        },
      };
    });

    const totalGross = employeeReports.reduce((sum, r) => sum + r.salary.grossSalary, 0);
    const totalDeductions = employeeReports.reduce((sum, r) => sum + r.salary.advanceDeduction, 0);
    const totalNet = employeeReports.reduce((sum, r) => sum + r.salary.netPayable, 0);
    const totalUpadPaid = employeeReports.reduce((sum, r) => sum + r.salary.upadPaidInPeriod, 0);
    const totalPaidInPeriod = employeeReports.reduce((sum, r) => sum + r.salary.totalPaid, 0);
    const totalOutstanding = employeeReports.reduce((sum, r) => sum + r.salary.remainingBalance, 0);

    return {
      period,
      summary: {
        totalEmployees: employeeReports.length,
        totalGross: Number(totalGross.toFixed(2)),
        totalDeductions: Number(totalDeductions.toFixed(2)),
        totalNet: Number(totalNet.toFixed(2)),
        totalUpadPaidInPeriod: Number(totalUpadPaid.toFixed(2)),
        totalPaidInPeriod: Number(totalPaidInPeriod.toFixed(2)),
        totalOutstanding: Number(totalOutstanding.toFixed(2)),
        paidCount: employeeReports.filter((r) => r.salary.paymentStatus === 'PAID').length,
        partiallyPaidCount: employeeReports.filter((r) => r.salary.paymentStatus === 'PARTIALLY PAID').length,
        unpaidCount: employeeReports.filter((r) => r.salary.paymentStatus === 'UNPAID').length,
      },
      employees: employeeReports,
    };
  }

  async setSalaryGrossOverride(
    factoryId: string,
    data: {
      employeeId: string;
      period: string;
      grossEarned: number;
      notes?: string;
    },
    userId: string,
  ) {
    const emp = await prisma.employee.findFirst({
      where: { id: data.employeeId, factoryId, isActive: true },
    });
    if (!emp) throw ApiError.notFound('Employee not found in this factory');

    if (!Number.isFinite(data.grossEarned) || data.grossEarned < 0) {
      throw ApiError.badRequest('Gross earned must be a finite, non-negative number');
    }

    const report = await this.getSalaryReport(factoryId, data.period, { employeeId: data.employeeId });
    const empReport = report.employees.find((e) => e.employeeId === data.employeeId);
    const calculatedGross = empReport ? empReport.salary.calculatedGrossSalary : 0;

    const override = await prisma.salaryOverride.upsert({
      where: {
        factoryId_employeeId_period: {
          factoryId,
          employeeId: emp.id,
          period: data.period,
        },
      },
      update: {
        calculatedGrossSalary: calculatedGross,
        grossEarnedOverride: Number(data.grossEarned.toFixed(2)),
        grossEarnedOverrideEnabled: true,
        grossEarnedOverrideBy: userId,
        grossEarnedOverrideAt: new Date(),
        notes: data.notes?.trim() || null,
      },
      create: {
        factoryId,
        employeeId: emp.id,
        period: data.period,
        calculatedGrossSalary: calculatedGross,
        grossEarnedOverride: Number(data.grossEarned.toFixed(2)),
        grossEarnedOverrideEnabled: true,
        grossEarnedOverrideBy: userId,
        grossEarnedOverrideAt: new Date(),
        notes: data.notes?.trim() || null,
      },
    });

    return toSalaryOverrideDTO(override);
  }

  async resetSalaryGrossOverride(
    factoryId: string,
    employeeId: string,
    period: string,
  ): Promise<void> {
    await prisma.salaryOverride.updateMany({
      where: { factoryId, employeeId, period },
      data: { grossEarnedOverrideEnabled: false },
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. SALARY PAYMENT MANAGEMENT
  // ─────────────────────────────────────────────────────────────────────────────

  async recordSalaryPayment(
    factoryId: string,
    data: {
      employeeId: string;
      period: string;
      paymentDate: string;
      paymentMethod: SalaryPaymentMethod;
      amount: number;
      transactionReference?: string;
      chequeNumber?: string;
      notes?: string;
    },
    userId: string,
  ) {
    const emp = await prisma.employee.findFirst({
      where: { id: data.employeeId, factoryId, isActive: true },
    });
    if (!emp) throw ApiError.notFound('Employee not found in this factory');

    const report = await this.getSalaryReport(factoryId, data.period, { employeeId: data.employeeId });
    const empReport = report.employees.find((e) => e.employeeId === data.employeeId);
    if (!empReport) {
      throw ApiError.badRequest('Unable to compute salary for this employee and period');
    }

    const netPayable = empReport.salary.netPayable;
    const existingPayments = await prisma.salaryPayment.findMany({
      where: { factoryId, employeeId: emp.id, period: data.period },
    });

    const alreadyPaid = Number(
      existingPayments.reduce((s, p) => s + toNum(p.amount), 0).toFixed(2),
    );
    const outstanding = Math.max(0, Number((netPayable - alreadyPaid).toFixed(2)));

    if (data.amount <= 0) {
      throw ApiError.badRequest('Payment amount must be greater than zero');
    }

    if (data.amount > outstanding + 0.01) {
      throw ApiError.badRequest(
        `Payment amount (₹${data.amount.toFixed(2)}) exceeds remaining payable balance (₹${outstanding.toFixed(2)})`,
      );
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });

    const payment = await prisma.salaryPayment.create({
      data: {
        factoryId,
        employeeId: emp.id,
        period: data.period,
        paymentDate: data.paymentDate,
        paymentMethod: data.paymentMethod,
        amount: Number(data.amount.toFixed(2)),
        transactionReference: data.transactionReference?.trim() ?? null,
        chequeNumber: data.chequeNumber?.trim() ?? null,
        notes: data.notes?.trim() ?? null,
        recordedBy: userId,
        recordedByName: user?.name || 'Authorized Supervisor',
      },
    });

    const newTotalPaid = Number((alreadyPaid + toNum(payment.amount)).toFixed(2));
    const newRemainingBalance = Math.max(0, Number((netPayable - newTotalPaid).toFixed(2)));
    const newStatus = newRemainingBalance <= 0.01 ? 'PAID' : 'PARTIALLY PAID';

    return {
      payment: toSalaryPaymentDTO(payment),
      totalPaid: newTotalPaid,
      remainingBalance: newRemainingBalance,
      paymentStatus: newStatus,
    };
  }

  async getCombinedSalarySummary(factoryId: string, employeeId: string, periods: string[]) {
    const emp = await prisma.employee.findFirst({
      where: { id: employeeId, factoryId, isActive: true },
    });
    if (!emp) throw ApiError.notFound('Employee not found in this factory');

    const sortedPeriods = Array.from(new Set(periods)).sort();
    if (sortedPeriods.length === 0) {
      throw ApiError.badRequest('At least one period is required');
    }

    const reports = await Promise.all(
      sortedPeriods.map((p) => this.getSalaryReport(factoryId, p, { employeeId })),
    );

    const months = sortedPeriods.map((period, idx) => {
      const empReport = reports[idx]?.employees.find((e) => e.employeeId === employeeId);
      const netPayable = empReport?.salary.netPayable ?? 0;
      const totalPaid = empReport?.salary.totalPaid ?? 0;
      const remainingBalance =
        empReport?.salary.remainingBalance ?? Math.max(0, Number((netPayable - totalPaid).toFixed(2)));
      const paymentStatus =
        empReport?.salary.paymentStatus ??
        (totalPaid >= netPayable - 0.01 && netPayable > 0
          ? 'PAID'
          : totalPaid > 0
            ? 'PARTIALLY PAID'
            : 'UNPAID');

      return {
        period,
        grossSalary: empReport?.salary.grossSalary ?? 0,
        advanceDeduction: empReport?.salary.advanceDeduction ?? 0,
        netPayable,
        totalPaid,
        remainingBalance,
        paymentStatus,
      };
    });

    const totalNetPayable = Number(months.reduce((s, m) => s + m.netPayable, 0).toFixed(2));
    const totalPaid = Number(months.reduce((s, m) => s + m.totalPaid, 0).toFixed(2));
    const totalRemainingBalance = Number(
      months.reduce((s, m) => s + m.remainingBalance, 0).toFixed(2),
    );

    return {
      employee: {
        employeeId: emp.id,
        name: emp.name,
        employeeCode: emp.employeeId,
        role: emp.role,
      },
      months,
      totalNetPayable,
      totalPaid,
      totalRemainingBalance,
    };
  }

  async recordCombinedSalaryPayment(
    factoryId: string,
    data: {
      employeeId: string;
      periods: string[];
      paymentDate: string;
      paymentMethod: SalaryPaymentMethod;
      amount: number;
      transactionReference?: string;
      chequeNumber?: string;
      notes?: string;
    },
    userId: string,
  ) {
    const sortedPeriods = Array.from(new Set(data.periods)).sort();
    if (sortedPeriods.length < 2) {
      throw ApiError.badRequest('Select at least 2 distinct months for combined salary payment');
    }

    if (data.amount <= 0) {
      throw ApiError.badRequest('Payment amount must be greater than zero');
    }

    const summary = await this.getCombinedSalarySummary(factoryId, data.employeeId, sortedPeriods);

    if (summary.totalRemainingBalance <= 0.01) {
      throw ApiError.badRequest('No remaining balance due across the selected months');
    }

    if (data.amount > summary.totalRemainingBalance + 0.01) {
      throw ApiError.badRequest(
        `Payment amount (₹${data.amount.toFixed(2)}) exceeds combined remaining balance (₹${summary.totalRemainingBalance.toFixed(2)})`,
      );
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    const combinedTag = `Combined (${sortedPeriods.join(' + ')})`;
    const combinedNotes = data.notes?.trim()
      ? `${data.notes.trim()} [${combinedTag}]`
      : combinedTag;

    let remainingToAllocate = Number(data.amount.toFixed(2));
    const createdPayments: PrismaSalaryPayment[] = [];
    const allocations: Array<{
      period: string;
      allocatedAmount: number;
      remainingBalance: number;
      paymentStatus: string;
    }> = [];

    await prisma.$transaction(async (tx) => {
      for (const month of summary.months) {
        if (remainingToAllocate <= 0.005 || month.remainingBalance <= 0.005) {
          continue;
        }

        const alloc = Number(Math.min(month.remainingBalance, remainingToAllocate).toFixed(2));
        if (alloc <= 0) continue;

        const created = await tx.salaryPayment.create({
          data: {
            factoryId,
            employeeId: data.employeeId,
            period: month.period,
            paymentDate: data.paymentDate,
            paymentMethod: data.paymentMethod,
            amount: alloc,
            transactionReference: data.transactionReference?.trim() ?? null,
            chequeNumber: data.chequeNumber?.trim() ?? null,
            notes: combinedNotes,
            recordedBy: userId,
            recordedByName: user?.name || 'Authorized Supervisor',
          },
        });

        createdPayments.push(created);
        remainingToAllocate = Number((remainingToAllocate - alloc).toFixed(2));

        const newRemaining = Math.max(0, Number((month.remainingBalance - alloc).toFixed(2)));
        allocations.push({
          period: month.period,
          allocatedAmount: alloc,
          remainingBalance: newRemaining,
          paymentStatus: newRemaining <= 0.01 ? 'PAID' : 'PARTIALLY PAID',
        });
      }
    });

    return {
      payments: createdPayments.map(toSalaryPaymentDTO),
      allocations,
      totalAllocated: Number(createdPayments.reduce((s, p) => s + toNum(p.amount), 0).toFixed(2)),
    };
  }

  async getSalaryPayments(factoryId: string, employeeId: string, period: string) {
    const rows = await prisma.salaryPayment.findMany({
      where: { factoryId, employeeId, period },
      orderBy: [{ paymentDate: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toSalaryPaymentDTO);
  }

  async deleteSalaryPayment(factoryId: string, paymentId: string): Promise<void> {
    const payment = await prisma.salaryPayment.findFirst({
      where: { id: paymentId, factoryId },
    });
    if (!payment) throw ApiError.notFound('Salary payment record not found');
    await prisma.salaryPayment.delete({ where: { id: payment.id } });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // 7. PAYROLL SETTINGS
  // ─────────────────────────────────────────────────────────────────────────────

  async getSettings(factoryId: string) {
    let settings = await prisma.payrollSettings.findUnique({ where: { factoryId } });
    if (!settings) {
      settings = await prisma.payrollSettings.create({
        data: {
          factoryId,
          defaultKarigarRatePerMachine: 100,
          defaultMasterDailyRate: 500,
          currencySymbol: '₹',
          currencyCode: 'INR',
        },
      });
    }
    return toPayrollSettingsDTO(settings);
  }

  async updateSettings(
    factoryId: string,
    data: {
      defaultKarigarRatePerMachine?: number;
      defaultMasterDailyRate?: number;
      currencySymbol?: string;
      currencyCode?: string;
    },
    userId: string,
  ) {
    const settings = await prisma.payrollSettings.upsert({
      where: { factoryId },
      update: {
        ...(data.defaultKarigarRatePerMachine !== undefined && {
          defaultKarigarRatePerMachine: data.defaultKarigarRatePerMachine,
        }),
        ...(data.defaultMasterDailyRate !== undefined && {
          defaultMasterDailyRate: data.defaultMasterDailyRate,
        }),
        ...(data.currencySymbol !== undefined && { currencySymbol: data.currencySymbol }),
        ...(data.currencyCode !== undefined && { currencyCode: data.currencyCode }),
        updatedBy: userId,
      },
      create: {
        factoryId,
        defaultKarigarRatePerMachine: data.defaultKarigarRatePerMachine ?? 100,
        defaultMasterDailyRate: data.defaultMasterDailyRate ?? 500,
        currencySymbol: data.currencySymbol ?? '₹',
        currencyCode: data.currencyCode ?? 'INR',
        updatedBy: userId,
      },
    });
    return toPayrollSettingsDTO(settings);
  }
}

export const payrollService = new PayrollService();
