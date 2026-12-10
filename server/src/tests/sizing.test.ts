import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../app';
import { User, UserRole } from '../modules/user/user.model';
import { Factory } from '../modules/factory/factory.model';
import { SizingParty } from '../modules/sizing/sizing-party.model';
import { SizingOrder } from '../modules/sizing/sizing-order.model';
import { SizingPipePickup } from '../modules/sizing/sizing-pipe-pickup.model';
import { SizingDelivery } from '../modules/sizing/sizing-delivery.model';
import { PipeMovementLedger } from '../modules/sizing/pipe-movement.model';
import { SizingOrderStatus, PipeMovementType } from '../modules/sizing/sizing.types';
import { signAccessToken } from '../utils/jwt';

const app = createApp();
const agent = request(app);

describe('Sizing Beam Management Module API & Service Tests', () => {
  let factory: any;
  let factoryWithoutSizing: any;
  let adminUser: any;
  let adminToken: string;
  let noModuleUser: any;
  let noModuleToken: string;

  beforeEach(async () => {
    // 1. Factory with sizing module enabled
    factory = await Factory.create({
      name: 'VASTRON Weaving Mills',
      code: 'VWM01',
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
        sizing: true,
      },
    });

    // 2. Factory with sizing module disabled
    factoryWithoutSizing = await Factory.create({
      name: 'No Sizing Mills',
      code: 'NSM01',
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
        sizing: false,
      },
    });

    const pwdHash = await bcrypt.hash('Secret123!', 10);

    // Primary admin
    adminUser = await User.create({
      name: 'Factory Admin',
      email: 'admin@vastron.com',
      passwordHash: pwdHash,
      role: UserRole.FACTORY_ADMIN,
      factoryId: factory._id,
      isActive: true,
    });
    adminToken = signAccessToken(adminUser._id, adminUser.role, factory._id);

    // User belonging to factory without sizing module
    noModuleUser = await User.create({
      name: 'No Sizing Admin',
      email: 'no-sizing@vastron.com',
      passwordHash: pwdHash,
      role: UserRole.FACTORY_ADMIN,
      factoryId: factoryWithoutSizing._id,
      isActive: true,
    });
    noModuleToken = signAccessToken(noModuleUser._id, noModuleUser.role, factoryWithoutSizing._id);
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 1. Module Access & Authorization
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Module Access Protection', () => {
    it('should block access if factory does not have sizing module enabled (403)', async () => {
      const res = await agent
        .get('/api/v1/sizing/parties')
        .set('Authorization', `Bearer ${noModuleToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should allow access when factory has sizing module enabled (200)', async () => {
      const res = await agent
        .get('/api/v1/sizing/parties')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const list = Array.isArray(res.body.data) ? res.body.data : res.body.data.parties;
      expect(Array.isArray(list)).toBe(true);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 2. Sizing Party Master
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Sizing Party Master', () => {
    it('should create a new sizing company successfully', async () => {
      const res = await agent
        .post('/api/v1/sizing/parties')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Ozone Textile',
          gstNumber: '24ABCDE1234F1Z5',
          contactPerson: 'Ramesh Patel',
          mobileNumber: '9876543210',
          address: 'Plot 42, GIDC Sachin, Surat',
          notes: 'Standard 30-day payment term',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Ozone Textile');
      expect(res.body.data.gstNumber).toBe('24ABCDE1234F1Z5');
      expect(res.body.data.isActive).toBe(true);
    });

    it('should prevent duplicate company name in the same factory', async () => {
      await SizingParty.create({
        factoryId: factory._id,
        name: 'Ozone Textile',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      const res = await agent
        .post('/api/v1/sizing/parties')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'ozone textile',
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/already exists/i);
    });

    it('should update party details successfully', async () => {
      const party = await SizingParty.create({
        factoryId: factory._id,
        name: 'Shreeji Sizing',
        contactPerson: 'Old Contact',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      const res = await agent
        .patch(`/api/v1/sizing/parties/${party._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          contactPerson: 'New Contact Person',
          mobileNumber: '9998887776',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.contactPerson).toBe('New Contact Person');
      expect(res.body.data.mobileNumber).toBe('9998887776');
    });

    it('should permanently delete a party if it has no transaction history', async () => {
      const party = await SizingParty.create({
        factoryId: factory._id,
        name: 'Temporary Sizing',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      const res = await agent
        .delete(`/api/v1/sizing/parties/${party._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.deleted).toBe(true);

      const check = await SizingParty.findById(party._id);
      expect(check).toBeNull();
    });

    it('should safely deactivate instead of deleting a party with existing orders', async () => {
      const party = await SizingParty.create({
        factoryId: factory._id,
        name: 'Ozone Textile',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      await SizingOrder.create({
        factoryId: factory._id,
        orderNumber: 'SIZE-2026-0001',
        partyId: party._id,
        partyNameSnapshot: party.name,
        itemName: '20/1 Bright Poly',
        pipeSize: '190 CM',
        ends: 11300,
        width: '58 inches',
        numberOfBeams: 6,
        lengthMeters: 7500,
        rate: 1.25,
        totalPipesOrdered: 6,
        status: SizingOrderStatus.PENDING_PICKUP,
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      const res = await agent
        .delete(`/api/v1/sizing/parties/${party._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.deactivated).toBe(true);
      expect(res.body.data.deleted).toBe(false);

      const check = await SizingParty.findById(party._id);
      expect(check).not.toBeNull();
      expect(check?.isActive).toBe(false);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 3. Sizing Order (Soda) & Section C WhatsApp Verbatim
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Sizing Order (Soda)', () => {
    let party: any;

    beforeEach(async () => {
      party = await SizingParty.create({
        factoryId: factory._id,
        name: 'Ozone Textile',
        gstNumber: '24ABCDE1234F1Z5',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });
    });

    it('should generate sequential order numbers SIZE-YYYY-0001', async () => {
      const res = await agent
        .get('/api/v1/sizing/orders/next-number')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const year = new Date().getFullYear();
      expect(res.body.data.orderNumber).toBe(`SIZE-${year}-0001`);
    });

    it('should create an order and preserve Section C WhatsApp message verbatim with newlines', async () => {
      const rawWhatsAppMessage = `*Ozone Textile Soda Confirmation*
Item: 20/1 Bright Poly
Pipe: 190 CM
Ends: 11,300
Width: 58"
Beams: 6
Length: 7,500 MTR
Rate: 1.25 / Mtr
Send tempo for empty pipe pickup tomorrow morning.`;

      const res = await agent
        .post('/api/v1/sizing/orders')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          partyId: party._id.toString(),
          itemName: '20/1 Bright Poly',
          pipeSize: '190 CM',
          ends: 11300,
          width: '58 inches',
          numberOfBeams: 6,
          lengthMeters: 7500,
          rate: 1.25,
          remarks: 'Standard sizing delivery',
          originalMessage: rawWhatsAppMessage,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      const order = res.body.data;
      expect(order.orderNumber).toMatch(/^SIZE-\d{4}-0001$/);
      expect(order.numberOfBeams).toBe(6);
      expect(order.totalPipesOrdered).toBe(6);
      expect(order.status).toBe(SizingOrderStatus.PENDING_PICKUP);
      expect(order.originalMessage).toBe(rawWhatsAppMessage);
    });

    it('should fetch order details with live balances and timeline', async () => {
      const order = await SizingOrder.create({
        factoryId: factory._id,
        orderNumber: 'SIZE-2026-0001',
        partyId: party._id,
        partyNameSnapshot: party.name,
        itemName: '20/1 Bright Poly',
        pipeSize: '190 CM',
        ends: 11300,
        width: '58 inches',
        numberOfBeams: 6,
        lengthMeters: 7500,
        rate: 1.25,
        totalPipesOrdered: 6,
        status: SizingOrderStatus.PENDING_PICKUP,
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      const res = await agent
        .get(`/api/v1/sizing/orders/${order._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.orderNumber).toBe('SIZE-2026-0001');
      expect(res.body.data.balances.totalPipesRequired).toBe(6);
      expect(res.body.data.balances.totalPipesIssued).toBe(0);
      expect(res.body.data.balances.pipesPendingPickup).toBe(6);
      expect(res.body.data.balances.totalBeamsDelivered).toBe(0);
      expect(res.body.data.balances.beamsPendingDelivery).toBe(6);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 4. Empty Pipe Pickup & Double-Issue Safeguards
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Empty Pipe Pickup Management', () => {
    let party: any;
    let order: any;

    beforeEach(async () => {
      party = await SizingParty.create({
        factoryId: factory._id,
        name: 'Ozone Textile',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      order = await SizingOrder.create({
        factoryId: factory._id,
        orderNumber: 'SIZE-2026-0001',
        partyId: party._id,
        partyNameSnapshot: party.name,
        itemName: '20/1 Bright Poly',
        pipeSize: '190 CM',
        ends: 11300,
        width: '58 inches',
        numberOfBeams: 6,
        lengthMeters: 7500,
        rate: 1.25,
        totalPipesOrdered: 6,
        status: SizingOrderStatus.PENDING_PICKUP,
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });
    });

    it('should record empty pipe pickup and update status to PARTIAL_PICKUP', async () => {
      const res = await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-101',
          tempoNumber: 'GJ-05-1234',
          pipeNumbers: ['40', '41', '2', '5'],
          remarks: 'First batch pickup',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.numberOfPipes).toBe(4);

      // Verify order updated
      const updatedOrder = await SizingOrder.findById(order._id);
      expect(updatedOrder?.totalPipesIssued).toBe(4);
      expect(updatedOrder?.status).toBe(SizingOrderStatus.PARTIAL_PICKUP);

      // Verify pipe ledger entries
      const ledgerEntries = await PipeMovementLedger.find({ factoryId: factory._id });
      expect(ledgerEntries.length).toBe(4);
      expect(ledgerEntries.map((l) => l.pipeNumber).sort()).toEqual(['2', '40', '41', '5']);
    });

    it('should prevent duplicate pipe numbers in the same pickup', async () => {
      const res = await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-101',
          tempoNumber: 'GJ-05-1234',
          pipeNumbers: ['40', '41', '40'], // duplicate 40
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/duplicate pipe numbers/i);
    });

    it('should prevent double-issuance of a pipe that is currently with a sizing party', async () => {
      // Pick up pipe 40
      await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-101',
          tempoNumber: 'GJ-05-1234',
          pipeNumbers: ['40'],
        });

      // Try issuing pipe 40 again
      const res = await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-102',
          tempoNumber: 'GJ-05-9999',
          pipeNumbers: ['40'],
          allowOverIssue: true,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/already with sizing party/i);
    });

    it('should block issuing more pipes than order quantity without allowOverIssue override', async () => {
      // Order needs 6. Try issuing 7 without override.
      const res = await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-101',
          tempoNumber: 'GJ-05-1234',
          pipeNumbers: ['1', '2', '3', '4', '5', '6', '7'],
          allowOverIssue: false,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/remain pending|allowOverIssue/i);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 5. Sized Beam Deliveries, Pipe Return Balances & Completion
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Sized Beam Deliveries & Lifecycle Completion', () => {
    let party: any;
    let order: any;

    beforeEach(async () => {
      party = await SizingParty.create({
        factoryId: factory._id,
        name: 'Ozone Textile',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      order = await SizingOrder.create({
        factoryId: factory._id,
        orderNumber: 'SIZE-2026-0001',
        partyId: party._id,
        partyNameSnapshot: party.name,
        itemName: '20/1 Bright Poly',
        pipeSize: '190 CM',
        ends: 11300,
        width: '58 inches',
        numberOfBeams: 6,
        lengthMeters: 7500,
        rate: 1.25,
        totalPipesOrdered: 6,
        status: SizingOrderStatus.PENDING_PICKUP,
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      // Issue 4 pipes: [40, 41, 2, 5]
      await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-101',
          tempoNumber: 'GJ-05-1234',
          pipeNumbers: ['40', '41', '2', '5'],
        });
    });

    it('should record partial delivery and return pipes to factory stock', async () => {
      const res = await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-201',
          tempoNumber: 'GJ-05-5555',
          numberOfBeamsDelivered: 2,
          pipeNumbersReturned: ['40', '41'],
          lengthReceivedMeters: 2500,
          remarks: 'Partial return of 2 beams',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.numberOfBeamsDelivered).toBe(2);
      expect(res.body.data.pipeNumbersReturned).toEqual(['40', '41']);

      // Check pipe 40 status
      const pipe40 = await agent
        .get('/api/v1/sizing/pipe-status/40')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(pipe40.status).toBe(200);
      expect(pipe40.body.data.status).toBe('AVAILABLE_AT_FACTORY');

      // Check pipe 2 still with party
      const pipe2 = await agent
        .get('/api/v1/sizing/pipe-status/2')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(pipe2.status).toBe(200);
      expect(pipe2.body.data.status).toBe('WITH_SIZING_PARTY');
    });

    it('should prevent returning a pipe that is not held by the sizing party', async () => {
      // Pipe 99 was never issued
      const res = await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-202',
          tempoNumber: 'GJ-05-5555',
          numberOfBeamsDelivered: 1,
          pipeNumbersReturned: ['99'],
          lengthReceivedMeters: 1250,
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/not currently marked as issued/i);
    });

    it('should get outstanding pipes for order and allow delivery without lengthReceivedMeters', async () => {
      // Order had pipes [40, 41, 2, 5] issued in beforeEach
      const getRes = await agent
        .get(`/api/v1/sizing/orders/${order._id}/outstanding-pipes`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.outstandingPipes).toEqual(['2', '5', '40', '41']);
      expect(getRes.body.data.totalOutstanding).toBe(4);

      // Submit delivery without lengthReceivedMeters and return pipe 40 and 41
      const deliveryRes = await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-NO-LEN',
          tempoNumber: 'GJ-05-7777',
          numberOfBeamsDelivered: 2,
          pipeNumbersReturned: ['40', '41'],
          // lengthReceivedMeters is omitted
        });

      expect(deliveryRes.status).toBe(201);
      expect(deliveryRes.body.data.lengthReceivedMeters).toBe(0);
      expect(deliveryRes.body.data.pipeNumbersReturned).toEqual(['40', '41']);

      // Outstanding pipes now only [2, 5]
      const updatedGetRes = await agent
        .get(`/api/v1/sizing/orders/${order._id}/outstanding-pipes`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(updatedGetRes.status).toBe(200);
      expect(updatedGetRes.body.data.outstandingPipes).toEqual(['2', '5']);
      expect(updatedGetRes.body.data.totalOutstanding).toBe(2);

      // Verify that already returned pipes cannot be returned again
      const duplicateReturnRes = await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-DUP',
          tempoNumber: 'GJ-05-7777',
          numberOfBeamsDelivered: 1,
          pipeNumbersReturned: ['40'],
        });

      expect(duplicateReturnRes.status).toBe(400);
      expect(duplicateReturnRes.body.message).toMatch(/not currently marked as issued/i);
    });

    it('should automatically set numberOfBeamsDelivered from selected pipes count and block duplicate challans', async () => {
      // Order has pipes [40, 41, 2, 5] issued.
      // Send 3 pipes: [40, 41, 2] and pass numberOfBeamsDelivered: 999 or 0
      // Backend must enforce numberOfBeamsDelivered = 3 (selected pipes count)
      const res = await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-AUTO-BEAMS',
          tempoNumber: 'GJ-05-9999',
          numberOfBeamsDelivered: 0, // Ignored; 3 pipes selected -> 3 beams
          pipeNumbersReturned: ['40', '41', '2'],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.numberOfBeamsDelivered).toBe(3);
      expect(res.body.data.pipeNumbersReturned.length).toBe(3);

      const updatedOrder = await SizingOrder.findById(order._id);
      expect(updatedOrder?.totalBeamsDelivered).toBe(3);
      expect(updatedOrder?.totalPipesReturned).toBe(3);

      // Duplicate delivery submission with same challan for this order is blocked
      const duplicateChallanRes = await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-AUTO-BEAMS', // Duplicate
          tempoNumber: 'GJ-05-9999',
          numberOfBeamsDelivered: 1,
          pipeNumbersReturned: ['5'],
        });

      expect(duplicateChallanRes.status).toBe(409);
      expect(duplicateChallanRes.body.message).toMatch(/already been recorded/i);
    });

    it('should transition to COMPLETED ONLY when all beams delivered AND all pipes returned', async () => {
      // Step 1: Deliver 2 beams, return 40, 41
      await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-201',
          tempoNumber: 'GJ-05-5555',
          numberOfBeamsDelivered: 2,
          pipeNumbersReturned: ['40', '41'],
          lengthReceivedMeters: 2500,
        });

      // Step 2: Pickup remaining 2 pipes [80, 81] (now 6 pipes total issued)
      await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-102',
          tempoNumber: 'GJ-05-1234',
          pipeNumbers: ['80', '81'],
        });

      // Step 3: Deliver 2 beams, returned pipes: ['2', '5'] (pipes 80, 81 still outside with party)
      await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-202',
          tempoNumber: 'GJ-05-5555',
          numberOfBeamsDelivered: 2,
          pipeNumbersReturned: ['2', '5'],
          lengthReceivedMeters: 2500,
        });

      let checkOrder = await SizingOrder.findById(order._id);
      expect(checkOrder?.totalBeamsDelivered).toBe(4);
      expect(checkOrder?.totalPipesReturned).toBe(4);
      // Not completed yet (2 beams pending, 2 pipes outside)
      expect(checkOrder?.status).not.toBe(SizingOrderStatus.COMPLETED);
      expect(checkOrder?.status).toBe(SizingOrderStatus.PARTIAL_DELIVERY);

      // Step 4: Return remaining pipes [80, 81] with the final 2 sized beams
      await agent
        .post('/api/v1/sizing/deliveries')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          deliveryDate: new Date().toISOString(),
          deliveryChallanNumber: 'DEL-203',
          tempoNumber: 'GJ-05-5555',
          numberOfBeamsDelivered: 2,
          pipeNumbersReturned: ['80', '81'],
          lengthReceivedMeters: 2500,
        });

      checkOrder = await SizingOrder.findById(order._id);
      expect(checkOrder?.totalBeamsDelivered).toBe(6);
      expect(checkOrder?.totalPipesReturned).toBe(6);
      // Now all beams delivered AND all pipes returned -> MUST be COMPLETED!
      expect(checkOrder?.status).toBe(SizingOrderStatus.COMPLETED);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // 6. Dashboard Stats & Aggregations
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Sizing Dashboard Aggregations', () => {
    it('should calculate active orders, beam balances, and pipes with parties accurately', async () => {
      const party = await SizingParty.create({
        factoryId: factory._id,
        name: 'Ozone Textile',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      const order = await SizingOrder.create({
        factoryId: factory._id,
        orderNumber: 'SIZE-2026-0001',
        partyId: party._id,
        partyNameSnapshot: party.name,
        itemName: '20/1 Bright Poly',
        pipeSize: '190 CM',
        ends: 11300,
        width: '58 inches',
        numberOfBeams: 6,
        lengthMeters: 7500,
        rate: 1.25,
        totalPipesOrdered: 6,
        status: SizingOrderStatus.PENDING_PICKUP,
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      // Pick up 4 pipes
      await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-101',
          tempoNumber: 'GJ-05-1234',
          pipeNumbers: ['40', '41', '2', '5'],
        });

      const res = await agent
        .get('/api/v1/sizing/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const stats = res.body.data;
      expect(stats.totalSizingOrders).toBe(1);
      expect(stats.activeOrders).toBe(1);
      expect(stats.totalBeamsOrdered).toBe(6);
      expect(stats.totalBeamsPending).toBe(6);
      expect(stats.emptyPipesGiven).toBe(4);
      expect(stats.emptyPipesPendingPickup).toBe(2);
      expect(stats.pipesCurrentlyWithParties).toBe(4);
      expect(stats.partyPipesBreakdown.length).toBe(1);
      expect(stats.partyPipesBreakdown[0].partyName).toBe('Ozone Textile');
      expect(stats.partyPipesBreakdown[0].count).toBe(4);
    });

    it('should filter all dashboard statistics by selected partyId and isolate data correctly', async () => {
      // Party 1: Ozone Textile
      const party1 = await SizingParty.create({
        factoryId: factory._id,
        name: 'Ozone Textile',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      // Party 2: ABC Textile
      const party2 = await SizingParty.create({
        factoryId: factory._id,
        name: 'ABC Textile',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      // Party 3: Empty Party (no transactions)
      const party3 = await SizingParty.create({
        factoryId: factory._id,
        name: 'Zenith Sizing (Empty)',
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      // Order for Party 1: 6 beams, 6 pipes
      const order1 = await SizingOrder.create({
        factoryId: factory._id,
        orderNumber: 'SIZE-2026-0001',
        partyId: party1._id,
        partyNameSnapshot: party1.name,
        itemName: '20/1 Bright Poly',
        pipeSize: '190 CM',
        ends: 11300,
        width: '58 inches',
        numberOfBeams: 6,
        lengthMeters: 7500,
        rate: 1.25,
        totalPipesOrdered: 6,
        status: SizingOrderStatus.PENDING_PICKUP,
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      // Order for Party 2: 4 beams, 4 pipes
      const order2 = await SizingOrder.create({
        factoryId: factory._id,
        orderNumber: 'SIZE-2026-0002',
        partyId: party2._id,
        partyNameSnapshot: party2.name,
        itemName: '30/1 Cotton Sizing',
        pipeSize: '180 CM',
        ends: 8000,
        width: '60 inches',
        numberOfBeams: 4,
        lengthMeters: 5000,
        rate: 1.5,
        totalPipesOrdered: 4,
        status: SizingOrderStatus.PENDING_PICKUP,
        createdBy: adminUser._id,
        updatedBy: adminUser._id,
      });

      // Pickup 4 pipes for Party 1
      await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order1._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-P1',
          tempoNumber: 'GJ-05-1111',
          pipeNumbers: ['40', '41', '42', '43'],
        });

      // Pickup 2 pipes for Party 2
      await agent
        .post('/api/v1/sizing/pickups')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          orderId: order2._id.toString(),
          pickupDate: new Date().toISOString(),
          challanNumber: 'CH-P2',
          tempoNumber: 'GJ-05-2222',
          pipeNumbers: ['50', '51'],
        });

      // 1. Query dashboard without partyId -> should return combined stats
      const combinedRes = await agent
        .get('/api/v1/sizing/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(combinedRes.status).toBe(200);
      expect(combinedRes.body.data.selectedPartyId).toBeNull();
      expect(combinedRes.body.data.totalSizingOrders).toBe(2);
      expect(combinedRes.body.data.activeOrders).toBe(2);
      expect(combinedRes.body.data.totalBeamsOrdered).toBe(10);
      expect(combinedRes.body.data.totalBeamsPending).toBe(10);
      expect(combinedRes.body.data.pipesCurrentlyWithParties).toBe(6);
      expect(combinedRes.body.data.partyPipesBreakdown.length).toBe(2);
      expect(combinedRes.body.data.recentPickups.length).toBe(2);

      // 2. Query dashboard with Party 1 (Ozone Textile) -> only Ozone Textile data
      const party1Res = await agent
        .get(`/api/v1/sizing/dashboard?partyId=${party1._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(party1Res.status).toBe(200);
      expect(party1Res.body.data.selectedPartyId).toBe(party1._id.toString());
      expect(party1Res.body.data.selectedPartyName).toBe('Ozone Textile');
      expect(party1Res.body.data.totalSizingOrders).toBe(1);
      expect(party1Res.body.data.activeOrders).toBe(1);
      expect(party1Res.body.data.totalBeamsOrdered).toBe(6);
      expect(party1Res.body.data.totalBeamsPending).toBe(6);
      expect(party1Res.body.data.emptyPipesGiven).toBe(4);
      expect(party1Res.body.data.emptyPipesPendingPickup).toBe(2);
      expect(party1Res.body.data.pipesCurrentlyWithParties).toBe(4);
      expect(party1Res.body.data.partyPipesBreakdown.length).toBe(1);
      expect(party1Res.body.data.partyPipesBreakdown[0].partyName).toBe('Ozone Textile');
      expect(party1Res.body.data.partyPipesBreakdown[0].count).toBe(4);
      expect(party1Res.body.data.partyPipesBreakdown[0].pipes).toEqual(['40', '41', '42', '43']);
      expect(party1Res.body.data.recentPickups.length).toBe(1);
      expect(party1Res.body.data.recentPickups[0].challanNumber).toBe('CH-P1');

      // 3. Query dashboard with Party 2 (ABC Textile) -> only ABC Textile data
      const party2Res = await agent
        .get(`/api/v1/sizing/dashboard?partyId=${party2._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(party2Res.status).toBe(200);
      expect(party2Res.body.data.selectedPartyId).toBe(party2._id.toString());
      expect(party2Res.body.data.selectedPartyName).toBe('ABC Textile');
      expect(party2Res.body.data.totalSizingOrders).toBe(1);
      expect(party2Res.body.data.activeOrders).toBe(1);
      expect(party2Res.body.data.totalBeamsOrdered).toBe(4);
      expect(party2Res.body.data.totalBeamsPending).toBe(4);
      expect(party2Res.body.data.emptyPipesGiven).toBe(2);
      expect(party2Res.body.data.emptyPipesPendingPickup).toBe(2);
      expect(party2Res.body.data.pipesCurrentlyWithParties).toBe(2);
      expect(party2Res.body.data.partyPipesBreakdown.length).toBe(1);
      expect(party2Res.body.data.partyPipesBreakdown[0].partyName).toBe('ABC Textile');
      expect(party2Res.body.data.partyPipesBreakdown[0].count).toBe(2);
      expect(party2Res.body.data.partyPipesBreakdown[0].pipes).toEqual(['50', '51']);
      expect(party2Res.body.data.recentPickups.length).toBe(1);
      expect(party2Res.body.data.recentPickups[0].challanNumber).toBe('CH-P2');

      // 4. Query dashboard with Party 3 (Empty) -> proper 0 counts and empty breakdown with party info
      const party3Res = await agent
        .get(`/api/v1/sizing/dashboard?partyId=${party3._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(party3Res.status).toBe(200);
      expect(party3Res.body.data.selectedPartyId).toBe(party3._id.toString());
      expect(party3Res.body.data.selectedPartyName).toBe('Zenith Sizing (Empty)');
      expect(party3Res.body.data.totalSizingOrders).toBe(0);
      expect(party3Res.body.data.activeOrders).toBe(0);
      expect(party3Res.body.data.totalBeamsOrdered).toBe(0);
      expect(party3Res.body.data.totalBeamsPending).toBe(0);
      expect(party3Res.body.data.emptyPipesGiven).toBe(0);
      expect(party3Res.body.data.emptyPipesPendingPickup).toBe(0);
      expect(party3Res.body.data.pipesCurrentlyWithParties).toBe(0);
      expect(party3Res.body.data.partyPipesBreakdown.length).toBe(1);
      expect(party3Res.body.data.partyPipesBreakdown[0].partyName).toBe('Zenith Sizing (Empty)');
      expect(party3Res.body.data.partyPipesBreakdown[0].count).toBe(0);
      expect(party3Res.body.data.recentPickups.length).toBe(0);
      expect(party3Res.body.data.recentDeliveries.length).toBe(0);

      // 5. Query dashboard with non-existent party ID -> 404
      const notFoundRes = await agent
        .get('/api/v1/sizing/dashboard?partyId=507f1f77bcf86cd799439011')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(notFoundRes.status).toBe(404);
    });
  });
});
