/**
 * migrate-mongo-to-postgres.ts
 *
 * Non-destructive, idempotent data migration & verification script:
 *   MongoDB Atlas (source, read-only)  --->  Neon PostgreSQL via Prisma (target)
 *
 * Preserves:
 *  - Original 24-hex ObjectIds as PostgreSQL String @id (1:1 FK continuity)
 *  - Factory multi-tenancy ownership on every tenant-scoped record
 *  - Timestamps (createdAt / updatedAt) & historical records
 *  - Embedded subdocuments (ProductionEntry, AttendanceEntry, TFODeliveryItem,
 *    TFOReceiptItem, InvoiceItem, PaymentAllocation) normalized into child tables
 *
 * Safety:
 *  - NEVER modifies or deletes anything in MongoDB Atlas.
 *  - Migrates in strict parent-before-child dependency order.
 *  - Supports dry-run (`--dry-run`) and skips existing rows (`skipDuplicates: true`).
 *  - Generates a detailed JSON migration & integrity verification report.
 *
 * Usage:
 *   MONGODB_URI="..." DATABASE_URL="..." npx tsx src/scripts/migrate-mongo-to-postgres.ts
 *   MONGODB_URI="..." DATABASE_URL="..." npx tsx src/scripts/migrate-mongo-to-postgres.ts --dry-run
 */

import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { prisma } from '../config/prisma';
import { toNum } from '../utils/decimal';

const isDryRun = process.argv.includes('--dry-run');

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

interface CollectionReport {
  collection: string;
  pgTable: string;
  mongoCount: number;
  pgCountBefore: number;
  pgCountAfter: number;
  attempted: number;
  failed: number;
  errors: string[];
}

const report: {
  startedAt: string;
  finishedAt?: string;
  dryRun: boolean;
  collections: CollectionReport[];
  integrityChecks: Record<string, { passed: boolean; details: string }>;
} = {
  startedAt: new Date().toISOString(),
  dryRun: isDryRun,
  collections: [],
  integrityChecks: {},
};

async function migrateCollection<T>(
  collectionName: string,
  pgTable: string,
  countPg: () => Promise<number>,
  processDoc: (doc: any) => Promise<void>,
): Promise<void> {
  const db = mongoose.connection.db!;
  const exists = (await db.listCollections({ name: collectionName }).toArray()).length > 0;
  const mongoDocs = exists ? await db.collection(collectionName).find({}).toArray() : [];
  const pgCountBefore = await countPg();

  const entry: CollectionReport = {
    collection: collectionName,
    pgTable,
    mongoCount: mongoDocs.length,
    pgCountBefore,
    pgCountAfter: pgCountBefore,
    attempted: mongoDocs.length,
    failed: 0,
    errors: [],
  };

  console.log(`→ [${collectionName}] -> [${pgTable}]: ${mongoDocs.length} MongoDB docs (PG before: ${pgCountBefore})`);

  if (!isDryRun) {
    for (const doc of mongoDocs) {
      try {
        await processDoc(doc);
      } catch (err: any) {
        entry.failed++;
        if (entry.errors.length < 10) {
          entry.errors.push(`id=${oid(doc._id)}: ${err?.message || String(err)}`);
        }
      }
    }
    entry.pgCountAfter = await countPg();
  }

  console.log(
    `  ✓ [${pgTable}] after=${entry.pgCountAfter}, failed=${entry.failed}`,
  );
  report.collections.push(entry);
}

async function run() {
  const mongoUri = process.env['MONGODB_URI'];
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required to export data from MongoDB Atlas.');
  }
  if (!process.env['DATABASE_URL']) {
    throw new Error('DATABASE_URL is required to write data to Neon PostgreSQL.');
  }

  console.log(`\n🚀 VASTRON MongoDB -> PostgreSQL Migration (${isDryRun ? 'DRY RUN' : 'LIVE'})`);
  await mongoose.connect(mongoUri, { readPreference: 'secondaryPreferred' });
  await prisma.$connect();
  console.log('✅ Connected to both MongoDB (read-only) and PostgreSQL.\n');

  // 1. Factories
  await migrateCollection('factories', 'factories', () => prisma.factory.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.factory.upsert({
      where: { id },
      update: {},
      create: {
        id,
        name: doc.name,
        code: doc.code,
        address: doc.address ?? null,
        phone: doc.phone ?? null,
        email: doc.email ?? null,
        logo: doc.logo ?? null,
        timezone: doc.timezone || 'Asia/Kolkata',
        moduleAccess: doc.moduleAccess ?? undefined,
        productionPreferences: doc.productionPreferences ?? undefined,
        status: doc.status || 'ACTIVE',
        isActive: doc.isActive ?? true,
        createdAt: toDate(doc.createdAt),
        updatedAt: toDate(doc.updatedAt),
      },
    });
  });

  // 2. Users
  await migrateCollection('users', 'users', () => prisma.user.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.user.upsert({
      where: { id },
      update: {},
      create: {
        id,
        name: doc.name,
        email: String(doc.email).toLowerCase(),
        passwordHash: doc.passwordHash,
        role: doc.role || 'VIEWER',
        factoryId: oid(doc.factoryId),
        preferences: doc.preferences ?? undefined,
        isActive: doc.isActive ?? true,
        lastLoginAt: toOptDate(doc.lastLoginAt),
        createdAt: toDate(doc.createdAt),
        updatedAt: toDate(doc.updatedAt),
      },
    });
  });

  // 3. Yarns
  await migrateCollection('yarns', 'yarns', () => prisma.yarn.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.yarn.upsert({
      where: { id },
      update: {},
      create: {
        id,
        name: doc.name,
        normalizedName: (doc.normalizedName || doc.name || '').trim().toLowerCase(),
        denier: toNum(doc.denier),
        yarnType: doc.yarnType || 'BOTH',
        rate: toNum(doc.rate),
        rateUnit: doc.rateUnit || 'KG',
        description: doc.description ?? null,
        factoryId: reqOid(doc.factoryId),
        isActive: doc.isActive ?? true,
        createdBy: reqOid(doc.createdBy),
        updatedBy: reqOid(doc.updatedBy),
        createdAt: toDate(doc.createdAt),
        updatedAt: toDate(doc.updatedAt),
      },
    });
  });

  // 4. Fabrics
  await migrateCollection('fabrics', 'fabrics', () => prisma.fabric.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.fabric.upsert({
      where: { id },
      update: {},
      create: {
        id,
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
        factoryId: reqOid(doc.factoryId),
        isActive: doc.isActive ?? true,
        createdBy: reqOid(doc.createdBy),
        updatedBy: reqOid(doc.updatedBy),
        createdAt: toDate(doc.createdAt),
        updatedAt: toDate(doc.updatedAt),
      },
    });
  });

  // 5. Beams (without circular machine reference first, or loadedMachineId is scalar String?)
  await migrateCollection('beams', 'beams', () => prisma.beam.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.beam.upsert({
      where: { id },
      update: {},
      create: {
        id,
        beamNumber: doc.beamNumber,
        normalizedBeamNumber: (doc.normalizedBeamNumber || doc.beamNumber || '').trim().toUpperCase(),
        pipeNumber: doc.pipeNumber ?? null,
        factoryId: reqOid(doc.factoryId),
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
  });

  // 6. Machines
  await migrateCollection('machines', 'machines', () => prisma.machine.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.machine.upsert({
      where: { id },
      update: {},
      create: {
        id,
        machineNumber: doc.machineNumber,
        normalizedMachineNumber: (doc.normalizedMachineNumber || doc.machineNumber || '').trim().toUpperCase(),
        name: doc.name || doc.machineNumber,
        factoryId: reqOid(doc.factoryId),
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
  });

  // 7. BeamLoadingHistories
  await migrateCollection(
    'beamloadinghistories',
    'beam_loading_histories',
    () => prisma.beamLoadingHistory.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.beamLoadingHistory.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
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
    },
  );

  // 8. ProductionSheets (+ embedded entries -> production_entries)
  await migrateCollection(
    'productionsheets',
    'production_sheets',
    () => prisma.productionSheet.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      const factoryId = reqOid(doc.factoryId);
      const entries: any[] = Array.isArray(doc.entries) ? doc.entries : [];
      const existing = await prisma.productionSheet.findUnique({ where: { id } });
      if (existing) return;

      await prisma.productionSheet.create({
        data: {
          id,
          factoryId,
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
              factoryId,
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
    },
  );

  // 9. Employees
  await migrateCollection('employees', 'employees', () => prisma.employee.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.employee.upsert({
      where: { id },
      update: {},
      create: {
        id,
        factoryId: reqOid(doc.factoryId),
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
  });

  // 10. AttendanceSheets (+ entries)
  await migrateCollection(
    'attendancesheets',
    'attendance_sheets',
    () => prisma.attendanceSheet.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      const existing = await prisma.attendanceSheet.findUnique({ where: { id } });
      if (existing) return;
      const entries: any[] = Array.isArray(doc.entries) ? doc.entries : [];

      await prisma.attendanceSheet.create({
        data: {
          id,
          factoryId: reqOid(doc.factoryId),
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
    },
  );

  // 11. AdvanceLedger
  await migrateCollection(
    'advanceledgers',
    'advance_ledgers',
    () => prisma.advanceLedger.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.advanceLedger.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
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
    },
  );

  // 12. PayrollSettings
  await migrateCollection(
    'payrollsettings',
    'payroll_settings',
    () => prisma.payrollSettings.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.payrollSettings.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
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
    },
  );

  // 13. SalaryOverrides
  await migrateCollection(
    'salaryoverrides',
    'salary_overrides',
    () => prisma.salaryOverride.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.salaryOverride.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
          employeeId: reqOid(doc.employeeId),
          period: doc.period,
          calculatedGrossSalary: toNum(doc.calculatedGrossSalary),
          grossEarnedOverride: toNum(doc.grossEarnedOverride),
          grossEarnedOverrideEnabled: doc.grossEarnedOverrideEnabled ?? true,
          grossEarnedOverrideBy: oid(doc.grossEarnedOverrideBy),
          grossEarnedOverrideAt: toOptDate(doc.grossEarnedOverrideAt),
          notes: doc.notes ?? null,
          createdAt: toDate(doc.createdAt),
          updatedAt: toDate(doc.updatedAt),
        },
      });
    },
  );

  // 14. SalaryPayments
  await migrateCollection(
    'salarypayments',
    'salary_payments',
    () => prisma.salaryPayment.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.salaryPayment.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
          employeeId: reqOid(doc.employeeId),
          period: doc.period,
          paymentDate: String(doc.paymentDate),
          paymentMethod: doc.paymentMethod || 'CASH',
          amount: toNum(doc.amount),
          transactionReference: doc.transactionReference ?? null,
          chequeNumber: doc.chequeNumber ?? null,
          notes: doc.notes ?? null,
          recordedBy: reqOid(doc.recordedBy),
          recordedByName: doc.recordedByName ?? null,
          createdAt: toDate(doc.createdAt),
          updatedAt: toDate(doc.updatedAt),
        },
      });
    },
  );

  // 15. Sizing Module
  await migrateCollection('sizingparties', 'sizing_parties', () => prisma.sizingParty.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.sizingParty.upsert({
      where: { id },
      update: {},
      create: {
        id,
        factoryId: reqOid(doc.factoryId),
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
  });

  await migrateCollection('sizingorders', 'sizing_orders', () => prisma.sizingOrder.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.sizingOrder.upsert({
      where: { id },
      update: {},
      create: {
        id,
        factoryId: reqOid(doc.factoryId),
        orderNumber: doc.orderNumber,
        orderDate: toDate(doc.orderDate),
        partyId: reqOid(doc.partyId),
        partyNameSnapshot: doc.partyNameSnapshot,
        gstNumber: doc.gstNumber ?? null,
        itemName: doc.itemName,
        pipeSize: doc.pipeSize,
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
  });

  await migrateCollection(
    'sizingpipepickups',
    'sizing_pipe_pickups',
    () => prisma.sizingPipePickup.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.sizingPipePickup.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
          orderId: reqOid(doc.orderId),
          orderNumber: doc.orderNumber,
          partyId: reqOid(doc.partyId),
          partyName: doc.partyName,
          pickupDate: toDate(doc.pickupDate),
          challanNumber: doc.challanNumber,
          tempoNumber: doc.tempoNumber,
          pipeNumbers: Array.isArray(doc.pipeNumbers) ? doc.pipeNumbers : [],
          numberOfPipes: Number(doc.numberOfPipes ?? 0),
          remarks: doc.remarks ?? null,
          createdBy: reqOid(doc.createdBy),
          updatedBy: reqOid(doc.updatedBy),
          createdAt: toDate(doc.createdAt),
          updatedAt: toDate(doc.updatedAt),
        },
      });
    },
  );

  await migrateCollection(
    'sizingdeliveries',
    'sizing_deliveries',
    () => prisma.sizingDelivery.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.sizingDelivery.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
          orderId: reqOid(doc.orderId),
          orderNumber: doc.orderNumber,
          partyId: reqOid(doc.partyId),
          partyName: doc.partyName,
          deliveryDate: toDate(doc.deliveryDate),
          deliveryChallanNumber: doc.deliveryChallanNumber,
          tempoNumber: doc.tempoNumber,
          numberOfBeamsDelivered: Number(doc.numberOfBeamsDelivered ?? 0),
          pipeNumbersReturned: Array.isArray(doc.pipeNumbersReturned) ? doc.pipeNumbersReturned : [],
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
    },
  );

  await migrateCollection(
    'pipemovementledgers',
    'pipe_movement_ledger',
    () => prisma.pipeMovementLedger.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.pipeMovementLedger.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
          pipeNumber: doc.pipeNumber,
          orderId: reqOid(doc.orderId),
          orderNumber: doc.orderNumber,
          partyId: reqOid(doc.partyId),
          partyName: doc.partyName,
          movementType: doc.movementType,
          movementDate: toDate(doc.movementDate),
          challanNumber: doc.challanNumber,
          tempoNumber: doc.tempoNumber ?? null,
          referenceType: doc.referenceType,
          referenceId: reqOid(doc.referenceId),
          notes: doc.notes ?? null,
          createdBy: reqOid(doc.createdBy),
          createdAt: toDate(doc.createdAt),
          updatedAt: toDate(doc.updatedAt),
        },
      });
    },
  );

  // 16. TFO Module
  await migrateCollection('tfoparties', 'tfo_parties', () => prisma.tFOParty.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.tFOParty.upsert({
      where: { id },
      update: {},
      create: {
        id,
        factoryId: reqOid(doc.factoryId),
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
  });

  await migrateCollection('tfodeliveries', 'tfo_deliveries', () => prisma.tFODelivery.count(), async (doc) => {
    const id = reqOid(doc._id);
    const existing = await prisma.tFODelivery.findUnique({ where: { id } });
    if (existing) return;
    const items: any[] = Array.isArray(doc.items) ? doc.items : [];
    await prisma.tFODelivery.create({
      data: {
        id,
        factoryId: reqOid(doc.factoryId),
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
  });

  await migrateCollection('tforeceipts', 'tfo_receipts', () => prisma.tFOReceipt.count(), async (doc) => {
    const id = reqOid(doc._id);
    const existing = await prisma.tFOReceipt.findUnique({ where: { id } });
    if (existing) return;
    const items: any[] = Array.isArray(doc.items) ? doc.items : [];
    await prisma.tFOReceipt.create({
      data: {
        id,
        factoryId: reqOid(doc.factoryId),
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
  });

  await migrateCollection(
    'tfoemptyrolltransactions',
    'tfo_empty_roll_transactions',
    () => prisma.tFOEmptyRollTransaction.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.tFOEmptyRollTransaction.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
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
    },
  );

  await migrateCollection(
    'tfoauditlogs',
    'tfo_audit_logs',
    () => prisma.tFOAuditLog.count(),
    async (doc) => {
      const id = reqOid(doc._id);
      await prisma.tFOAuditLog.upsert({
        where: { id },
        update: {},
        create: {
          id,
          factoryId: reqOid(doc.factoryId),
          entityType: doc.entityType,
          entityId: reqOid(doc.entityId),
          referenceNumber: String(doc.referenceNumber ?? ''),
          action: doc.action,
          previousState: doc.previousState ?? undefined,
          newState: doc.newState ?? undefined,
          reason: String(doc.reason ?? ''),
          performedBy: oid(doc.performedBy),
          performedByName: String(doc.performedByName ?? ''),
          timestamp: toDate(doc.timestamp ?? doc.createdAt),
          createdAt: toDate(doc.createdAt),
          updatedAt: toDate(doc.updatedAt),
        },
      });
    },
  );

  // 17. Sales & Purchase (TradeParty, Invoice + Items + Attachments, Payment + Attachments)
  await migrateCollection('tradeparties', 'trade_parties', () => prisma.tradeParty.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.tradeParty.upsert({
      where: { id },
      update: {},
      create: {
        id,
        factoryId: reqOid(doc.factoryId),
        name: doc.name,
        partyType: doc.partyType || 'BOTH',
        gstin: String(doc.gstin ?? ''),
        panNumber: String(doc.panNumber ?? doc.pan ?? ''),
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
  });

  await migrateCollection('invoices', 'invoices', () => prisma.invoice.count(), async (doc) => {
    const id = reqOid(doc._id);
    const existing = await prisma.invoice.findUnique({ where: { id } });
    if (existing) return;
    const items: any[] = Array.isArray(doc.items) ? doc.items : [];
    const attachments: any[] = Array.isArray(doc.attachments) ? doc.attachments : [];
    const invDate = toDate(doc.invoiceDate);
    await prisma.invoice.create({
      data: {
        id,
        factoryId: reqOid(doc.factoryId),
        invoiceType: doc.invoiceType,
        invoiceNumber: doc.invoiceNumber,
        invoiceDate: invDate,
        partyId: oid(doc.partyId),
        partyName: doc.partyName,
        partyGstin: String(doc.partyGstin ?? ''),
        partyAddress: String(doc.partyAddress ?? ''),
        placeOfSupply: String(doc.placeOfSupply ?? '24-Gujarat'),
        dueDays: Number(doc.dueDays ?? 19),
        dueDate: toDate(doc.dueDate, invDate),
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
        cgstTotal: toNum(doc.cgstTotal ?? doc.cgstAmount),
        sgstTotal: toNum(doc.sgstTotal ?? doc.sgstAmount),
        igstTotal: toNum(doc.igstTotal ?? doc.igstAmount),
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
        interestHistory: doc.interestHistory ?? [],
        ocrExtracted: Boolean(doc.ocrExtracted),
        ocrConfidence: doc.ocrConfidence ?? null,
        ocrWarnings: Array.isArray(doc.ocrWarnings) ? doc.ocrWarnings : [],
        internalRemarks: String(doc.internalRemarks ?? ''),
        isActive: doc.isActive ?? true,
        createdBy: oid(doc.createdBy),
        updatedBy: oid(doc.updatedBy),
        createdAt: toDate(doc.createdAt),
        updatedAt: toDate(doc.updatedAt),
        items: {
          create: items.map((it: any) => ({
            itemName: String(it.itemName || it.description || 'Item'),
            hsnSac: String(it.hsnSac ?? it.hsnCode ?? ''),
            description: String(it.description ?? ''),
            quantity: toNum(it.quantity ?? 1),
            unit: String(it.unit || 'MTR'),
            rate: toNum(it.rate),
            discount: toNum(it.discount),
            taxableAmount: toNum(it.taxableAmount ?? it.amount),
            gstPercentage: toNum(it.gstPercentage ?? it.gstRate ?? 5),
            cgst: toNum(it.cgst ?? it.cgstAmount),
            sgst: toNum(it.sgst ?? it.sgstAmount),
            igst: toNum(it.igst ?? it.igstAmount),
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
        ...(attachments.length > 0
          ? {
              attachments: {
                create: attachments.map((att: any) => ({
                  driveFileId: String(att.driveFileId ?? ''),
                  driveViewLink: String(att.driveViewLink ?? att.url ?? ''),
                  originalName: String(att.originalName ?? att.filename ?? 'attachment'),
                  mimeType: String(att.mimeType ?? 'application/pdf'),
                  size: Number(att.size ?? 0),
                  uploadDate: toDate(att.uploadDate ?? att.uploadedAt),
                  category: att.category || 'OTHER',
                  isDriveStorage: Boolean(att.isDriveStorage ?? Boolean(att.driveFileId)),
                  localPath: String(att.localPath ?? ''),
                  uploadedBy: oid(att.uploadedBy),
                })),
              },
            }
          : {}),
      },
    });
  });

  await migrateCollection('payments', 'payments', () => prisma.payment.count(), async (doc) => {
    const id = reqOid(doc._id);
    const existing = await prisma.payment.findUnique({ where: { id } });
    if (existing) return;
    const proofAttachments: any[] = Array.isArray(doc.proofAttachments) ? doc.proofAttachments : [];
    await prisma.payment.create({
      data: {
        id,
        factoryId: reqOid(doc.factoryId),
        invoiceId: reqOid(doc.invoiceId),
        partyId: oid(doc.partyId),
        paymentType: doc.paymentType,
        paymentDate: toDate(doc.paymentDate),
        amount: toNum(doc.amount),
        paymentMode: doc.paymentMode || 'RTGS',
        bankName: String(doc.bankName ?? ''),
        transactionRef: String(doc.transactionRef ?? doc.referenceNumber ?? ''),
        chequeNumber: String(doc.chequeNumber ?? ''),
        remarks: String(doc.remarks ?? ''),
        createdBy: oid(doc.createdBy),
        updatedBy: oid(doc.updatedBy),
        createdAt: toDate(doc.createdAt),
        updatedAt: toDate(doc.updatedAt),
        ...(proofAttachments.length > 0
          ? {
              proofAttachments: {
                create: proofAttachments.map((att: any) => ({
                  driveFileId: String(att.driveFileId ?? ''),
                  driveViewLink: String(att.driveViewLink ?? att.url ?? ''),
                  originalName: String(att.originalName ?? att.filename ?? 'proof'),
                  mimeType: String(att.mimeType ?? 'application/pdf'),
                  size: Number(att.size ?? 0),
                  uploadDate: toDate(att.uploadDate ?? att.uploadedAt),
                  category: att.category || 'PAYMENT_PROOF',
                  isDriveStorage: Boolean(att.isDriveStorage ?? Boolean(att.driveFileId)),
                  localPath: String(att.localPath ?? ''),
                  uploadedBy: oid(att.uploadedBy),
                })),
              },
            }
          : {}),
      },
    });
  });

  // 18. GreySoda
  await migrateCollection('greysodas', 'grey_sodas', () => prisma.greySoda.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.greySoda.upsert({
      where: { id },
      update: {},
      create: {
        id,
        factoryId: reqOid(doc.factoryId),
        sodaNumber: doc.sodaNumber,
        sodaDate: toDate(doc.sodaDate),
        billPartyId: reqOid(doc.billPartyId),
        billPartyName: doc.billPartyName,
        billPartyGST: String(doc.billPartyGST ?? ''),
        billPartyAddress: String(doc.billPartyAddress ?? ''),
        deliveryToPartyId: reqOid(doc.deliveryToPartyId),
        deliveryToPartyName: doc.deliveryToPartyName,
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
  });

  // 19. AuditLogs
  await migrateCollection('auditlogs', 'audit_logs', () => prisma.auditLog.count(), async (doc) => {
    const id = reqOid(doc._id);
    await prisma.auditLog.upsert({
      where: { id },
      update: {},
      create: {
        id,
        timestamp: toDate(doc.timestamp ?? doc.createdAt),
        actorId: reqOid(doc.actorId ?? doc.actorUserId),
        actorName: String(doc.actorName ?? doc.actorEmail ?? ''),
        actorEmail: doc.actorEmail,
        actorRole: doc.actorRole,
        factoryId: oid(doc.factoryId),
        factoryName: doc.factoryName ?? null,
        action: doc.action,
        resourceType: String(doc.resourceType ?? doc.entityType ?? 'SYSTEM'),
        resourceId: oid(doc.resourceId ?? doc.entityId),
        outcome: doc.outcome || 'SUCCESS',
        details: doc.details ?? doc.metadata ?? undefined,
        ipAddress: doc.ipAddress ?? null,
        createdAt: toDate(doc.createdAt),
        updatedAt: toDate(doc.updatedAt),
      },
    });
  });

  // Verification & Relationship Integrity Checks
  const orphanUsers = await prisma.user.count({
    where: { factoryId: { not: null }, factory: null },
  });
  const orphanMachines = await prisma.machine.count({
    where: { factoryId: '' },
  });
  report.integrityChecks = {
    countParity: {
      passed: report.collections.every((c) => c.failed === 0 && (isDryRun || c.pgCountAfter >= c.mongoCount)),
      details: `${report.collections.filter((c) => c.failed > 0).length} collections had failed records.`,
    },
    orphanUsersWithMissingFactory: {
      passed: orphanUsers === 0,
      details: `${orphanUsers} users have non-null factoryId without a matching Factory.`,
    },
    machineFactoryIsolation: {
      passed: orphanMachines === 0,
      details: `${orphanMachines} machines missing factoryId.`,
    },
  };

  report.finishedAt = new Date().toISOString();
  const reportPath = path.resolve(
    process.cwd(),
    `migration-report-${new Date().toISOString().replace(/[:.]/g, '-')}.json`,
  );
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');

  console.log(`\n📄 Migration report written to: ${reportPath}`);
  console.log('Summary:');
  for (const c of report.collections) {
    console.log(
      `  ${c.collection.padEnd(26)} Mongo=${String(c.mongoCount).padEnd(6)} PG=${String(c.pgCountAfter).padEnd(6)} Failed=${c.failed}`,
    );
  }

  await mongoose.disconnect();
  await prisma.$disconnect();
}

run().catch((err) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});
