import crypto from 'crypto';
import AdmZip from 'adm-zip';
import { prisma } from '../../config/prisma';
import { ApiError } from '../../utils/ApiError';
import { isValidId, toNum } from '../../utils/decimal';
import {
  BackupManifest,
  ValidateBackupResult,
  RestoreSummary,
  CollectionInventoryItem,
  BackupModuleId,
} from './backup.types';

const BACKUP_FORMAT = 'SBKT_BACKUP_V1';
const BACKUP_VERSION = '1.0.0';
const APPLICATION_NAME = 'VASTRON — Textile Manufacturing Management System';

export const ALL_BACKUP_MODULES: BackupModuleId[] = [
  'yarn',
  'fabric',
  'beam',
  'machine',
  'production',
  'payroll',
  'tfo',
  'sizing',
  'sales_purchase',
  'grey_delivery',
  'fabric_defect',
  'users',
  'factory',
];

const ALLOWED_ENTRIES = new Set([
  'manifest.json',
  'checksums.json',
  'data/factory.json',
  'data/users.json',
  'data/yarns.json',
  'data/fabrics.json',
  'data/fabric_costings.json',
  'data/beams.json',
  'data/beam_histories.json',
  'data/machines.json',
  'data/production_sheets.json',
  // Payroll & Attendance Module
  'data/employees.json',
  'data/attendance_sheets.json',
  'data/advances.json',
  'data/payroll_settings.json',
  'data/salary_overrides.json',
  'data/salary_payments.json',
  // TFO Module
  'data/tfo_parties.json',
  'data/tfo_deliveries.json',
  'data/tfo_receipts.json',
  'data/tfo_empty_rolls.json',
  'data/tfo_audits.json',
  // Sizing Module
  'data/sizing_parties.json',
  'data/sizing_orders.json',
  'data/sizing_pipe_pickups.json',
  'data/sizing_deliveries.json',
  'data/sizing_pipe_movements.json',
  // Sales & Purchase Module
  'data/trade_parties.json',
  'data/invoices.json',
  'data/payments.json',
  // Grey Delivery Module
  'data/grey_sodas.json',
  // Fabric Defect (Mending / Folding) Module
  'data/fabric_defect_reports.json',
]);

function withLegacyId<T extends { id: string }>(row: T): T & { _id: string } {
  return { ...row, _id: row.id };
}

function stripIdFields(doc: any): { id?: string } {
  const id = doc._id ? String(doc._id) : doc.id ? String(doc.id) : undefined;
  return id ? { id } : {};
}

function toDate(val: any, fallback?: Date): Date {
  if (!val) return fallback ?? new Date();
  const d = new Date(val);
  return isNaN(d.getTime()) ? (fallback ?? new Date()) : d;
}

function toOptDate(val: any): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

export class BackupService {
  private computeSha256(content: string | Buffer): string {
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  private formatTimestamp(date = new Date()): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    const yyyy = date.getFullYear();
    const mm = pad(date.getMonth() + 1);
    const dd = pad(date.getDate());
    const hh = pad(date.getHours());
    const min = pad(date.getMinutes());
    const ss = pad(date.getSeconds());
    return `${yyyy}-${mm}-${dd}_${hh}-${min}-${ss}`;
  }

  public normalizeModules(modules?: string[]): BackupModuleId[] {
    if (!modules || modules.length === 0 || modules.includes('all')) {
      return [...ALL_BACKUP_MODULES];
    }
    const set = new Set<BackupModuleId>();
    for (const m of modules) {
      const lower = m.toLowerCase().trim() as BackupModuleId;
      if (ALL_BACKUP_MODULES.includes(lower)) {
        set.add(lower);
      }
    }
    return set.size > 0 ? Array.from(set) : [...ALL_BACKUP_MODULES];
  }

  async createBackup(
    factoryId: string,
    _actorRole: string,
    selectedModules?: string[],
  ): Promise<{ buffer: Buffer; filename: string; manifest: BackupManifest }> {
    if (!isValidId(factoryId)) {
      throw ApiError.badRequest('Invalid factory identifier.');
    }

    const factory = await prisma.factory.findUnique({ where: { id: factoryId } });
    if (!factory) {
      throw ApiError.notFound('Factory not found.');
    }

    const activeModules = this.normalizeModules(selectedModules);
    const isFull = activeModules.length >= ALL_BACKUP_MODULES.length;
    const scope: 'FULL' | 'MODULE' = isFull ? 'FULL' : 'MODULE';
    const hasModule = (id: BackupModuleId) => activeModules.includes(id);

    const [
      factoryData,
      rawUsers,
      yarns,
      fabrics,
      fabricCostings,
      beams,
      beamHistories,
      machines,
      productionSheets,
      employees,
      attendanceSheets,
      advances,
      payrollSettings,
      salaryOverrides,
      salaryPayments,
      tfoParties,
      tfoDeliveries,
      tfoReceipts,
      tfoEmptyRolls,
      tfoAudits,
      sizingParties,
      sizingOrders,
      sizingPipePickups,
      sizingDeliveries,
      sizingPipeMovements,
      tradeParties,
      invoices,
      payments,
      greySodas,
      fabricDefectReports,
    ] = await Promise.all([
      hasModule('factory') ? prisma.factory.findUnique({ where: { id: factoryId } }) : Promise.resolve(null),
      hasModule('users') ? prisma.user.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('yarn') ? prisma.yarn.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('fabric') ? prisma.fabric.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('fabric') ? prisma.fabricCosting.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('beam') ? prisma.beam.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('beam') ? prisma.beamLoadingHistory.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('machine') ? prisma.machine.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('production')
        ? prisma.productionSheet.findMany({ where: { factoryId }, include: { entries: true } })
        : Promise.resolve([]),
      hasModule('payroll') ? prisma.employee.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('payroll')
        ? prisma.attendanceSheet.findMany({ where: { factoryId }, include: { entries: true } })
        : Promise.resolve([]),
      hasModule('payroll') ? prisma.advanceLedger.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('payroll') ? prisma.payrollSettings.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('payroll') ? prisma.salaryOverride.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('payroll') ? prisma.salaryPayment.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('tfo') ? prisma.tFOParty.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('tfo')
        ? prisma.tFODelivery.findMany({ where: { factoryId }, include: { items: true } })
        : Promise.resolve([]),
      hasModule('tfo')
        ? prisma.tFOReceipt.findMany({ where: { factoryId }, include: { items: true } })
        : Promise.resolve([]),
      hasModule('tfo') ? prisma.tFOEmptyRollTransaction.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('tfo') ? prisma.tFOAuditLog.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('sizing') ? prisma.sizingParty.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('sizing') ? prisma.sizingOrder.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('sizing') ? prisma.sizingPipePickup.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('sizing') ? prisma.sizingDelivery.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('sizing') ? prisma.pipeMovementLedger.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('sales_purchase') ? prisma.tradeParty.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('sales_purchase')
        ? prisma.invoice.findMany({ where: { factoryId }, include: { items: true, attachments: true } })
        : Promise.resolve([]),
      hasModule('sales_purchase')
        ? prisma.payment.findMany({ where: { factoryId }, include: { proofAttachments: true } })
        : Promise.resolve([]),
      hasModule('grey_delivery') ? prisma.greySoda.findMany({ where: { factoryId } }) : Promise.resolve([]),
      hasModule('fabric_defect')
        ? prisma.dailyFabricDefectReport.findMany({ where: { factoryId }, include: { entries: true } })
        : Promise.resolve([]),
    ]);

    const users = (rawUsers || []).map((u) => ({
      _id: u.id,
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      factoryId: u.factoryId,
      modulePermissions: u.modulePermissions,
      preferences: u.preferences,
      isActive: u.isActive,
      passwordHash: u.passwordHash,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    }));

    const fileEntries: { file: string; name: string; module: BackupModuleId; json: string; count: number }[] = [];

    if (hasModule('factory') && factoryData) {
      fileEntries.push({
        file: 'data/factory.json',
        name: 'Factory Profile & Settings',
        module: 'factory',
        json: JSON.stringify(withLegacyId(factoryData), null, 2),
        count: 1,
      });
    }

    if (hasModule('users')) {
      fileEntries.push({
        file: 'data/users.json',
        name: 'User Accounts & Roles',
        module: 'users',
        json: JSON.stringify(users, null, 2),
        count: users.length,
      });
    }

    if (hasModule('yarn')) {
      fileEntries.push({
        file: 'data/yarns.json',
        name: 'Yarn Master',
        module: 'yarn',
        json: JSON.stringify(yarns.map(withLegacyId), null, 2),
        count: yarns.length,
      });
    }

    if (hasModule('fabric')) {
      fileEntries.push(
        {
          file: 'data/fabrics.json',
          name: 'Fabric Master',
          module: 'fabric',
          json: JSON.stringify(fabrics.map(withLegacyId), null, 2),
          count: fabrics.length,
        },
        {
          file: 'data/fabric_costings.json',
          name: 'Fabric Costing & Yarn Requirements',
          module: 'fabric',
          json: JSON.stringify(fabricCostings.map(withLegacyId), null, 2),
          count: fabricCostings.length,
        },
      );
    }

    if (hasModule('beam')) {
      fileEntries.push(
        {
          file: 'data/beams.json',
          name: 'Beam Master',
          module: 'beam',
          json: JSON.stringify(beams.map(withLegacyId), null, 2),
          count: beams.length,
        },
        {
          file: 'data/beam_histories.json',
          name: 'Beam Loading History',
          module: 'beam',
          json: JSON.stringify(beamHistories.map(withLegacyId), null, 2),
          count: beamHistories.length,
        },
      );
    }

    if (hasModule('machine')) {
      fileEntries.push({
        file: 'data/machines.json',
        name: 'Machine Looms',
        module: 'machine',
        json: JSON.stringify(machines.map(withLegacyId), null, 2),
        count: machines.length,
      });
    }

    if (hasModule('production')) {
      fileEntries.push({
        file: 'data/production_sheets.json',
        name: 'Production Sheets',
        module: 'production',
        json: JSON.stringify(productionSheets.map(withLegacyId), null, 2),
        count: productionSheets.length,
      });
    }

    if (hasModule('payroll')) {
      fileEntries.push(
        {
          file: 'data/employees.json',
          name: 'Employee Master & Salaries',
          module: 'payroll',
          json: JSON.stringify(employees.map(withLegacyId), null, 2),
          count: employees.length,
        },
        {
          file: 'data/attendance_sheets.json',
          name: 'Daily Attendance Sheets',
          module: 'payroll',
          json: JSON.stringify(attendanceSheets.map(withLegacyId), null, 2),
          count: attendanceSheets.length,
        },
        {
          file: 'data/advances.json',
          name: 'Advance & Upad Ledger',
          module: 'payroll',
          json: JSON.stringify(advances.map(withLegacyId), null, 2),
          count: advances.length,
        },
        {
          file: 'data/payroll_settings.json',
          name: 'Payroll System Settings',
          module: 'payroll',
          json: JSON.stringify(payrollSettings.map(withLegacyId), null, 2),
          count: payrollSettings.length,
        },
        {
          file: 'data/salary_overrides.json',
          name: 'Salary Overrides',
          module: 'payroll',
          json: JSON.stringify(salaryOverrides.map(withLegacyId), null, 2),
          count: salaryOverrides.length,
        },
        {
          file: 'data/salary_payments.json',
          name: 'Salary Payment Transactions',
          module: 'payroll',
          json: JSON.stringify(salaryPayments.map(withLegacyId), null, 2),
          count: salaryPayments.length,
        },
      );
    }

    if (hasModule('tfo')) {
      fileEntries.push(
        {
          file: 'data/tfo_parties.json',
          name: 'TFO Parties',
          module: 'tfo',
          json: JSON.stringify(tfoParties.map(withLegacyId), null, 2),
          count: tfoParties.length,
        },
        {
          file: 'data/tfo_deliveries.json',
          name: 'TFO Delivery Challans',
          module: 'tfo',
          json: JSON.stringify(tfoDeliveries.map(withLegacyId), null, 2),
          count: tfoDeliveries.length,
        },
        {
          file: 'data/tfo_receipts.json',
          name: 'TFO Material Receipts',
          module: 'tfo',
          json: JSON.stringify(tfoReceipts.map(withLegacyId), null, 2),
          count: tfoReceipts.length,
        },
        {
          file: 'data/tfo_empty_rolls.json',
          name: 'TFO Empty Roll Ledger',
          module: 'tfo',
          json: JSON.stringify(tfoEmptyRolls.map(withLegacyId), null, 2),
          count: tfoEmptyRolls.length,
        },
        {
          file: 'data/tfo_audits.json',
          name: 'TFO Audit Records',
          module: 'tfo',
          json: JSON.stringify(tfoAudits.map(withLegacyId), null, 2),
          count: tfoAudits.length,
        },
      );
    }

    if (hasModule('sizing')) {
      fileEntries.push(
        {
          file: 'data/sizing_parties.json',
          name: 'Sizing Parties',
          module: 'sizing',
          json: JSON.stringify(sizingParties.map(withLegacyId), null, 2),
          count: sizingParties.length,
        },
        {
          file: 'data/sizing_orders.json',
          name: 'Sizing Orders',
          module: 'sizing',
          json: JSON.stringify(sizingOrders.map(withLegacyId), null, 2),
          count: sizingOrders.length,
        },
        {
          file: 'data/sizing_pipe_pickups.json',
          name: 'Sizing Pipe Pickups',
          module: 'sizing',
          json: JSON.stringify(sizingPipePickups.map(withLegacyId), null, 2),
          count: sizingPipePickups.length,
        },
        {
          file: 'data/sizing_deliveries.json',
          name: 'Sizing Beam Deliveries',
          module: 'sizing',
          json: JSON.stringify(sizingDeliveries.map(withLegacyId), null, 2),
          count: sizingDeliveries.length,
        },
        {
          file: 'data/sizing_pipe_movements.json',
          name: 'Sizing Pipe Movement Ledger',
          module: 'sizing',
          json: JSON.stringify(sizingPipeMovements.map(withLegacyId), null, 2),
          count: sizingPipeMovements.length,
        },
      );
    }

    if (hasModule('sales_purchase')) {
      fileEntries.push(
        {
          file: 'data/trade_parties.json',
          name: 'Trade Parties (Buyers & Suppliers)',
          module: 'sales_purchase',
          json: JSON.stringify(tradeParties.map(withLegacyId), null, 2),
          count: tradeParties.length,
        },
        {
          file: 'data/invoices.json',
          name: 'Sales & Purchase Invoices',
          module: 'sales_purchase',
          json: JSON.stringify(invoices.map(withLegacyId), null, 2),
          count: invoices.length,
        },
        {
          file: 'data/payments.json',
          name: 'Invoice Payments & Proofs',
          module: 'sales_purchase',
          json: JSON.stringify(payments.map(withLegacyId), null, 2),
          count: payments.length,
        },
      );
    }

    if (hasModule('grey_delivery')) {
      fileEntries.push({
        file: 'data/grey_sodas.json',
        name: 'Grey Delivery Soda Contracts',
        module: 'grey_delivery',
        json: JSON.stringify(greySodas.map(withLegacyId), null, 2),
        count: greySodas.length,
      });
    }

    if (hasModule('fabric_defect')) {
      fileEntries.push({
        file: 'data/fabric_defect_reports.json',
        name: 'Fabric Defect (Mending / Folding) Reports',
        module: 'fabric_defect',
        json: JSON.stringify(fabricDefectReports.map(withLegacyId), null, 2),
        count: fabricDefectReports.length,
      });
    }

    const checksums: Record<string, string> = {};
    const collections: CollectionInventoryItem[] = [];

    for (const item of fileEntries) {
      checksums[item.file] = this.computeSha256(item.json);
      collections.push({
        name: item.name,
        file: item.file,
        count: item.count,
        module: item.module,
      });
    }

    const totalRecords = collections.reduce((acc, c) => acc + c.count, 0);

    const manifest: BackupManifest = {
      backupFormat: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      application: APPLICATION_NAME,
      createdAt: new Date().toISOString(),
      factoryId: factory.id,
      factoryCode: factory.code,
      factoryName: factory.name,
      scope,
      modules: activeModules,
      collections,
      totalRecords,
      environment: process.env.NODE_ENV || 'production',
      checksumPolicy: 'SHA256',
      userSecurityPolicy: 'BCRYPT_HASHED_PASSWORDS_EXCLUDED_ACTIVE_SESSIONS',
    };

    const zip = new AdmZip();
    zip.addFile('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8'));
    zip.addFile('checksums.json', Buffer.from(JSON.stringify(checksums, null, 2), 'utf-8'));

    for (const item of fileEntries) {
      zip.addFile(item.file, Buffer.from(item.json, 'utf-8'));
    }

    const buffer = zip.toBuffer();
    const safeCode = (factory.code || 'SBKT').replace(/[^a-zA-Z0-9_-]/g, '');
    let filename: string;
    if (isFull) {
      filename = `${safeCode}_Full_Backup_${this.formatTimestamp()}.zip`;
    } else if (activeModules.length === 1) {
      filename = `${safeCode}_${activeModules[0].toUpperCase()}_Backup_${this.formatTimestamp()}.zip`;
    } else {
      filename = `${safeCode}_Selected_${activeModules.length}_Modules_Backup_${this.formatTimestamp()}.zip`;
    }

    return { buffer, filename, manifest };
  }

  async createFullBackup(
    factoryId: string,
    actorRole: string,
  ): Promise<{ buffer: Buffer; filename: string; manifest: BackupManifest }> {
    return this.createBackup(factoryId, actorRole);
  }

  private getModuleForFile(file: string): BackupModuleId {
    if (file === 'data/factory.json') return 'factory';
    if (file === 'data/users.json') return 'users';
    if (file === 'data/yarns.json') return 'yarn';
    if (file === 'data/fabrics.json' || file === 'data/fabric_costings.json') return 'fabric';
    if (file.startsWith('data/beam')) return 'beam';
    if (file === 'data/machines.json') return 'machine';
    if (file === 'data/production_sheets.json') return 'production';
    if (file.startsWith('data/tfo')) return 'tfo';
    if (file.startsWith('data/sizing')) return 'sizing';
    if (file === 'data/trade_parties.json' || file === 'data/invoices.json' || file === 'data/payments.json') {
      return 'sales_purchase';
    }
    if (file === 'data/grey_sodas.json') return 'grey_delivery';
    if (file === 'data/fabric_defect_reports.json') return 'fabric_defect';
    return 'payroll';
  }

  async validateBackupArchive(
    zipBuffer: Buffer,
    targetFactoryId?: string,
  ): Promise<ValidateBackupResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const recordCounts: Record<string, number> = {};

    let zip: AdmZip;
    try {
      zip = new AdmZip(zipBuffer);
    } catch {
      return {
        valid: false,
        recordCounts: {},
        totalRecords: 0,
        warnings: [],
        errors: ['Uploaded file is not a valid ZIP archive.'],
      };
    }

    const entries = zip.getEntries();
    if (entries.length === 0) {
      return {
        valid: false,
        recordCounts: {},
        totalRecords: 0,
        warnings: [],
        errors: ['Archive is empty.'],
      };
    }

    for (const entry of entries) {
      const name = entry.entryName.replace(/\\/g, '/');
      if (entry.isDirectory) continue;
      if (name.includes('..') || name.startsWith('/')) {
        errors.push(`Disallowed path traversal in archive: ${name}`);
      }
      if (!ALLOWED_ENTRIES.has(name)) {
        errors.push(`Unauthorized or unknown entry in archive: ${name}`);
      }
    }

    if (errors.length > 0) {
      return { valid: false, recordCounts, totalRecords: 0, warnings, errors };
    }

    const manifestEntry = zip.getEntry('manifest.json');
    if (!manifestEntry) {
      errors.push('Archive is missing required manifest.json file.');
      return { valid: false, recordCounts, totalRecords: 0, warnings, errors };
    }

    let manifest: BackupManifest;
    try {
      manifest = JSON.parse(manifestEntry.getData().toString('utf-8'));
    } catch {
      errors.push('manifest.json contains invalid JSON.');
      return { valid: false, recordCounts, totalRecords: 0, warnings, errors };
    }

    if (manifest.backupFormat !== BACKUP_FORMAT) {
      errors.push(`Unsupported backup format: ${manifest.backupFormat}. Expected ${BACKUP_FORMAT}.`);
    }

    const checksumsEntry = zip.getEntry('checksums.json');
    if (!checksumsEntry) {
      errors.push('Archive is missing required checksums.json integrity file.');
      return { valid: false, recordCounts, totalRecords: 0, warnings, errors };
    }

    let checksums: Record<string, string>;
    try {
      checksums = JSON.parse(checksumsEntry.getData().toString('utf-8'));
    } catch {
      errors.push('checksums.json contains invalid JSON.');
      return { valid: false, recordCounts, totalRecords: 0, warnings, errors };
    }

    const declaredFiles = Object.keys(checksums);
    const availableModulesSet = new Set<string>();

    const keyMap: Record<string, string> = {
      'data/factory.json': 'factory',
      'data/users.json': 'users',
      'data/yarns.json': 'yarns',
      'data/fabrics.json': 'fabrics',
      'data/fabric_costings.json': 'fabricCostings',
      'data/beams.json': 'beams',
      'data/beam_histories.json': 'beamHistories',
      'data/machines.json': 'machines',
      'data/production_sheets.json': 'productionSheets',
      'data/employees.json': 'employees',
      'data/attendance_sheets.json': 'attendanceSheets',
      'data/advances.json': 'advances',
      'data/payroll_settings.json': 'payrollSettings',
      'data/salary_overrides.json': 'salaryOverrides',
      'data/salary_payments.json': 'salaryPayments',
      'data/tfo_parties.json': 'tfoParties',
      'data/tfo_deliveries.json': 'tfoDeliveries',
      'data/tfo_receipts.json': 'tfoReceipts',
      'data/tfo_empty_rolls.json': 'tfoEmptyRolls',
      'data/tfo_audits.json': 'tfoAudits',
      'data/sizing_parties.json': 'sizingParties',
      'data/sizing_orders.json': 'sizingOrders',
      'data/sizing_pipe_pickups.json': 'sizingPipePickups',
      'data/sizing_deliveries.json': 'sizingDeliveries',
      'data/sizing_pipe_movements.json': 'sizingPipeMovements',
      'data/trade_parties.json': 'tradeParties',
      'data/invoices.json': 'invoices',
      'data/payments.json': 'payments',
      'data/grey_sodas.json': 'greySodas',
      'data/fabric_defect_reports.json': 'fabricDefectReports',
    };

    let totalRecords = 0;

    for (const file of declaredFiles) {
      const entry = zip.getEntry(file);
      if (!entry) {
        errors.push(`Missing collection file listed in checksums: ${file}`);
        continue;
      }

      const content = entry.getData();
      const actualHash = this.computeSha256(content);
      const expectedHash = checksums[file];

      if (!expectedHash || actualHash !== expectedHash) {
        errors.push(`Integrity checksum mismatch for ${file}. File may be corrupted.`);
        continue;
      }

      try {
        const parsed = JSON.parse(content.toString('utf-8'));
        const key = keyMap[file] || file.replace('data/', '').replace('.json', '');
        const count = Array.isArray(parsed) ? parsed.length : parsed ? 1 : 0;
        recordCounts[key] = count;
        const rawKey = file.replace('data/', '').replace('.json', '');
        recordCounts[rawKey] = count;
        totalRecords += count;

        availableModulesSet.add(this.getModuleForFile(file));
      } catch {
        errors.push(`Malformed JSON data in ${file}.`);
      }
    }

    if (manifest.modules && Array.isArray(manifest.modules)) {
      for (const m of manifest.modules) {
        availableModulesSet.add(m);
      }
    }

    const availableModules = Array.from(availableModulesSet);
    const scope: 'FULL' | 'MODULE' =
      manifest.scope || (availableModules.length >= ALL_BACKUP_MODULES.length ? 'FULL' : 'MODULE');

    if (scope === 'MODULE') {
      warnings.push(
        `This is a module-specific backup containing ${availableModules.length} module(s): ${availableModules.join(', ')}.`,
      );
    }

    if (targetFactoryId && manifest.factoryId && targetFactoryId !== manifest.factoryId) {
      warnings.push(
        `Source company in backup (${manifest.factoryName} [${manifest.factoryCode}]) differs from the current company destination. Restoring will apply this data to the destination company.`,
      );
    }

    return {
      valid: errors.length === 0,
      manifest,
      recordCounts,
      totalRecords,
      warnings,
      errors,
      scope,
      availableModules,
    };
  }

  private mapUserCreate(u: any, factoryId: string) {
    return {
      ...stripIdFields(u),
      name: String(u.name || ''),
      email: String(u.email).toLowerCase(),
      phone: u.phone ? String(u.phone) : '',
      passwordHash: String(u.passwordHash || ''),
      role: u.role || 'VIEWER',
      factoryId,
      modulePermissions: u.modulePermissions ?? {},
      preferences: u.preferences ?? undefined,
      isActive: u.isActive ?? true,
      lastLoginAt: toOptDate(u.lastLoginAt),
      createdAt: toDate(u.createdAt),
    };
  }

  private mapYarnCreate(y: any, factoryId: string, actorUserId: string) {
    const name = String(y.name || '').trim();
    return {
      ...stripIdFields(y),
      factoryId,
      name,
      normalizedName: (y.normalizedName || name).trim().toLowerCase(),
      denier: toNum(y.denier),
      yarnType: y.yarnType || 'FILAMENT',
      rate: toNum(y.rate),
      rateUnit: y.rateUnit || 'KG',
      description: y.description ?? null,
      isActive: y.isActive ?? true,
      createdBy: y.createdBy ? String(y.createdBy) : actorUserId,
      updatedBy: y.updatedBy ? String(y.updatedBy) : actorUserId,
      createdAt: toDate(y.createdAt),
    };
  }

  private mapFabricCreate(f: any, factoryId: string, actorUserId: string) {
    const name = String(f.name || '').trim();
    const code = String(f.code || '').trim();
    return {
      ...stripIdFields(f),
      factoryId,
      name,
      normalizedName: (f.normalizedName || name).trim().toLowerCase(),
      code,
      normalizedCode: (f.normalizedCode || code).trim().toLowerCase(),
      warpYarnId: String(f.warpYarnId),
      weftYarnId: String(f.weftYarnId),
      ppi: toNum(f.ppi ?? f.pick),
      panno: toNum(f.panno ?? f.width),
      wastagePercent: toNum(f.wastagePercent),
      recommendedRpm: f.recommendedRpm != null ? Number(f.recommendedRpm) : null,
      description: f.description ?? null,
      isActive: f.isActive ?? true,
      createdBy: f.createdBy ? String(f.createdBy) : actorUserId,
      updatedBy: f.updatedBy ? String(f.updatedBy) : actorUserId,
      createdAt: toDate(f.createdAt),
    };
  }

  private mapBeamCreate(b: any, factoryId: string, actorUserId: string) {
    const beamNumber = String(b.beamNumber || '').trim();
    return {
      ...stripIdFields(b),
      factoryId,
      beamNumber,
      normalizedBeamNumber: (b.normalizedBeamNumber || beamNumber).trim().toUpperCase(),
      pipeNumber: b.pipeNumber ?? null,
      fabricId: String(b.fabricId),
      warpYarnId: String(b.warpYarnId),
      originalLengthMeters: toNum(b.originalLengthMeters ?? b.totalLengthMeters),
      remainingLengthMeters: toNum(b.remainingLengthMeters),
      ends: Number(b.ends ?? 0),
      widthInches: b.widthInches != null ? toNum(b.widthInches) : null,
      status: b.status || 'IN_GODOWN',
      loadedMachineId: b.loadedMachineId ? String(b.loadedMachineId) : null,
      loadedMachineNumber: b.loadedMachineNumber ?? null,
      loadedAt: toOptDate(b.loadedAt),
      unloadedAt: toOptDate(b.unloadedAt),
      alertAtMeters: b.alertAtMeters != null ? toNum(b.alertAtMeters) : 500,
      notes: b.notes ?? null,
      isActive: b.isActive ?? true,
      createdBy: b.createdBy ? String(b.createdBy) : actorUserId,
      updatedBy: b.updatedBy ? String(b.updatedBy) : actorUserId,
      createdAt: toDate(b.createdAt),
    };
  }

  private mapBeamHistoryCreate(h: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(h),
      factoryId,
      beamId: String(h.beamId),
      machineId: h.machineId ? String(h.machineId) : null,
      machineNumber: h.machineNumber ?? null,
      loadedAt: toDate(h.loadedAt ?? h.actionDate),
      unloadedAt: toOptDate(h.unloadedAt),
      startingMeters: toNum(h.startingMeters ?? h.metersAtAction),
      endingMeters: h.endingMeters != null ? toNum(h.endingMeters) : null,
      usedMeters: h.usedMeters != null ? toNum(h.usedMeters) : h.metersConsumed != null ? toNum(h.metersConsumed) : null,
      status: h.status || 'LOADED',
      notes: h.notes ?? null,
      createdBy: h.createdBy ? String(h.createdBy) : actorUserId,
      updatedBy: h.updatedBy ? String(h.updatedBy) : actorUserId,
      createdAt: toDate(h.createdAt),
    };
  }

  private mapMachineCreate(m: any, factoryId: string, actorUserId: string) {
    const machineNumber = String(m.machineNumber || '').trim();
    return {
      ...stripIdFields(m),
      factoryId,
      machineNumber,
      normalizedMachineNumber: (m.normalizedMachineNumber || machineNumber).trim().toUpperCase(),
      name: String(m.name || machineNumber),
      fabricId: String(m.fabricId || m.assignedFabricId),
      loadedBeamId: m.loadedBeamId ? String(m.loadedBeamId) : m.currentBeamId ? String(m.currentBeamId) : null,
      loomType: m.loomType || 'WATERJET',
      rpm: Number(m.rpm ?? 0),
      ppi: toNum(m.ppi),
      status: m.status || 'STOPPED',
      notes: m.notes ?? null,
      isActive: m.isActive ?? true,
      createdBy: m.createdBy ? String(m.createdBy) : actorUserId,
      updatedBy: m.updatedBy ? String(m.updatedBy) : actorUserId,
      createdAt: toDate(m.createdAt),
    };
  }

  private mapProductionSheetCreate(s: any, factoryId: string, actorUserId: string) {
    const entries: any[] = Array.isArray(s.entries) ? s.entries : [];
    const prodDate = toDate(s.productionDate);
    return {
      ...stripIdFields(s),
      factoryId,
      productionDate: prodDate,
      shift: s.shift || 'DAY',
      shiftStart: toDate(s.shiftStart, prodDate),
      shiftEnd: toDate(s.shiftEnd, prodDate),
      shiftDurationHours: toNum(s.shiftDurationHours || 12),
      totalProductionMeters: toNum(s.totalProductionMeters ?? s.totalMeters),
      runningMachineCount: Number(s.runningMachineCount ?? s.runningMachines ?? 0),
      stoppedMachineCount: Number(s.stoppedMachineCount ?? 0),
      maintenanceMachineCount: Number(s.maintenanceMachineCount ?? 0),
      averageEfficiency: s.averageEfficiency != null ? toNum(s.averageEfficiency) : null,
      notes: s.notes ?? null,
      status: s.status || 'DRAFT',
      createdBy: s.createdBy ? String(s.createdBy) : actorUserId,
      updatedBy: s.updatedBy ? String(s.updatedBy) : actorUserId,
      completedAt: toOptDate(s.completedAt),
      completedBy: s.completedBy ? String(s.completedBy) : null,
      createdAt: toDate(s.createdAt),
      entries: {
        create: entries.map((e: any) => ({
          factoryId,
          machineId: String(e.machineId),
          machineNumberSnapshot: String(e.machineNumberSnapshot ?? e.machineNumber ?? ''),
          machineNameSnapshot: e.machineNameSnapshot ?? e.machineName ?? null,
          fabricId: e.fabricId ? String(e.fabricId) : null,
          fabricNameSnapshot: String(e.fabricNameSnapshot ?? e.fabricName ?? 'NOT_ASSIGNED'),
          fabricCodeSnapshot: e.fabricCodeSnapshot ?? e.fabricCode ?? null,
          isQualityUnlocked: Boolean(e.isQualityUnlocked),
          shift: e.shift || s.shift || 'DAY',
          productionDate: toDate(e.productionDate ?? prodDate),
          actualProductionMeters: toNum(e.actualProductionMeters ?? e.meters),
          efficiencyMode: e.efficiencyMode || 'AUTO',
          efficiencyPercent: e.efficiencyPercent != null ? toNum(e.efficiencyPercent) : e.efficiency != null ? toNum(e.efficiency) : null,
          rpmSnapshot: Number(e.rpmSnapshot ?? e.rpm ?? 0),
          ppiSnapshot: toNum(e.ppiSnapshot ?? 0),
          shiftDurationHours: toNum(e.shiftDurationHours ?? s.shiftDurationHours ?? 12),
          theoreticalProductionMeters: e.theoreticalProductionMeters != null ? toNum(e.theoreticalProductionMeters) : null,
          machineStatusSnapshot: e.machineStatusSnapshot ?? e.status ?? 'RUNNING',
          notes: e.notes ?? null,
        })),
      },
    };
  }

  private mapEmployeeCreate(emp: any, factoryId: string, actorUserId: string) {
    const code = String(emp.employeeId || '').trim().toUpperCase();
    return {
      ...stripIdFields(emp),
      factoryId,
      employeeId: code,
      name: String(emp.name || ''),
      mobileNumber: String(emp.mobileNumber ?? emp.phone ?? ''),
      joiningDate: toDate(emp.joiningDate),
      address: emp.address ?? null,
      photo: emp.photo ?? null,
      photoUrl: emp.photoUrl ?? null,
      photoPublicId: emp.photoPublicId ?? null,
      role: emp.role || 'KARIGAR',
      otherRoleDescription: emp.otherRoleDescription ?? null,
      employmentStatus: emp.employmentStatus || 'ACTIVE',
      inactiveDate: toOptDate(emp.inactiveDate),
      salaryType: emp.salaryType || 'DAILY_FIXED',
      dailyRate: emp.dailyRate != null ? toNum(emp.dailyRate) : null,
      perMachineRate: emp.perMachineRate != null ? toNum(emp.perMachineRate) : null,
      isActive: emp.isActive ?? true,
      createdBy: emp.createdBy ? String(emp.createdBy) : actorUserId,
      updatedBy: emp.updatedBy ? String(emp.updatedBy) : actorUserId,
      createdAt: toDate(emp.createdAt),
    };
  }

  private mapAttendanceSheetCreate(sheet: any, factoryId: string, actorUserId: string) {
    const entries: any[] = Array.isArray(sheet.entries) ? sheet.entries : [];
    return {
      ...stripIdFields(sheet),
      factoryId,
      attendanceDate: toDate(sheet.attendanceDate),
      shift: sheet.shift || 'DAY',
      totalEligible: Number(sheet.totalEligible ?? sheet.totalEmployees ?? entries.length),
      presentCount: Number(sheet.presentCount ?? 0),
      absentCount: Number(sheet.absentCount ?? 0),
      halfDayCount: Number(sheet.halfDayCount ?? 0),
      totalUpad: toNum(sheet.totalUpad ?? sheet.totalUpadAmount),
      notes: sheet.notes ?? null,
      createdBy: sheet.createdBy ? String(sheet.createdBy) : actorUserId,
      updatedBy: sheet.updatedBy ? String(sheet.updatedBy) : actorUserId,
      createdAt: toDate(sheet.createdAt),
      entries: {
        create: entries.map((e: any) => ({
          employeeId: String(e.employeeId),
          employeeIdSnapshot: String(e.employeeIdSnapshot ?? e.employeeCode ?? ''),
          employeeNameSnapshot: String(e.employeeNameSnapshot ?? e.employeeName ?? ''),
          roleSnapshot: e.roleSnapshot ?? e.role ?? 'KARIGAR',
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
    };
  }

  private mapAdvanceCreate(adv: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(adv),
      factoryId,
      employeeId: String(adv.employeeId),
      amount: toNum(adv.amount),
      advanceDate: toDate(adv.advanceDate ?? adv.date),
      attendanceDate: toOptDate(adv.attendanceDate),
      shift: adv.shift ?? null,
      attendanceSheetId: adv.attendanceSheetId ? String(adv.attendanceSheetId) : null,
      attendanceEntryId: adv.attendanceEntryId ? String(adv.attendanceEntryId) : null,
      source: adv.source || 'STANDALONE',
      status: adv.status || 'ACTIVE',
      cancelledAt: toOptDate(adv.cancelledAt),
      cancelledReason: adv.cancelledReason ?? null,
      notes: adv.notes ?? null,
      allocatedSalaryPeriod: adv.allocatedSalaryPeriod ?? null,
      isAllocated: Boolean(adv.isAllocated),
      createdBy: adv.createdBy ? String(adv.createdBy) : actorUserId,
      createdAt: toDate(adv.createdAt),
    };
  }

  private mapPayrollSettingsCreate(ps: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(ps),
      factoryId,
      defaultKarigarRatePerMachine: ps.defaultKarigarRatePerMachine != null ? toNum(ps.defaultKarigarRatePerMachine) : 100,
      defaultMasterDailyRate: ps.defaultMasterDailyRate != null ? toNum(ps.defaultMasterDailyRate) : 500,
      currencySymbol: ps.currencySymbol || '₹',
      currencyCode: ps.currencyCode || 'INR',
      updatedBy: ps.updatedBy ? String(ps.updatedBy) : actorUserId,
      createdAt: toDate(ps.createdAt),
    };
  }

  private mapSalaryOverrideCreate(ov: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(ov),
      factoryId,
      employeeId: String(ov.employeeId),
      period: String(ov.period),
      calculatedGrossSalary: toNum(ov.calculatedGrossSalary),
      grossEarnedOverride: toNum(ov.grossEarnedOverride),
      grossEarnedOverrideEnabled: ov.grossEarnedOverrideEnabled ?? true,
      grossEarnedOverrideBy: ov.grossEarnedOverrideBy ? String(ov.grossEarnedOverrideBy) : actorUserId,
      grossEarnedOverrideAt: toOptDate(ov.grossEarnedOverrideAt),
      notes: ov.notes ?? null,
      createdAt: toDate(ov.createdAt),
    };
  }

  private mapSalaryPaymentCreate(sp: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(sp),
      factoryId,
      employeeId: String(sp.employeeId),
      period: String(sp.period),
      paymentDate: String(sp.paymentDate),
      paymentMethod: sp.paymentMethod || 'CASH',
      amount: toNum(sp.amount ?? sp.paidAmount),
      transactionReference: sp.transactionReference ?? sp.referenceNumber ?? null,
      chequeNumber: sp.chequeNumber ?? null,
      notes: sp.notes ?? null,
      recordedBy: sp.recordedBy ? String(sp.recordedBy) : actorUserId,
      recordedByName: sp.recordedByName ?? null,
      createdAt: toDate(sp.createdAt),
    };
  }

  private mapTFOPartyCreate(p: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(p),
      factoryId,
      name: String(p.name || ''),
      contactPerson: String(p.contactPerson ?? ''),
      phone: String(p.phone ?? ''),
      address: String(p.address ?? ''),
      gstNumber: String(p.gstNumber ?? ''),
      notes: String(p.notes ?? ''),
      shortagePercentage: toNum(p.shortagePercentage),
      isActive: p.isActive ?? true,
      createdBy: p.createdBy ? String(p.createdBy) : actorUserId,
      updatedBy: p.updatedBy ? String(p.updatedBy) : actorUserId,
      createdAt: toDate(p.createdAt),
    };
  }

  private mapTFODeliveryCreate(d: any, factoryId: string, actorUserId: string) {
    const items: any[] = Array.isArray(d.items) ? d.items : [];
    return {
      ...stripIdFields(d),
      factoryId,
      deliveryNumber: String(d.deliveryNumber || ''),
      partyId: String(d.partyId),
      deliveryDate: toDate(d.deliveryDate),
      totalWeightKg: toNum(d.totalWeightKg ?? d.netWeightKg),
      emptyRollsGiven: Number(d.emptyRollsGiven ?? 0),
      shortagePercentage: toNum(d.shortagePercentage),
      vehicleNumber: String(d.vehicleNumber ?? ''),
      challanNumber: String(d.challanNumber ?? ''),
      attachmentUrl: String(d.attachmentUrl ?? ''),
      remarks: String(d.remarks ?? d.notes ?? ''),
      status: d.status || 'OPEN',
      receivedWeightKg: toNum(d.receivedWeightKg),
      receivedRolls: Number(d.receivedRolls ?? 0),
      createdBy: d.createdBy ? String(d.createdBy) : actorUserId,
      updatedBy: d.updatedBy ? String(d.updatedBy) : actorUserId,
      createdAt: toDate(d.createdAt),
      ...(items.length > 0
        ? {
            items: {
              create: items.map((it: any) => ({
                yarnQuality: String(it.yarnQuality || it.yarnName || ''),
                denier: toNum(it.denier),
                requiredTpm: toNum(it.requiredTpm),
                weightKg: toNum(it.weightKg ?? it.netWeightKg),
              })),
            },
          }
        : {}),
    };
  }

  private mapTFOReceiptCreate(r: any, factoryId: string, actorUserId: string) {
    const items: any[] = Array.isArray(r.items) ? r.items : [];
    return {
      ...stripIdFields(r),
      factoryId,
      receiptNumber: String(r.receiptNumber || ''),
      deliveryId: String(r.deliveryId),
      partyId: String(r.partyId),
      receiptDate: toDate(r.receiptDate),
      totalWeightKg: toNum(r.totalWeightKg ?? r.netWeightKg),
      finishedRolls: Number(r.finishedRolls ?? r.rollCount ?? 0),
      emptyRollsReturned: Number(r.emptyRollsReturned ?? r.emptyRollCount ?? 0),
      attachmentUrl: String(r.attachmentUrl ?? ''),
      remarks: String(r.remarks ?? r.notes ?? ''),
      idempotencyKey: r.idempotencyKey ?? null,
      overrideOverDelivery: Boolean(r.overrideOverDelivery),
      createdBy: r.createdBy ? String(r.createdBy) : actorUserId,
      createdAt: toDate(r.createdAt),
      ...(items.length > 0
        ? {
            items: {
              create: items.map((it: any) => ({
                yarnQuality: String(it.yarnQuality || it.yarnName || ''),
                denier: toNum(it.denier),
                requiredTpm: toNum(it.requiredTpm),
                actualTpm: it.actualTpm != null ? toNum(it.actualTpm) : null,
                finishedRolls: Number(it.finishedRolls ?? it.rollCount ?? 0),
                weightKg: toNum(it.weightKg ?? it.netWeightKg),
              })),
            },
          }
        : {}),
    };
  }

  private mapTFOEmptyRollCreate(er: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(er),
      factoryId,
      transactionNumber: String(er.transactionNumber || ''),
      partyId: String(er.partyId),
      deliveryId: er.deliveryId ? String(er.deliveryId) : null,
      receiptId: er.receiptId ? String(er.receiptId) : null,
      date: toDate(er.date ?? er.transactionDate),
      transactionType: er.transactionType || 'GIVEN_TO_PARTY',
      subType: er.subType ?? null,
      quantity: Number(er.quantity ?? er.rollCount ?? 0),
      machineNumber: String(er.machineNumber ?? ''),
      reason: String(er.reason ?? ''),
      remarks: String(er.remarks ?? er.notes ?? ''),
      createdBy: er.createdBy ? String(er.createdBy) : actorUserId,
      createdAt: toDate(er.createdAt),
    };
  }

  private mapTFOAuditCreate(a: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(a),
      factoryId,
      entityType: a.entityType,
      entityId: String(a.entityId),
      referenceNumber: String(a.referenceNumber ?? ''),
      action: a.action,
      previousState: a.previousState ?? undefined,
      newState: a.newState ?? undefined,
      reason: String(a.reason ?? ''),
      performedBy: a.performedBy ? String(a.performedBy) : actorUserId,
      performedByName: String(a.performedByName ?? ''),
      timestamp: toDate(a.timestamp ?? a.createdAt),
      createdAt: toDate(a.createdAt),
    };
  }

  private mapSizingPartyCreate(p: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(p),
      factoryId,
      name: String(p.name || ''),
      gstNumber: p.gstNumber ?? null,
      contactPerson: p.contactPerson ?? null,
      mobileNumber: p.mobileNumber ?? null,
      address: p.address ?? null,
      notes: p.notes ?? null,
      isActive: p.isActive ?? true,
      createdBy: p.createdBy ? String(p.createdBy) : actorUserId,
      updatedBy: p.updatedBy ? String(p.updatedBy) : actorUserId,
      createdAt: toDate(p.createdAt),
    };
  }

  private mapSizingOrderCreate(o: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(o),
      factoryId,
      orderNumber: String(o.orderNumber || ''),
      orderDate: toDate(o.orderDate),
      partyId: String(o.partyId),
      partyNameSnapshot: String(o.partyNameSnapshot || ''),
      gstNumber: o.gstNumber ?? null,
      itemName: String(o.itemName || ''),
      pipeSize: String(o.pipeSize || ''),
      ends: Number(o.ends ?? 0),
      width: String(o.width || ''),
      numberOfBeams: Number(o.numberOfBeams ?? 0),
      lengthMeters: toNum(o.lengthMeters),
      rate: toNum(o.rate),
      remarks: o.remarks ?? null,
      originalMessage: o.originalMessage ?? null,
      status: o.status || 'PENDING_PICKUP',
      totalPipesOrdered: Number(o.totalPipesOrdered ?? 0),
      totalPipesIssued: Number(o.totalPipesIssued ?? 0),
      totalPipesReturned: Number(o.totalPipesReturned ?? 0),
      totalBeamsDelivered: Number(o.totalBeamsDelivered ?? 0),
      totalLengthDelivered: toNum(o.totalLengthDelivered),
      createdBy: o.createdBy ? String(o.createdBy) : actorUserId,
      updatedBy: o.updatedBy ? String(o.updatedBy) : actorUserId,
      createdAt: toDate(o.createdAt),
    };
  }

  private mapSizingPipePickupCreate(pk: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(pk),
      factoryId,
      orderId: String(pk.orderId),
      orderNumber: String(pk.orderNumber || ''),
      partyId: String(pk.partyId),
      partyName: String(pk.partyName || ''),
      pickupDate: toDate(pk.pickupDate),
      challanNumber: String(pk.challanNumber || ''),
      tempoNumber: String(pk.tempoNumber || ''),
      pipeNumbers: Array.isArray(pk.pipeNumbers) ? pk.pipeNumbers.map(String) : [],
      numberOfPipes: Number(pk.numberOfPipes ?? 0),
      remarks: pk.remarks ?? null,
      createdBy: pk.createdBy ? String(pk.createdBy) : actorUserId,
      updatedBy: pk.updatedBy ? String(pk.updatedBy) : actorUserId,
      createdAt: toDate(pk.createdAt),
    };
  }

  private mapSizingDeliveryCreate(d: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(d),
      factoryId,
      orderId: String(d.orderId),
      orderNumber: String(d.orderNumber || ''),
      partyId: String(d.partyId),
      partyName: String(d.partyName || ''),
      deliveryDate: toDate(d.deliveryDate),
      deliveryChallanNumber: String(d.deliveryChallanNumber || ''),
      tempoNumber: String(d.tempoNumber || ''),
      numberOfBeamsDelivered: Number(d.numberOfBeamsDelivered ?? 0),
      pipeNumbersReturned: Array.isArray(d.pipeNumbersReturned) ? d.pipeNumbersReturned.map(String) : [],
      lengthReceivedMeters: toNum(d.lengthReceivedMeters),
      remarks: d.remarks ?? null,
      attachmentUrl: d.attachmentUrl ?? null,
      attachmentPublicId: d.attachmentPublicId ?? null,
      createdBy: d.createdBy ? String(d.createdBy) : actorUserId,
      updatedBy: d.updatedBy ? String(d.updatedBy) : actorUserId,
      createdAt: toDate(d.createdAt),
    };
  }

  private mapPipeMovementCreate(m: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(m),
      factoryId,
      pipeNumber: String(m.pipeNumber || ''),
      orderId: String(m.orderId),
      orderNumber: String(m.orderNumber || ''),
      partyId: String(m.partyId),
      partyName: String(m.partyName || ''),
      movementType: m.movementType,
      movementDate: toDate(m.movementDate),
      challanNumber: String(m.challanNumber || ''),
      tempoNumber: m.tempoNumber ?? null,
      referenceType: m.referenceType,
      referenceId: String(m.referenceId || ''),
      notes: m.notes ?? null,
      createdBy: m.createdBy ? String(m.createdBy) : actorUserId,
      createdAt: toDate(m.createdAt),
    };
  }

  private mapTradePartyCreate(tp: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(tp),
      factoryId,
      name: String(tp.name || ''),
      partyType: tp.partyType || 'BOTH',
      gstin: String(tp.gstin ?? ''),
      panNumber: String(tp.panNumber ?? ''),
      contactPerson: String(tp.contactPerson ?? ''),
      phone: String(tp.phone ?? ''),
      email: String(tp.email ?? ''),
      address: String(tp.address ?? ''),
      city: String(tp.city ?? ''),
      state: String(tp.state ?? 'Gujarat'),
      placeOfSupply: String(tp.placeOfSupply ?? '24-Gujarat'),
      pincode: String(tp.pincode ?? ''),
      defaultPurchaseDueDays: Number(tp.defaultPurchaseDueDays ?? 19),
      defaultSalesDueDays: Number(tp.defaultSalesDueDays ?? 45),
      interestRate: toNum(tp.interestRate),
      openingBalance: toNum(tp.openingBalance),
      openingBalanceType: tp.openingBalanceType || 'CREDIT',
      notes: String(tp.notes ?? ''),
      isActive: tp.isActive ?? true,
      createdBy: tp.createdBy ? String(tp.createdBy) : actorUserId,
      updatedBy: tp.updatedBy ? String(tp.updatedBy) : actorUserId,
      createdAt: toDate(tp.createdAt),
    };
  }

  private mapInvoiceCreate(inv: any, factoryId: string, actorUserId: string) {
    const items = Array.isArray(inv.items) ? inv.items : [];
    const attachments = Array.isArray(inv.attachments) ? inv.attachments : [];
    return {
      ...stripIdFields(inv),
      factoryId,
      invoiceType: inv.invoiceType,
      invoiceNumber: String(inv.invoiceNumber || ''),
      invoiceDate: toDate(inv.invoiceDate),
      partyId: inv.partyId ? String(inv.partyId) : null,
      partyName: String(inv.partyName || ''),
      partyGstin: String(inv.partyGstin ?? ''),
      partyAddress: String(inv.partyAddress ?? ''),
      placeOfSupply: String(inv.placeOfSupply ?? '24-Gujarat'),
      dueDays: Number(inv.dueDays ?? 19),
      dueDate: toDate(inv.dueDate),
      paymentTerms: String(inv.paymentTerms ?? ''),
      challanNo: String(inv.challanNo ?? ''),
      challanDate: toOptDate(inv.challanDate),
      orderNo: String(inv.orderNo ?? ''),
      orderDate: toOptDate(inv.orderDate),
      freight: toNum(inv.freight),
      buyerName: String(inv.buyerName ?? ''),
      buyerGstin: String(inv.buyerGstin ?? ''),
      buyerAddress: String(inv.buyerAddress ?? ''),
      consigneeName: String(inv.consigneeName ?? ''),
      consigneeGstin: String(inv.consigneeGstin ?? ''),
      consigneeAddress: String(inv.consigneeAddress ?? ''),
      issuerName: String(inv.issuerName ?? ''),
      issuerGstin: String(inv.issuerGstin ?? ''),
      issuerAddress: String(inv.issuerAddress ?? ''),
      subtotal: toNum(inv.subtotal),
      totalDiscount: toNum(inv.totalDiscount),
      taxableAmount: toNum(inv.taxableAmount),
      cgstTotal: toNum(inv.cgstTotal),
      sgstTotal: toNum(inv.sgstTotal),
      igstTotal: toNum(inv.igstTotal),
      otherCharges: toNum(inv.otherCharges),
      roundOff: toNum(inv.roundOff),
      grandTotal: toNum(inv.grandTotal),
      paidAmount: toNum(inv.paidAmount),
      outstandingAmount: toNum(inv.outstandingAmount),
      status: inv.status || 'UNPAID',
      overdueDays: Number(inv.overdueDays ?? 0),
      interestEnabled: Boolean(inv.interestEnabled ?? false),
      interestRate: toNum(inv.interestRate),
      interestGraceDays: Number(inv.interestGraceDays ?? 0),
      interestAmount: toNum(inv.interestAmount),
      interestHistory: inv.interestHistory ?? [],
      ocrExtracted: Boolean(inv.ocrExtracted ?? false),
      ocrConfidence: inv.ocrConfidence ?? null,
      ocrWarnings: Array.isArray(inv.ocrWarnings) ? inv.ocrWarnings.map(String) : [],
      internalRemarks: String(inv.internalRemarks ?? ''),
      isActive: inv.isActive ?? true,
      createdBy: inv.createdBy ? String(inv.createdBy) : actorUserId,
      updatedBy: inv.updatedBy ? String(inv.updatedBy) : actorUserId,
      createdAt: toDate(inv.createdAt),
      ...(items.length > 0
        ? {
            items: {
              create: items.map((it: any) => ({
                ...stripIdFields(it),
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
                yarnId: it.yarnId ? String(it.yarnId) : null,
                yarnName: String(it.yarnName ?? ''),
                isYarn: Boolean(it.isYarn ?? false),
                lotNo: String(it.lotNo ?? ''),
                grade: String(it.grade ?? ''),
                carton: String(it.carton ?? ''),
                weight: toNum(it.weight),
              })),
            },
          }
        : {}),
      ...(attachments.length > 0
        ? {
            attachments: {
              create: attachments.map((att: any) => ({
                ...stripIdFields(att),
                driveFileId: String(att.driveFileId ?? ''),
                driveViewLink: String(att.driveViewLink ?? ''),
                originalName: String(att.originalName || ''),
                mimeType: String(att.mimeType || 'application/octet-stream'),
                size: Number(att.size ?? 0),
                uploadDate: toDate(att.uploadDate),
                category: att.category || 'OTHER',
                isDriveStorage: Boolean(att.isDriveStorage ?? false),
                localPath: String(att.localPath ?? ''),
                uploadedBy: att.uploadedBy ? String(att.uploadedBy) : actorUserId,
              })),
            },
          }
        : {}),
    };
  }

  private mapPaymentCreate(p: any, factoryId: string, actorUserId: string) {
    const proofAttachments = Array.isArray(p.proofAttachments) ? p.proofAttachments : [];
    return {
      ...stripIdFields(p),
      factoryId,
      invoiceId: String(p.invoiceId),
      partyId: p.partyId ? String(p.partyId) : null,
      paymentType: p.paymentType,
      paymentDate: toDate(p.paymentDate),
      amount: toNum(p.amount),
      paymentMode: p.paymentMode || 'RTGS',
      bankName: String(p.bankName ?? ''),
      transactionRef: String(p.transactionRef ?? ''),
      chequeNumber: String(p.chequeNumber ?? ''),
      remarks: String(p.remarks ?? ''),
      createdBy: p.createdBy ? String(p.createdBy) : actorUserId,
      updatedBy: p.updatedBy ? String(p.updatedBy) : actorUserId,
      createdAt: toDate(p.createdAt),
      ...(proofAttachments.length > 0
        ? {
            proofAttachments: {
              create: proofAttachments.map((att: any) => ({
                ...stripIdFields(att),
                driveFileId: String(att.driveFileId ?? ''),
                driveViewLink: String(att.driveViewLink ?? ''),
                originalName: String(att.originalName || ''),
                mimeType: String(att.mimeType || 'application/octet-stream'),
                size: Number(att.size ?? 0),
                uploadDate: toDate(att.uploadDate),
                category: att.category || 'PAYMENT_PROOF',
                isDriveStorage: Boolean(att.isDriveStorage ?? false),
                localPath: String(att.localPath ?? ''),
                uploadedBy: att.uploadedBy ? String(att.uploadedBy) : actorUserId,
              })),
            },
          }
        : {}),
    };
  }

  private mapGreySodaCreate(gs: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(gs),
      factoryId,
      sodaNumber: String(gs.sodaNumber || ''),
      sodaDate: toDate(gs.sodaDate),
      billPartyId: String(gs.billPartyId),
      billPartyName: String(gs.billPartyName || ''),
      billPartyGST: String(gs.billPartyGST ?? ''),
      billPartyAddress: String(gs.billPartyAddress ?? ''),
      deliveryToPartyId: String(gs.deliveryToPartyId),
      deliveryToPartyName: String(gs.deliveryToPartyName || ''),
      deliveryToGST: String(gs.deliveryToGST ?? ''),
      deliveryAddressType: gs.deliveryAddressType || 'SAME_AS_BILL_PARTY',
      deliveryAddress: String(gs.deliveryAddress ?? ''),
      rate: toNum(gs.rate),
      gstPercentage: toNum(gs.gstPercentage),
      challanAmount: toNum(gs.challanAmount),
      numberOfChallans: Number(gs.numberOfChallans ?? 0),
      totalChallanAmount: toNum(gs.totalChallanAmount),
      paymentTerms: gs.paymentTerms || 'NET',
      deliveryStatus: gs.deliveryStatus || 'PENDING',
      brokerName: String(gs.brokerName ?? ''),
      originalSodaMessage: String(gs.originalSodaMessage ?? ''),
      createdBy: gs.createdBy ? String(gs.createdBy) : actorUserId,
      createdByName: String(gs.createdByName ?? ''),
      updatedBy: gs.updatedBy ? String(gs.updatedBy) : actorUserId,
      updatedByName: String(gs.updatedByName ?? ''),
      createdAt: toDate(gs.createdAt),
    };
  }

  private mapFabricCostingCreate(fc: any, factoryId: string, actorUserId: string) {
    return {
      ...stripIdFields(fc),
      factoryId,
      fabricId: String(fc.fabricId || ''),
      fabricNameSnapshot: String(fc.fabricNameSnapshot || ''),
      fabricCodeSnapshot: String(fc.fabricCodeSnapshot || ''),
      warpYarnId: String(fc.warpYarnId || ''),
      warpYarnNameSnapshot: String(fc.warpYarnNameSnapshot || ''),
      weftYarnId: String(fc.weftYarnId || ''),
      weftYarnNameSnapshot: String(fc.weftYarnNameSnapshot || ''),
      warpDenier: toNum(fc.warpDenier),
      weftDenier: toNum(fc.weftDenier),
      warpRate: toNum(fc.warpRate),
      weftRate: toNum(fc.weftRate),
      warpShortagePercent: toNum(fc.warpShortagePercent),
      weftWastagePercent: toNum(fc.weftWastagePercent),
      ends: Number(fc.ends || 0),
      panno: toNum(fc.panno),
      pick: toNum(fc.pick),
      calculationLength: toNum(fc.calculationLength),
      warpKg: toNum(fc.warpKg),
      weftKg: toNum(fc.weftKg),
      warpCost: toNum(fc.warpCost),
      weftCost: toNum(fc.weftCost),
      totalYarnKg: toNum(fc.totalYarnKg),
      totalYarnCost: toNum(fc.totalYarnCost),
      costPerMeter: toNum(fc.costPerMeter),
      notes: fc.notes ?? null,
      createdBy: fc.createdBy ? String(fc.createdBy) : actorUserId,
      createdByName: fc.createdByName ?? null,
      createdAt: toDate(fc.createdAt),
    };
  }

  private mapFabricDefectReportCreate(rep: any, factoryId: string, actorUserId: string) {
    const entries = Array.isArray(rep.entries) ? rep.entries : [];
    return {
      ...stripIdFields(rep),
      factoryId,
      reportDate: toDate(rep.reportDate),
      inspectorName: rep.inspectorName ?? null,
      createdBy: rep.createdBy ? String(rep.createdBy) : actorUserId,
      createdByName: rep.createdByName ?? null,
      updatedBy: rep.updatedBy ? String(rep.updatedBy) : actorUserId,
      updatedByName: rep.updatedByName ?? null,
      createdAt: toDate(rep.createdAt),
      ...(entries.length > 0
        ? {
            entries: {
              create: entries.map((e: any, idx: number) => ({
                ...stripIdFields(e),
                factoryId,
                machineId: String(e.machineId),
                machineNumber: String(e.machineNumber || ''),
                pipeMeter: toNum(e.pipeMeter),
                akali: Number(e.akali ?? 0),
                dhakli: Number(e.dhakli ?? 0),
                cheera: toNum(e.cheera),
                bandpick: Number(e.bandpick ?? 0),
                satpick: Number(e.satpick ?? 0),
                niloCut: toNum(e.niloCut),
                remarks: e.remarks ?? null,
                sortOrder: Number(e.sortOrder ?? idx),
              })),
            },
          }
        : {}),
    };
  }

  /**
   * Mode A: Replace Restore (Full or Selected Modules)
   * Atomic PostgreSQL transaction: if anything fails, all changes roll back automatically.
   */
  async restoreFullReplace(
    zipBuffer: Buffer,
    targetFactoryId: string,
    actorUserId: string,
    confirmationPhrase: string,
    selectedModulesToRestore?: string[],
  ): Promise<RestoreSummary> {
    if (confirmationPhrase !== 'RESTORE COMPANY DATA') {
      throw ApiError.badRequest(
        'Confirmation phrase must exactly match "RESTORE COMPANY DATA" to proceed with replace restore.',
      );
    }

    if (!isValidId(targetFactoryId)) {
      throw ApiError.badRequest('Invalid destination factory ID.');
    }

    const validation = await this.validateBackupArchive(zipBuffer, targetFactoryId);
    if (!validation.valid || !validation.manifest) {
      throw ApiError.badRequest(`Archive validation failed: ${validation.errors.join('; ')}`);
    }

    const existingFactory = await prisma.factory.findUnique({ where: { id: targetFactoryId } });
    if (!existingFactory) {
      throw ApiError.notFound('Target factory not found.');
    }

    const available = (validation.availableModules || ALL_BACKUP_MODULES) as BackupModuleId[];
    let targetModules: BackupModuleId[];
    if (selectedModulesToRestore && selectedModulesToRestore.length > 0) {
      const normalized = this.normalizeModules(selectedModulesToRestore);
      targetModules = normalized.filter((m) => available.includes(m));
      if (targetModules.length === 0) {
        throw ApiError.badRequest('None of the selected modules are present in the uploaded archive.');
      }
    } else {
      targetModules = available;
    }

    const hasMod = (id: BackupModuleId) => targetModules.includes(id);

    const zip = new AdmZip(zipBuffer);
    const readJson = (file: string) => {
      const entry = zip.getEntry(file);
      if (!entry) return null;
      return JSON.parse(entry.getData().toString('utf-8'));
    };

    try {
      const counts: Record<string, number> = {};

      await prisma.$transaction(
        async (tx) => {
          if (hasMod('fabric_defect')) {
            await tx.dailyFabricDefectReport.deleteMany({ where: { factoryId: targetFactoryId } });
          }
          if (hasMod('production')) await tx.productionSheet.deleteMany({ where: { factoryId: targetFactoryId } });
          if (hasMod('machine')) await tx.machine.deleteMany({ where: { factoryId: targetFactoryId } });
          if (hasMod('beam')) {
            await tx.beamLoadingHistory.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.beam.deleteMany({ where: { factoryId: targetFactoryId } });
          }
          if (hasMod('fabric')) {
            await tx.fabricCosting.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.fabric.deleteMany({ where: { factoryId: targetFactoryId } });
          }
          if (hasMod('yarn')) {
            await tx.yarn.deleteMany({ where: { factoryId: targetFactoryId } });
          }

          if (hasMod('payroll')) {
            await tx.salaryPayment.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.salaryOverride.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.advanceLedger.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.attendanceSheet.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.payrollSettings.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.employee.deleteMany({ where: { factoryId: targetFactoryId } });
          }

          if (hasMod('tfo')) {
            await tx.tFOAuditLog.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.tFOEmptyRollTransaction.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.tFOReceipt.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.tFODelivery.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.tFOParty.deleteMany({ where: { factoryId: targetFactoryId } });
          }

          if (hasMod('sizing')) {
            await tx.pipeMovementLedger.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.sizingDelivery.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.sizingPipePickup.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.sizingOrder.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.sizingParty.deleteMany({ where: { factoryId: targetFactoryId } });
          }

          if (hasMod('grey_delivery')) {
            await tx.greySoda.deleteMany({ where: { factoryId: targetFactoryId } });
          }

          if (hasMod('sales_purchase')) {
            await tx.payment.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.invoice.deleteMany({ where: { factoryId: targetFactoryId } });
            await tx.tradeParty.deleteMany({
              where: {
                factoryId: targetFactoryId,
                ...(hasMod('grey_delivery')
                  ? {}
                  : { billGreySodas: { none: {} }, deliverGreySodas: { none: {} } }),
              },
            });
          }

          if (hasMod('users')) {
            await tx.user.deleteMany({ where: { factoryId: targetFactoryId } });
          }

          if (hasMod('factory')) {
            const incomingFactory = readJson('data/factory.json');
            if (incomingFactory) {
              await tx.factory.update({
                where: { id: targetFactoryId },
                data: {
                  name: incomingFactory.name || existingFactory.name,
                  code: incomingFactory.code || existingFactory.code,
                  address: incomingFactory.address !== undefined ? incomingFactory.address : existingFactory.address,
                  phone: incomingFactory.phone !== undefined ? incomingFactory.phone : existingFactory.phone,
                  email: incomingFactory.email !== undefined ? incomingFactory.email : existingFactory.email,
                  logo: incomingFactory.logo !== undefined ? incomingFactory.logo : existingFactory.logo,
                  timezone: incomingFactory.timezone || existingFactory.timezone,
                  productionPreferences:
                    incomingFactory.productionPreferences !== undefined
                      ? incomingFactory.productionPreferences
                      : existingFactory.productionPreferences ?? undefined,
                },
              });
            }
          }

          if (hasMod('users')) {
            const incomingUsers: any[] = readJson('data/users.json') || [];
            for (const u of incomingUsers) {
              await tx.user.create({ data: this.mapUserCreate(u, targetFactoryId) });
            }
            counts.users = incomingUsers.length;
          }

          if (hasMod('yarn')) {
            const incomingYarns: any[] = readJson('data/yarns.json') || [];
            for (const y of incomingYarns) {
              await tx.yarn.create({ data: this.mapYarnCreate(y, targetFactoryId, actorUserId) });
            }
            counts.yarns = incomingYarns.length;
          }

          if (hasMod('fabric')) {
            const incomingFabrics: any[] = readJson('data/fabrics.json') || [];
            for (const f of incomingFabrics) {
              await tx.fabric.create({ data: this.mapFabricCreate(f, targetFactoryId, actorUserId) });
            }
            counts.fabrics = incomingFabrics.length;

            const incomingCostings: any[] = readJson('data/fabric_costings.json') || [];
            if (incomingCostings.length > 0) {
              const validFabricIds = new Set(
                (await tx.fabric.findMany({ where: { factoryId: targetFactoryId }, select: { id: true } })).map(
                  (x) => x.id,
                ),
              );
              const validYarnIds = new Set(
                (await tx.yarn.findMany({ where: { factoryId: targetFactoryId }, select: { id: true } })).map(
                  (x) => x.id,
                ),
              );
              let insertedCostings = 0;
              for (const fc of incomingCostings) {
                const mapped = this.mapFabricCostingCreate(fc, targetFactoryId, actorUserId);
                if (
                  !validFabricIds.has(mapped.fabricId) ||
                  !validYarnIds.has(mapped.warpYarnId) ||
                  !validYarnIds.has(mapped.weftYarnId)
                ) {
                  continue;
                }
                await tx.fabricCosting.create({ data: mapped });
                insertedCostings++;
              }
              counts.fabricCostings = insertedCostings;
            } else {
              counts.fabricCostings = 0;
            }
          }

          if (hasMod('beam')) {
            const incomingBeams: any[] = readJson('data/beams.json') || [];
            const incomingHistories: any[] = readJson('data/beam_histories.json') || [];
            for (const b of incomingBeams) {
              await tx.beam.create({ data: this.mapBeamCreate(b, targetFactoryId, actorUserId) });
            }
            for (const h of incomingHistories) {
              await tx.beamLoadingHistory.create({ data: this.mapBeamHistoryCreate(h, targetFactoryId, actorUserId) });
            }
            counts.beams = incomingBeams.length;
            counts.beamHistories = incomingHistories.length;
          }

          if (hasMod('machine')) {
            const incomingMachines: any[] = readJson('data/machines.json') || [];
            for (const m of incomingMachines) {
              await tx.machine.create({ data: this.mapMachineCreate(m, targetFactoryId, actorUserId) });
            }
            counts.machines = incomingMachines.length;
          }

          if (hasMod('production')) {
            const incomingSheets: any[] = readJson('data/production_sheets.json') || [];
            for (const s of incomingSheets) {
              await tx.productionSheet.create({ data: this.mapProductionSheetCreate(s, targetFactoryId, actorUserId) });
            }
            counts.productionSheets = incomingSheets.length;
          }

          if (hasMod('payroll')) {
            const incomingEmployees: any[] = readJson('data/employees.json') || [];
            const incomingAttendance: any[] = readJson('data/attendance_sheets.json') || [];
            const incomingAdvances: any[] = readJson('data/advances.json') || [];
            const incomingSettings: any[] = readJson('data/payroll_settings.json') || [];
            const incomingOverrides: any[] = readJson('data/salary_overrides.json') || [];
            const incomingPayments: any[] = readJson('data/salary_payments.json') || [];

            for (const emp of incomingEmployees) {
              await tx.employee.create({ data: this.mapEmployeeCreate(emp, targetFactoryId, actorUserId) });
            }
            for (const sheet of incomingAttendance) {
              await tx.attendanceSheet.create({ data: this.mapAttendanceSheetCreate(sheet, targetFactoryId, actorUserId) });
            }
            for (const adv of incomingAdvances) {
              await tx.advanceLedger.create({ data: this.mapAdvanceCreate(adv, targetFactoryId, actorUserId) });
            }
            for (const ps of incomingSettings) {
              await tx.payrollSettings.create({ data: this.mapPayrollSettingsCreate(ps, targetFactoryId, actorUserId) });
            }
            for (const ov of incomingOverrides) {
              await tx.salaryOverride.create({ data: this.mapSalaryOverrideCreate(ov, targetFactoryId, actorUserId) });
            }
            for (const sp of incomingPayments) {
              await tx.salaryPayment.create({ data: this.mapSalaryPaymentCreate(sp, targetFactoryId, actorUserId) });
            }

            counts.employees = incomingEmployees.length;
            counts.attendanceSheets = incomingAttendance.length;
            counts.advances = incomingAdvances.length;
            counts.payrollSettings = incomingSettings.length;
            counts.salaryOverrides = incomingOverrides.length;
            counts.salaryPayments = incomingPayments.length;
          }

          if (hasMod('tfo')) {
            const incomingParties: any[] = readJson('data/tfo_parties.json') || [];
            const incomingDeliveries: any[] = readJson('data/tfo_deliveries.json') || [];
            const incomingReceipts: any[] = readJson('data/tfo_receipts.json') || [];
            const incomingEmptyRolls: any[] = readJson('data/tfo_empty_rolls.json') || [];
            const incomingAudits: any[] = readJson('data/tfo_audits.json') || [];

            for (const p of incomingParties) {
              await tx.tFOParty.create({ data: this.mapTFOPartyCreate(p, targetFactoryId, actorUserId) });
            }
            for (const d of incomingDeliveries) {
              await tx.tFODelivery.create({ data: this.mapTFODeliveryCreate(d, targetFactoryId, actorUserId) });
            }
            for (const r of incomingReceipts) {
              await tx.tFOReceipt.create({ data: this.mapTFOReceiptCreate(r, targetFactoryId, actorUserId) });
            }
            for (const er of incomingEmptyRolls) {
              await tx.tFOEmptyRollTransaction.create({ data: this.mapTFOEmptyRollCreate(er, targetFactoryId, actorUserId) });
            }
            for (const a of incomingAudits) {
              await tx.tFOAuditLog.create({ data: this.mapTFOAuditCreate(a, targetFactoryId, actorUserId) });
            }

            counts.tfoParties = incomingParties.length;
            counts.tfoDeliveries = incomingDeliveries.length;
            counts.tfoReceipts = incomingReceipts.length;
            counts.tfoEmptyRolls = incomingEmptyRolls.length;
            counts.tfoAudits = incomingAudits.length;
          }

          if (hasMod('sizing')) {
            const incomingParties: any[] = readJson('data/sizing_parties.json') || [];
            const incomingOrders: any[] = readJson('data/sizing_orders.json') || [];
            const incomingPickups: any[] = readJson('data/sizing_pipe_pickups.json') || [];
            const incomingDeliveries: any[] = readJson('data/sizing_deliveries.json') || [];
            const incomingMovements: any[] = readJson('data/sizing_pipe_movements.json') || [];

            for (const p of incomingParties) {
              await tx.sizingParty.create({ data: this.mapSizingPartyCreate(p, targetFactoryId, actorUserId) });
            }
            for (const o of incomingOrders) {
              await tx.sizingOrder.create({ data: this.mapSizingOrderCreate(o, targetFactoryId, actorUserId) });
            }
            for (const pk of incomingPickups) {
              await tx.sizingPipePickup.create({ data: this.mapSizingPipePickupCreate(pk, targetFactoryId, actorUserId) });
            }
            for (const d of incomingDeliveries) {
              await tx.sizingDelivery.create({ data: this.mapSizingDeliveryCreate(d, targetFactoryId, actorUserId) });
            }
            for (const m of incomingMovements) {
              await tx.pipeMovementLedger.create({ data: this.mapPipeMovementCreate(m, targetFactoryId, actorUserId) });
            }

            counts.sizingParties = incomingParties.length;
            counts.sizingOrders = incomingOrders.length;
            counts.sizingPipePickups = incomingPickups.length;
            counts.sizingDeliveries = incomingDeliveries.length;
            counts.sizingPipeMovements = incomingMovements.length;
          }

          if (hasMod('sales_purchase')) {
            const incomingParties: any[] = readJson('data/trade_parties.json') || [];
            const incomingInvoices: any[] = readJson('data/invoices.json') || [];
            const incomingPayments: any[] = readJson('data/payments.json') || [];

            for (const tp of incomingParties) {
              await tx.tradeParty.upsert({
                where: { factoryId_name: { factoryId: targetFactoryId, name: String(tp.name || '') } },
                update: {},
                create: this.mapTradePartyCreate(tp, targetFactoryId, actorUserId),
              });
            }
            for (const inv of incomingInvoices) {
              await tx.invoice.create({ data: this.mapInvoiceCreate(inv, targetFactoryId, actorUserId) });
            }
            for (const pay of incomingPayments) {
              await tx.payment.create({ data: this.mapPaymentCreate(pay, targetFactoryId, actorUserId) });
            }

            counts.tradeParties = incomingParties.length;
            counts.invoices = incomingInvoices.length;
            counts.payments = incomingPayments.length;
          }

          if (hasMod('grey_delivery')) {
            const incomingSodas: any[] = readJson('data/grey_sodas.json') || [];
            for (const gs of incomingSodas) {
              await tx.greySoda.create({ data: this.mapGreySodaCreate(gs, targetFactoryId, actorUserId) });
            }
            counts.greySodas = incomingSodas.length;
          }

          if (hasMod('fabric_defect')) {
            const incomingReports: any[] = readJson('data/fabric_defect_reports.json') || [];
            for (const rep of incomingReports) {
              await tx.dailyFabricDefectReport.create({
                data: this.mapFabricDefectReportCreate(rep, targetFactoryId, actorUserId),
              });
            }
            counts.fabricDefectReports = incomingReports.length;
          }
        },
        { timeout: 60000 },
      );

      const totalInserted = Object.values(counts).reduce((a, b) => a + b, 0);

      return {
        mode: 'REPLACE',
        targetFactoryId,
        targetFactoryName: existingFactory.name,
        restoredAt: new Date().toISOString(),
        safetyBackupCreated: true,
        restoredModules: targetModules,
        counts: {
          inserted: counts,
          skipped: {},
          conflicts: {},
        },
        totalInserted,
        totalSkipped: 0,
        warnings: validation.warnings,
      };
    } catch (restoreErr: any) {
      throw ApiError.internal(`Restoration failed: ${restoreErr.message}. Transaction rolled back safely.`);
    }
  }

  /**
   * Mode B: Merge Import (Full or Selected Modules)
   */
  async restoreMerge(
    zipBuffer: Buffer,
    targetFactoryId: string,
    actorUserId: string,
    selectedModulesToRestore?: string[],
  ): Promise<RestoreSummary> {
    if (!isValidId(targetFactoryId)) {
      throw ApiError.badRequest('Invalid destination factory ID.');
    }

    const validation = await this.validateBackupArchive(zipBuffer, targetFactoryId);
    if (!validation.valid || !validation.manifest) {
      throw ApiError.badRequest(`Archive validation failed: ${validation.errors.join('; ')}`);
    }

    const existingFactory = await prisma.factory.findUnique({ where: { id: targetFactoryId } });
    if (!existingFactory) {
      throw ApiError.notFound('Target factory not found.');
    }

    const available = (validation.availableModules || ALL_BACKUP_MODULES) as BackupModuleId[];
    let targetModules: BackupModuleId[];
    if (selectedModulesToRestore && selectedModulesToRestore.length > 0) {
      const normalized = this.normalizeModules(selectedModulesToRestore);
      targetModules = normalized.filter((m) => available.includes(m));
      if (targetModules.length === 0) {
        throw ApiError.badRequest('None of the selected modules are present in the uploaded archive.');
      }
    } else {
      targetModules = available;
    }

    const hasMod = (id: BackupModuleId) => targetModules.includes(id);

    const zip = new AdmZip(zipBuffer);
    const readJson = (file: string) => {
      const entry = zip.getEntry(file);
      if (!entry) return [];
      return JSON.parse(entry.getData().toString('utf-8'));
    };

    const inserted: Record<string, number> = {};
    const skipped: Record<string, number> = {};
    const conflicts: Record<string, number> = {};

    const initCounter = (key: string) => {
      inserted[key] = 0;
      skipped[key] = 0;
      conflicts[key] = 0;
    };

    if (hasMod('users')) {
      initCounter('users');
      const incomingUsers: any[] = readJson('data/users.json');
      for (const u of incomingUsers) {
        const id = u._id ? String(u._id) : u.id ? String(u.id) : undefined;
        const email = String(u.email || '').toLowerCase();
        const existing = await prisma.user.findFirst({
          where: { OR: [...(id ? [{ id }] : []), { email }] },
        });
        if (existing) {
          skipped.users++;
        } else {
          try {
            await prisma.user.create({ data: this.mapUserCreate(u, targetFactoryId) });
            inserted.users++;
          } catch {
            conflicts.users++;
          }
        }
      }
    }

    if (hasMod('yarn')) {
      initCounter('yarns');
      const incomingYarns: any[] = readJson('data/yarns.json');
      for (const y of incomingYarns) {
        const id = y._id ? String(y._id) : y.id ? String(y.id) : undefined;
        const normName = (y.normalizedName || y.name || '').trim().toLowerCase();
        const existing = await prisma.yarn.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [...(id ? [{ id }] : []), { normalizedName: normName }],
          },
        });
        if (existing) {
          skipped.yarns++;
        } else {
          try {
            await prisma.yarn.create({ data: this.mapYarnCreate(y, targetFactoryId, actorUserId) });
            inserted.yarns++;
          } catch {
            conflicts.yarns++;
          }
        }
      }
    }

    if (hasMod('fabric')) {
      initCounter('fabrics');
      const incomingFabrics: any[] = readJson('data/fabrics.json');
      for (const f of incomingFabrics) {
        const id = f._id ? String(f._id) : f.id ? String(f.id) : undefined;
        const normCode = (f.normalizedCode || f.code || '').trim().toLowerCase();
        const existing = await prisma.fabric.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [...(id ? [{ id }] : []), { normalizedCode: normCode }],
          },
        });
        if (existing) {
          skipped.fabrics++;
        } else {
          try {
            await prisma.fabric.create({ data: this.mapFabricCreate(f, targetFactoryId, actorUserId) });
            inserted.fabrics++;
          } catch {
            conflicts.fabrics++;
          }
        }
      }

      initCounter('fabricCostings');
      const incomingCostings: any[] = readJson('data/fabric_costings.json') || [];
      if (incomingCostings.length > 0) {
        const validFabricIds = new Set(
          (await prisma.fabric.findMany({ where: { factoryId: targetFactoryId }, select: { id: true } })).map(
            (x) => x.id,
          ),
        );
        const validYarnIds = new Set(
          (await prisma.yarn.findMany({ where: { factoryId: targetFactoryId }, select: { id: true } })).map(
            (x) => x.id,
          ),
        );
        for (const fc of incomingCostings) {
          const id = fc._id ? String(fc._id) : fc.id ? String(fc.id) : undefined;
          const existing = id
            ? await prisma.fabricCosting.findFirst({ where: { factoryId: targetFactoryId, id } })
            : null;
          if (existing) {
            skipped.fabricCostings++;
          } else {
            try {
              const mapped = this.mapFabricCostingCreate(fc, targetFactoryId, actorUserId);
              if (
                !validFabricIds.has(mapped.fabricId) ||
                !validYarnIds.has(mapped.warpYarnId) ||
                !validYarnIds.has(mapped.weftYarnId)
              ) {
                conflicts.fabricCostings++;
                continue;
              }
              await prisma.fabricCosting.create({ data: mapped });
              inserted.fabricCostings++;
            } catch {
              conflicts.fabricCostings++;
            }
          }
        }
      }
    }

    if (hasMod('beam')) {
      initCounter('beams');
      initCounter('beamHistories');
      const incomingBeams: any[] = readJson('data/beams.json');
      for (const b of incomingBeams) {
        const id = b._id ? String(b._id) : b.id ? String(b.id) : undefined;
        const normBeamNumber = (b.normalizedBeamNumber || b.beamNumber || '').trim().toUpperCase();
        const existing = await prisma.beam.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [...(id ? [{ id }] : []), { normalizedBeamNumber: normBeamNumber }],
          },
        });
        if (existing) {
          skipped.beams++;
        } else {
          try {
            await prisma.beam.create({ data: this.mapBeamCreate(b, targetFactoryId, actorUserId) });
            inserted.beams++;
          } catch {
            conflicts.beams++;
          }
        }
      }

      const incomingHistories: any[] = readJson('data/beam_histories.json');
      for (const h of incomingHistories) {
        const id = h._id ? String(h._id) : h.id ? String(h.id) : undefined;
        const existing = id
          ? await prisma.beamLoadingHistory.findFirst({ where: { factoryId: targetFactoryId, id } })
          : null;
        if (existing) {
          skipped.beamHistories++;
        } else {
          try {
            await prisma.beamLoadingHistory.create({ data: this.mapBeamHistoryCreate(h, targetFactoryId, actorUserId) });
            inserted.beamHistories++;
          } catch {
            conflicts.beamHistories++;
          }
        }
      }
    }

    if (hasMod('machine')) {
      initCounter('machines');
      const incomingMachines: any[] = readJson('data/machines.json');
      for (const m of incomingMachines) {
        const id = m._id ? String(m._id) : m.id ? String(m.id) : undefined;
        const normMachineNumber = (m.normalizedMachineNumber || m.machineNumber || '').trim().toUpperCase();
        const existing = await prisma.machine.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [...(id ? [{ id }] : []), { normalizedMachineNumber: normMachineNumber }],
          },
        });
        if (existing) {
          skipped.machines++;
        } else {
          try {
            await prisma.machine.create({ data: this.mapMachineCreate(m, targetFactoryId, actorUserId) });
            inserted.machines++;
          } catch {
            conflicts.machines++;
          }
        }
      }
    }

    if (hasMod('production')) {
      initCounter('productionSheets');
      const incomingSheets: any[] = readJson('data/production_sheets.json');
      for (const s of incomingSheets) {
        const id = s._id ? String(s._id) : s.id ? String(s.id) : undefined;
        const existing = await prisma.productionSheet.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [
              ...(id ? [{ id }] : []),
              { productionDate: toDate(s.productionDate), shift: s.shift },
            ],
          },
        });
        if (existing) {
          skipped.productionSheets++;
        } else {
          try {
            await prisma.productionSheet.create({ data: this.mapProductionSheetCreate(s, targetFactoryId, actorUserId) });
            inserted.productionSheets++;
          } catch {
            conflicts.productionSheets++;
          }
        }
      }
    }

    if (hasMod('payroll')) {
      initCounter('employees');
      initCounter('attendanceSheets');
      initCounter('advances');
      initCounter('payrollSettings');
      initCounter('salaryOverrides');
      initCounter('salaryPayments');

      const incomingEmployees: any[] = readJson('data/employees.json');
      for (const emp of incomingEmployees) {
        const id = emp._id ? String(emp._id) : emp.id ? String(emp.id) : undefined;
        const empCode = (emp.employeeId || '').trim().toUpperCase();
        const existing = await prisma.employee.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [...(id ? [{ id }] : []), { employeeId: empCode }],
          },
        });
        if (existing) {
          skipped.employees++;
        } else {
          try {
            await prisma.employee.create({ data: this.mapEmployeeCreate(emp, targetFactoryId, actorUserId) });
            inserted.employees++;
          } catch {
            conflicts.employees++;
          }
        }
      }

      const incomingAttendanceSheets: any[] = readJson('data/attendance_sheets.json');
      for (const sheet of incomingAttendanceSheets) {
        const id = sheet._id ? String(sheet._id) : sheet.id ? String(sheet.id) : undefined;
        const existing = await prisma.attendanceSheet.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [
              ...(id ? [{ id }] : []),
              { attendanceDate: toDate(sheet.attendanceDate), shift: sheet.shift },
            ],
          },
        });
        if (existing) {
          skipped.attendanceSheets++;
        } else {
          try {
            await prisma.attendanceSheet.create({ data: this.mapAttendanceSheetCreate(sheet, targetFactoryId, actorUserId) });
            inserted.attendanceSheets++;
          } catch {
            conflicts.attendanceSheets++;
          }
        }
      }

      const incomingAdvances: any[] = readJson('data/advances.json');
      for (const adv of incomingAdvances) {
        const id = adv._id ? String(adv._id) : adv.id ? String(adv.id) : undefined;
        const orConditions: any[] = [];
        if (id) orConditions.push({ id });
        if (adv.attendanceSheetId && adv.employeeId) {
          orConditions.push({
            attendanceSheetId: String(adv.attendanceSheetId),
            employeeId: String(adv.employeeId),
          });
        }
        const existing = orConditions.length
          ? await prisma.advanceLedger.findFirst({
              where: { factoryId: targetFactoryId, OR: orConditions },
            })
          : null;
        if (existing) {
          skipped.advances++;
        } else {
          try {
            await prisma.advanceLedger.create({ data: this.mapAdvanceCreate(adv, targetFactoryId, actorUserId) });
            inserted.advances++;
          } catch {
            conflicts.advances++;
          }
        }
      }

      const incomingPayrollSettings: any[] = readJson('data/payroll_settings.json');
      for (const ps of incomingPayrollSettings) {
        const existing = await prisma.payrollSettings.findFirst({ where: { factoryId: targetFactoryId } });
        if (existing) {
          skipped.payrollSettings++;
        } else {
          try {
            await prisma.payrollSettings.create({ data: this.mapPayrollSettingsCreate(ps, targetFactoryId, actorUserId) });
            inserted.payrollSettings++;
          } catch {
            conflicts.payrollSettings++;
          }
        }
      }

      const incomingSalaryOverrides: any[] = readJson('data/salary_overrides.json');
      for (const ov of incomingSalaryOverrides) {
        const id = ov._id ? String(ov._id) : ov.id ? String(ov.id) : undefined;
        const existing = await prisma.salaryOverride.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [
              ...(id ? [{ id }] : []),
              { employeeId: String(ov.employeeId), period: ov.period },
            ],
          },
        });
        if (existing) {
          skipped.salaryOverrides++;
        } else {
          try {
            await prisma.salaryOverride.create({ data: this.mapSalaryOverrideCreate(ov, targetFactoryId, actorUserId) });
            inserted.salaryOverrides++;
          } catch {
            conflicts.salaryOverrides++;
          }
        }
      }

      const incomingSalaryPayments: any[] = readJson('data/salary_payments.json');
      for (const sp of incomingSalaryPayments) {
        const id = sp._id ? String(sp._id) : sp.id ? String(sp.id) : undefined;
        const existing = id
          ? await prisma.salaryPayment.findFirst({ where: { factoryId: targetFactoryId, id } })
          : null;
        if (existing) {
          skipped.salaryPayments++;
        } else {
          try {
            await prisma.salaryPayment.create({ data: this.mapSalaryPaymentCreate(sp, targetFactoryId, actorUserId) });
            inserted.salaryPayments++;
          } catch {
            conflicts.salaryPayments++;
          }
        }
      }
    }

    if (hasMod('tfo')) {
      initCounter('tfoParties');
      initCounter('tfoDeliveries');
      initCounter('tfoReceipts');
      initCounter('tfoEmptyRolls');
      initCounter('tfoAudits');

      const incomingParties: any[] = readJson('data/tfo_parties.json');
      for (const p of incomingParties) {
        const id = p._id ? String(p._id) : p.id ? String(p.id) : undefined;
        const existing = await prisma.tFOParty.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [
              ...(id ? [{ id }] : []),
              { name: { equals: String(p.name || '').trim(), mode: 'insensitive' } },
            ],
          },
        });
        if (existing) {
          skipped.tfoParties++;
        } else {
          try {
            await prisma.tFOParty.create({ data: this.mapTFOPartyCreate(p, targetFactoryId, actorUserId) });
            inserted.tfoParties++;
          } catch {
            conflicts.tfoParties++;
          }
        }
      }

      const incomingDeliveries: any[] = readJson('data/tfo_deliveries.json');
      for (const d of incomingDeliveries) {
        const id = d._id ? String(d._id) : d.id ? String(d.id) : undefined;
        const normNum = (d.deliveryNumber || '').trim().toUpperCase();
        const existing = await prisma.tFODelivery.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [...(id ? [{ id }] : []), { deliveryNumber: normNum }],
          },
        });
        if (existing) {
          skipped.tfoDeliveries++;
        } else {
          try {
            await prisma.tFODelivery.create({ data: this.mapTFODeliveryCreate(d, targetFactoryId, actorUserId) });
            inserted.tfoDeliveries++;
          } catch {
            conflicts.tfoDeliveries++;
          }
        }
      }

      const incomingReceipts: any[] = readJson('data/tfo_receipts.json');
      for (const r of incomingReceipts) {
        const id = r._id ? String(r._id) : r.id ? String(r.id) : undefined;
        const normNum = (r.receiptNumber || '').trim().toUpperCase();
        const existing = await prisma.tFOReceipt.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [...(id ? [{ id }] : []), { receiptNumber: normNum }],
          },
        });
        if (existing) {
          skipped.tfoReceipts++;
        } else {
          try {
            await prisma.tFOReceipt.create({ data: this.mapTFOReceiptCreate(r, targetFactoryId, actorUserId) });
            inserted.tfoReceipts++;
          } catch {
            conflicts.tfoReceipts++;
          }
        }
      }

      const incomingEmptyRolls: any[] = readJson('data/tfo_empty_rolls.json');
      for (const er of incomingEmptyRolls) {
        const id = er._id ? String(er._id) : er.id ? String(er.id) : undefined;
        const normNum = (er.transactionNumber || '').trim().toUpperCase();
        const existing = await prisma.tFOEmptyRollTransaction.findFirst({
          where: {
            factoryId: targetFactoryId,
            OR: [...(id ? [{ id }] : []), { transactionNumber: normNum }],
          },
        });
        if (existing) {
          skipped.tfoEmptyRolls++;
        } else {
          try {
            await prisma.tFOEmptyRollTransaction.create({ data: this.mapTFOEmptyRollCreate(er, targetFactoryId, actorUserId) });
            inserted.tfoEmptyRolls++;
          } catch {
            conflicts.tfoEmptyRolls++;
          }
        }
      }

      const incomingAudits: any[] = readJson('data/tfo_audits.json');
      for (const a of incomingAudits) {
        const id = a._id ? String(a._id) : a.id ? String(a.id) : undefined;
        const existing = id
          ? await prisma.tFOAuditLog.findFirst({ where: { factoryId: targetFactoryId, id } })
          : null;
        if (existing) {
          skipped.tfoAudits++;
        } else {
          try {
            await prisma.tFOAuditLog.create({ data: this.mapTFOAuditCreate(a, targetFactoryId, actorUserId) });
            inserted.tfoAudits++;
          } catch {
            conflicts.tfoAudits++;
          }
        }
      }
    }

    if (hasMod('sizing')) {
      initCounter('sizingParties');
      initCounter('sizingOrders');
      initCounter('sizingPipePickups');
      initCounter('sizingDeliveries');
      initCounter('sizingPipeMovements');

      for (const p of readJson('data/sizing_parties.json') as any[]) {
        const id = p._id ? String(p._id) : p.id ? String(p.id) : undefined;
        const existing = await prisma.sizingParty.findFirst({
          where: { factoryId: targetFactoryId, OR: [...(id ? [{ id }] : []), { name: String(p.name || '') }] },
        });
        if (existing) {
          skipped.sizingParties++;
        } else {
          try {
            await prisma.sizingParty.create({ data: this.mapSizingPartyCreate(p, targetFactoryId, actorUserId) });
            inserted.sizingParties++;
          } catch {
            conflicts.sizingParties++;
          }
        }
      }

      for (const o of readJson('data/sizing_orders.json') as any[]) {
        const id = o._id ? String(o._id) : o.id ? String(o.id) : undefined;
        const existing = await prisma.sizingOrder.findFirst({
          where: { factoryId: targetFactoryId, OR: [...(id ? [{ id }] : []), { orderNumber: String(o.orderNumber || '') }] },
        });
        if (existing) {
          skipped.sizingOrders++;
        } else {
          try {
            await prisma.sizingOrder.create({ data: this.mapSizingOrderCreate(o, targetFactoryId, actorUserId) });
            inserted.sizingOrders++;
          } catch {
            conflicts.sizingOrders++;
          }
        }
      }

      for (const pk of readJson('data/sizing_pipe_pickups.json') as any[]) {
        const id = pk._id ? String(pk._id) : pk.id ? String(pk.id) : undefined;
        const existing = id ? await prisma.sizingPipePickup.findFirst({ where: { factoryId: targetFactoryId, id } }) : null;
        if (existing) {
          skipped.sizingPipePickups++;
        } else {
          try {
            await prisma.sizingPipePickup.create({ data: this.mapSizingPipePickupCreate(pk, targetFactoryId, actorUserId) });
            inserted.sizingPipePickups++;
          } catch {
            conflicts.sizingPipePickups++;
          }
        }
      }

      for (const d of readJson('data/sizing_deliveries.json') as any[]) {
        const id = d._id ? String(d._id) : d.id ? String(d.id) : undefined;
        const existing = id ? await prisma.sizingDelivery.findFirst({ where: { factoryId: targetFactoryId, id } }) : null;
        if (existing) {
          skipped.sizingDeliveries++;
        } else {
          try {
            await prisma.sizingDelivery.create({ data: this.mapSizingDeliveryCreate(d, targetFactoryId, actorUserId) });
            inserted.sizingDeliveries++;
          } catch {
            conflicts.sizingDeliveries++;
          }
        }
      }

      for (const m of readJson('data/sizing_pipe_movements.json') as any[]) {
        const id = m._id ? String(m._id) : m.id ? String(m.id) : undefined;
        const existing = id ? await prisma.pipeMovementLedger.findFirst({ where: { factoryId: targetFactoryId, id } }) : null;
        if (existing) {
          skipped.sizingPipeMovements++;
        } else {
          try {
            await prisma.pipeMovementLedger.create({ data: this.mapPipeMovementCreate(m, targetFactoryId, actorUserId) });
            inserted.sizingPipeMovements++;
          } catch {
            conflicts.sizingPipeMovements++;
          }
        }
      }
    }

    if (hasMod('sales_purchase')) {
      initCounter('tradeParties');
      initCounter('invoices');
      initCounter('payments');

      for (const tp of readJson('data/trade_parties.json') as any[]) {
        const id = tp._id ? String(tp._id) : tp.id ? String(tp.id) : undefined;
        const existing = await prisma.tradeParty.findFirst({
          where: { factoryId: targetFactoryId, OR: [...(id ? [{ id }] : []), { name: String(tp.name || '') }] },
        });
        if (existing) {
          skipped.tradeParties++;
        } else {
          try {
            await prisma.tradeParty.create({ data: this.mapTradePartyCreate(tp, targetFactoryId, actorUserId) });
            inserted.tradeParties++;
          } catch {
            conflicts.tradeParties++;
          }
        }
      }

      for (const inv of readJson('data/invoices.json') as any[]) {
        const id = inv._id ? String(inv._id) : inv.id ? String(inv.id) : undefined;
        const existing = id ? await prisma.invoice.findFirst({ where: { factoryId: targetFactoryId, id } }) : null;
        if (existing) {
          skipped.invoices++;
        } else {
          try {
            await prisma.invoice.create({ data: this.mapInvoiceCreate(inv, targetFactoryId, actorUserId) });
            inserted.invoices++;
          } catch {
            conflicts.invoices++;
          }
        }
      }

      for (const pay of readJson('data/payments.json') as any[]) {
        const id = pay._id ? String(pay._id) : pay.id ? String(pay.id) : undefined;
        const existing = id ? await prisma.payment.findFirst({ where: { factoryId: targetFactoryId, id } }) : null;
        if (existing) {
          skipped.payments++;
        } else {
          try {
            await prisma.payment.create({ data: this.mapPaymentCreate(pay, targetFactoryId, actorUserId) });
            inserted.payments++;
          } catch {
            conflicts.payments++;
          }
        }
      }
    }

    if (hasMod('grey_delivery')) {
      initCounter('greySodas');
      for (const gs of readJson('data/grey_sodas.json') as any[]) {
        const id = gs._id ? String(gs._id) : gs.id ? String(gs.id) : undefined;
        const existing = await prisma.greySoda.findFirst({
          where: { factoryId: targetFactoryId, OR: [...(id ? [{ id }] : []), { sodaNumber: String(gs.sodaNumber || '') }] },
        });
        if (existing) {
          skipped.greySodas++;
        } else {
          try {
            await prisma.greySoda.create({ data: this.mapGreySodaCreate(gs, targetFactoryId, actorUserId) });
            inserted.greySodas++;
          } catch {
            conflicts.greySodas++;
          }
        }
      }
    }

    if (hasMod('fabric_defect')) {
      initCounter('fabricDefectReports');
      for (const rep of readJson('data/fabric_defect_reports.json') as any[]) {
        const id = rep._id ? String(rep._id) : rep.id ? String(rep.id) : undefined;
        const existing = id
          ? await prisma.dailyFabricDefectReport.findFirst({ where: { factoryId: targetFactoryId, id } })
          : null;
        if (existing) {
          skipped.fabricDefectReports++;
        } else {
          try {
            await prisma.dailyFabricDefectReport.create({
              data: this.mapFabricDefectReportCreate(rep, targetFactoryId, actorUserId),
            });
            inserted.fabricDefectReports++;
          } catch {
            conflicts.fabricDefectReports++;
          }
        }
      }
    }

    const totalInserted = Object.values(inserted).reduce((a, b) => a + b, 0);
    const totalSkipped = Object.values(skipped).reduce((a, b) => a + b, 0);

    return {
      mode: 'MERGE',
      targetFactoryId,
      targetFactoryName: existingFactory.name,
      restoredAt: new Date().toISOString(),
      safetyBackupCreated: false,
      restoredModules: targetModules,
      counts: {
        inserted,
        skipped,
        conflicts,
      },
      totalInserted,
      totalSkipped,
      warnings: validation.warnings,
    };
  }
}

export const backupService = new BackupService();
