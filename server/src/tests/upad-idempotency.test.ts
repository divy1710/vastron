import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { User, UserRole } from '../modules/user/user.model';
import { Factory } from '../modules/factory/factory.model';
import { Employee } from '../modules/payroll/employee.model';
import { AttendanceSheet } from '../modules/payroll/attendance.model';
import { AdvanceLedger } from '../modules/payroll/advance.model';
import { SalaryPayment } from '../modules/payroll/salary-payment.model';
import {
  EmployeeRole,
  AttendanceStatus,
  PayrollShift,
  SalaryType,
  AdvanceStatus,
  AdvanceSource,
} from '../modules/payroll/payroll.types';
import { signAccessToken } from '../utils/jwt';
import { reconcileDuplicateUpads } from '../scripts/reconcile-duplicate-upads';

const app = createApp();

describe('Attendance Sheet Upad Idempotency & Reconciliation Tests', () => {
  let factoryId: mongoose.Types.ObjectId;
  let adminUser: any;
  let adminToken: string;
  let employeeA: any;
  let employeeB: any;

  beforeEach(async () => {
    await User.deleteMany({});
    await Factory.deleteMany({});
    await Employee.deleteMany({});
    await AttendanceSheet.deleteMany({});
    await AdvanceLedger.deleteMany({});
    await SalaryPayment.deleteMany({});

    // Ensure database indexes are created
    await AdvanceLedger.syncIndexes();
    await AttendanceSheet.syncIndexes();

    const factory = await Factory.create({
      name: 'Shree Brahmanikrupa Textile A',
      code: 'SBKT-A',
      status: 'ACTIVE',
      timezone: 'Asia/Kolkata',
      isActive: true,
    });
    factoryId = factory._id as mongoose.Types.ObjectId;

    adminUser = await User.create({
      name: 'Factory Admin',
      email: 'admin@sbkt.com',
      passwordHash: 'hash123',
      role: UserRole.FACTORY_ADMIN,
      factoryId,
      isActive: true,
    });
    adminToken = signAccessToken(adminUser._id, adminUser.role, factoryId);

    employeeA = await Employee.create({
      factoryId,
      employeeId: 'EMP-001',
      name: 'Ramesh Patel',
      mobileNumber: '9999911111',
      joiningDate: new Date('2026-01-01'),
      role: EmployeeRole.MASTER,
      employmentStatus: 'ACTIVE',
      salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 600 },
      createdBy: adminUser._id,
      updatedBy: adminUser._id,
    });

    employeeB = await Employee.create({
      factoryId,
      employeeId: 'EMP-002',
      name: 'Suresh Kumar',
      mobileNumber: '9999922222',
      joiningDate: new Date('2026-01-01'),
      role: EmployeeRole.KARIGAR,
      employmentStatus: 'ACTIVE',
      salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
      createdBy: adminUser._id,
      updatedBy: adminUser._id,
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Test A: Save twice
  // ─────────────────────────────────────────────────────────────────────────────
  it('Test A: saves attendance sheet twice without changes, keeping exactly one active Upad of ₹500', async () => {
    const sheetDate = '2026-10-15';

    // 1. Mark employee Present, enter ₹500 Upad, save
    const save1 = await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 500,
          },
        ],
      });
    expect(save1.status).toBe(200);

    const initialAdvances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
    });
    expect(initialAdvances.length).toBe(1);
    expect(initialAdvances[0].amount).toBe(500);
    const advanceId = initialAdvances[0]._id.toString();

    // 2. Reopen and save again without changes
    const save2 = await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 500,
          },
        ],
      });
    expect(save2.status).toBe(200);

    const afterResaveAdvances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
    });

    expect(afterResaveAdvances.length).toBe(1);
    expect(afterResaveAdvances[0].amount).toBe(500);
    expect(afterResaveAdvances[0]._id.toString()).toBe(advanceId); // Preserved same ID
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Test B: Change attendance status from Present to Absent with Upad intact
  // ─────────────────────────────────────────────────────────────────────────────
  it('Test B: changing attendance from Present to Absent preserves genuine ₹500 advance without duplicates', async () => {
    const sheetDate = '2026-10-16';

    // 1. Save attendance sheet with ₹500 Upad
    const save1 = await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 500,
          },
        ],
      });
    expect(save1.status).toBe(200);

    // 2. Reopen, change Present to Absent, keep Upad amount unchanged (₹500), save again
    const save2 = await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.A, // Changed to Absent
            upadAmount: 500,
          },
        ],
      });
    expect(save2.status).toBe(200);

    // 3. Verify exactly one active Upad transaction exists with ₹500
    const advances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
    });
    expect(advances.length).toBe(1);
    expect(advances[0].amount).toBe(500);

    // Verify sheet entry is Absent and gross is 0
    const sheet = await AttendanceSheet.findOne({ factoryId, attendanceDate: new Date('2026-10-16') });
    expect(sheet?.entries[0].status).toBe(AttendanceStatus.A);
    expect(sheet?.entries[0].calculatedGrossSalary).toBe(0);
    expect(sheet?.entries[0].upadAmount).toBe(500);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Test C: Change Upad amount from ₹500 to ₹700
  // ─────────────────────────────────────────────────────────────────────────────
  it('Test C: changing Upad amount from ₹500 to ₹700 reconciles the advance to ₹700, not ₹1,200', async () => {
    const sheetDate = '2026-10-17';

    // 1. Save ₹500 Upad
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 500,
          },
        ],
      });

    // 2. Change Upad to ₹700 and save again
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 700,
          },
        ],
      });

    const activeAdvances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
    });
    expect(activeAdvances.length).toBe(1);
    expect(activeAdvances[0].amount).toBe(700);

    // Advance total in GET /advances must be 700, not 1200
    const getRes = await request(app)
      .get(`/api/v1/payroll/advances?employeeId=${employeeA._id.toString()}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.body.data.length).toBe(1);
    expect(getRes.body.data[0].amount).toBe(700);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Test D: Remove an unissued Upad (₹500 to ₹0)
  // ─────────────────────────────────────────────────────────────────────────────
  it('Test D: removing an unissued Upad (₹500 to ₹0) safely cancels it and corrects the active balance', async () => {
    const sheetDate = '2026-10-18';

    // 1. Save attendance-linked Upad of ₹500
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 500,
          },
        ],
      });

    // 2. Confirm advance was entered by mistake, change to ₹0 and save
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 0,
          },
        ],
      });

    // Active advances must now be 0
    const activeAdvances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
    });
    expect(activeAdvances.length).toBe(0);

    // Document is preserved as CANCELLED for audit trail
    const allAdvances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
    });
    expect(allAdvances.length).toBe(1);
    expect(allAdvances[0].status).toBe(AdvanceStatus.CANCELLED);
    expect(allAdvances[0].cancelledReason).toBeDefined();

    // GET /advances excludes cancelled records by default
    const advList = await request(app)
      .get(`/api/v1/payroll/advances?employeeId=${employeeA._id.toString()}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(advList.body.data.length).toBe(0);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Test E: Genuine separate advances remain separate
  // ─────────────────────────────────────────────────────────────────────────────
  it('Test E: genuine separate advances (standalone and attendance) remain separate', async () => {
    const sheetDate = '2026-10-19';

    // 1. Standalone advance payment of ₹1,000 recorded
    const standaloneRes = await request(app)
      .post('/api/v1/payroll/advances')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: employeeA._id.toString(),
        advanceDate: sheetDate,
        amount: 1000,
        notes: 'Emergency medical advance',
      });
    expect(standaloneRes.status).toBe(201);

    // 2. Attendance sheet with ₹200 daily Upad on same date
    const sheetRes = await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: sheetDate,
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 200,
          },
        ],
      });
    expect(sheetRes.status).toBe(200);

    // Both genuine advances must remain active and distinct
    const advances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
    }).sort({ amount: 1 });

    expect(advances.length).toBe(2);
    expect(advances[0].amount).toBe(200);
    expect(advances[0].source).toBe(AdvanceSource.DAILY_ATTENDANCE);
    expect(advances[1].amount).toBe(1000);
    expect(advances[1].source).toBe(AdvanceSource.STANDALONE);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Test F: Concurrent saves
  // ─────────────────────────────────────────────────────────────────────────────
  it('Test F: concurrent saves for the same attendance sheet do not create duplicate Upad entries', async () => {
    const sheetDate = '2026-10-20';

    const payload = {
      attendanceDate: sheetDate,
      shift: PayrollShift.DAY,
      entries: [
        {
          employeeId: employeeA._id.toString(),
          status: AttendanceStatus.D,
          upadAmount: 500,
        },
        {
          employeeId: employeeB._id.toString(),
          status: AttendanceStatus.D,
          machineCount: 8,
          upadAmount: 300,
        },
      ],
    };

    // Fire 3 concurrent requests simultaneously
    const [res1, res2, res3] = await Promise.all([
      request(app).post('/api/v1/payroll/attendance/sheet').set('Authorization', `Bearer ${adminToken}`).send(payload),
      request(app).post('/api/v1/payroll/attendance/sheet').set('Authorization', `Bearer ${adminToken}`).send(payload),
      request(app).post('/api/v1/payroll/attendance/sheet').set('Authorization', `Bearer ${adminToken}`).send(payload),
    ]);

    // All should succeed (or be handled gracefully)
    expect([200, 409]).toContain(res1.status);
    expect([200, 409]).toContain(res2.status);
    expect([200, 409]).toContain(res3.status);

    const empAAdvances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
    });
    const empBAdvances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeB._id,
      status: AdvanceStatus.ACTIVE,
    });

    expect(empAAdvances.length).toBe(1);
    expect(empAAdvances[0].amount).toBe(500);

    expect(empBAdvances.length).toBe(1);
    expect(empBAdvances[0].amount).toBe(300);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Test G: Salary report reflects reconciled ledger and deductions
  // ─────────────────────────────────────────────────────────────────────────────
  it('Test G: salary report accurately calculates reconciled advances, deductions, and net payable', async () => {
    const period = '2026-10';

    // 1. Day 1: Employee A has attendance with ₹500 Upad
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: '2026-10-01',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 500,
          },
        ],
      });

    // 2. Day 2: Employee A marked Present with ₹200 Upad, then user changes Upad to ₹300
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: '2026-10-02',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 200,
          },
        ],
      });

    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: '2026-10-02',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 300, // Reconciled to 300
          },
        ],
      });

    // 3. Allocate Day 1 advance (₹500) to October period for salary deduction
    const advList = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
      attendanceDate: new Date('2026-10-01'),
    });
    expect(advList.length).toBe(1);

    await request(app)
      .post('/api/v1/payroll/advances/allocate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        advanceIds: [advList[0]._id.toString()],
        period,
      });

    // 4. Fetch Salary Report for October 2026
    const reportRes = await request(app)
      .get(`/api/v1/payroll/salary/report?period=${period}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(reportRes.status).toBe(200);

    const empAReport = reportRes.body.data.employees.find(
      (e: any) => e.employeeId === employeeA._id.toString(),
    );
    expect(empAReport).toBeDefined();

    // 2 days present @ ₹600/day = ₹1,200 gross
    expect(empAReport.salary.calculatedGrossSalary).toBe(1200);

    // Total active Upad paid in month = ₹500 (Day 1) + ₹300 (Day 2 reconciled) = ₹800
    expect(empAReport.salary.upadPaidInPeriod).toBe(800);

    // Allocated advance deduction = ₹500
    expect(empAReport.salary.advanceDeduction).toBe(500);

    // Net payable = 1200 - 500 = 700
    expect(empAReport.salary.netPayable).toBe(700);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Test H: Historical Duplicate Reconciliation Script
  // ─────────────────────────────────────────────────────────────────────────────
  it('Test H: reconcileDuplicateUpads script identifies and cancels historical duplicates while preserving primary and standalone advances', async () => {
    const sheetDate = new Date('2026-10-25');

    // Create a mock sheet
    const sheet = await AttendanceSheet.create({
      factoryId,
      attendanceDate: sheetDate,
      shift: PayrollShift.DAY,
      entries: [
        {
          _id: new mongoose.Types.ObjectId(),
          employeeId: employeeA._id,
          employeeIdSnapshot: 'EMP-001',
          employeeNameSnapshot: 'Ramesh Patel',
          roleSnapshot: EmployeeRole.MASTER,
          status: AttendanceStatus.D,
          upadAmount: 500,
          calculatedGrossSalary: 600,
        },
      ],
      createdBy: adminUser._id,
      updatedBy: adminUser._id,
    });

    // Simulate primary attendance-linked advance
    const primary = await AdvanceLedger.create({
      factoryId,
      employeeId: employeeA._id,
      amount: 500,
      advanceDate: sheetDate,
      attendanceDate: sheetDate,
      shift: PayrollShift.DAY,
      attendanceSheetId: sheet._id,
      source: AdvanceSource.DAILY_ATTENDANCE,
      status: AdvanceStatus.ACTIVE,
      isAllocated: true,
      allocatedSalaryPeriod: '2026-10',
      createdBy: adminUser._id,
    });

    // Simulate historical duplicate (e.g. from legacy sync with notes, before unique index)
    const duplicate1 = await AdvanceLedger.create({
      factoryId,
      employeeId: employeeA._id,
      amount: 500,
      advanceDate: sheetDate,
      attendanceDate: sheetDate,
      shift: PayrollShift.DAY,
      notes: 'Daily Upad from attendance (2026-10-25)',
      source: AdvanceSource.DAILY_ATTENDANCE,
      status: AdvanceStatus.ACTIVE,
      isAllocated: false,
      createdBy: adminUser._id,
    });

    // Also a genuine standalone advance on same date
    const standalone = await AdvanceLedger.create({
      factoryId,
      employeeId: employeeA._id,
      amount: 1500,
      advanceDate: sheetDate,
      source: AdvanceSource.STANDALONE,
      status: AdvanceStatus.ACTIVE,
      isAllocated: false,
      createdBy: adminUser._id,
    });

    // 1. Run in dry-run mode
    const dryRunResult = await reconcileDuplicateUpads(false);
    expect(dryRunResult.duplicateGroupsCount).toBe(1);
    expect(dryRunResult.duplicateRecordsCount).toBe(1);
    expect(dryRunResult.reconciledCount).toBe(0); // Nothing changed in dry run

    // Verify duplicate1 is still active after dry run
    const checkDup1 = await AdvanceLedger.findById(duplicate1._id);
    expect(checkDup1?.status).toBe(AdvanceStatus.ACTIVE);

    // 2. Run in execute mode
    const execResult = await reconcileDuplicateUpads(true);
    expect(execResult.reconciledCount).toBe(1);

    // Primary must remain ACTIVE and ALLOCATED
    const checkPrimary = await AdvanceLedger.findById(primary._id);
    expect(checkPrimary?.status).toBe(AdvanceStatus.ACTIVE);
    expect(checkPrimary?.isAllocated).toBe(true);

    // Duplicate must be CANCELLED with audit reason
    const checkDupAfter = await AdvanceLedger.findById(duplicate1._id);
    expect(checkDupAfter?.status).toBe(AdvanceStatus.CANCELLED);
    expect(checkDupAfter?.cancelledReason).toContain('Historical duplicate');

    // Standalone advance must remain untouched
    const checkStandalone = await AdvanceLedger.findById(standalone._id);
    expect(checkStandalone?.status).toBe(AdvanceStatus.ACTIVE);
    expect(checkStandalone?.amount).toBe(1500);
  });

  it('Test I: Deleting advance entry removes it and synchronizes attendance sheet if linked', async () => {
    // 1. Create a standalone advance
    const advRes = await request(app)
      .post('/api/v1/payroll/advances')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: employeeA._id.toString(),
        advanceDate: '2026-03-10',
        amount: 800,
        notes: 'Personal advance',
      });
    expect(advRes.status).toBe(201);
    const advanceId = advRes.body.data._id;

    // Delete standalone advance
    const delRes = await request(app)
      .delete(`/api/v1/payroll/advances/${advanceId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.message).toContain('deleted successfully');

    const advCheck = await AdvanceLedger.findById(advanceId);
    expect(advCheck).toBeNull();

    // 2. Attendance-linked advance: create via attendance sheet
    const sheetRes = await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: '2026-03-15',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 650,
          },
        ],
      });
    expect(sheetRes.status).toBe(200);

    const sheetAdvance = await AdvanceLedger.findOne({
      attendanceSheetId: sheetRes.body.data._id,
      employeeId: employeeA._id,
    });
    expect(sheetAdvance).not.toBeNull();
    expect(sheetAdvance?.amount).toBe(650);

    // Delete the attendance-linked advance
    const delSheetAdvRes = await request(app)
      .delete(`/api/v1/payroll/advances/${sheetAdvance!._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delSheetAdvRes.status).toBe(200);

    // Advance record is deleted
    const sheetAdvCheck = await AdvanceLedger.findById(sheetAdvance!._id);
    expect(sheetAdvCheck).toBeNull();

    // Linked attendance sheet entry has upadAmount reset to 0
    const updatedSheet = await AttendanceSheet.findById(sheetRes.body.data._id);
    const updatedEntry = updatedSheet?.entries.find((e) => e.employeeId.toString() === employeeA._id.toString());
    expect(updatedEntry?.upadAmount).toBe(0);
    expect(updatedSheet?.totalUpad).toBe(0);
  });

  it('Test J: Salary report provides date for each individual advance deduction', async () => {
    // 1. Advance on 2026-04-05 via attendance sheet
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: '2026-04-05',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 400,
          },
        ],
      });

    // 2. Standalone advance on 2026-04-18
    const standaloneRes = await request(app)
      .post('/api/v1/payroll/advances')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: employeeA._id.toString(),
        advanceDate: '2026-04-18',
        amount: 600,
        notes: 'Mid-month cash advance',
      });
    const standaloneId = standaloneRes.body.data._id;

    // Fetch all advances for employeeA
    const allAdvances = await AdvanceLedger.find({
      factoryId,
      employeeId: employeeA._id,
      status: AdvanceStatus.ACTIVE,
    });
    expect(allAdvances).toHaveLength(2);

    // Allocate both advances to 2026-04 period
    const allocateRes = await request(app)
      .post('/api/v1/payroll/advances/allocate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        advanceIds: allAdvances.map((a) => a._id.toString()),
        period: '2026-04',
      });
    expect(allocateRes.status).toBe(200);

    // Fetch salary report for 2026-04
    const reportRes = await request(app)
      .get('/api/v1/payroll/salary/report?period=2026-04')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reportRes.status).toBe(200);

    const empReport = reportRes.body.data.employees.find(
      (r: any) => r.employeeId === employeeA._id.toString(),
    );
    expect(empReport).toBeDefined();
    expect(empReport.salary.advanceDeduction).toBe(1000); // 400 + 600

    // advanceDeductions must be an array of each advance deduction with date and amount
    expect(empReport.salary.advanceDeductions).toHaveLength(2);

    const firstDeduction = empReport.salary.advanceDeductions[0];
    expect(firstDeduction.amount).toBe(400);
    expect(new Date(firstDeduction.advanceDate).toISOString().slice(0, 10)).toBe('2026-04-05');

    const secondDeduction = empReport.salary.advanceDeductions[1];
    expect(secondDeduction.amount).toBe(600);
    expect(new Date(secondDeduction.advanceDate).toISOString().slice(0, 10)).toBe('2026-04-18');
    expect(secondDeduction.notes).toBe('Mid-month cash advance');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Individual Attendance Report with Standalone Advances
  // ─────────────────────────────────────────────────────────────────────────────
  it('includes standalone advances at their respective dates in individual attendance report, whether attendance sheet exists or not', async () => {
    // 1. Day 1 (2026-05-10): Attendance sheet with NO upad (₹0)
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: '2026-05-10',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 0,
            notes: 'Day 1 regular shift',
          },
        ],
      });

    // Standalone advance on 2026-05-10 of ₹500
    await request(app)
      .post('/api/v1/payroll/advances')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: employeeA._id.toString(),
        advanceDate: '2026-05-10',
        amount: 500,
        notes: 'Office cash advance',
      });

    // 2. Day 2 (2026-05-12): Attendance sheet with attendance Upad of ₹200
    await request(app)
      .post('/api/v1/payroll/attendance/sheet')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendanceDate: '2026-05-12',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: employeeA._id.toString(),
            status: AttendanceStatus.D,
            upadAmount: 200,
            notes: 'Supervisor advance',
          },
        ],
      });

    // Standalone advance on 2026-05-12 of ₹300
    await request(app)
      .post('/api/v1/payroll/advances')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: employeeA._id.toString(),
        advanceDate: '2026-05-12',
        amount: 300,
        notes: 'Evening bonus advance',
      });

    // 3. Day 3 (2026-05-15): NO attendance sheet entry (e.g. employee was off)
    // Only standalone advance of ₹1,000
    await request(app)
      .post('/api/v1/payroll/advances')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        employeeId: employeeA._id.toString(),
        advanceDate: '2026-05-15',
        amount: 1000,
        notes: 'Sunday emergency advance',
      });

    // Fetch individual attendance report for 2026-05-01 to 2026-05-31
    const reportRes = await request(app)
      .get(
        `/api/v1/payroll/attendance/reports/individual?employeeId=${employeeA._id.toString()}&startDate=2026-05-01&endDate=2026-05-31`,
      )
      .set('Authorization', `Bearer ${adminToken}`);

    expect(reportRes.status).toBe(200);
    const data = reportRes.body.data;

    // Total Upad: 500 (standalone) + 200 (attendance) + 300 (standalone) + 1000 (standalone) = 2000
    expect(data.summary.totalUpad).toBe(2000);
    // Work attendance: 2 present days (May 10 and May 12)
    expect(data.summary.totalPresentDays).toBe(2);

    // Date records must have entries for all 3 dates
    expect(data.dateRecords).toHaveLength(3);

    // Record 1: 2026-05-10 (Attendance + Standalone Upad)
    const rec1 = data.dateRecords.find((r: any) => r.date === '2026-05-10');
    expect(rec1).toBeDefined();
    expect(rec1.shift).toBe(PayrollShift.DAY);
    expect(rec1.status).toBe(AttendanceStatus.D);
    expect(rec1.grossSalary).toBe(600);
    expect(rec1.upad).toBe(500); // 0 atten + 500 standalone
    expect(rec1.notes).toContain('Standalone');
    expect(rec1.notes).toContain('Office cash advance');

    // Record 2: 2026-05-12 (Attendance Upad ₹200 + Standalone Upad ₹300)
    const rec2 = data.dateRecords.find((r: any) => r.date === '2026-05-12');
    expect(rec2).toBeDefined();
    expect(rec2.shift).toBe(PayrollShift.DAY);
    expect(rec2.status).toBe(AttendanceStatus.D);
    expect(rec2.grossSalary).toBe(600);
    expect(rec2.upad).toBe(500); // 200 atten + 300 standalone
    expect(rec2.notes).toContain('Supervisor advance');
    expect(rec2.notes).toContain('Evening bonus advance');

    // Record 3: 2026-05-15 (No attendance sheet, Standalone Upad ₹1,000)
    const rec3 = data.dateRecords.find((r: any) => r.date === '2026-05-15');
    expect(rec3).toBeDefined();
    expect(rec3.shift).toBe('—');
    expect(rec3.status).toBe('UPAD');
    expect(rec3.grossSalary).toBe(0);
    expect(rec3.upad).toBe(1000);
    expect(rec3.notes).toContain('Sunday emergency advance');
  });
});

