import apiClient from '@/lib/axios';

export type BackupModuleKey =
  | 'yarn'
  | 'fabric'
  | 'beam'
  | 'machine'
  | 'production'
  | 'payroll'
  | 'tfo'
  | 'sizing'
  | 'sales_purchase'
  | 'grey_delivery'
  | 'fabric_defect'
  | 'users'
  | 'factory';

export interface ModuleBackupOption {
  id: BackupModuleKey;
  name: string;
  category: string;
  description: string;
  badge: string;
  collections: string[];
}

export const BACKUP_MODULE_OPTIONS: ModuleBackupOption[] = [
  {
    id: 'machine',
    name: 'Loom Machines',
    category: 'Hardware',
    description: 'Loom operating RPM, PPI, active statuses, quality assignments & batches.',
    badge: 'Loom Machines',
    collections: ['Machine Looms'],
  },
  {
    id: 'production',
    name: 'Daily Production Sheets',
    category: 'Operations',
    description: 'Day & Night shift meterage, theoretical calculations & machine stoppages.',
    badge: 'Shift Production',
    collections: ['Production Sheets'],
  },
  {
    id: 'yarn',
    name: 'Yarn Master & Stock',
    category: 'Inventory',
    description: 'Yarn deniers, filaments, lot numbers, procurement rates & supplier specs.',
    badge: 'Raw Material',
    collections: ['Yarn Master'],
  },
  {
    id: 'fabric',
    name: 'Fabric Quality Master',
    category: 'Specification',
    description: 'Fabric codes, warp/weft mappings, picks, reeds, panno & wastage rules.',
    badge: 'Weaving Standard',
    collections: ['Fabric Master'],
  },
  {
    id: 'beam',
    name: 'Beams & Godown Stock',
    category: 'Inventory',
    description: 'Warp beams, cut-marks, meter depletion, godown locations & loom mounts.',
    badge: 'Beam Godown',
    collections: ['Beam Master', 'Beam Loading History'],
  },
  {
    id: 'payroll',
    name: 'Worker Payroll & Attendance',
    category: 'Labor',
    description: 'Karigar employees, daily shift attendance, Upad advances & salary payment slips.',
    badge: 'Payroll & Wages',
    collections: [
      'Employee Master',
      'Attendance Sheets',
      'Advance Ledger',
      'Payroll Settings',
      'Salary Overrides',
      'Salary Payments',
    ],
  },
  {
    id: 'tfo',
    name: 'TFO Twisting & Job-Work',
    category: 'Twisting',
    description: 'Twister party directory, delivery challans, material receipts & empty rolls.',
    badge: 'TFO Job-Work',
    collections: [
      'TFO Parties',
      'Delivery Challans',
      'Material Receipts',
      'Empty Roll Ledger',
      'TFO Audit Logs',
    ],
  },
  {
    id: 'sizing',
    name: 'Sizing & Pipe Ledger',
    category: 'Sizing',
    description: 'Sizing parties, beam orders, pipe pickups, beam deliveries & pipe movements.',
    badge: 'Sizing Orders',
    collections: [
      'Sizing Parties',
      'Sizing Orders',
      'Sizing Pipe Pickups',
      'Sizing Beam Deliveries',
      'Pipe Movement Ledger',
    ],
  },
  {
    id: 'sales_purchase',
    name: 'Sales & Purchase',
    category: 'Accounting',
    description: 'Trade parties, purchase/sales invoices, line items, payments & proof attachments.',
    badge: 'Invoices & Payments',
    collections: ['Trade Parties', 'Invoices', 'Payments'],
  },
  {
    id: 'grey_delivery',
    name: 'Grey Delivery (Soda)',
    category: 'Dispatch',
    description: 'Grey cloth soda contracts, billing/delivery parties, rates & challan tracking.',
    badge: 'Grey Soda',
    collections: ['Grey Soda Contracts'],
  },
  {
    id: 'fabric_defect',
    name: 'Fabric Defect (Mending / Folding)',
    category: 'Quality',
    description: 'Daily pipe-by-pipe mending & folding inspection reports and defect counts.',
    badge: 'Mending / Folding',
    collections: ['Daily Fabric Defect Reports'],
  },
  {
    id: 'users',
    name: 'User Accounts & Roles',
    category: 'Security',
    description: 'Factory admins, supervisors, operators and credential hashes.',
    badge: 'Security & Access',
    collections: ['User Accounts'],
  },
  {
    id: 'factory',
    name: 'Factory Profile & Preferences',
    category: 'Configuration',
    description: 'Factory unit codes, plant names, timezone, and production preferences.',
    badge: 'System Config',
    collections: ['Factory Profile'],
  },
];

export interface CollectionInventoryItem {
  name: string;
  file: string;
  count: number;
  module?: BackupModuleKey | string;
}

export interface BackupManifest {
  backupFormat: 'SBKT_BACKUP_V1';
  version: string;
  application: string;
  createdAt: string;
  factoryId: string;
  factoryCode: string;
  factoryName: string;
  scope?: 'FULL' | 'MODULE';
  modules?: string[];
  collections: CollectionInventoryItem[];
  totalRecords: number;
  environment: string;
}

export interface ValidateBackupResult {
  valid: boolean;
  manifest?: BackupManifest;
  recordCounts: Record<string, number>;
  totalRecords: number;
  warnings: string[];
  errors: string[];
  scope?: 'FULL' | 'MODULE';
  availableModules?: string[];
}

export interface RestoreSummary {
  mode: 'REPLACE' | 'MERGE';
  targetFactoryId: string;
  targetFactoryName: string;
  restoredAt: string;
  safetyBackupCreated: boolean;
  restoredModules?: string[];
  counts: {
    inserted: Record<string, number>;
    skipped: Record<string, number>;
    conflicts: Record<string, number>;
  };
  totalInserted: number;
  totalSkipped: number;
  warnings: string[];
}

export const backupClientService = {
  /**
   * Triggers download of company backup archive (all modules or selected modules)
   */
  async downloadBackup(modules?: string[], factoryId?: string): Promise<string> {
    const params: Record<string, string> = {};
    if (modules && modules.length > 0 && !modules.includes('all')) {
      params.modules = modules.join(',');
    }
    if (factoryId) {
      params.factoryId = factoryId;
    }

    const res = await apiClient.get('/backup/export', {
      params,
      responseType: 'blob',
    });

    let filename =
      modules && modules.length === 1
        ? `VASTRON_${modules[0].toUpperCase()}_Backup.zip`
        : modules && modules.length > 0
        ? `VASTRON_Selected_Modules_Backup.zip`
        : 'VASTRON_Full_Backup.zip';

    const disposition = res.headers['content-disposition'];
    if (disposition) {
      const match = disposition.match(/filename=["']?([^"';]+)["']?/i);
      if (match && match[1]) {
        filename = match[1];
      }
    }

    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);

    return filename;
  },

  /**
   * Triggers download of the complete company backup ZIP archive
   */
  async downloadFullBackup(): Promise<string> {
    return this.downloadBackup();
  },

  /**
   * Uploads and validates a backup ZIP archive without altering the database
   */
  async validateBackup(file: File, factoryId?: string): Promise<ValidateBackupResult> {
    const formData = new FormData();
    formData.append('file', file);
    if (factoryId) {
      formData.append('factoryId', factoryId);
    }

    const res = await apiClient.post<{ data: ValidateBackupResult }>(
      '/backup/validate',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );

    return res.data.data;
  },

  /**
   * Mode A: Full Replace Restore (destructive replacement with safety backup)
   */
  async restoreFullReplace(
    file: File,
    confirmationPhrase: string,
    selectedModules?: string[],
    factoryId?: string,
  ): Promise<RestoreSummary> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('confirmationPhrase', confirmationPhrase);
    if (selectedModules && selectedModules.length > 0) {
      formData.append('selectedModules', JSON.stringify(selectedModules));
    }
    if (factoryId) {
      formData.append('factoryId', factoryId);
    }

    const res = await apiClient.post<{ data: RestoreSummary }>(
      '/backup/restore/replace',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );

    return res.data.data;
  },

  /**
   * Mode B: Merge Import (non-destructive record merge)
   */
  async restoreMerge(file: File, selectedModules?: string[], factoryId?: string): Promise<RestoreSummary> {
    const formData = new FormData();
    formData.append('file', file);
    if (selectedModules && selectedModules.length > 0) {
      formData.append('selectedModules', JSON.stringify(selectedModules));
    }
    if (factoryId) {
      formData.append('factoryId', factoryId);
    }

    const res = await apiClient.post<{ data: RestoreSummary }>(
      '/backup/restore/merge',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );

    return res.data.data;
  },
};
