import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { User, UserRole } from '../modules/user/user.model';
import { Factory } from '../modules/factory/factory.model';
import { Employee } from '../modules/payroll/employee.model';
import { AttendanceSheet } from '../modules/payroll/attendance.model';
import { AdvanceLedger } from '../modules/payroll/advance.model';
import { SalaryOverride } from '../modules/payroll/salary-override.model';
import { SalaryPayment } from '../modules/payroll/salary-payment.model';
import { EmployeeRole, SalaryType, AttendanceStatus, PayrollShift, SalaryPaymentMethod, EmploymentStatus } from '../modules/payroll/payroll.types';
import { signAccessToken } from '../utils/jwt';

const app = createApp();

describe('Payroll & Attendance Management Module (/api/v1/payroll)', () => {
  let factoryAId: mongoose.Types.ObjectId;
  let factoryBId: mongoose.Types.ObjectId;
  let adminAUser: any;
  let adminBUser: any;
  let adminAToken: string;
  let adminBToken: string;

  beforeEach(async () => {
    // 1. Create test factories
    const factoryA = await Factory.create({
      name: 'Shree Brahmanikrupa Textile A',
      code: 'SBKT-A',
      status: 'ACTIVE',
      timezone: 'Asia/Kolkata',
      isActive: true,
    });
    factoryAId = factoryA._id;

    const factoryB = await Factory.create({
      name: 'Factory B Isolated',
      code: 'SBKT-B',
      status: 'ACTIVE',
      timezone: 'Asia/Kolkata',
      isActive: true,
    });
    factoryBId = factoryB._id;

    // 2. Create users
    adminAUser = await User.create({
      name: 'Factory A Admin',
      email: 'adminA@sbkt.com',
      passwordHash: 'hash123',
      role: UserRole.FACTORY_ADMIN,
      factoryId: factoryAId,
      isActive: true,
    });
    adminAToken = signAccessToken(adminAUser._id, adminAUser.role, factoryAId);

    adminBUser = await User.create({
      name: 'Factory B Admin',
      email: 'adminB@sbkt.com',
      passwordHash: 'hash123',
      role: UserRole.FACTORY_ADMIN,
      factoryId: factoryBId,
      isActive: true,
    });
    adminBToken = signAccessToken(adminBUser._id, adminBUser.role, factoryBId);
  });

  afterAll(async () => {
    await Employee.deleteMany({});
    await AttendanceSheet.deleteMany({});
    await AdvanceLedger.deleteMany({});
    await SalaryOverride.deleteMany({});
    await SalaryPayment.deleteMany({});
    await User.deleteMany({});
    await Factory.deleteMany({});
  });

  describe('1. Employee Management', () => {
    it('creates an employee with auto-generated ID (EMP-001)', async () => {
      const res = await request(app)
        .post('/api/v1/payroll/employees')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Ramesh Patel',
          mobileNumber: '9876543210',
          joiningDate: '2026-01-01',
          role: EmployeeRole.KARIGAR,
          salaryConfig: {
            salaryType: SalaryType.KARIGAR_MACHINE_BASED,
            perMachineRate: 110,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.employeeId).toBe('EMP-001');
      expect(res.body.data.role).toBe(EmployeeRole.KARIGAR);
      expect(res.body.data.salaryConfig.perMachineRate).toBe(110);
      expect(res.body.data.employmentStatus).toBe('ACTIVE');
    });

    it('generates sequential employee IDs (EMP-002, EMP-003)', async () => {
      await request(app)
        .post('/api/v1/payroll/employees')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Emp One',
          mobileNumber: '9876543211',
          joiningDate: '2026-01-01',
          role: EmployeeRole.MASTER,
          salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 600 },
        });

      const res2 = await request(app)
        .post('/api/v1/payroll/employees')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Emp Two',
          mobileNumber: '9876543212',
          joiningDate: '2026-01-01',
          role: EmployeeRole.RUNNING_MASTER,
          salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 500 },
        });

      expect(res2.status).toBe(201);
      expect(res2.body.data.employeeId).toBe('EMP-002');
    });

    it('rejects deactivation with inactive date earlier than joining date', async () => {
      const empRes = await request(app)
        .post('/api/v1/payroll/employees')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Suresh Kumar',
          mobileNumber: '9876543213',
          joiningDate: '2026-05-10',
          role: EmployeeRole.BEAM_GETTER,
          salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 450 },
        });

      const empId = empRes.body.data._id;

      const deactRes = await request(app)
        .post(`/api/v1/payroll/employees/${empId}/deactivate`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          inactiveDate: '2026-05-01', // Before joining date!
        });

      expect(deactRes.status).toBe(400);
      expect(deactRes.body.message).toContain('Inactive date cannot be earlier than employee joining date');
    });

    it('deactivates and reactivates an employee successfully', async () => {
      const empRes = await request(app)
        .post('/api/v1/payroll/employees')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Kishore Bhai',
          mobileNumber: '9876543214',
          joiningDate: '2026-01-01',
          role: EmployeeRole.KARIGAR,
          salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
        });

      const empId = empRes.body.data._id;

      // Deactivate on 2026-06-01
      const deactRes = await request(app)
        .post(`/api/v1/payroll/employees/${empId}/deactivate`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ inactiveDate: '2026-06-01' });

      expect(deactRes.status).toBe(200);
      expect(deactRes.body.data.employmentStatus).toBe('INACTIVE');

      // Reactivate
      const reactRes = await request(app)
        .post(`/api/v1/payroll/employees/${empId}/reactivate`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({});

      expect(reactRes.status).toBe(200);
      expect(reactRes.body.data.employmentStatus).toBe('ACTIVE');
      expect(reactRes.body.data.inactiveDate).toBeUndefined();
    });
  });

  describe('2. Daily Attendance & Eligibility Rules', () => {
    it('returns only eligible employees for a given date', async () => {
      // Emp 1: joined 2026-01-01, ACTIVE
      await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-001',
        name: 'Active Old',
        mobileNumber: '9999900001',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // Emp 2: joined 2026-06-01 (future date)
      await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-002',
        name: 'Future Joiner',
        mobileNumber: '9999900002',
        joiningDate: new Date('2026-06-01'),
        role: EmployeeRole.KARIGAR,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // Emp 3: joined 2026-01-01, INACTIVE since 2026-03-15
      await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-003',
        name: 'Resigned Worker',
        mobileNumber: '9999900003',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.MASTER,
        employmentStatus: 'INACTIVE',
        inactiveDate: new Date('2026-03-15'),
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 500 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // Query eligibility for 2026-02-01 (historical before Resigned Worker inactive date):
      // Emp 1 and Emp 3 should be eligible; Emp 2 not yet joined
      const resFeb = await request(app)
        .get('/api/v1/payroll/attendance/eligible?date=2026-02-01')
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(resFeb.status).toBe(200);
      const febIds = resFeb.body.data.map((e: any) => e.employeeId);
      expect(febIds).toContain('EMP-001');
      expect(febIds).toContain('EMP-003');
      expect(febIds).not.toContain('EMP-002');

      // Query eligibility for 2026-04-01 (after Resigned Worker became inactive):
      // Only Emp 1 is eligible; Emp 3 is inactive, Emp 2 has not joined yet
      const resApr = await request(app)
        .get('/api/v1/payroll/attendance/eligible?date=2026-04-01')
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(resApr.status).toBe(200);
      const aprIds = resApr.body.data.map((e: any) => e.employeeId);
      expect(aprIds).toContain('EMP-001');
      expect(aprIds).not.toContain('EMP-003');
      expect(aprIds).not.toContain('EMP-002');
    });

    it('saves attendance sheet with Karigar machine count formula and Upad', async () => {
      const karigar = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-010',
        name: 'Loom Master Karigar',
        mobileNumber: '9999911111',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      const master = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-011',
        name: 'Fixed Salary Master',
        mobileNumber: '9999922222',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.MASTER,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 500 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // Mark Karigar operated 8 machines, Upad 200; Master Day Half (DH), Upad 0
      const saveRes = await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-02-10',
          shift: PayrollShift.DAY,
          notes: 'Smooth day shift production',
          entries: [
            {
              employeeId: karigar._id.toString(),
              status: AttendanceStatus.D,
              machineCount: 8,
              upadAmount: 200,
              notes: 'Handled 8 looms',
            },
            {
              employeeId: master._id.toString(),
              status: AttendanceStatus.DH,
              upadAmount: 0,
            },
          ],
        });

      expect(saveRes.status).toBe(200);
      expect(saveRes.body.data.presentCount).toBe(1);
      expect(saveRes.body.data.halfDayCount).toBe(1);
      expect(saveRes.body.data.totalUpad).toBe(200);

      const karigarEntry = saveRes.body.data.entries.find((e: any) => e.employeeId === karigar._id.toString());
      expect(karigarEntry.calculatedGrossSalary).toBe(800); // 8 machines * 100

      const masterEntry = saveRes.body.data.entries.find((e: any) => e.employeeId === master._id.toString());
      expect(masterEntry.calculatedGrossSalary).toBe(250); // 500 * 0.5 (Half Day)

      // Verify AdvanceLedger entry was automatically & idempotently created
      const advances = await AdvanceLedger.find({
        factoryId: factoryAId,
        employeeId: karigar._id,
      });
      expect(advances.length).toBe(1);
      expect(advances[0].amount).toBe(200);
      expect(advances[0].isAllocated).toBe(false);
    });

    it('allows manual Gross Earned override in daily attendance sheet and persists custom amount', async () => {
      const emp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-020',
        name: 'Custom Gross Worker',
        mobileNumber: '9999933333',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // Normally 8 looms * 100 = 800, but user manually overrides Gross Earned to 950.50
      const saveRes = await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-02-12',
          shift: PayrollShift.DAY,
          entries: [
            {
              employeeId: emp._id.toString(),
              status: AttendanceStatus.D,
              machineCount: 8,
              grossEarned: 950.5,
              isGrossOverridden: true,
              notes: 'Manual overtime bonus included in daily gross',
            },
          ],
        });

      expect(saveRes.status).toBe(200);
      const entry = saveRes.body.data.entries.find((e: any) => e.employeeId === emp._id.toString());
      expect(entry.calculatedGrossSalary).toBe(950.5);
      expect(entry.isGrossOverridden).toBe(true);

      // Verify retrieval returns the persisted custom gross
      const getRes = await request(app)
        .get('/api/v1/payroll/attendance/sheet?date=2026-02-12&shift=DAY')
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(getRes.status).toBe(200);
      const retrievedEntry = getRes.body.data.entries.find((e: any) => e.employeeId === emp._id.toString());
      expect(retrievedEntry.calculatedGrossSalary).toBe(950.5);
      expect(retrievedEntry.isGrossOverridden).toBe(true);
    });
  });

  describe('3. Salary Calculation & Advance Allocation Engine', () => {
    it('calculates monthly salary report deducting only allocated advances', async () => {
      const karigar = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-100',
        name: 'Kishore Karigar',
        mobileNumber: '9999933333',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // 1. Day 1: 8 machines (₹800 gross, ₹200 Upad)
      await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-03-01',
          shift: PayrollShift.DAY,
          entries: [
            {
              employeeId: karigar._id.toString(),
              status: AttendanceStatus.D,
              machineCount: 8,
              upadAmount: 200,
            },
          ],
        });

      // 2. Day 2: 6 machines (₹600 gross, ₹150 Upad)
      await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-03-02',
          shift: PayrollShift.DAY,
          entries: [
            {
              employeeId: karigar._id.toString(),
              status: AttendanceStatus.D,
              machineCount: 6,
              upadAmount: 150,
            },
          ],
        });

      // Total gross = 800 + 600 = ₹1,400. Total advances = 200 + 150 = ₹350.
      // Before allocation: Advance deduction must be 0! Net payable = ₹1,400.
      const salaryResUnallocated = await request(app)
        .get('/api/v1/payroll/salary/report?period=2026-03')
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(salaryResUnallocated.status).toBe(200);
      const empUnallocated = salaryResUnallocated.body.data.employees[0];
      expect(empUnallocated.salary.grossSalary).toBe(1400);
      expect(empUnallocated.salary.upadPaidInPeriod).toBe(350);
      expect(empUnallocated.salary.advanceDeduction).toBe(0); // Not allocated yet!
      expect(empUnallocated.salary.netPayable).toBe(1400);

      // Now, allocate ONLY the first advance of ₹200 to '2026-03'
      const advanceList = await AdvanceLedger.find({ factoryId: factoryAId, employeeId: karigar._id });
      expect(advanceList.length).toBe(2);

      const firstAdvanceId = advanceList[0]._id.toString();
      const allocRes = await request(app)
        .post('/api/v1/payroll/advances/allocate')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          advanceIds: [firstAdvanceId],
          period: '2026-03',
        });

      expect(allocRes.status).toBe(200);
      expect(allocRes.body.data.modifiedCount).toBe(1);

      // Verify updated salary report: advance deduction is ₹200, net payable = 1400 - 200 = ₹1,200
      const salaryResAllocated = await request(app)
        .get('/api/v1/payroll/salary/report?period=2026-03')
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(salaryResAllocated.status).toBe(200);
      const empAllocated = salaryResAllocated.body.data.employees[0];
      expect(empAllocated.salary.grossSalary).toBe(1400);
      expect(empAllocated.salary.advanceDeduction).toBe(200);
      expect(empAllocated.salary.netPayable).toBe(1200);
    });
    it('generates individual attendance report with date-wise entries', async () => {
      const emp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-200',
        name: 'Report Test Worker',
        mobileNumber: '9999955555',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.MASTER,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 500 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // Day 1: D (Day present)
      await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-04-01',
          shift: PayrollShift.DAY,
          entries: [{ employeeId: emp._id.toString(), status: AttendanceStatus.D }],
        });

      // Day 2: NH (Night half-day)
      await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-04-02',
          shift: PayrollShift.NIGHT,
          entries: [{ employeeId: emp._id.toString(), status: AttendanceStatus.NH }],
        });

      // Day 3: A (Absent)
      await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-04-03',
          shift: PayrollShift.DAY,
          entries: [{ employeeId: emp._id.toString(), status: AttendanceStatus.A }],
        });

      const res = await request(app)
        .get(`/api/v1/payroll/attendance/reports/individual?employeeId=${emp._id}&startDate=2026-04-01&endDate=2026-04-05`)
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.summary.dayPresent).toBe(1);
      expect(res.body.data.summary.nightHalf).toBe(1);
      expect(res.body.data.summary.absent).toBe(1);
      expect(res.body.data.summary.totalPresentDays).toBe(1.5);
      expect(res.body.data.summary.totalGrossSalary).toBe(750); // 500 + 250 + 0
      expect(res.body.data.dateRecords.length).toBe(3);
    });

    it('queries attendance history with filtering', async () => {
      const emp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-300',
        name: 'History Worker',
        mobileNumber: '9999966666',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.BEAM_GETTER,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 400 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-05-01',
          shift: PayrollShift.DAY,
          entries: [{ employeeId: emp._id.toString(), status: AttendanceStatus.D }],
        });

      const res = await request(app)
        .get(`/api/v1/payroll/attendance/history?employeeId=${emp._id}`)
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].employeeName).toBe('History Worker');
      expect(res.body.data[0].status).toBe(AttendanceStatus.D);
    });
  });

  describe('4. Payroll Settings & Standalone Advances', () => {
    it('updates and retrieves factory payroll settings', async () => {
      const updateRes = await request(app)
        .put('/api/v1/payroll/settings')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          defaultKarigarRatePerMachine: 120,
          defaultMasterDailyRate: 650,
          currencySymbol: '₹',
          currencyCode: 'INR',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.defaultKarigarRatePerMachine).toBe(120);
      expect(updateRes.body.data.defaultMasterDailyRate).toBe(650);

      const getRes = await request(app)
        .get('/api/v1/payroll/settings')
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.defaultKarigarRatePerMachine).toBe(120);
    });

    it('creates standalone advance and supports unallocation', async () => {
      const emp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-400',
        name: 'Advance Worker',
        mobileNumber: '9999977777',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      const advRes = await request(app)
        .post('/api/v1/payroll/advances')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: emp._id.toString(),
          amount: 500,
          advanceDate: '2026-06-15',
          notes: 'Emergency festival advance',
        });

      expect(advRes.status).toBe(201);
      const advId = advRes.body.data._id;

      // Allocate
      await request(app)
        .post('/api/v1/payroll/advances/allocate')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          advanceIds: [advId],
          period: '2026-06',
        });

      const listAllocated = await request(app)
        .get(`/api/v1/payroll/advances?employeeId=${emp._id}&isAllocated=true`)
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(listAllocated.body.data.length).toBe(1);
      expect(listAllocated.body.data[0].allocatedSalaryPeriod).toBe('2026-06');

      // Unallocate
      const unallocRes = await request(app)
        .post(`/api/v1/payroll/advances/${advId}/unallocate`)
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(unallocRes.status).toBe(200);

      const listUnallocated = await request(app)
        .get(`/api/v1/payroll/advances?employeeId=${emp._id}&isAllocated=false`)
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(listUnallocated.body.data.length).toBe(1);
    });
  });

  describe('5. Multi-Tenant Factory Isolation', () => {
    it('strictly prevents Factory B admin from seeing or accessing Factory A employees', async () => {
      // Create employee in Factory A
      const empA = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-A01',
        name: 'Factory A Employee',
        mobileNumber: '9999944444',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.MASTER,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 500 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // Factory B tries to get employee by ID
      const resGet = await request(app)
        .get(`/api/v1/payroll/employees/${empA._id}`)
        .set('Authorization', `Bearer ${adminBToken}`);

      expect(resGet.status).toBe(404);

      // Factory B lists employees -> should be empty
      const resList = await request(app)
        .get('/api/v1/payroll/employees')
        .set('Authorization', `Bearer ${adminBToken}`);

      expect(resList.status).toBe(200);
      expect(resList.body.data.length).toBe(0);
    });
  });

  describe('6. Gross Earned Manual Override & Salary Calculations', () => {
    it('allows authorized admin to manually override gross earned and updates net payable consistently', async () => {
      // 1. Create employee
      const emp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-G01',
        name: 'Gopal Karigar',
        mobileNumber: '9123456789',
        joiningDate: new Date('2026-06-01'),
        role: EmployeeRole.MASTER,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 600 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // 2. Mark 1 full day attendance -> default calculated gross = 600
      await AttendanceSheet.create({
        factoryId: factoryAId,
        attendanceDate: new Date('2026-06-05'),
        attendanceDateString: '2026-06-05',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: emp._id,
            employeeIdSnapshot: 'EMP-G01',
            employeeNameSnapshot: 'Gopal Karigar',
            roleSnapshot: EmployeeRole.MASTER,
            status: AttendanceStatus.D,
            calculatedGrossSalary: 600,
            upadAmount: 0,
          },
        ],
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // 3. Create advance of 50 allocated to 2026-06
      await AdvanceLedger.create({
        factoryId: factoryAId,
        employeeId: emp._id,
        advanceDate: new Date('2026-06-06'),
        amount: 50,
        source: 'STANDALONE',
        isAllocated: true,
        allocatedSalaryPeriod: '2026-06',
        createdBy: adminAUser._id,
      });

      // 4. Check initial salary report before override
      const initialReport = await request(app)
        .get('/api/v1/payroll/salary/report?period=2026-06')
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(initialReport.status).toBe(200);
      const initialEmpSalary = initialReport.body.data.employees.find((e: any) => e.employeeId === emp._id.toString());
      expect(initialEmpSalary.salary.calculatedGrossSalary).toBe(600);
      expect(initialEmpSalary.salary.grossSalary).toBe(600);
      expect(initialEmpSalary.salary.isGrossOverridden).toBe(false);
      expect(initialEmpSalary.salary.advanceDeduction).toBe(50);
      expect(initialEmpSalary.salary.netPayable).toBe(550);

      // 5. Override Gross Earned to 700
      const overrideRes = await request(app)
        .put('/api/v1/payroll/salary/override')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: emp._id.toString(),
          period: '2026-06',
          grossEarned: 700,
          notes: 'Special performance bonus included',
        });

      expect(overrideRes.status).toBe(200);
      expect(overrideRes.body.success).toBe(true);
      expect(overrideRes.body.data.grossEarnedOverride).toBe(700);
      expect(overrideRes.body.data.grossEarnedOverrideEnabled).toBe(true);

      // 6. Fetch report again -> should preserve override and calculate Net Payable = 700 - 50 = 650
      const updatedReport = await request(app)
        .get('/api/v1/payroll/salary/report?period=2026-06')
        .set('Authorization', `Bearer ${adminAToken}`);

      const updatedEmpSalary = updatedReport.body.data.employees.find((e: any) => e.employeeId === emp._id.toString());
      expect(updatedEmpSalary.salary.calculatedGrossSalary).toBe(600);
      expect(updatedEmpSalary.salary.grossSalary).toBe(700);
      expect(updatedEmpSalary.salary.isGrossOverridden).toBe(true);
      expect(updatedEmpSalary.salary.grossEarnedOverride).toBe(700);
      expect(updatedEmpSalary.salary.advanceDeduction).toBe(50);
      expect(updatedEmpSalary.salary.netPayable).toBe(650);

      // 7. Reject invalid / negative override
      const invalidRes = await request(app)
        .put('/api/v1/payroll/salary/override')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: emp._id.toString(),
          period: '2026-06',
          grossEarned: -100,
        });

      expect(invalidRes.status).toBe(400);

      // 8. Reset override -> restores auto-calculated 600
      const resetRes = await request(app)
        .post('/api/v1/payroll/salary/override/reset')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: emp._id.toString(),
          period: '2026-06',
        });

      expect(resetRes.status).toBe(200);

      const resetReport = await request(app)
        .get('/api/v1/payroll/salary/report?period=2026-06')
        .set('Authorization', `Bearer ${adminAToken}`);

      const resetEmpSalary = resetReport.body.data.employees.find((e: any) => e.employeeId === emp._id.toString());
      expect(resetEmpSalary.salary.calculatedGrossSalary).toBe(600);
      expect(resetEmpSalary.salary.grossSalary).toBe(600);
      expect(resetEmpSalary.salary.isGrossOverridden).toBe(false);
      expect(resetEmpSalary.salary.netPayable).toBe(550);
    });
  });

  describe('7. Employee Photo Upload & Cloudinary Integration', () => {
    it('successfully uploads valid JPEG image to Cloudinary with secure_url and public_id', async () => {
      // Valid JPEG header: FF D8 FF E0
      const validJpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);

      const res = await request(app)
        .post('/api/v1/payroll/employees/upload-photo')
        .set('Authorization', `Bearer ${adminAToken}`)
        .attach('photo', validJpegBuffer, 'profile.jpg');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.photoUrl).toMatch(/^https:\/\/res\.cloudinary\.com\//);
      expect(res.body.data.photoPublicId).toMatch(/sbkt-textile\/employees\//);
    });

    it('rejects spoofed image file with fake extension and invalid magic bytes', async () => {
      // Fake JPEG containing plain text
      const fakeBuffer = Buffer.from('Plain text fake image content pretending to be JPEG');

      const res = await request(app)
        .post('/api/v1/payroll/employees/upload-photo')
        .set('Authorization', `Bearer ${adminAToken}`)
        .attach('photo', fakeBuffer, 'malicious.jpg');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('successfully uploads photo directly to an existing employee and updates MongoDB', async () => {
      const validJpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);

      // Create test employee
      const emp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-PHOTO-01',
        name: 'Photo Test Worker',
        mobileNumber: '9876543210',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 500 },
        employmentStatus: EmploymentStatus.ACTIVE,
        isActive: true,
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      const res = await request(app)
        .post(`/api/v1/payroll/employees/${emp._id}/photo`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .attach('photo', validJpegBuffer, 'worker.jpg');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.url).toMatch(/^https:\/\/res\.cloudinary\.com\//);
      expect(res.body.data.photoPublicId).toBeDefined();

      // Verify MongoDB was updated
      const updatedEmp = await Employee.findById(emp._id);
      expect(updatedEmp?.photo).toBe(res.body.data.url);
      expect(updatedEmp?.photoUrl).toBe(res.body.data.url);
      expect(updatedEmp?.photoPublicId).toBe(res.body.data.photoPublicId);
    });

    it('rejects photo upload if employee belongs to another factory', async () => {
      const validJpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]);

      // Employee belonging to factory B
      const empB = await Employee.create({
        factoryId: factoryBId,
        employeeId: 'EMP-B-PHOTO',
        name: 'Factory B Worker',
        mobileNumber: '9876543211',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 500 },
        employmentStatus: EmploymentStatus.ACTIVE,
        isActive: true,
        createdBy: factoryBId,
        updatedBy: factoryBId,
      });

      // Admin A attempts to upload photo for Employee in Factory B
      const res = await request(app)
        .post(`/api/v1/payroll/employees/${empB._id}/photo`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .attach('photo', validJpegBuffer, 'worker.jpg');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('unrelated employee edits preserve existing photo and photoPublicId', async () => {
      const emp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-PHOTO-02',
        name: 'Preserve Photo Worker',
        mobileNumber: '9876543212',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        photo: 'https://res.cloudinary.com/sbkt-test/image/upload/v1/sbkt-textile/employees/emp_test.jpg',
        photoUrl: 'https://res.cloudinary.com/sbkt-test/image/upload/v1/sbkt-textile/employees/emp_test.jpg',
        photoPublicId: 'sbkt-textile/employees/emp_test',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 500 },
        employmentStatus: EmploymentStatus.ACTIVE,
        isActive: true,
        createdBy: factoryAId,
        updatedBy: factoryAId,
      });

      // Update mobile number only
      const res = await request(app)
        .put(`/api/v1/payroll/employees/${emp._id}`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          mobileNumber: '9876543299',
        });

      expect(res.status).toBe(200);
      const updated = await Employee.findById(emp._id);
      expect(updated?.mobileNumber).toBe('9876543299');
      expect(updated?.photo).toBe('https://res.cloudinary.com/sbkt-test/image/upload/v1/sbkt-textile/employees/emp_test.jpg');
      expect(updated?.photoPublicId).toBe('sbkt-textile/employees/emp_test');
    });
  });

  describe('8. Attendance History Employee Resolution & Fallbacks', () => {
    it('resolves live employee name, code, role, and handles deleted employee with fallback', async () => {
      // 1. Create active employee
      const emp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-H01',
        name: 'Harish Mehta',
        mobileNumber: '9888877777',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.KARIGAR,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.KARIGAR_MACHINE_BASED, perMachineRate: 100 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      const fakeEmpId = new mongoose.Types.ObjectId();

      // 2. Attendance sheet with both active employee and non-existent employee
      await AttendanceSheet.create({
        factoryId: factoryAId,
        attendanceDate: new Date('2026-07-01'),
        attendanceDateString: '2026-07-01',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: emp._id,
            employeeIdSnapshot: 'EMP-H01',
            employeeNameSnapshot: 'Harish Mehta Snapshot',
            roleSnapshot: EmployeeRole.KARIGAR,
            status: AttendanceStatus.D,
            machineCount: 8,
            calculatedGrossSalary: 800,
            upadAmount: 100,
          },
          {
            employeeId: fakeEmpId,
            employeeIdSnapshot: 'EMP-OLD',
            employeeNameSnapshot: '', // empty snapshot
            roleSnapshot: EmployeeRole.OTHER,
            status: AttendanceStatus.D,
            calculatedGrossSalary: 400,
            upadAmount: 0,
          },
        ],
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      const res = await request(app)
        .get('/api/v1/payroll/attendance/history?startDate=2026-07-01&endDate=2026-07-01')
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(2);

      const resolvedLive = res.body.data.find((r: any) => r.employeeId === emp._id.toString());
      expect(resolvedLive).toBeDefined();
      expect(resolvedLive.name).toBe('Harish Mehta');
      expect(resolvedLive.employeeCode).toBe('EMP-H01');
      expect(resolvedLive.calculatedGross).toBe(800);
      expect(resolvedLive.upad).toBe(100);

      const fallbackMissing = res.body.data.find((r: any) => r.employeeId === fakeEmpId.toString());
      expect(fallbackMissing).toBeDefined();
      expect(fallbackMissing.name).toBe('Employee unavailable');
    });
  });

  describe('9. Salary Payment Recording, Partial Payments & Reconciliation', () => {
    let testEmp: any;
    const testPeriod = '2026-08';

    beforeEach(async () => {
      await SalaryPayment.deleteMany({});

      testEmp = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-PAY01',
        name: 'Kishore Kumar',
        mobileNumber: '9998887777',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.OTHER,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 1000 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      // Attendance sheet giving ₹1000 gross
      await AttendanceSheet.create({
        factoryId: factoryAId,
        attendanceDate: new Date('2026-08-05'),
        attendanceDateString: '2026-08-05',
        shift: PayrollShift.DAY,
        entries: [
          {
            employeeId: testEmp._id,
            employeeIdSnapshot: 'EMP-PAY01',
            employeeNameSnapshot: 'Kishore Kumar',
            roleSnapshot: EmployeeRole.OTHER,
            status: AttendanceStatus.D,
            calculatedGrossSalary: 1000,
            upadAmount: 0,
          },
        ],
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });
    });

    it('defaults paymentStatus to UNPAID with 0 paid and full remaining balance', async () => {
      const res = await request(app)
        .get(`/api/v1/payroll/salary/report?period=${testPeriod}`)
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const row = res.body.data.employees.find((i: any) => i.employeeId === testEmp._id.toString());
      expect(row).toBeDefined();
      expect(row.salary.paymentStatus).toBe('UNPAID');
      expect(row.salary.totalPaid).toBe(0);
      expect(row.salary.remainingBalance).toBe(1000);
      expect(row.salary.payments.length).toBe(0);
    });

    it('records partial payment and updates status to PARTIALLY PAID', async () => {
      const payRes = await request(app)
        .post('/api/v1/payroll/salary/payments')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: testEmp._id.toString(),
          period: testPeriod,
          paymentDate: '2026-08-10',
          paymentMethod: 'CASH',
          amount: 400,
          notes: 'First installment',
        });

      expect(payRes.status).toBe(201);
      expect(payRes.body.success).toBe(true);
      expect(payRes.body.data.totalPaid).toBe(400);
      expect(payRes.body.data.remainingBalance).toBe(600);
      expect(payRes.body.data.paymentStatus).toBe('PARTIALLY PAID');

      // Verify report persistence
      const reportRes = await request(app)
        .get(`/api/v1/payroll/salary/report?period=${testPeriod}`)
        .set('Authorization', `Bearer ${adminAToken}`);

      const row = reportRes.body.data.employees.find((i: any) => i.employeeId === testEmp._id.toString());
      expect(row.salary.paymentStatus).toBe('PARTIALLY PAID');
      expect(row.salary.totalPaid).toBe(400);
      expect(row.salary.remainingBalance).toBe(600);
      expect(row.salary.payments.length).toBe(1);
      expect(row.salary.payments[0].amount).toBe(400);
    });

    it('records full payment completing status to PAID', async () => {
      // First partial payment ₹400
      await request(app)
        .post('/api/v1/payroll/salary/payments')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: testEmp._id.toString(),
          period: testPeriod,
          paymentDate: '2026-08-10',
          paymentMethod: 'UPI',
          amount: 400,
          transactionReference: 'UPI123456789',
        });

      // Second payment ₹600 to clear the balance
      const payRes = await request(app)
        .post('/api/v1/payroll/salary/payments')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: testEmp._id.toString(),
          period: testPeriod,
          paymentDate: '2026-08-15',
          paymentMethod: 'BANK_TRANSFER',
          amount: 600,
          transactionReference: 'NEFT987654321',
        });

      expect(payRes.status).toBe(201);
      expect(payRes.body.data.totalPaid).toBe(1000);
      expect(payRes.body.data.remainingBalance).toBe(0);
      expect(payRes.body.data.paymentStatus).toBe('PAID');

      // Check report reflection
      const reportRes = await request(app)
        .get(`/api/v1/payroll/salary/report?period=${testPeriod}`)
        .set('Authorization', `Bearer ${adminAToken}`);

      const row = reportRes.body.data.employees.find((i: any) => i.employeeId === testEmp._id.toString());
      expect(row.salary.paymentStatus).toBe('PAID');
      expect(row.salary.totalPaid).toBe(1000);
      expect(row.salary.remainingBalance).toBe(0);
      expect(row.salary.payments.length).toBe(2);
    });

    it('blocks overpayment exceeding outstanding remaining balance', async () => {
      const overpayRes = await request(app)
        .post('/api/v1/payroll/salary/payments')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: testEmp._id.toString(),
          period: testPeriod,
          paymentDate: '2026-08-10',
          paymentMethod: 'CASH',
          amount: 1500, // exceeds 1000
        });

      expect(overpayRes.status).toBe(400);
      expect(overpayRes.body.success).toBe(false);
      expect(overpayRes.body.message).toContain('exceeds remaining payable balance');
    });

    it('rejects zero or negative payment amounts', async () => {
      const zeroRes = await request(app)
        .post('/api/v1/payroll/salary/payments')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: testEmp._id.toString(),
          period: testPeriod,
          paymentDate: '2026-08-10',
          paymentMethod: 'CASH',
          amount: 0,
        });

      expect(zeroRes.status).toBe(400);

      const negRes = await request(app)
        .post('/api/v1/payroll/salary/payments')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: testEmp._id.toString(),
          period: testPeriod,
          paymentDate: '2026-08-10',
          paymentMethod: 'CASH',
          amount: -500,
        });

      expect(negRes.status).toBe(400);
    });

    it('allows deleting/reversing a payment and restores remaining balance', async () => {
      const payRes = await request(app)
        .post('/api/v1/payroll/salary/payments')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          employeeId: testEmp._id.toString(),
          period: testPeriod,
          paymentDate: '2026-08-10',
          paymentMethod: 'CASH',
          amount: 1000,
        });

      const paymentId = payRes.body.data.payment._id;

      // Delete/reverse payment
      const delRes = await request(app)
        .delete(`/api/v1/payroll/salary/payments/${paymentId}`)
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);

      // Verify report reverts to UNPAID
      const reportRes = await request(app)
        .get(`/api/v1/payroll/salary/report?period=${testPeriod}`)
        .set('Authorization', `Bearer ${adminAToken}`);

      const row = reportRes.body.data.employees.find((i: any) => i.employeeId === testEmp._id.toString());
      expect(row.salary.paymentStatus).toBe('UNPAID');
      expect(row.salary.totalPaid).toBe(0);
      expect(row.salary.remainingBalance).toBe(1000);
    });

    it('enforces factory isolation: Admin B cannot record payment for Factory A employee', async () => {
      const crossRes = await request(app)
        .post('/api/v1/payroll/salary/payments')
        .set('Authorization', `Bearer ${adminBToken}`)
        .send({
          employeeId: testEmp._id.toString(),
          period: testPeriod,
          paymentDate: '2026-08-10',
          paymentMethod: 'CASH',
          amount: 500,
        });

      expect(crossRes.status).toBe(404);
      expect(crossRes.body.message).toContain('Employee not found');
    });
  });

  describe('10. Non-Destructive Attendance Merging & Shift Agility', () => {
    let emp1: any;
    let emp2: any;

    beforeEach(async () => {
      emp1 = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-S01',
        name: 'Devendra Dave',
        mobileNumber: '9111122222',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.MASTER,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 700 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });

      emp2 = await Employee.create({
        factoryId: factoryAId,
        employeeId: 'EMP-S02',
        name: 'Manoj Joshi',
        mobileNumber: '9333344444',
        joiningDate: new Date('2026-01-01'),
        role: EmployeeRole.OTHER,
        employmentStatus: 'ACTIVE',
        salaryConfig: { salaryType: SalaryType.DAILY_FIXED, dailyRate: 600 },
        createdBy: adminAUser._id,
        updatedBy: adminAUser._id,
      });
    });

    it('allows an employee to work DAY shift on one date and NIGHT shift on another date without permanent shift assignment', async () => {
      // Day shift on 2026-09-01
      const dayRes = await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-09-01',
          shift: PayrollShift.DAY,
          entries: [
            {
              employeeId: emp1._id.toString(),
              status: AttendanceStatus.D,
              grossEarned: 700,
            },
          ],
        });

      expect(dayRes.status).toBe(200);

      // Night shift on 2026-09-02
      const nightRes = await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: '2026-09-02',
          shift: PayrollShift.NIGHT,
          entries: [
            {
              employeeId: emp1._id.toString(),
              status: AttendanceStatus.N,
              grossEarned: 700,
            },
          ],
        });

      expect(nightRes.status).toBe(200);

      // Verify employee record itself has NO permanent shift field
      const empRecord = await Employee.findById(emp1._id).lean();
      expect((empRecord as any).shift).toBeUndefined();
      expect((empRecord as any).assignedShift).toBeUndefined();

      // Verify attendance history retrieves both Day and Night entries correctly
      const historyRes = await request(app)
        .get(`/api/v1/payroll/attendance/history?employeeId=${emp1._id.toString()}&startDate=2026-09-01&endDate=2026-09-02`)
        .set('Authorization', `Bearer ${adminAToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.length).toBe(2);
      const dayEntry = historyRes.body.data.find((e: any) => e.date === '2026-09-01');
      const nightEntry = historyRes.body.data.find((e: any) => e.date === '2026-09-02');
      expect(dayEntry.shift).toBe(PayrollShift.DAY);
      expect(nightEntry.shift).toBe(PayrollShift.NIGHT);
    });

    it('performs non-destructive sheet merging: saving a filtered subset preserves previously marked staff and updates existing records', async () => {
      const sheetDate = '2026-09-10';
      const shift = PayrollShift.DAY;

      // 1. Save attendance for emp1 only (e.g. filtered to emp1)
      const save1 = await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: sheetDate,
          shift,
          entries: [
            {
              employeeId: emp1._id.toString(),
              status: AttendanceStatus.D,
              grossEarned: 700,
              upadAmount: 100,
            },
          ],
        });

      expect(save1.status).toBe(200);
      expect(save1.body.data.entries.length).toBe(1);

      // 2. Later, user selects only emp2 (emp1 is temporarily hidden by filter) and saves
      const save2 = await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: sheetDate,
          shift,
          entries: [
            {
              employeeId: emp2._id.toString(),
              status: AttendanceStatus.DH,
              grossEarned: 300,
            },
          ],
        });

      expect(save2.status).toBe(200);
      // Both emp1 and emp2 must be in the sheet now!
      expect(save2.body.data.entries.length).toBe(2);

      const savedEmp1 = save2.body.data.entries.find((e: any) => e.employeeId === emp1._id.toString());
      const savedEmp2 = save2.body.data.entries.find((e: any) => e.employeeId === emp2._id.toString());
      expect(savedEmp1).toBeDefined();
      expect(savedEmp1.status).toBe(AttendanceStatus.D);
      expect(savedEmp1.upadAmount).toBe(100);
      expect(savedEmp2).toBeDefined();
      expect(savedEmp2.status).toBe(AttendanceStatus.DH);

      // 3. User updates emp1 without modifying emp2
      const save3 = await request(app)
        .post('/api/v1/payroll/attendance/sheet')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          attendanceDate: sheetDate,
          shift,
          entries: [
            {
              employeeId: emp1._id.toString(),
              status: AttendanceStatus.A, // updated to Absent
              grossEarned: 0,
            },
          ],
        });

      expect(save3.status).toBe(200);
      expect(save3.body.data.entries.length).toBe(2); // no duplicates created

      const updatedEmp1 = save3.body.data.entries.find((e: any) => e.employeeId === emp1._id.toString());
      const untouchedEmp2 = save3.body.data.entries.find((e: any) => e.employeeId === emp2._id.toString());
      expect(updatedEmp1.status).toBe(AttendanceStatus.A);
      expect(untouchedEmp2.status).toBe(AttendanceStatus.DH);
    });
  });
});

