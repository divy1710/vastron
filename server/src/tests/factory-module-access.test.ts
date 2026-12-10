import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import { User, UserRole } from '../modules/user/user.model';
import { Factory } from '../modules/factory/factory.model';
import { ProductionSheet, ShiftType, ProductionSheetStatus } from '../modules/production/production.model';
import { signAccessToken } from '../utils/jwt';

const app = createApp();
const agent = request(app);

describe('Factory-Level Module Access Control & User Management Tests', () => {
  let superAdminToken: string;
  let factoryAdminAToken: string;
  let factoryAdminBToken: string;
  let operatorAToken: string;

  let factoryA: any;
  let factoryB: any;
  let superAdminUser: any;
  let factoryAdminA: any;
  let factoryAdminB: any;
  let operatorA: any;

  beforeEach(async () => {
    // 1. Create two independent factories
    factoryA = await Factory.create({
      name: 'Factory Alpha Textiles',
      code: 'ALPHA',
      address: 'Plot 1, Industrial Area',
      city: 'Surat',
      state: 'Gujarat',
      country: 'India',
      status: 'ACTIVE',
      isActive: true,
      moduleAccess: {
        production: true,
        machines: true,
        beams: true,
        yarn: true,
        fabric: true,
        payroll: true,
        analytics: true,
        reports: true,
      },
    });

    factoryB = await Factory.create({
      name: 'Factory Beta Textiles',
      code: 'BETA',
      address: 'Plot 2, Industrial Area',
      city: 'Ahmedabad',
      state: 'Gujarat',
      country: 'India',
      status: 'ACTIVE',
      isActive: true,
      moduleAccess: {
        production: true,
        machines: true,
        beams: true,
        yarn: true,
        fabric: true,
        payroll: true,
        analytics: true,
        reports: true,
      },
    });

    // 2. Create users
    const pwdHash = await bcrypt.hash('Secret123456!', 10);

    superAdminUser = await User.create({
      name: 'Super Admin',
      email: 'superadmin@platform.com',
      passwordHash: pwdHash,
      role: UserRole.SUPER_ADMIN,
      isActive: true,
    });

    factoryAdminA = await User.create({
      name: 'Alpha Admin',
      email: 'admin@alpha.com',
      passwordHash: pwdHash,
      role: UserRole.FACTORY_ADMIN,
      factoryId: factoryA._id,
      isActive: true,
    });

    factoryAdminB = await User.create({
      name: 'Beta Admin',
      email: 'admin@beta.com',
      passwordHash: pwdHash,
      role: UserRole.FACTORY_ADMIN,
      factoryId: factoryB._id,
      isActive: true,
    });

    operatorA = await User.create({
      name: 'Alpha Operator',
      email: 'operator@alpha.com',
      passwordHash: pwdHash,
      role: UserRole.OPERATOR,
      factoryId: factoryA._id,
      modulePermissions: {
        production: true,
        machines: true,
        beams: true,
        yarn: true,
        fabric: true,
        payroll: false,
        analytics: false,
        reports: false,
      },
      isActive: true,
    });

    // Generate auth tokens
    superAdminToken = signAccessToken(superAdminUser._id, superAdminUser.role);
    factoryAdminAToken = signAccessToken(factoryAdminA._id, factoryAdminA.role, factoryA._id);
    factoryAdminBToken = signAccessToken(factoryAdminB._id, factoryAdminB.role, factoryB._id);
    operatorAToken = signAccessToken(operatorA._id, operatorA.role, factoryA._id);
  });

  // ─── Test 1: Factory Module Access ──────────────────────────────────────────
  it('Test 1: Super Admin disables Payroll for Factory A; Production remains accessible while Payroll returns 403', async () => {
    // 1. Super Admin disables Payroll for Factory A
    const patchRes = await agent
      .patch(`/api/v1/factories/${factoryA._id}/modules`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ modules: { payroll: false } });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.modules.payroll).toBe(false);
    expect(patchRes.body.data.modules.production).toBe(true);

    // 2. Verify Production API is still accessible for Factory A admin
    const prodRes = await agent
      .get('/api/v1/production-sheets')
      .set('Authorization', `Bearer ${factoryAdminAToken}`);
    expect(prodRes.status).toBe(200);

    // 3. Verify Payroll API returns 403 for Factory A admin
    const payrollRes = await agent
      .get('/api/v1/payroll/employees')
      .set('Authorization', `Bearer ${factoryAdminAToken}`);
    expect(payrollRes.status).toBe(403);
    expect(payrollRes.body.message).toMatch(/payroll.*disabled/i);
  });

  // ─── Test 2: Independent Factories ──────────────────────────────────────────
  it('Test 2: Factory A has Payroll disabled; Factory B can continue using Payroll normally', async () => {
    // Disable Payroll on Factory A only
    await agent
      .patch(`/api/v1/factories/${factoryA._id}/modules`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ modules: { payroll: false } });

    // Factory A is rejected (403)
    const payrollResA = await agent
      .get('/api/v1/payroll/employees')
      .set('Authorization', `Bearer ${factoryAdminAToken}`);
    expect(payrollResA.status).toBe(403);

    // Factory B is allowed (200)
    const payrollResB = await agent
      .get('/api/v1/payroll/employees')
      .set('Authorization', `Bearer ${factoryAdminBToken}`);
    expect(payrollResB.status).toBe(200);
  });

  // ─── Test 3: Factory User Creation & Factory Scoping ─────────────────────────
  it('Test 3: Factory A Admin creates user; belongs to Factory A automatically and cannot be seen by Factory B Admin', async () => {
    // Factory A admin creates a manager
    const createRes = await agent
      .post('/api/v1/factory/users')
      .set('Authorization', `Bearer ${factoryAdminAToken}`)
      .send({
        name: 'Alpha Manager',
        email: 'manager@alpha.com',
        phone: '+91-9999988888',
        password: 'Password123!',
        role: UserRole.MANAGER,
        modulePermissions: {
          production: true,
          machines: true,
        },
      });

    expect(createRes.status).toBe(201);
    const createdUserId = createRes.body.data.user.id;
    expect(createRes.body.data.user.factoryId).toBe(factoryA._id.toString());
    expect(createRes.body.data.user.phone).toBe('+91-9999988888');

    // Factory A admin can see the new user
    const listResA = await agent
      .get('/api/v1/factory/users')
      .set('Authorization', `Bearer ${factoryAdminAToken}`);
    expect(listResA.status).toBe(200);
    const userIdsA = listResA.body.data.users.map((u: any) => u.id);
    expect(userIdsA).toContain(createdUserId);

    // Factory B admin CANNOT see or access Factory A user
    const listResB = await agent
      .get('/api/v1/factory/users')
      .set('Authorization', `Bearer ${factoryAdminBToken}`);
    expect(listResB.status).toBe(200);
    const userIdsB = listResB.body.data.users.map((u: any) => u.id);
    expect(userIdsB).not.toContain(createdUserId);

    const getResB = await agent
      .get(`/api/v1/factory/users/${createdUserId}`)
      .set('Authorization', `Bearer ${factoryAdminBToken}`);
    expect(getResB.status).toBe(404);
  });

  // ─── Test 4: Restricted User Module Permissions ──────────────────────────────
  it('Test 4: Restricted user with Production enabled and Analytics disabled cannot access Analytics', async () => {
    // operatorA has production: true, analytics: false
    const prodRes = await agent
      .get('/api/v1/production-sheets')
      .set('Authorization', `Bearer ${operatorAToken}`);
    expect(prodRes.status).toBe(200);

    const analyticsRes = await agent
      .get('/api/v1/analytics/production-summary')
      .set('Authorization', `Bearer ${operatorAToken}`);
    expect(analyticsRes.status).toBe(403);
    expect(analyticsRes.body.message).toMatch(/analytics/i);
  });

  // ─── Test 5: Disabled Factory Module Prevents User Grant ─────────────────────
  it('Test 5: Factory Admin attempts to enable Payroll for a user while Payroll is disabled at factory level; rejected', async () => {
    // 1. Disable Payroll at factory level
    await agent
      .patch(`/api/v1/factories/${factoryA._id}/modules`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ modules: { payroll: false } });

    // 2. Factory Admin attempts to create user with payroll enabled
    const createRes = await agent
      .post('/api/v1/factory/users')
      .set('Authorization', `Bearer ${factoryAdminAToken}`)
      .send({
        name: 'Sneaky User',
        email: 'sneaky@alpha.com',
        password: 'Password123!',
        role: UserRole.MANAGER,
        modulePermissions: {
          payroll: true,
        },
      });

    expect(createRes.status).toBe(400);
    expect(createRes.body.message).toMatch(/disabled for this factory/i);

    // 3. Factory Admin attempts to update existing user permissions with payroll enabled
    const updatePermRes = await agent
      .patch(`/api/v1/factory/users/${operatorA._id}/permissions`)
      .set('Authorization', `Bearer ${factoryAdminAToken}`)
      .send({
        payroll: true,
      });

    expect(updatePermRes.status).toBe(400);
    expect(updatePermRes.body.message).toMatch(/disabled for this factory/i);
  });

  // ─── Test 6: Role Escalation Prevention ──────────────────────────────────────
  it('Test 6: Factory Admin attempts to create or elevate a Super Admin; rejected', async () => {
    const res = await agent
      .post('/api/v1/factory/users')
      .set('Authorization', `Bearer ${factoryAdminAToken}`)
      .send({
        name: 'Rogue Admin',
        email: 'rogue@alpha.com',
        password: 'Password123!',
        role: UserRole.SUPER_ADMIN,
      });

    expect(res.status).toBe(400); // Zod enum rejects SUPER_ADMIN
  });

  // ─── Test 7: Module Reactivation & Data Safety ───────────────────────────────
  it('Test 7: Disable Production then re-enable it; historical production records remain intact and access restored', async () => {
    // 1. Create a production record in Factory A
    const sheet = await ProductionSheet.create({
      factoryId: factoryA._id,
      productionDate: new Date('2026-10-31T00:00:00.000Z'),
      shift: ShiftType.DAY,
      shiftStart: new Date('2026-10-31T08:00:00.000Z'),
      shiftEnd: new Date('2026-10-31T19:00:00.000Z'),
      shiftDurationHours: 11,
      status: ProductionSheetStatus.DRAFT,
      totalProductionMeters: 500,
      runningMachineCount: 1,
      stoppedMachineCount: 0,
      maintenanceMachineCount: 0,
      averageEfficiency: 85,
      entries: [],
      createdBy: factoryAdminA._id,
      updatedBy: factoryAdminA._id,
    });

    // 2. Super Admin disables Production for Factory A
    await agent
      .patch(`/api/v1/factories/${factoryA._id}/modules`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ modules: { production: false } });

    // 3. Verification: Factory A user cannot access Production API
    const blockedRes = await agent
      .get('/api/v1/production-sheets')
      .set('Authorization', `Bearer ${factoryAdminAToken}`);
    expect(blockedRes.status).toBe(403);

    // 4. Super Admin re-enables Production
    await agent
      .patch(`/api/v1/factories/${factoryA._id}/modules`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ modules: { production: true } });

    // 5. Verification: Access restored immediately and historical sheet is intact
    const restoredRes = await agent
      .get('/api/v1/production-sheets')
      .set('Authorization', `Bearer ${factoryAdminAToken}`);
    expect(restoredRes.status).toBe(200);
    expect(restoredRes.body.data.sheets.length).toBeGreaterThanOrEqual(1);

    const fetchedSheet = await ProductionSheet.findById(sheet._id);
    expect(fetchedSheet).not.toBeNull();
    expect(fetchedSheet?.totalProductionMeters).toBe(500);
  });

  // ─── Test 8: Existing Users Backward Compatibility & Migration ──────────────
  it('Test 8: Existing factory users log in and their authorized functionality continues working', async () => {
    // Login as Factory Admin
    const loginRes = await agent.post('/api/v1/auth/login').send({
      email: 'admin@alpha.com',
      password: 'Secret123456!',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.modules).toBeDefined();
    expect(loginRes.body.data.user.modules.production).toBe(true);
    expect(loginRes.body.data.user.modules.machines).toBe(true);

    // Call /api/auth/me/permissions
    const permRes = await agent
      .get('/api/v1/auth/me/permissions')
      .set('Authorization', `Bearer ${factoryAdminAToken}`);
    expect(permRes.status).toBe(200);
    expect(permRes.body.data.modules.production).toBe(true);
  });

  // ─── Test 9: Immediate Session Revocation on Deactivation ────────────────────
  it('Test 9: Deactivating a user immediately blocks subsequent requests using their existing session token', async () => {
    // 1. Verify operatorA has active session
    const check1 = await agent
      .get('/api/v1/production-sheets')
      .set('Authorization', `Bearer ${operatorAToken}`);
    expect(check1.status).toBe(200);

    // 2. Factory Admin deactivates operatorA
    const deactRes = await agent
      .patch(`/api/v1/factory/users/${operatorA._id}/status`)
      .set('Authorization', `Bearer ${factoryAdminAToken}`)
      .send({ isActive: false });
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.data.user.isActive).toBe(false);

    // 3. OperatorA immediately tries to call protected API with their existing token
    const check2 = await agent
      .get('/api/v1/production-sheets')
      .set('Authorization', `Bearer ${operatorAToken}`);
    expect(check2.status).toBe(401);
    expect(check2.body.message).toMatch(/account.*deactivated/i);
  });

  // ─── Test 10: Strict Cross-Factory Boundary Security ─────────────────────────
  it('Test 10: Factory A Admin attempts to edit Factory B user by changing ID; rejected without leaking Factory B data', async () => {
    // Factory A admin attempts to update factoryAdminB
    const editRes = await agent
      .patch(`/api/v1/factory/users/${factoryAdminB._id}`)
      .set('Authorization', `Bearer ${factoryAdminAToken}`)
      .send({
        name: 'Hacked Name',
      });

    expect(editRes.status).toBe(404);

    // Factory A admin attempts to change factoryAdminB permissions
    const permRes = await agent
      .patch(`/api/v1/factory/users/${factoryAdminB._id}/permissions`)
      .set('Authorization', `Bearer ${factoryAdminAToken}`)
      .send({
        payroll: false,
      });

    expect(permRes.status).toBe(404);

    // Verify factoryAdminB is untouched
    const freshB = await User.findById(factoryAdminB._id);
    expect(freshB?.name).toBe('Beta Admin');
  });
});
