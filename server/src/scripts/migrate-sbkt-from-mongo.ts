/**
 * migrate-sbkt-from-mongo.ts
 *
 * Dedicated, single-factory migration & replacement script for:
 *   Shree Brahmanikrupa Textile (SBKT01, id = 6ad710db2b61fe4885dd803c)
 *   Source: MongoDB Atlas (read-only)
 *   Target: Neon PostgreSQL (replaces ONLY SBKT01; all other factories remain untouched)
 *
 * Safety:
 *   - Defaults to DRY RUN (`--dry-run`). Actual writes require `--execute`.
 *   - Never modifies or deletes anything in MongoDB Atlas.
 *   - Never truncates PostgreSQL tables or touches any other factoryId.
 *   - Before replacing SBKT01 in Neon, saves a SHA-256 verified ZIP backup of
 *     existing Neon SBKT01 data to `server/backups/sbkt01-pre-migration-<ts>.zip`.
 *   - Executes delete + insert inside an atomic Prisma transaction.
 *
 * Usage:
 *   npx tsx src/scripts/migrate-sbkt-from-mongo.ts --dry-run
 *   npx tsx src/scripts/migrate-sbkt-from-mongo.ts --execute
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { MongoClient, ObjectId } from 'mongodb';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { toNum } from '../utils/decimal';
import { backupService } from '../modules/backup/backup.service';

const SBKT_FACTORY_ID = '6ad710db2b61fe4885dd803c';
const isExecute = process.argv.includes('--execute');
const isDryRun = !isExecute;

function oid(val: any): string | null {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val._id) return String(val._id);
  return String(val);
}

function reqOid(val: any, fallback = 'system'): string {
  return oid(val) ?? fallback;
}

function toDate(val: any, fallback = new Date()): Date {
  if (!val) return fallback;
  const d = new Date(val);
  return isNaN(d.getTime()) ? fallback : d;
}

function toOptDate(val: any): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

interface TableSummary {
  mongoCollection: string;
  pgTable: string;
  mongoCount: number;
  pgBefore: number;
  pgAfter: number;
}

async function run() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGODB_URI is required in server/.env');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required in server/.env');

  console.log(`\n=== SBKT01 MongoDB Atlas -> Neon PostgreSQL Migration (${isDryRun ? 'DRY RUN' : 'EXECUTE'}) ===`);
  console.log(`Target Factory ID: ${SBKT_FACTORY_ID}`);

  const mongoClient = new MongoClient(mongoUri, { readPreference: 'secondaryPreferred' });
  await mongoClient.connect();
  await prisma.$connect();
  const db = mongoClient.db();

  try {
    const sbktObjId = new ObjectId(SBKT_FACTORY_ID);
    const factoryFilter = { $or: [{ factoryId: sbktObjId }, { factoryId: SBKT_FACTORY_ID }] };

    // 1. Load all SBKT01 collections from MongoDB Atlas (read-only)
    const mongoFactory = await db.collection('factories').findOne({ _id: sbktObjId });
    if (!mongoFactory) {
      throw new Error(`SBKT factory (${SBKT_FACTORY_ID}) not found in MongoDB Atlas.`);
    }

    const fetchCol = async (name: string) => {
      const exists = (await db.listCollections({ name }).toArray()).length > 0;
      return exists ? db.collection(name).find(factoryFilter).toArray() : [];
    };

    const [
      mUsers,
      mAuditLogs,
      mYarns,
      mFabrics,
      mBeams,
      mBeamHistories,
      mMachines,
      mProdSheets,
      mEmployees,
      mAttSheets,
      mAdvances,
      mPayrollSettings,
      mSalaryOverrides,
      mSalaryPayments,
      mSizingParties,
      mSizingOrders,
      mSizingPickups,
      mSizingDeliveries,
      mPipeMovements,
      mTfoParties,
      mTfoDeliveries,
      mTfoReceipts,
      mTfoEmptyRolls,
      mTfoAudits,
      mTradeParties,
      mInvoices,
      mPayments,
      mGreySodas,
    ] = await Promise.all([
      fetchCol('users'),
      fetchCol('auditlogs'),
      fetchCol('yarns'),
      fetchCol('fabrics'),
      fetchCol('beams'),
      fetchCol('beamloadinghistories'),
      fetchCol('machines'),
      fetchCol('productionsheets'),
      fetchCol('employees'),
      fetchCol('attendancesheets'),
      fetchCol('advanceledgers'),
      fetchCol('payrollsettings'),
      fetchCol('salaryoverrides'),
      fetchCol('salarypayments'),
      fetchCol('sizingparties'),
      fetchCol('sizingorders'),
      fetchCol('sizingpipepickups'),
      fetchCol('sizingdeliveries'),
      fetchCol('pipemovementledgers'),
      fetchCol('tfoparties'),
      fetchCol('tfodeliveries'),
      fetchCol('tforeceipts'),
      fetchCol('tfoemptyrolltransactions'),
      fetchCol('tfoauditlogs'),
      fetchCol('tradeparties'),
      fetchCol('invoices'),
      fetchCol('payments'),
      fetchCol('greysodas'),
    ]);

    const mProdEntriesCount = mProdSheets.reduce(
      (s, d) => s + (Array.isArray(d.entries) ? d.entries.length : 0),
      0,
    );
    const mAttEntriesCount = mAttSheets.reduce(
      (s, d) => s + (Array.isArray(d.entries) ? d.entries.length : 0),
      0,
    );

    // 2. Snapshot current Neon counts for SBKT01 & verify isolation
    const getPgCounts = async () => ({
      factories: await prisma.factory.count({ where: { id: SBKT_FACTORY_ID } }),
      users: await prisma.user.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      auditLogs: await prisma.auditLog.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      yarns: await prisma.yarn.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      fabrics: await prisma.fabric.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      beams: await prisma.beam.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      beamHistories: await prisma.beamLoadingHistory.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      machines: await prisma.machine.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      productionSheets: await prisma.productionSheet.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      productionEntries: await prisma.productionEntry.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      employees: await prisma.employee.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      attendanceSheets: await prisma.attendanceSheet.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      attendanceEntries: await prisma.attendanceEntry.count({ where: { sheet: { factoryId: SBKT_FACTORY_ID } } }),
      advances: await prisma.advanceLedger.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      payrollSettings: await prisma.payrollSettings.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      salaryOverrides: await prisma.salaryOverride.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      salaryPayments: await prisma.salaryPayment.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      sizingParties: await prisma.sizingParty.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      sizingOrders: await prisma.sizingOrder.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      sizingPickups: await prisma.sizingPipePickup.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      sizingDeliveries: await prisma.sizingDelivery.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      pipeMovements: await prisma.pipeMovementLedger.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      tfoParties: await prisma.tFOParty.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      tfoDeliveries: await prisma.tFODelivery.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      tfoReceipts: await prisma.tFOReceipt.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      tfoEmptyRolls: await prisma.tFOEmptyRollTransaction.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      tfoAudits: await prisma.tFOAuditLog.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      tradeParties: await prisma.tradeParty.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      invoices: await prisma.invoice.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      payments: await prisma.payment.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      greySodas: await prisma.greySoda.count({ where: { factoryId: SBKT_FACTORY_ID } }),
      fabricDefectReports: await prisma.dailyFabricDefectReport.count({ where: { factoryId: SBKT_FACTORY_ID } }),
    });

    const pgBefore = await getPgCounts();
    const otherFactoriesBefore = await prisma.factory.count({ where: { id: { not: SBKT_FACTORY_ID } } });
    const otherUsersBefore = await prisma.user.count({
      where: { OR: [{ factoryId: { not: SBKT_FACTORY_ID } }, { factoryId: null }] },
    });

    // 3. Dry-run FK & Conflict validation
    const conflicts: string[] = [];
    const yarnIds = new Set(mYarns.map((d) => reqOid(d._id)));
    const fabricIds = new Set(mFabrics.map((d) => reqOid(d._id)));
    const machineIds = new Set(mMachines.map((d) => reqOid(d._id)));
    const empIds = new Set(mEmployees.map((d) => reqOid(d._id)));
    const sizingPartyIds = new Set(mSizingParties.map((d) => reqOid(d._id)));
    const sizingOrderIds = new Set(mSizingOrders.map((d) => reqOid(d._id)));
    const tfoPartyIds = new Set(mTfoParties.map((d) => reqOid(d._id)));
    const tradePartyIds = new Set(mTradeParties.map((d) => reqOid(d._id)));

    // Check cross-factory user email collisions
    const otherPgUsers = await prisma.user.findMany({
      where: { OR: [{ factoryId: { not: SBKT_FACTORY_ID } }, { factoryId: null }] },
      select: { id: true, email: true, factoryId: true },
    });
    for (const u of mUsers) {
      const email = String(u.email).toLowerCase();
      const collision = otherPgUsers.find((ou) => ou.email.toLowerCase() === email);
      if (collision) {
        conflicts.push(`User email collision: ${email} already exists in Neon under factoryId=${collision.factoryId}`);
      }
    }

    for (const f of mFabrics) {
      if (!yarnIds.has(reqOid(f.warpYarnId))) conflicts.push(`Fabric ${f._id} references missing warpYarnId ${f.warpYarnId}`);
      if (!yarnIds.has(reqOid(f.weftYarnId))) conflicts.push(`Fabric ${f._id} references missing weftYarnId ${f.weftYarnId}`);
    }
    for (const m of mMachines) {
      if (!fabricIds.has(reqOid(m.fabricId))) conflicts.push(`Machine ${m._id} references missing fabricId ${m.fabricId}`);
    }
    for (const ps of mProdSheets) {
      for (const e of Array.isArray(ps.entries) ? ps.entries : []) {
        if (!machineIds.has(reqOid(e.machineId))) {
          conflicts.push(`ProductionSheet ${ps._id} entry references missing machineId ${e.machineId}`);
        }
      }
    }
    for (const as of mAttSheets) {
      for (const e of Array.isArray(as.entries) ? as.entries : []) {
        if (!empIds.has(reqOid(e.employeeId))) {
          conflicts.push(`AttendanceSheet ${as._id} entry references missing employeeId ${e.employeeId}`);
        }
      }
    }
    for (const o of mSizingOrders) {
      if (!sizingPartyIds.has(reqOid(o.partyId))) conflicts.push(`SizingOrder ${o._id} references missing partyId ${o.partyId}`);
    }
    for (const pk of mSizingPickups) {
      if (!sizingOrderIds.has(reqOid(pk.orderId))) conflicts.push(`SizingPipePickup ${pk._id} references missing orderId ${pk.orderId}`);
    }
    for (const dl of mSizingDeliveries) {
      if (!sizingOrderIds.has(reqOid(dl.orderId))) conflicts.push(`SizingDelivery ${dl._id} references missing orderId ${dl.orderId}`);
    }
    for (const td of mTfoDeliveries) {
      if (!tfoPartyIds.has(reqOid(td.partyId))) conflicts.push(`TFODelivery ${td._id} references missing partyId ${td.partyId}`);
    }
    for (const gs of mGreySodas) {
      if (!tradePartyIds.has(reqOid(gs.billPartyId))) conflicts.push(`GreySoda ${gs._id} references missing billPartyId ${gs.billPartyId}`);
      if (!tradePartyIds.has(reqOid(gs.deliveryToPartyId))) conflicts.push(`GreySoda ${gs._id} references missing deliveryToPartyId ${gs.deliveryToPartyId}`);
    }

    console.log('\n--- Dry-Run / Pre-Migration Comparison (MongoDB SBKT01 vs Neon SBKT01) ---');
    const summaryPairs: Array<[string, string, number, number]> = [
      ['factories', 'factories', 1, pgBefore.factories],
      ['users', 'users', mUsers.length, pgBefore.users],
      ['auditlogs', 'audit_logs', mAuditLogs.length, pgBefore.auditLogs],
      ['yarns', 'yarns', mYarns.length, pgBefore.yarns],
      ['fabrics', 'fabrics', mFabrics.length, pgBefore.fabrics],
      ['beams', 'beams', mBeams.length, pgBefore.beams],
      ['beamloadinghistories', 'beam_loading_histories', mBeamHistories.length, pgBefore.beamHistories],
      ['machines', 'machines', mMachines.length, pgBefore.machines],
      ['productionsheets', 'production_sheets', mProdSheets.length, pgBefore.productionSheets],
      ['productionsheets.entries', 'production_entries', mProdEntriesCount, pgBefore.productionEntries],
      ['employees', 'employees', mEmployees.length, pgBefore.employees],
      ['attendancesheets', 'attendance_sheets', mAttSheets.length, pgBefore.attendanceSheets],
      ['attendancesheets.entries', 'attendance_entries', mAttEntriesCount, pgBefore.attendanceEntries],
      ['advanceledgers', 'advance_ledgers', mAdvances.length, pgBefore.advances],
      ['payrollsettings', 'payroll_settings', mPayrollSettings.length, pgBefore.payrollSettings],
      ['salaryoverrides', 'salary_overrides', mSalaryOverrides.length, pgBefore.salaryOverrides],
      ['salarypayments', 'salary_payments', mSalaryPayments.length, pgBefore.salaryPayments],
      ['sizingparties', 'sizing_parties', mSizingParties.length, pgBefore.sizingParties],
      ['sizingorders', 'sizing_orders', mSizingOrders.length, pgBefore.sizingOrders],
      ['sizingpipepickups', 'sizing_pipe_pickups', mSizingPickups.length, pgBefore.sizingPickups],
      ['sizingdeliveries', 'sizing_deliveries', mSizingDeliveries.length, pgBefore.sizingDeliveries],
      ['pipemovementledgers', 'pipe_movement_ledgers', mPipeMovements.length, pgBefore.pipeMovements],
      ['tfoparties', 'tfo_parties', mTfoParties.length, pgBefore.tfoParties],
      ['tfodeliveries', 'tfo_deliveries', mTfoDeliveries.length, pgBefore.tfoDeliveries],
      ['tforeceipts', 'tfo_receipts', mTfoReceipts.length, pgBefore.tfoReceipts],
      ['tfoemptyrolltransactions', 'tfo_empty_roll_transactions', mTfoEmptyRolls.length, pgBefore.tfoEmptyRolls],
      ['tfoauditlogs', 'tfo_audit_logs', mTfoAudits.length, pgBefore.tfoAudits],
      ['tradeparties', 'trade_parties', mTradeParties.length, pgBefore.tradeParties],
      ['invoices', 'invoices', mInvoices.length, pgBefore.invoices],
      ['payments', 'payments', mPayments.length, pgBefore.payments],
      ['greysodas', 'grey_sodas', mGreySodas.length, pgBefore.greySodas],
    ];

    for (const [mc, pt, mCnt, pgCnt] of summaryPairs) {
      console.log(`  ${mc.padEnd(26)} -> ${pt.padEnd(28)} | Mongo=${String(mCnt).padStart(4)} | Neon(before)=${String(pgCnt).padStart(4)}`);
    }

    console.log(`\nOther Neon factories untouched: ${otherFactoriesBefore} factories, ${otherUsersBefore} non-SBKT01 users.`);
    console.log(`FK / Constraint Conflicts Detected: ${conflicts.length}`);
    if (conflicts.length > 0) {
      for (const c of conflicts) console.log(`  ! ${c}`);
    }

    if (isDryRun) {
      console.log('\nDRY RUN COMPLETE: No database changes were made.');
      return;
    }

    if (conflicts.length > 0) {
      throw new Error(`Aborting --execute due to ${conflicts.length} FK/conflict(s).`);
    }

    // 4. EXECUTE MODE: Step 1 — Pre-migration ZIP backup of existing Neon SBKT01
    if (pgBefore.factories > 0) {
      const backupsDir = path.resolve(__dirname, '../../backups');
      fs.mkdirSync(backupsDir, { recursive: true });
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = path.join(backupsDir, `sbkt01-pre-migration-${ts}.zip`);
      const { buffer, manifest } = await backupService.createBackup(SBKT_FACTORY_ID, 'SUPER_ADMIN');
      fs.writeFileSync(backupPath, buffer);
      console.log(`\nPre-migration Neon SBKT01 backup saved: ${backupPath} (${manifest.totalRecords} records)`);
    }

    // 5. EXECUTE MODE: Step 2 & 3 — Atomic Replace of ONLY SBKT01 inside a transaction
    await prisma.$transaction(
      async (tx) => {
        // Delete existing SBKT01 records in strict child-before-parent order
        await tx.dailyFabricDefectReport.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.productionSheet.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.beamLoadingHistory.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.machine.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.beam.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.fabric.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.yarn.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });

        await tx.salaryPayment.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.salaryOverride.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.advanceLedger.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.attendanceSheet.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.payrollSettings.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.employee.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });

        await tx.pipeMovementLedger.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.sizingDelivery.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.sizingPipePickup.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.sizingOrder.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.sizingParty.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });

        await tx.tFOAuditLog.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.tFOEmptyRollTransaction.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.tFOReceipt.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.tFODelivery.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.tFOParty.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });

        await tx.greySoda.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.payment.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.invoice.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.tradeParty.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });

        await tx.auditLog.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });
        await tx.user.deleteMany({ where: { factoryId: SBKT_FACTORY_ID } });

        // Upsert Factory SBKT01
        await tx.factory.upsert({
          where: { id: SBKT_FACTORY_ID },
          update: {
            name: mongoFactory.name,
            code: mongoFactory.code,
            address: mongoFactory.address ?? null,
            phone: mongoFactory.phone ?? null,
            email: mongoFactory.email ?? null,
            logo: mongoFactory.logo ?? null,
            timezone: mongoFactory.timezone || 'Asia/Kolkata',
            moduleAccess: (mongoFactory.moduleAccess ?? undefined) as Prisma.InputJsonValue | undefined,
            productionPreferences: (mongoFactory.productionPreferences ?? undefined) as Prisma.InputJsonValue | undefined,
            status: mongoFactory.status || 'ACTIVE',
            isActive: mongoFactory.isActive ?? true,
          },
          create: {
            id: SBKT_FACTORY_ID,
            name: mongoFactory.name,
            code: mongoFactory.code,
            address: mongoFactory.address ?? null,
            phone: mongoFactory.phone ?? null,
            email: mongoFactory.email ?? null,
            logo: mongoFactory.logo ?? null,
            timezone: mongoFactory.timezone || 'Asia/Kolkata',
            moduleAccess: (mongoFactory.moduleAccess ?? undefined) as Prisma.InputJsonValue | undefined,
            productionPreferences: (mongoFactory.productionPreferences ?? undefined) as Prisma.InputJsonValue | undefined,
            status: mongoFactory.status || 'ACTIVE',
            isActive: mongoFactory.isActive ?? true,
            createdAt: toDate(mongoFactory.createdAt),
            updatedAt: toDate(mongoFactory.updatedAt),
          },
        });

        // Users
        for (const doc of mUsers) {
          await tx.user.create({
            data: {
              id: reqOid(doc._id),
              name: doc.name,
              email: String(doc.email).toLowerCase(),
              phone: doc.phone || '',
              passwordHash: doc.passwordHash,
              role: doc.role || 'VIEWER',
              factoryId: SBKT_FACTORY_ID,
              modulePermissions: (doc.modulePermissions ?? {}) as Prisma.InputJsonValue,
              preferences: (doc.preferences ?? undefined) as Prisma.InputJsonValue | undefined,
              isActive: doc.isActive ?? true,
              lastLoginAt: toOptDate(doc.lastLoginAt),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // Yarns
        for (const doc of mYarns) {
          await tx.yarn.create({
            data: {
              id: reqOid(doc._id),
              name: doc.name,
              normalizedName: (doc.normalizedName || doc.name || '').trim().toLowerCase(),
              denier: toNum(doc.denier),
              yarnType: doc.yarnType || 'BOTH',
              rate: toNum(doc.rate),
              rateUnit: doc.rateUnit || 'KG',
              description: doc.description ?? null,
              factoryId: SBKT_FACTORY_ID,
              isActive: doc.isActive ?? true,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // Fabrics
        for (const doc of mFabrics) {
          await tx.fabric.create({
            data: {
              id: reqOid(doc._id),
              name: doc.name,
              normalizedName: (doc.normalizedName || doc.name || '').trim().toLowerCase(),
              code: doc.code,
              normalizedCode: (doc.normalizedCode || doc.code || '').trim().toLowerCase(),
              warpYarnId: reqOid(doc.warpYarnId),
              weftYarnId: reqOid(doc.weftYarnId),
              ppi: toNum(doc.ppi),
              panno: toNum(doc.panno),
              wastagePercent: toNum(doc.wastagePercent),
              recommendedRpm: doc.recommendedRpm != null ? Number(doc.recommendedRpm) : null,
              description: doc.description ?? null,
              factoryId: SBKT_FACTORY_ID,
              isActive: doc.isActive ?? true,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // Beams
        for (const doc of mBeams) {
          await tx.beam.create({
            data: {
              id: reqOid(doc._id),
              beamNumber: doc.beamNumber,
              normalizedBeamNumber: (doc.normalizedBeamNumber || doc.beamNumber || '').trim().toUpperCase(),
              pipeNumber: doc.pipeNumber ?? null,
              factoryId: SBKT_FACTORY_ID,
              fabricId: reqOid(doc.fabricId),
              warpYarnId: reqOid(doc.warpYarnId),
              originalLengthMeters: toNum(doc.originalLengthMeters),
              remainingLengthMeters: toNum(doc.remainingLengthMeters),
              ends: Number(doc.ends ?? 0),
              widthInches: doc.widthInches != null ? toNum(doc.widthInches) : null,
              status: doc.status || 'IN_GODOWN',
              loadedMachineId: oid(doc.loadedMachineId),
              loadedMachineNumber: doc.loadedMachineNumber ?? null,
              loadedAt: toOptDate(doc.loadedAt),
              unloadedAt: toOptDate(doc.unloadedAt),
              alertAtMeters: doc.alertAtMeters != null ? toNum(doc.alertAtMeters) : 500,
              notes: doc.notes ?? null,
              isActive: doc.isActive ?? true,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // Machines
        for (const doc of mMachines) {
          await tx.machine.create({
            data: {
              id: reqOid(doc._id),
              machineNumber: doc.machineNumber,
              normalizedMachineNumber: (doc.normalizedMachineNumber || doc.machineNumber || '').trim().toUpperCase(),
              name: doc.name || doc.machineNumber,
              factoryId: SBKT_FACTORY_ID,
              fabricId: reqOid(doc.fabricId),
              loadedBeamId: oid(doc.loadedBeamId),
              loomType: doc.loomType || 'WATERJET',
              rpm: Number(doc.rpm ?? 0),
              ppi: toNum(doc.ppi),
              status: doc.status || 'STOPPED',
              notes: doc.notes ?? null,
              isActive: doc.isActive ?? true,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // BeamLoadingHistories
        for (const doc of mBeamHistories) {
          await tx.beamLoadingHistory.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              beamId: reqOid(doc.beamId),
              machineId: oid(doc.machineId),
              machineNumber: doc.machineNumber ?? null,
              loadedAt: toDate(doc.loadedAt),
              unloadedAt: toOptDate(doc.unloadedAt),
              startingMeters: toNum(doc.startingMeters),
              endingMeters: doc.endingMeters != null ? toNum(doc.endingMeters) : null,
              usedMeters: doc.usedMeters != null ? toNum(doc.usedMeters) : null,
              status: doc.status || 'LOADED',
              notes: doc.notes ?? null,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // ProductionSheets (+ entries)
        for (const doc of mProdSheets) {
          const entries: any[] = Array.isArray(doc.entries) ? doc.entries : [];
          await tx.productionSheet.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              productionDate: toDate(doc.productionDate),
              shift: doc.shift || 'DAY',
              shiftStart: toDate(doc.shiftStart, toDate(doc.productionDate)),
              shiftEnd: toDate(doc.shiftEnd, toDate(doc.productionDate)),
              shiftDurationHours: toNum(doc.shiftDurationHours || 12),
              totalProductionMeters: toNum(doc.totalProductionMeters),
              runningMachineCount: Number(doc.runningMachineCount ?? 0),
              stoppedMachineCount: Number(doc.stoppedMachineCount ?? 0),
              maintenanceMachineCount: Number(doc.maintenanceMachineCount ?? 0),
              averageEfficiency: doc.averageEfficiency != null ? toNum(doc.averageEfficiency) : null,
              notes: doc.notes ?? null,
              status: doc.status || 'DRAFT',
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              completedAt: toOptDate(doc.completedAt),
              completedBy: oid(doc.completedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
              entries: {
                create: entries.map((e: any) => ({
                  ...(oid(e._id) ? { id: oid(e._id)! } : {}),
                  factoryId: SBKT_FACTORY_ID,
                  machineId: reqOid(e.machineId),
                  machineNumberSnapshot: e.machineNumberSnapshot || '',
                  machineNameSnapshot: e.machineNameSnapshot ?? null,
                  fabricId: oid(e.fabricId),
                  fabricNameSnapshot: e.fabricNameSnapshot || 'NOT_ASSIGNED',
                  fabricCodeSnapshot: e.fabricCodeSnapshot ?? null,
                  isQualityUnlocked: Boolean(e.isQualityUnlocked),
                  shift: e.shift || doc.shift || 'DAY',
                  productionDate: toDate(e.productionDate, toDate(doc.productionDate)),
                  actualProductionMeters: toNum(e.actualProductionMeters),
                  efficiencyMode: e.efficiencyMode || 'AUTO',
                  efficiencyPercent: e.efficiencyPercent != null ? toNum(e.efficiencyPercent) : null,
                  rpmSnapshot: Number(e.rpmSnapshot ?? 0),
                  ppiSnapshot: toNum(e.ppiSnapshot),
                  shiftDurationHours: toNum(e.shiftDurationHours || doc.shiftDurationHours || 12),
                  theoreticalProductionMeters:
                    e.theoreticalProductionMeters != null ? toNum(e.theoreticalProductionMeters) : null,
                  machineStatusSnapshot: e.machineStatusSnapshot || 'RUNNING',
                  notes: e.notes ?? null,
                })),
              },
            },
          });
        }

        // Employees
        for (const doc of mEmployees) {
          await tx.employee.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              employeeId: String(doc.employeeId || '').trim().toUpperCase(),
              name: doc.name,
              mobileNumber: doc.mobileNumber || '',
              joiningDate: toDate(doc.joiningDate),
              address: doc.address ?? null,
              photo: doc.photo ?? null,
              photoUrl: doc.photoUrl ?? null,
              photoPublicId: doc.photoPublicId ?? null,
              role: doc.role || 'KARIGAR',
              otherRoleDescription: doc.otherRoleDescription ?? null,
              employmentStatus: doc.employmentStatus || 'ACTIVE',
              inactiveDate: toOptDate(doc.inactiveDate),
              salaryType: doc.salaryType || 'DAILY_FIXED',
              dailyRate: doc.dailyRate != null ? toNum(doc.dailyRate) : null,
              perMachineRate: doc.perMachineRate != null ? toNum(doc.perMachineRate) : null,
              isActive: doc.isActive ?? true,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // AttendanceSheets (+ entries)
        for (const doc of mAttSheets) {
          const entries: any[] = Array.isArray(doc.entries) ? doc.entries : [];
          await tx.attendanceSheet.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              attendanceDate: toDate(doc.attendanceDate),
              shift: doc.shift || 'DAY',
              totalEligible: Number(doc.totalEligible ?? entries.length),
              presentCount: Number(doc.presentCount ?? 0),
              absentCount: Number(doc.absentCount ?? 0),
              halfDayCount: Number(doc.halfDayCount ?? 0),
              totalUpad: toNum(doc.totalUpad),
              notes: doc.notes ?? null,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
              entries: {
                create: entries.map((e: any) => ({
                  ...(oid(e._id) ? { id: oid(e._id)! } : {}),
                  employeeId: reqOid(e.employeeId),
                  employeeIdSnapshot: e.employeeIdSnapshot || '',
                  employeeNameSnapshot: e.employeeNameSnapshot || '',
                  roleSnapshot: e.roleSnapshot || 'KARIGAR',
                  status: e.status || 'PRESENT',
                  machineCount: e.machineCount != null ? Number(e.machineCount) : null,
                  upadAmount: toNum(e.upadAmount),
                  salaryRateType: e.salaryRateType ?? null,
                  salaryRateValue: e.salaryRateValue != null ? toNum(e.salaryRateValue) : null,
                  calculatedGrossSalary: toNum(e.calculatedGrossSalary),
                  isGrossOverridden: Boolean(e.isGrossOverridden),
                  notes: e.notes ?? null,
                })),
              },
            },
          });
        }

        // AdvanceLedger
        for (const doc of mAdvances) {
          await tx.advanceLedger.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              employeeId: reqOid(doc.employeeId),
              amount: toNum(doc.amount),
              advanceDate: toDate(doc.advanceDate),
              attendanceDate: toOptDate(doc.attendanceDate),
              shift: doc.shift ?? null,
              attendanceSheetId: oid(doc.attendanceSheetId),
              attendanceEntryId: oid(doc.attendanceEntryId),
              source: doc.source || 'STANDALONE',
              status: doc.status || 'ACTIVE',
              cancelledAt: toOptDate(doc.cancelledAt),
              cancelledReason: doc.cancelledReason ?? null,
              notes: doc.notes ?? null,
              allocatedSalaryPeriod: doc.allocatedSalaryPeriod ?? null,
              isAllocated: Boolean(doc.isAllocated),
              createdBy: reqOid(doc.createdBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // PayrollSettings
        for (const doc of mPayrollSettings) {
          await tx.payrollSettings.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              defaultKarigarRatePerMachine:
                doc.defaultKarigarRatePerMachine != null ? toNum(doc.defaultKarigarRatePerMachine) : 100,
              defaultMasterDailyRate:
                doc.defaultMasterDailyRate != null ? toNum(doc.defaultMasterDailyRate) : 500,
              currencySymbol: doc.currencySymbol || '₹',
              currencyCode: doc.currencyCode || 'INR',
              updatedBy: oid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // SalaryOverrides
        for (const doc of mSalaryOverrides) {
          await tx.salaryOverride.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              employeeId: reqOid(doc.employeeId),
              period: doc.period,
              calculatedGrossSalary: toNum(doc.calculatedGrossSalary),
              grossEarnedOverride: toNum(doc.grossEarnedOverride),
              grossEarnedOverrideEnabled: doc.grossEarnedOverrideEnabled ?? true,
              grossEarnedOverrideBy: oid(doc.grossEarnedOverrideBy),
              grossEarnedOverrideAt: toOptDate(doc.grossEarnedOverrideAt),
              notes: doc.notes ?? doc.grossEarnedOverrideReason ?? null,
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // SalaryPayments
        for (const doc of mSalaryPayments) {
          const rawDate = doc.paymentDate || (doc.paidAt ? toDate(doc.paidAt).toISOString().slice(0, 10) : toDate(doc.createdAt).toISOString().slice(0, 10));
          await tx.salaryPayment.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              employeeId: reqOid(doc.employeeId),
              period: doc.period,
              paymentDate: String(rawDate).slice(0, 10),
              paymentMethod: doc.paymentMethod || doc.paymentMode || 'CASH',
              amount: toNum(doc.amount ?? doc.paidAmount),
              transactionReference: doc.transactionReference ?? doc.reference ?? null,
              chequeNumber: doc.chequeNumber ?? null,
              notes: doc.notes ?? null,
              recordedBy: reqOid(doc.recordedBy ?? doc.paidBy),
              recordedByName: doc.recordedByName ?? null,
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // Sizing Module
        for (const doc of mSizingParties) {
          await tx.sizingParty.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              name: doc.name,
              gstNumber: doc.gstNumber ?? null,
              contactPerson: doc.contactPerson ?? null,
              mobileNumber: doc.mobileNumber ?? null,
              address: doc.address ?? null,
              notes: doc.notes ?? null,
              isActive: doc.isActive ?? true,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        for (const doc of mSizingOrders) {
          await tx.sizingOrder.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              orderNumber: doc.orderNumber,
              orderDate: toDate(doc.orderDate),
              partyId: reqOid(doc.partyId),
              partyNameSnapshot: doc.partyNameSnapshot || '',
              gstNumber: doc.gstNumber ?? null,
              itemName: doc.itemName || '',
              pipeSize: doc.pipeSize || '',
              ends: Number(doc.ends ?? 0),
              width: String(doc.width ?? ''),
              numberOfBeams: Number(doc.numberOfBeams ?? 0),
              lengthMeters: toNum(doc.lengthMeters),
              rate: toNum(doc.rate),
              remarks: doc.remarks ?? null,
              originalMessage: doc.originalMessage ?? null,
              status: doc.status || 'PENDING_PICKUP',
              totalPipesOrdered: Number(doc.totalPipesOrdered ?? 0),
              totalPipesIssued: Number(doc.totalPipesIssued ?? 0),
              totalPipesReturned: Number(doc.totalPipesReturned ?? 0),
              totalBeamsDelivered: Number(doc.totalBeamsDelivered ?? 0),
              totalLengthDelivered: toNum(doc.totalLengthDelivered),
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        for (const doc of mSizingPickups) {
          await tx.sizingPipePickup.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              orderId: reqOid(doc.orderId),
              orderNumber: doc.orderNumber || '',
              partyId: reqOid(doc.partyId),
              partyName: doc.partyName || '',
              pickupDate: toDate(doc.pickupDate),
              challanNumber: doc.challanNumber || '',
              tempoNumber: doc.tempoNumber || '',
              pipeNumbers: Array.isArray(doc.pipeNumbers) ? doc.pipeNumbers.map(String) : [],
              numberOfPipes: Number(doc.numberOfPipes ?? 0),
              remarks: doc.remarks ?? null,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        for (const doc of mSizingDeliveries) {
          await tx.sizingDelivery.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              orderId: reqOid(doc.orderId),
              orderNumber: doc.orderNumber || '',
              partyId: reqOid(doc.partyId),
              partyName: doc.partyName || '',
              deliveryDate: toDate(doc.deliveryDate),
              deliveryChallanNumber: doc.deliveryChallanNumber || '',
              tempoNumber: doc.tempoNumber || '',
              numberOfBeamsDelivered: Number(doc.numberOfBeamsDelivered ?? 0),
              pipeNumbersReturned: Array.isArray(doc.pipeNumbersReturned) ? doc.pipeNumbersReturned.map(String) : [],
              lengthReceivedMeters: toNum(doc.lengthReceivedMeters),
              remarks: doc.remarks ?? null,
              attachmentUrl: doc.attachmentUrl ?? null,
              attachmentPublicId: doc.attachmentPublicId ?? null,
              createdBy: reqOid(doc.createdBy),
              updatedBy: reqOid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        for (const doc of mPipeMovements) {
          await tx.pipeMovementLedger.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              pipeNumber: String(doc.pipeNumber || ''),
              orderId: reqOid(doc.orderId),
              orderNumber: doc.orderNumber || '',
              partyId: reqOid(doc.partyId),
              partyName: doc.partyName || '',
              movementType: doc.movementType,
              movementDate: toDate(doc.movementDate),
              challanNumber: doc.challanNumber || '',
              tempoNumber: doc.tempoNumber ?? null,
              referenceType: doc.referenceType,
              referenceId: reqOid(doc.referenceId),
              notes: doc.notes ?? null,
              createdBy: reqOid(doc.createdBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        // TFO Module
        for (const doc of mTfoParties) {
          await tx.tFOParty.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              name: doc.name,
              contactPerson: String(doc.contactPerson ?? ''),
              phone: String(doc.phone ?? ''),
              address: String(doc.address ?? ''),
              gstNumber: String(doc.gstNumber ?? ''),
              notes: String(doc.notes ?? ''),
              shortagePercentage: toNum(doc.shortagePercentage),
              isActive: doc.isActive ?? true,
              createdBy: oid(doc.createdBy),
              updatedBy: oid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        for (const doc of mTfoDeliveries) {
          const items: any[] = Array.isArray(doc.items) ? doc.items : [];
          await tx.tFODelivery.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              deliveryNumber: doc.deliveryNumber,
              partyId: reqOid(doc.partyId),
              deliveryDate: toDate(doc.deliveryDate),
              totalWeightKg: toNum(doc.totalWeightKg),
              emptyRollsGiven: Number(doc.emptyRollsGiven ?? 0),
              shortagePercentage: toNum(doc.shortagePercentage),
              vehicleNumber: String(doc.vehicleNumber ?? ''),
              challanNumber: String(doc.challanNumber ?? ''),
              attachmentUrl: String(doc.attachmentUrl ?? ''),
              remarks: String(doc.remarks ?? ''),
              status: doc.status || 'OPEN',
              receivedWeightKg: toNum(doc.receivedWeightKg),
              receivedRolls: Number(doc.receivedRolls ?? 0),
              createdBy: oid(doc.createdBy),
              updatedBy: oid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
              items: {
                create: items.map((it: any) => ({
                  yarnQuality: String(it.yarnQuality || ''),
                  denier: toNum(it.denier),
                  requiredTpm: toNum(it.requiredTpm),
                  weightKg: toNum(it.weightKg),
                })),
              },
            },
          });
        }

        for (const doc of mTfoReceipts) {
          const items: any[] = Array.isArray(doc.items) ? doc.items : [];
          await tx.tFOReceipt.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              receiptNumber: doc.receiptNumber,
              deliveryId: reqOid(doc.deliveryId),
              partyId: reqOid(doc.partyId),
              receiptDate: toDate(doc.receiptDate),
              totalWeightKg: toNum(doc.totalWeightKg),
              finishedRolls: Number(doc.finishedRolls ?? 0),
              emptyRollsReturned: Number(doc.emptyRollsReturned ?? 0),
              attachmentUrl: String(doc.attachmentUrl ?? ''),
              remarks: String(doc.remarks ?? ''),
              idempotencyKey: doc.idempotencyKey ?? null,
              overrideOverDelivery: Boolean(doc.overrideOverDelivery),
              createdBy: oid(doc.createdBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
              items: {
                create: items.map((it: any) => ({
                  yarnQuality: String(it.yarnQuality || ''),
                  denier: toNum(it.denier),
                  requiredTpm: toNum(it.requiredTpm),
                  actualTpm: it.actualTpm != null ? toNum(it.actualTpm) : null,
                  finishedRolls: Number(it.finishedRolls ?? 0),
                  weightKg: toNum(it.weightKg),
                })),
              },
            },
          });
        }

        for (const doc of mTfoEmptyRolls) {
          await tx.tFOEmptyRollTransaction.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              transactionNumber: doc.transactionNumber,
              partyId: reqOid(doc.partyId),
              deliveryId: oid(doc.deliveryId),
              receiptId: oid(doc.receiptId),
              date: toDate(doc.date),
              transactionType: doc.transactionType,
              subType: doc.subType ?? null,
              quantity: Number(doc.quantity ?? 0),
              machineNumber: String(doc.machineNumber ?? ''),
              reason: String(doc.reason ?? ''),
              remarks: String(doc.remarks ?? ''),
              createdBy: oid(doc.createdBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        for (const doc of mTfoAudits) {
          await tx.tFOAuditLog.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              entityType: doc.entityType,
              entityId: reqOid(doc.entityId),
              referenceNumber: String(doc.referenceNumber ?? ''),
              action: doc.action,
              previousState: (doc.previousState ?? undefined) as Prisma.InputJsonValue | undefined,
              newState: (doc.newState ?? undefined) as Prisma.InputJsonValue | undefined,
              reason: String(doc.reason ?? ''),
              performedBy: oid(doc.performedBy),
              performedByName: String(doc.performedByName ?? ''),
              timestamp: toDate(doc.timestamp ?? doc.createdAt),
              createdAt: toDate(doc.createdAt),
            },
          });
        }

        // Sales & Purchase Module
        for (const doc of mTradeParties) {
          await tx.tradeParty.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              name: doc.name,
              partyType: doc.partyType || 'BOTH',
              gstin: String(doc.gstin ?? ''),
              panNumber: String(doc.panNumber ?? ''),
              contactPerson: String(doc.contactPerson ?? ''),
              phone: String(doc.phone ?? ''),
              email: String(doc.email ?? ''),
              address: String(doc.address ?? ''),
              city: String(doc.city ?? ''),
              state: String(doc.state ?? 'Gujarat'),
              placeOfSupply: String(doc.placeOfSupply ?? '24-Gujarat'),
              pincode: String(doc.pincode ?? ''),
              defaultPurchaseDueDays: Number(doc.defaultPurchaseDueDays ?? 19),
              defaultSalesDueDays: Number(doc.defaultSalesDueDays ?? 45),
              interestRate: toNum(doc.interestRate),
              openingBalance: toNum(doc.openingBalance),
              openingBalanceType: doc.openingBalanceType || 'CREDIT',
              notes: String(doc.notes ?? ''),
              isActive: doc.isActive ?? true,
              createdBy: oid(doc.createdBy),
              updatedBy: oid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }

        for (const doc of mInvoices) {
          const items: any[] = Array.isArray(doc.items) ? doc.items : [];
          const attachments: any[] = Array.isArray(doc.attachments) ? doc.attachments : [];
          await tx.invoice.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              invoiceType: doc.invoiceType,
              invoiceNumber: doc.invoiceNumber,
              invoiceDate: toDate(doc.invoiceDate),
              partyId: oid(doc.partyId),
              partyName: doc.partyName || '',
              partyGstin: String(doc.partyGstin ?? ''),
              partyAddress: String(doc.partyAddress ?? ''),
              placeOfSupply: String(doc.placeOfSupply ?? '24-Gujarat'),
              dueDays: Number(doc.dueDays ?? 19),
              dueDate: toDate(doc.dueDate, toDate(doc.invoiceDate)),
              paymentTerms: String(doc.paymentTerms ?? ''),
              challanNo: String(doc.challanNo ?? ''),
              challanDate: toOptDate(doc.challanDate),
              orderNo: String(doc.orderNo ?? ''),
              orderDate: toOptDate(doc.orderDate),
              freight: toNum(doc.freight),
              buyerName: String(doc.buyerName ?? ''),
              buyerGstin: String(doc.buyerGstin ?? ''),
              buyerAddress: String(doc.buyerAddress ?? ''),
              consigneeName: String(doc.consigneeName ?? ''),
              consigneeGstin: String(doc.consigneeGstin ?? ''),
              consigneeAddress: String(doc.consigneeAddress ?? ''),
              issuerName: String(doc.issuerName ?? ''),
              issuerGstin: String(doc.issuerGstin ?? ''),
              issuerAddress: String(doc.issuerAddress ?? ''),
              subtotal: toNum(doc.subtotal),
              totalDiscount: toNum(doc.totalDiscount),
              taxableAmount: toNum(doc.taxableAmount),
              cgstTotal: toNum(doc.cgstTotal),
              sgstTotal: toNum(doc.sgstTotal),
              igstTotal: toNum(doc.igstTotal),
              otherCharges: toNum(doc.otherCharges),
              roundOff: toNum(doc.roundOff),
              grandTotal: toNum(doc.grandTotal),
              paidAmount: toNum(doc.paidAmount),
              outstandingAmount: toNum(doc.outstandingAmount),
              status: doc.status || 'UNPAID',
              overdueDays: Number(doc.overdueDays ?? 0),
              interestEnabled: Boolean(doc.interestEnabled),
              interestRate: toNum(doc.interestRate),
              interestGraceDays: Number(doc.interestGraceDays ?? 0),
              interestAmount: toNum(doc.interestAmount),
              interestHistory: (doc.interestHistory ?? []) as Prisma.InputJsonValue,
              ocrExtracted: Boolean(doc.ocrExtracted),
              ocrConfidence: doc.ocrConfidence ?? null,
              ocrWarnings: Array.isArray(doc.ocrWarnings) ? doc.ocrWarnings.map(String) : [],
              internalRemarks: String(doc.internalRemarks ?? ''),
              isActive: doc.isActive ?? true,
              createdBy: oid(doc.createdBy),
              updatedBy: oid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
              items: {
                create: items.map((it: any) => ({
                  itemName: String(it.itemName || ''),
                  hsnSac: String(it.hsnSac ?? ''),
                  description: String(it.description ?? ''),
                  quantity: toNum(it.quantity ?? 1),
                  unit: String(it.unit ?? 'MTR'),
                  rate: toNum(it.rate),
                  discount: toNum(it.discount),
                  taxableAmount: toNum(it.taxableAmount),
                  gstPercentage: toNum(it.gstPercentage ?? 5),
                  cgst: toNum(it.cgst),
                  sgst: toNum(it.sgst),
                  igst: toNum(it.igst),
                  totalAmount: toNum(it.totalAmount),
                  yarnId: oid(it.yarnId),
                  yarnName: String(it.yarnName ?? ''),
                  isYarn: Boolean(it.isYarn),
                  lotNo: String(it.lotNo ?? ''),
                  grade: String(it.grade ?? ''),
                  carton: String(it.carton ?? ''),
                  weight: toNum(it.weight),
                })),
              },
              attachments: {
                create: attachments.map((att: any) => ({
                  driveFileId: String(att.driveFileId ?? ''),
                  driveViewLink: String(att.driveViewLink ?? ''),
                  originalName: String(att.originalName || ''),
                  mimeType: String(att.mimeType || 'application/octet-stream'),
                  size: Number(att.size ?? 0),
                  uploadDate: toDate(att.uploadDate),
                  category: att.category || 'OTHER',
                  isDriveStorage: Boolean(att.isDriveStorage),
                  localPath: String(att.localPath ?? ''),
                  uploadedBy: oid(att.uploadedBy),
                })),
              },
            },
          });
        }

        for (const doc of mPayments) {
          const proofs: any[] = Array.isArray(doc.proofAttachments) ? doc.proofAttachments : [];
          await tx.payment.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              invoiceId: reqOid(doc.invoiceId),
              partyId: oid(doc.partyId),
              paymentType: doc.paymentType,
              paymentDate: toDate(doc.paymentDate),
              amount: toNum(doc.amount),
              paymentMode: doc.paymentMode || 'RTGS',
              bankName: String(doc.bankName ?? ''),
              transactionRef: String(doc.transactionRef ?? ''),
              chequeNumber: String(doc.chequeNumber ?? ''),
              remarks: String(doc.remarks ?? ''),
              createdBy: oid(doc.createdBy),
              updatedBy: oid(doc.updatedBy),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
              proofAttachments: {
                create: proofs.map((att: any) => ({
                  driveFileId: String(att.driveFileId ?? ''),
                  driveViewLink: String(att.driveViewLink ?? ''),
                  originalName: String(att.originalName || ''),
                  mimeType: String(att.mimeType || 'application/octet-stream'),
                  size: Number(att.size ?? 0),
                  uploadDate: toDate(att.uploadDate),
                  category: att.category || 'PAYMENT_PROOF',
                  isDriveStorage: Boolean(att.isDriveStorage),
                  localPath: String(att.localPath ?? ''),
                  uploadedBy: oid(att.uploadedBy),
                })),
              },
            },
          });
        }

        // Grey Soda
        for (const doc of mGreySodas) {
          await tx.greySoda.create({
            data: {
              id: reqOid(doc._id),
              factoryId: SBKT_FACTORY_ID,
              sodaNumber: doc.sodaNumber,
              sodaDate: toDate(doc.sodaDate),
              billPartyId: reqOid(doc.billPartyId),
              billPartyName: doc.billPartyName || '',
              billPartyGST: String(doc.billPartyGST ?? ''),
              billPartyAddress: String(doc.billPartyAddress ?? ''),
              deliveryToPartyId: reqOid(doc.deliveryToPartyId),
              deliveryToPartyName: doc.deliveryToPartyName || '',
              deliveryToGST: String(doc.deliveryToGST ?? ''),
              deliveryAddressType: doc.deliveryAddressType || 'SAME_AS_BILL_PARTY',
              deliveryAddress: String(doc.deliveryAddress ?? ''),
              rate: toNum(doc.rate),
              gstPercentage: toNum(doc.gstPercentage),
              challanAmount: toNum(doc.challanAmount),
              numberOfChallans: Number(doc.numberOfChallans ?? 0),
              totalChallanAmount: toNum(doc.totalChallanAmount),
              paymentTerms: doc.paymentTerms || 'NET',
              deliveryStatus: doc.deliveryStatus || 'PENDING',
              brokerName: String(doc.brokerName ?? ''),
              originalSodaMessage: String(doc.originalSodaMessage ?? ''),
              createdBy: oid(doc.createdBy),
              createdByName: String(doc.createdByName ?? ''),
              updatedBy: oid(doc.updatedBy),
              updatedByName: String(doc.updatedByName ?? ''),
              createdAt: toDate(doc.createdAt),
              updatedAt: toDate(doc.updatedAt),
            },
          });
        }
      },
      { timeout: 120000 },
    );

    // 6. Post-migration verification
    const pgAfter = await getPgCounts();
    const otherFactoriesAfter = await prisma.factory.count({ where: { id: { not: SBKT_FACTORY_ID } } });
    const otherUsersAfter = await prisma.user.count({
      where: { OR: [{ factoryId: { not: SBKT_FACTORY_ID } }, { factoryId: null }] },
    });

    const mTotalMeters = mProdSheets.reduce((s, d) => s + Number(d.totalProductionMeters || 0), 0);
    const pgProdSheetsAfter = await prisma.productionSheet.findMany({
      where: { factoryId: SBKT_FACTORY_ID },
      select: { totalProductionMeters: true },
    });
    const pgTotalMeters = pgProdSheetsAfter.reduce((s, d) => s + Number(d.totalProductionMeters || 0), 0);

    console.log('\n=== POST-MIGRATION VERIFICATION ===');
    console.log(`Production Total Meters -> Mongo: ${mTotalMeters.toFixed(2)} | Neon: ${pgTotalMeters.toFixed(2)}`);
    console.log(`Other factories untouched: ${otherFactoriesBefore === otherFactoriesAfter} (${otherFactoriesAfter})`);
    console.log(`Other users untouched:     ${otherUsersBefore === otherUsersAfter} (${otherUsersAfter})`);
    console.log('Neon SBKT01 Counts After:', JSON.stringify(pgAfter, null, 2));
  } finally {
    await mongoClient.close();
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
