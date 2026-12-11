export interface ModuleDefinition {
  key: ModuleKey;
  label: string;
  description: string;
  category: 'Operations' | 'Inventory' | 'HR & Finance' | 'Intelligence';
  defaultEnabled: boolean;
}

export const APP_MODULES: readonly ModuleDefinition[] = [
  {
    key: 'production',
    label: 'Production Sheets',
    description: 'Daily shift recording, Day/Night shift, automatic theoretical calculations, and PDF/Excel export.',
    category: 'Operations',
    defaultEnabled: true,
  },
  {
    key: 'machines',
    label: 'Machine Management',
    description: 'Configure loom operating RPM, PPI, status, fabric quality, batch editing, and beam loading.',
    category: 'Operations',
    defaultEnabled: true,
  },
  {
    key: 'beams',
    label: 'Beam Management',
    description: 'Track beam godown inventory, fabric assignments, meters, loom loading, and low-meter alerts.',
    category: 'Inventory',
    defaultEnabled: true,
  },
  {
    key: 'yarn',
    label: 'Yarn Management',
    description: 'Manage yarn specifications, denier count, warp & weft assignments, rates, and active status.',
    category: 'Inventory',
    defaultEnabled: true,
  },
  {
    key: 'fabric',
    label: 'Fabric Management',
    description: 'Define fabric codes, warp/weft yarn assignments, PPI, panno, and wastage parameters.',
    category: 'Inventory',
    defaultEnabled: true,
  },
  {
    key: 'payroll',
    label: 'Payroll & Attendance',
    description: 'Employee management, Day/Night shift attendance, Karigar loom tracking, Upad advances, and monthly salary statements.',
    category: 'HR & Finance',
    defaultEnabled: true,
  },
  {
    key: 'analytics',
    label: 'Analytics & Insights',
    description: 'Volume trends, machine yield analysis, fabric distribution, performance rankings, and OEE.',
    category: 'Intelligence',
    defaultEnabled: true,
  },
  {
    key: 'reports',
    label: 'Reports & Export',
    description: 'Individual attendance reports, monthly salary statements, advance ledger history, and operational reporting.',
    category: 'Intelligence',
    defaultEnabled: true,
  },
  {
    key: 'tfo',
    label: 'TFO Job Work',
    description: 'Track yarn delivery to external TFO twisters, finished material receipts, empty roll balances, and job worker stock.',
    category: 'Operations',
    defaultEnabled: true,
  },
  {
    key: 'sizing',
    label: 'Sizing Beam Management',
    description: 'Manage sizing job-work orders, empty pipe pickup, pipe number tracking, delivery records, and outstanding balances.',
    category: 'Operations',
    defaultEnabled: true,
  },
  {
    key: 'sales_purchase',
    label: 'Sales & Purchase Management',
    description: 'AI invoice OCR extraction, purchase and sales bills, partial payment tracking, overdue interest, Google Drive documents, and party ledgers.',
    category: 'HR & Finance',
    defaultEnabled: true,
  },
  {
    key: 'grey_delivery',
    label: 'Grey Delivery (Soda)',
    description: 'Save, view, search, and manage Grey Delivery Soda records, broker orders, challan totals, and original WhatsApp Soda messages.',
    category: 'Operations',
    defaultEnabled: true,
  },
  {
    key: 'fabric_defect',
    label: 'Fabric Defect (Mending / Folding)',
    description: 'Record daily pipe/roll fabric defects (Akali, Dhakli, Cheera, Bandpick, Satpick, Nilo Cut) and generate consolidated daily PDF reports.',
    category: 'Operations',
    defaultEnabled: true,
  },
] as const;

export type ModuleKey =
  | 'production'
  | 'machines'
  | 'beams'
  | 'yarn'
  | 'fabric'
  | 'payroll'
  | 'analytics'
  | 'reports'
  | 'tfo'
  | 'sizing'
  | 'sales_purchase'
  | 'grey_delivery'
  | 'fabric_defect';

export const ALL_MODULE_KEYS: readonly ModuleKey[] = [
  'production',
  'machines',
  'beams',
  'yarn',
  'fabric',
  'payroll',
  'analytics',
  'reports',
  'tfo',
  'sizing',
  'sales_purchase',
  'grey_delivery',
  'fabric_defect',
] as const;

export const isValidModuleKey = (key: string): key is ModuleKey => {
  return (ALL_MODULE_KEYS as readonly string[]).includes(key);
};

