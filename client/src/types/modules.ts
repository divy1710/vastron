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

export interface ModuleMetadata {
  key: ModuleKey;
  label: string;
  description: string;
  category: 'Operations' | 'Inventory' | 'HR & Finance' | 'Intelligence';
  defaultPath: string;
}

export const APP_MODULE_DEFINITIONS: ModuleMetadata[] = [
  {
    key: 'production',
    label: 'Production Sheets',
    description: 'Daily shift recording, Day/Night shift, automatic theoretical calculations, and PDF/Excel export.',
    category: 'Operations',
    defaultPath: '/production-sheets',
  },
  {
    key: 'machines',
    label: 'Machine Management',
    description: 'Configure loom operating RPM, PPI, status, fabric quality, batch editing, and beam loading.',
    category: 'Operations',
    defaultPath: '/machines',
  },
  {
    key: 'beams',
    label: 'Beam Management',
    description: 'Track beam godown inventory, fabric assignments, meters, loom loading, and low-meter alerts.',
    category: 'Inventory',
    defaultPath: '/beams',
  },
  {
    key: 'yarn',
    label: 'Yarn Management',
    description: 'Manage yarn specifications, denier count, warp & weft assignments, rates, and active status.',
    category: 'Inventory',
    defaultPath: '/yarn',
  },
  {
    key: 'fabric',
    label: 'Fabric Management',
    description: 'Define fabric codes, warp/weft yarn assignments, PPI, panno, and wastage parameters.',
    category: 'Inventory',
    defaultPath: '/fabrics',
  },
  {
    key: 'payroll',
    label: 'Payroll & Attendance',
    description: 'Employee management, Day/Night shift attendance, Karigar loom tracking, Upad advances, and monthly salary statements.',
    category: 'HR & Finance',
    defaultPath: '/payroll',
  },
  {
    key: 'analytics',
    label: 'Analytics & Insights',
    description: 'Volume trends, machine yield analysis, fabric distribution, performance rankings, and OEE.',
    category: 'Intelligence',
    defaultPath: '/analytics/production',
  },
  {
    key: 'reports',
    label: 'Reports & Export',
    description: 'Detailed attendance reports, salary statements, advance registers, and cross-operational reporting.',
    category: 'Intelligence',
    defaultPath: '/payroll/salary',
  },
  {
    key: 'tfo',
    label: 'TFO Job Work',
    description: 'Track yarn delivery to external TFO twisters, finished material receipts, empty roll balances, and job worker stock.',
    category: 'Operations',
    defaultPath: '/tfo',
  },
  {
    key: 'sizing',
    label: 'Sizing Beam Management',
    description: 'Manage sizing job-work orders, empty pipe pickup, pipe number tracking, delivery records, and outstanding balances.',
    category: 'Operations',
    defaultPath: '/sizing',
  },
  {
    key: 'sales_purchase',
    label: 'Sales & Purchase',
    description: 'AI invoice OCR extraction, purchase & sales bills, payment tracking, overdue interest, and party ledgers.',
    category: 'HR & Finance',
    defaultPath: '/sales-purchase',
  },
  {
    key: 'grey_delivery',
    label: 'Grey Delivery (Soda)',
    description: 'Save, view, search, and manage Grey Delivery Soda records, broker orders, and original WhatsApp messages.',
    category: 'Operations',
    defaultPath: '/grey-delivery',
  },
  {
    key: 'fabric_defect',
    label: 'Fabric Defect (Mending / Folding)',
    description: 'Record daily pipe/roll fabric defects and generate consolidated daily PDF reports.',
    category: 'Operations',
    defaultPath: '/fabric-defect',
  },
];

