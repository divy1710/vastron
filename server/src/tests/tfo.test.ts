import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import { User, UserRole } from '../modules/user/user.model';
import { Factory } from '../modules/factory/factory.model';
import { TFOParty } from '../modules/tfo/tfo-party.model';
import { TFODelivery } from '../modules/tfo/tfo-delivery.model';
import { TFOReceipt } from '../modules/tfo/tfo-receipt.model';
import { TFOEmptyRollTransaction } from '../modules/tfo/tfo-empty-roll.model';
import { TFOAuditLog } from '../modules/tfo/tfo-audit.model';
import { signAccessToken } from '../utils/jwt';

const app = createApp();
const agent = request(app);

describe('TFO Job Work Management Module Comprehensive Tests', () => {
  let factory: any;
  let factoryOther: any;
  let adminUser: any;
  let adminToken: string;
  let superAdminUser: any;
  let superAdminToken: string;
  let party: any;

  beforeEach(async () => {
    // 1. Create primary factory with TFO enabled
    factory = await Factory.create({
      name: 'Test Textile Mills',
      code: 'TTM01',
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
        tfo: true,
      },
    });

    factoryOther = await Factory.create({
      name: 'Other Mills',
      code: 'OTH01',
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
        tfo: true,
      },
    });

    const pwdHash = await bcrypt.hash('Secret123!', 10);

    adminUser = await User.create({
      name: 'Factory Admin',
      email: 'admin@ttm.com',
      passwordHash: pwdHash,
      role: UserRole.FACTORY_ADMIN,
      factoryId: factory._id,
      isActive: true,
      modulePermissions: { tfo: true },
    });

    superAdminUser = await User.create({
      name: 'Super Admin',
      email: 'superadmin@platform.com',
      passwordHash: pwdHash,
      role: UserRole.SUPER_ADMIN,
      isActive: true,
    });

    adminToken = signAccessToken(adminUser._id, adminUser.role, factory._id);
    superAdminToken = signAccessToken(superAdminUser._id, superAdminUser.role);

    // Create a default party
    party = await TFOParty.create({
      factoryId: factory._id,
      name: 'XYZ TFO Twisting Works',
      contactPerson: 'Ramesh Patel',
      phone: '9876543210',
      isActive: true,
    });
  });

  // ─── Scenario 1: Delivery of 5,000 KG -> 5,000 KG pending ───────────────────
  it('Scenario 1: Delivery of 5,000 KG records correctly with 5,000 KG pending', async () => {
    const res = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [
          {
            yarnQuality: 'Nylon',
            denier: 150,
            requiredTpm: 2500,
            weightKg: 5000,
          },
        ],
        emptyRollsGiven: 10000,
        remarks: 'Initial job work delivery',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.deliveryNumber).toMatch(/^TFO-DEL-/);
    expect(res.body.data.totalWeightKg).toBe(5000);
    expect(res.body.data.status).toBe('OPEN');

    // Check delivery details via API
    const detailRes = await agent
      .get(`/api/v1/tfo/deliveries/${res.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.pendingWeightKg).toBe(5000);

    // Verify empty rolls are NOT given as factory stock
    const rollTxn = await TFOEmptyRollTransaction.findOne({
      factoryId: factory._id,
      deliveryId: res.body.data._id,
      transactionType: 'GIVEN',
    });
    expect(rollTxn).toBeNull();
  });

  // ─── Scenario 2: Receive 500 KG -> 4,500 KG pending ─────────────────────────
  it('Scenario 2: Receive 500 KG finished yarn leaves 4,500 KG pending', async () => {
    // 1. Deliver 5,000 KG
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 5000 }],
      });

    const deliveryId = delRes.body.data._id;

    // 2. First Receipt of 500 KG
    const recRes = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId,
        partyId: party._id.toString(),
        receiptDate: '2026-11-03',
        items: [
          {
            yarnQuality: 'Nylon',
            denier: 150,
            requiredTpm: 2500,
            actualTpm: 2510,
            finishedRolls: 1000,
            weightKg: 500,
          },
        ],
      });

    expect(recRes.status).toBe(201);
    expect(recRes.body.data.receiptNumber).toMatch(/^TFO-REC-/);

    // 3. Verify delivery balance
    const updatedDel = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(updatedDel.body.data.receivedWeightKg).toBe(500);
    expect(updatedDel.body.data.pendingWeightKg).toBe(4500);
    expect(updatedDel.body.data.receivedRolls).toBe(1000);
    expect(updatedDel.body.data.status).toBe('PARTIALLY_RECEIVED');
  });

  // ─── Scenario 3: Receive 400 KG more -> 4,100 KG pending ───────────────────
  it('Scenario 3: Receive second batch of 400 KG leaves 4,100 KG pending', async () => {
    // 1. Deliver 5,000 KG
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 5000 }],
      });
    const deliveryId = delRes.body.data._id;

    // 2. First Receipt of 500 KG
    await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId,
        partyId: party._id.toString(),
        receiptDate: '2026-11-03',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 1000, weightKg: 500 }],
      });

    // 3. Second Receipt of 400 KG
    await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId,
        partyId: party._id.toString(),
        receiptDate: '2026-11-05',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 800, weightKg: 400 }],
      });

    // 4. Verify delivery status and pending
    const updatedDel = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(updatedDel.body.data.receivedWeightKg).toBe(900);
    expect(updatedDel.body.data.pendingWeightKg).toBe(4100);
    expect(updatedDel.body.data.receivedRolls).toBe(1800);
    expect(updatedDel.body.data.receipts.length).toBe(2);
  });

  // ─── Scenario 4: Direct Roll Return Workflow Based on Rolls Received ───────────────
  it('Scenario 4: Direct Roll Return Workflow - Receive 1,000 rolls, return 400, validate limits and adjustments', async () => {
    // 1. Deliver 5,000 KG raw yarn
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 5000 }],
      });

    // 2. Receipt of 1,000 rolls (1,200 KG finished yarn)
    await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId: delRes.body.data._id,
        partyId: party._id.toString(),
        receiptDate: '2026-11-03',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 1000, weightKg: 1200 }],
      });

    // Initial check: 1000 rolls received from party, 0 returned, 1000 pending return
    let balRes = await agent
      .get(`/api/v1/tfo/rolls/balance/${party._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(balRes.status).toBe(200);
    expect(balRes.body.data.totalRollsReceived).toBe(1000);
    expect(balRes.body.data.totalRollsReturned).toBe(0);
    expect(balRes.body.data.pendingRolls).toBe(1000);

    // 3. Return 400 empty rolls to TFO
    const returnRes = await agent
      .post('/api/v1/tfo/rolls/return')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        date: '2026-11-06',
        quantity: 400,
        remarks: 'Returned via Tempo MH-04-1234',
      });
    expect(returnRes.status).toBe(201);

    // Balance after return:
    // Pending Return = 1000 - 400 = 600
    balRes = await agent
      .get(`/api/v1/tfo/rolls/balance/${party._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(balRes.body.data.totalRollsReceived).toBe(1000);
    expect(balRes.body.data.totalRollsReturned).toBe(400);
    expect(balRes.body.data.pendingRolls).toBe(600);

    // 4. Validate cannot return more empty rolls than pending return (try to return 700 when only 600 pending)
    const overReturnRes = await agent
      .post('/api/v1/tfo/rolls/return')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        date: '2026-11-07',
        quantity: 700,
      });
    expect(overReturnRes.status).toBe(400);
    expect(overReturnRes.body.message).toMatch(/Only 600 empty rolls are currently pending return/i);

    // 5. Adjust damaged rolls (10 rolls damaged)
    const adjRes = await agent
      .post('/api/v1/tfo/rolls/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        date: '2026-11-07',
        rollType: 'EMPTY',
        quantity: 10,
        reason: 'Rolls cracked during transit',
      });
    expect(adjRes.status).toBe(201);

    // Final balance check: Pending Return = 600 - 10 = 590
    balRes = await agent
      .get(`/api/v1/tfo/rolls/balance/${party._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(balRes.body.data.pendingRolls).toBe(590);
    expect(balRes.body.data.totalAdjustments).toBe(10);

    // Dashboard check
    const dashRes = await agent
      .get('/api/v1/tfo/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.filledRollsReceived).toBe(1000);
    expect(dashRes.body.data.filledRollsRemaining).toBe(590);
    expect(dashRes.body.data.emptyRollsPendingReturn).toBe(590);
    expect(dashRes.body.data.totalRollsReturned).toBe(400);
  });

  // ─── Scenario 5: Two deliveries for same party maintain separate balances ───
  it('Scenario 5: Two deliveries for the same party maintain independent balances', async () => {
    // Delivery 1: 3,000 KG
    const del1 = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 3000 }],
        emptyRollsGiven: 6000,
      });

    // Delivery 2: 2,000 KG
    const del2 = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-02',
        items: [{ yarnQuality: 'Polyester', denier: 75, requiredTpm: 1800, weightKg: 2000 }],
        emptyRollsGiven: 4000,
      });

    // Receive 1,000 KG against Delivery 1 only
    await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId: del1.body.data._id,
        partyId: party._id.toString(),
        receiptDate: '2026-11-03',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 1000, weightKg: 1000 }],
      });

    const checkDel1 = await agent
      .get(`/api/v1/tfo/deliveries/${del1.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    const checkDel2 = await agent
      .get(`/api/v1/tfo/deliveries/${del2.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    // Delivery 1 pending is 2,000 KG
    expect(checkDel1.body.data.pendingWeightKg).toBe(2000);
    expect(checkDel1.body.data.status).toBe('PARTIALLY_RECEIVED');

    // Delivery 2 pending is still 2,000 KG untouched
    expect(checkDel2.body.data.pendingWeightKg).toBe(2000);
    expect(checkDel2.body.data.status).toBe('OPEN');
  });

  // ─── Scenario 6: Different yarn qualities/TPM maintain separate balances ────
  it('Scenario 6: Different yarn qualities and TPM maintain separate balances in stock summary', async () => {
    // Delivery with multiple items: Nylon 150D @ 2500 TPM (3,000 KG) and Polyester 75D @ 2000 TPM (2,000 KG)
    const del = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [
          { yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 3000 },
          { yarnQuality: 'Polyester', denier: 75, requiredTpm: 2000, weightKg: 2000 },
        ],
        emptyRollsGiven: 10000,
      });

    // Receipt for Nylon only (500 KG)
    await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId: del.body.data._id,
        partyId: party._id.toString(),
        receiptDate: '2026-11-03',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 500, weightKg: 500 }],
      });

    const balRes = await agent
      .get('/api/v1/tfo/balances')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(balRes.status).toBe(200);
    const nylon = balRes.body.data.qualityWise.find(
      (q: any) => q.yarnQuality === 'Nylon' && q.denier === 150,
    );
    const poly = balRes.body.data.qualityWise.find(
      (q: any) => q.yarnQuality === 'Polyester' && q.denier === 75,
    );

    expect(nylon.deliveredWeightKg).toBe(3000);
    expect(nylon.receivedWeightKg).toBe(500);
    expect(nylon.pendingWeightKg).toBe(2500);

    expect(poly.deliveredWeightKg).toBe(2000);
    expect(poly.receivedWeightKg).toBe(0);
    expect(poly.pendingWeightKg).toBe(2000);

    // Verify TPM-wise processed yarn received breakdown
    expect(balRes.body.data.tpmWiseReceived).toBeDefined();
    const tpm2500 = balRes.body.data.tpmWiseReceived.find((t: any) => t.tpm === 2500);
    expect(tpm2500).toBeDefined();
    expect(tpm2500.receivedWeightKg).toBe(500);
    expect(tpm2500.finishedRolls).toBe(500);
    expect(tpm2500.percentage).toBe(100);
  });

  // ─── Scenario 7: Receipt exceeding pending triggers warning/requires override
  it('Scenario 7: Receipt exceeding delivery pending triggers OVER_DELIVERY_WARNING and requires override', async () => {
    // Deliver 1,000 KG
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 1000 }],
        emptyRollsGiven: 2000,
      });
    const deliveryId = delRes.body.data._id;

    // Try to receive 1,200 KG without override
    const failRes = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId,
        partyId: party._id.toString(),
        receiptDate: '2026-11-03',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 2400, weightKg: 1200 }],
        overrideOverDelivery: false,
      });

    expect(failRes.status).toBe(400);
    expect(failRes.body.code).toBe('OVER_DELIVERY_WARNING');
    expect(failRes.body.details.pendingWeightKg).toBe(1000);
    expect(failRes.body.details.requestedReceivedKg).toBe(1200);

    // Now resubmit with overrideOverDelivery: true
    const okRes = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId,
        partyId: party._id.toString(),
        receiptDate: '2026-11-03',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 2400, weightKg: 1200 }],
        overrideOverDelivery: true,
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.overrideOverDelivery).toBe(true);

    const checkDel = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(checkDel.body.data.status).toBe('CLOSED');
  });

  // ─── Scenario 8: Idempotency test (duplicate receipt submission rejected/handled safely)
  it('Scenario 8: Submitting the same receipt with an idempotencyKey returns the existing receipt without duplicating', async () => {
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 2000 }],
        emptyRollsGiven: 4000,
      });
    const deliveryId = delRes.body.data._id;

    const receiptPayload = {
      deliveryId,
      partyId: party._id.toString(),
      receiptDate: '2026-11-03',
      items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 1000, weightKg: 500 }],
      idempotencyKey: 'idem-test-key-001',
    };

    // First attempt
    const res1 = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(receiptPayload);
    expect(res1.status).toBe(201);
    const receiptId1 = res1.body.data._id;

    // Second attempt with exact same idempotencyKey
    const res2 = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(receiptPayload);

    expect(res2.status).toBe(201);
    expect(res2.body.data._id).toBe(receiptId1);

    // Verify delivery receivedWeightKg was NOT doubled
    const checkDel = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(checkDel.body.data.receivedWeightKg).toBe(500);
  });

  // ─── Scenario 9: Transaction correction recalculates balances and retains audit trace
  it('Scenario 9: Deleting a receipt reverts balances and creates an audit trace', async () => {
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 2000 }],
        emptyRollsGiven: 4000,
      });
    const deliveryId = delRes.body.data._id;

    const recRes = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        deliveryId,
        partyId: party._id.toString(),
        receiptDate: '2026-11-03',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, finishedRolls: 1000, weightKg: 500 }],
      });
    const receiptId = recRes.body.data._id;

    // Delete receipt with reason
    const delRecRes = await agent
      .delete(`/api/v1/tfo/receipts/${receiptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Entry mistake: wrong vehicle and weight recorded' });

    expect(delRecRes.status).toBe(200);

    // Delivery must be restored to OPEN with 0 received weight
    const checkDel = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(checkDel.body.data.receivedWeightKg).toBe(0);
    expect(checkDel.body.data.status).toBe('OPEN');

    // Audit log should have recorded REVERSAL
    const auditLogs = await TFOAuditLog.find({
      factoryId: factory._id,
      entityType: 'RECEIPT',
      action: 'REVERSAL',
    });
    expect(auditLogs.length).toBeGreaterThan(0);
    expect(auditLogs[0].reason).toBe('Entry mistake: wrong vehicle and weight recorded');
  });

  // ─── Scenario 10: Module toggle test (disabling TFO for factory blocks API with 403)
  it('Scenario 10: Disabling TFO module for a factory returns 403 Forbidden', async () => {
    // Disable TFO module on factory
    await Factory.updateOne(
      { _id: factory._id },
      { $set: { 'moduleAccess.tfo': false } },
    );

    const res = await agent
      .get('/api/v1/tfo/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/disabled for your factory/i);
  });

  // ─── Scenario 11: Existing modules continue operating normally ──────────────
  it('Scenario 11: Other modules (yarn, health) continue operating normally', async () => {
    // Health check
    const healthRes = await agent.get('/api/v1/health');
    expect(healthRes.status).toBe(200);

    // Yarn list
    const yarnRes = await agent
      .get('/api/v1/yarn')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(yarnRes.status).toBe(200);
  });

  // ─── Scenario 12: Edit delivery after creation ───────────────────────────────
  it('Scenario 12: Editing delivery updates weight, items, empty rolls, and recalculates pending balance', async () => {
    // 1. Create delivery with 3,000 KG and 6,000 empty rolls
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 3000 }],
        emptyRollsGiven: 6000,
        vehicleNumber: 'GJ-05-AB-1234',
        challanNumber: 'CH-100',
      });

    const deliveryId = delRes.body.data._id;

    // 2. Edit delivery: update weight to 4,000 KG, empty rolls to 8,000, vehicle to 'GJ-05-CD-5678'
    const editRes = await agent
      .patch(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 4000 }],
        emptyRollsGiven: 8000,
        vehicleNumber: 'GJ-05-CD-5678',
        reason: 'Adjusted yarn lot size and additional rolls issued',
      });

    expect(editRes.status).toBe(200);
    expect(editRes.body.data.totalWeightKg).toBe(4000);
    expect(editRes.body.data.emptyRollsGiven).toBe(8000);
    expect(editRes.body.data.vehicleNumber).toBe('GJ-05-CD-5678');

    // 3. Verify delivery detail
    const getRes = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(getRes.body.data.pendingWeightKg).toBe(4000);
    expect(getRes.body.data.emptyRollsGiven).toBe(8000);

    // 4. Verify audit log entry was created for UPDATE
    const auditLog = await TFOAuditLog.findOne({
      factoryId: factory._id,
      entityId: deliveryId,
      action: 'UPDATE',
    });
    expect(auditLog).not.toBeNull();
    expect(auditLog?.reason).toBe('Adjusted yarn lot size and additional rolls issued');
  });

  // ─── Scenario 13: Party shortage percentage and dual pending balances ───────
  it('Scenario 13: Party shortage percentage (e.g. 2%) tracks pending with and without shortage correctly', async () => {
    // 1. Create party with 2% shortage allowance
    const partyRes = await agent
      .post('/api/v1/tfo/parties')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Twist Master TFO',
        contactPerson: 'Suresh Shah',
        phone: '9898989898',
        shortagePercentage: 2,
      });

    expect(partyRes.status).toBe(201);
    expect(partyRes.body.data.shortagePercentage).toBe(2);
    const partyId = partyRes.body.data._id;

    // 2. Create delivery of 5,000 KG raw yarn (inherits 2% shortage)
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId,
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 5000 }],
        emptyRollsGiven: 10000,
      });

    expect(delRes.status).toBe(201);
    expect(delRes.body.data.shortagePercentage).toBe(2);
    const deliveryId = delRes.body.data._id;

    // 3. Inspect delivery details
    const getDelRes = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(getDelRes.status).toBe(200);
    // Total delivered: 5000 KG
    // Allowable shortage: 2% of 5000 = 100 KG
    // Pending without shortage: 5000 KG
    // Pending with shortage: 4900 KG
    expect(getDelRes.body.data.allowableShortageKg).toBe(100);
    expect(getDelRes.body.data.pendingWithoutShortageKg).toBe(5000);
    expect(getDelRes.body.data.pendingWithShortageKg).toBe(4900);

    // 4. Record finished receipt of 2,400 KG
    const receiptRes = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId,
        deliveryId,
        receiptDate: '2026-11-02',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, actualTpm: 2500, weightKg: 2400, finishedRolls: 2400 }],
        emptyRollsReturned: 2400,
      });

    expect(receiptRes.status).toBe(201);

    // 5. Stock Balances API should reflect dual pending balances
    const stockRes = await agent
      .get(`/api/v1/tfo/balances?partyId=${partyId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(stockRes.status).toBe(200);
    const delBalance = stockRes.body.data.deliveryWise.find((d: any) => d._id === deliveryId);
    expect(delBalance).toBeDefined();
    expect(delBalance.receivedWeightKg).toBe(2400);
    expect(delBalance.pendingWithoutShortageKg).toBe(2600); // 5000 - 2400
    expect(delBalance.pendingWithShortageKg).toBe(2500); // 4900 - 2400

    // 6. Dashboard Stats should return totalAllowableShortageKg and outstandingWithShortageKg
    const dashRes = await agent
      .get(`/api/v1/tfo/dashboard?partyId=${partyId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.outstandingYarnWeightKg).toBe(2600);
    expect(dashRes.body.data.totalAllowableShortageKg).toBe(100);
    expect(dashRes.body.data.outstandingWithShortageKg).toBe(2500);
  });

  // ─── Scenario 14: Edit material receipt after creation ──────────────────────
  it('Scenario 14: Editing material receipt recalculates weight, rolls, delivery status, and empty rolls return', async () => {
    // 1. Create delivery of 4,000 KG
    const delRes = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, weightKg: 4000 }],
        emptyRollsGiven: 8000,
      });

    const deliveryId = delRes.body.data._id;

    // 2. Record initial receipt: 1,000 KG, 2,000 rolls, 1,500 empty rolls returned
    const recRes = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryId,
        receiptDate: '2026-11-02',
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, actualTpm: 2500, weightKg: 1000, finishedRolls: 2000 }],
        emptyRollsReturned: 1500,
      });

    expect(recRes.status).toBe(201);
    const receiptId = recRes.body.data._id;

    // Verify delivery received weight is 1,000 KG
    let delCheck = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCheck.body.data.receivedWeightKg).toBe(1000);
    expect(delCheck.body.data.receivedRolls).toBe(2000);
    expect(delCheck.body.data.status).toBe('PARTIALLY_RECEIVED');

    // 3. Edit receipt: increase weight to 1,500 KG, rolls to 3,000, empty rolls returned to 2,500
    const editRes = await agent
      .patch(`/api/v1/tfo/receipts/${receiptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, actualTpm: 2500, weightKg: 1500, finishedRolls: 3000 }],
        emptyRollsReturned: 2500,
        reason: 'Corrected tare weight deduction and updated roll counts',
      });

    expect(editRes.status).toBe(200);
    expect(editRes.body.data.totalWeightKg).toBe(1500);
    expect(editRes.body.data.finishedRolls).toBe(3000);
    expect(editRes.body.data.emptyRollsReturned).toBe(2500);

    // 4. Verify delivery totals updated
    delCheck = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCheck.body.data.receivedWeightKg).toBe(1500);
    expect(delCheck.body.data.receivedRolls).toBe(3000);
    expect(delCheck.body.data.status).toBe('PARTIALLY_RECEIVED');

    // 5. Verify linked roll transaction updated to 2,500
    const rollTxn = await TFOEmptyRollTransaction.findOne({
      factoryId: factory._id,
      receiptId,
      transactionType: 'RETURN',
    });
    expect(rollTxn).not.toBeNull();
    expect(rollTxn?.quantity).toBe(2500);

    // 6. Verify audit log entry
    const auditLog = await TFOAuditLog.findOne({
      factoryId: factory._id,
      entityId: receiptId,
      action: 'UPDATE',
    });
    expect(auditLog).not.toBeNull();
    expect(auditLog?.reason).toBe('Corrected tare weight deduction and updated roll counts');

    // 7. Verify over-delivery guard on edit (delivery total is 4,000 KG; trying to set 5,000 KG fails without override)
    const overDeliveryFail = await agent
      .patch(`/api/v1/tfo/receipts/${receiptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, actualTpm: 2500, weightKg: 5000, finishedRolls: 10000 }],
        overrideOverDelivery: false,
      });

    expect(overDeliveryFail.status).toBe(400);
    expect(overDeliveryFail.body.code).toBe('OVER_DELIVERY_WARNING');

    // 8. Over-delivery succeeds with authorized override
    const overDeliverySuccess = await agent
      .patch(`/api/v1/tfo/receipts/${receiptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [{ yarnQuality: 'Nylon', denier: 150, requiredTpm: 2500, actualTpm: 2500, weightKg: 5000, finishedRolls: 10000 }],
        overrideOverDelivery: true,
        reason: 'Authorized excess weight due to moisture variation',
      });

    expect(overDeliverySuccess.status).toBe(200);
    expect(overDeliverySuccess.body.data.totalWeightKg).toBe(5000);

    delCheck = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCheck.body.data.receivedWeightKg).toBe(5000);
    expect(delCheck.body.data.status).toBe('CLOSED');
  });

  // ─── Scenario 15: Adjust excess receipt weight into other reference delivery ─
  it('Scenario 15: Adjusting 105 KG material when reference delivery has 99 KG remaining closes primary and adjusts 6 KG into secondary delivery with user shortage', async () => {
    // 1. Create primary delivery of 100 KG
    const delRes1 = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-01',
        items: [{ yarnQuality: '50/24 catonic', denier: 50, requiredTpm: 2800, weightKg: 100 }],
        emptyRollsGiven: 200,
        shortagePercentage: 0,
      });
    expect(delRes1.status).toBe(201);
    const deliveryId1 = delRes1.body.data._id;

    // 2. Create secondary delivery of 500 KG
    const delRes2 = await agent
      .post('/api/v1/tfo/deliveries')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryDate: '2026-11-02',
        items: [{ yarnQuality: '50/24 catonic', denier: 50, requiredTpm: 2800, weightKg: 500 }],
        emptyRollsGiven: 1000,
      });
    expect(delRes2.status).toBe(201);
    const deliveryId2 = delRes2.body.data._id;

    // 3. Receive 105 KG with shortage 1% entered by user
    // With 1% shortage on 100 KG, expected is 99 KG. Remaining is 99 KG.
    // 99 KG goes to Delivery 1 (closing it), 6 KG goes to Delivery 2.
    const splitReceiptRes = await agent
      .post('/api/v1/tfo/receipts')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        partyId: party._id.toString(),
        deliveryId: deliveryId1,
        receiptDate: '2026-11-03',
        shortagePercentage: 1, // User entered 1% shortage
        items: [
          {
            yarnQuality: '50/24 catonic',
            denier: 50,
            requiredTpm: 2800,
            actualTpm: 2800,
            finishedRolls: 210,
            weightKg: 105,
          },
        ],
        emptyRollsReturned: 0,
        adjustment: {
          secondaryDeliveryId: deliveryId2,
          primaryWeightKg: 99,
          secondaryWeightKg: 6,
          primaryRolls: 198,
          secondaryRolls: 12,
        },
      });

    expect(splitReceiptRes.status).toBe(201);
    expect(splitReceiptRes.body.data.totalWeightKg).toBe(99);
    expect(splitReceiptRes.body.data.adjustedReceipt).toBeDefined();
    expect(splitReceiptRes.body.data.adjustedReceipt.totalWeightKg).toBe(6);

    // 4. Verify Delivery 1 is now CLOSED with 99 KG received
    const checkDel1 = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId1}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(checkDel1.body.data.receivedWeightKg).toBe(99);
    expect(checkDel1.body.data.shortagePercentage).toBe(1);
    expect(checkDel1.body.data.status).toBe('CLOSED');
    expect(checkDel1.body.data.pendingWithShortageKg).toBe(0);

    // 5. Verify Delivery 2 has received 6 KG and pending is 494 KG
    const checkDel2 = await agent
      .get(`/api/v1/tfo/deliveries/${deliveryId2}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(checkDel2.body.data.receivedWeightKg).toBe(6);
    expect(checkDel2.body.data.pendingWithoutShortageKg).toBe(494);
    expect(checkDel2.body.data.status).toBe('PARTIALLY_RECEIVED');

    // 6. Verify audit logs were created for both receipts
    const auditLogs = await TFOAuditLog.find({
      factoryId: factory._id,
      entityType: 'RECEIPT',
      referenceNumber: {
        $in: [splitReceiptRes.body.data.receiptNumber, splitReceiptRes.body.data.adjustedReceipt.receiptNumber],
      },
    });
    expect(auditLogs.length).toBe(2);
  });
});
