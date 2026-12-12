import { Link } from 'react-router-dom';
import {
  Factory,
  Cpu,
  Layers,
  BarChart3,
  ClipboardList,
  Users,
  RotateCw,
  Disc,
  LogIn,
  ArrowRight,
  ArrowUpRight,
  Shirt,
  Lock,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Activity,
  ChevronRight,
  Combine,
  Truck,
  ClipboardCheck,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { BRAND } from '@/config/branding';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { Yarn3DCanvas } from '@/components/common/Yarn3DCanvas';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

interface ModuleItem {
  id: string;
  path: string;
  title: string;
  subtitle: string;
  desc: string;
  icon: LucideIcon;
  badge: string;
  tags: string[];
}

const MODULES: ModuleItem[] = [
  {
    id: 'machines',
    path: '/machines',
    title: 'Machine Management',
    subtitle: 'Airjet & Waterjet Looms',
    desc: 'Loom RPM, PPI, live status, fabric quality assignment, bulk machine creation, batch editing, and beam mount tracking.',
    icon: Cpu,
    badge: 'Fleet Telemetry',
    tags: ['Bulk Add', 'RPM & PPI', 'Batch Edit'],
  },
  {
    id: 'production-sheets',
    path: '/production-sheets',
    title: 'Daily Production Sheets',
    subtitle: 'Shift-Wise Output',
    desc: 'Day and Night shift recording, automatic theoretical calculations, actual vs. target meters, card/table views, and multilingual exports.',
    icon: ClipboardList,
    badge: 'Shift Operations',
    tags: ['Day / Night', 'Card & Table', 'PDF / Excel'],
  },
  {
    id: 'analytics',
    path: '/analytics',
    title: 'Production Analytics & OEE',
    subtitle: 'Yield Intelligence',
    desc: 'Volume trends, loom efficiency rankings & benchmark PDFs, auto-refreshing machine telemetry, quality audits, and OEE metrics.',
    icon: BarChart3,
    badge: 'Live Insights',
    tags: ['OEE Metrics', 'Ranking PDF', 'Yield Trends'],
  },
  {
    id: 'payroll',
    path: '/payroll',
    title: 'Worker Payroll & Attendance',
    subtitle: 'Karigar Wage Formulas',
    desc: 'Shift-wise Karigar machine allocation, daily attendance sheets, Upad (advances) ledger, and automated salary slips.',
    icon: Users,
    badge: 'Automated Wages',
    tags: ['Karigar Rates', 'Upad Ledger', 'Salary Slips'],
  },
  {
    id: 'tfo',
    path: '/tfo',
    title: 'TFO Job-Work & Twisting',
    subtitle: 'Twister Inventory Reconciliation',
    desc: 'Raw yarn delivery challans, finished receipts, TPM tracking, shortage % deduction, and empty roll balance settlement.',
    icon: RotateCw,
    badge: 'Twist Management',
    tags: ['Delivery Challans', 'TPM Breakdown', 'Roll Ledger'],
  },
  {
    id: 'sizing',
    path: '/sizing',
    title: 'Sizing & Pipe Ledger',
    subtitle: 'Beam Sizing Job-Work',
    desc: 'Sizing party orders, empty pipe pickups, sized beam deliveries, live pipe movement ledger, and pending balance reports.',
    icon: Combine,
    badge: 'Sizing Orders',
    tags: ['Pipe Tracking', 'Beam Delivery', 'Party Ledger'],
  },
  {
    id: 'yarn',
    path: '/yarn',
    title: 'Yarn Master & Inventory',
    subtitle: 'Raw Material Specifications',
    desc: 'Denier specifications, filament counts, warp/weft lot assignments, procurement rates, and active stock tracking.',
    icon: Layers,
    badge: 'Yarn Stock',
    tags: ['Denier Specs', 'Lot Tracking', 'Warp & Weft'],
  },
  {
    id: 'beams',
    path: '/beams',
    title: 'Beam Master & Godown',
    subtitle: 'Warp Inventory & Sizing',
    desc: 'Beam godown stock, sizing cut-marks, meter depletion tracking, loom mount logging, and low-meter depletion alerts.',
    icon: Disc,
    badge: 'Beam Godown',
    tags: ['Cut Marks', 'Loom Mounting', 'Low-Meter Alerts'],
  },
  {
    id: 'fabrics',
    path: '/fabrics',
    title: 'Fabric Quality Master',
    subtitle: 'Weaving Specifications',
    desc: 'Standard fabric codes, warp/weft yarn mappings, pick/reed specifications, panno width, and estimated wastage parameters.',
    icon: Shirt,
    badge: 'Quality Standard',
    tags: ['Fabric Codes', 'Panno Width', 'Wastage %'],
  },
  {
    id: 'fabric-defect',
    path: '/fabric-defect',
    title: 'Fabric Defect (Mending / Folding)',
    subtitle: 'Pipe-Wise Quality Inspection',
    desc: 'Daily pipe inspection reports for Akali, Dhakli, Cheera, Bandpick, Satpick & Nilo Cut, restricted worker mode, and A4 PDF reports.',
    icon: ClipboardCheck,
    badge: 'Mending / Folding',
    tags: ['Pipe Inspection', 'EN / GU / HI', 'Daily PDF'],
  },
  {
    id: 'grey-delivery',
    path: '/grey-delivery',
    title: 'Grey Delivery (Soda)',
    subtitle: 'Cloth Contracts & Dispatch',
    desc: 'Grey cloth soda contracts, billing and delivery party management, challan tracking, and dispatch status monitoring.',
    icon: Truck,
    badge: 'Grey Dispatch',
    tags: ['Soda Contracts', 'Challan Status', 'Broker Track'],
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Yarn & TFO Twisting',
    desc: 'Raw yarn lots delivered to twister parties with TPM specifications, roll tracking, and shrinkage reconciliation.',
    icon: RotateCw,
  },
  {
    step: '02',
    title: 'Sizing & Beam Godown',
    desc: 'Empty pipes issued for sizing orders, sized beams received into godown with cut-marks, and mounted onto looms.',
    icon: Combine,
  },
  {
    step: '03',
    title: 'Airjet & Waterjet Looms',
    desc: 'High-speed looms operating at calibrated RPM & PPI with synchronized warp beams and weft yarn.',
    icon: Cpu,
  },
  {
    step: '04',
    title: 'Production, OEE & Folding',
    desc: 'Shift meters captured, OEE rankings benchmarked, and pipe-by-pipe mending/folding defects audited.',
    icon: ClipboardCheck,
  },
  {
    step: '05',
    title: 'Payroll & Grey Soda',
    desc: 'Karigar wages & Upad advances settled alongside grey cloth soda contracts and dispatch tracking.',
    icon: Users,
  },
];

const STATS = [
  { value: '11', label: 'Active Modules', sub: 'Loom · Sizing · Folding · Grey' },
  { value: 'Dual', label: 'Loom Support', sub: 'Airjet & Waterjet Industries' },
  { value: '3 Langs', label: 'Multilingual UI', sub: 'English · ગુજરાતી · हिन्दी' },
  { value: 'SHA-256', label: '13-Module Backup', sub: 'Full & Per-Module ZIP Restore' },
];

const SECURITY_CARDS = [
  {
    icon: Factory,
    title: 'Multi-Factory Isolation',
    desc: 'Dedicated tenant boundary per factory unit on Neon PostgreSQL. Admins and staff access only their assigned facility, with Super Admin governance and per-factory backup/restore.',
  },
  {
    icon: Lock,
    title: 'Granular Role-Based Access',
    desc: 'Strict permissions for Super Admin, Factory Admin, Manager, Operator, Viewer, and restricted Mending/Folding Workers (who access only Daily Defect Entry).',
  },
  {
    icon: Clock,
    title: 'Audit Trail & Backups',
    desc: 'Every challan, receipt edit, wage payment, and setting change is logged with user identity and timestamp, backed by SHA-256 verified ZIP exports.',
  },
];

export default function WelcomePage() {
  const { isAuthenticated } = useAuth();
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const entryPath = isAuthenticated ? '/home' : '/login';

  return (
    <div
      className={`min-h-dvh flex flex-col ${isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'text-slate-100'}`}
      style={{ backgroundColor: isLight ? '#F7F5F0' : 'var(--color-surface-950, #060d1f)', fontFamily: FONT_SANS }}
    >
      {/* ── Top Header Navbar ── */}
      <header className={`sticky top-0 z-40 border-b backdrop-blur ${
        isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]/90' : 'border-slate-800 bg-slate-950/90'
      }`}>
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 flex-1 sm:flex-initial items-center gap-2.5 sm:gap-3 group">
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md transition-transform group-hover:scale-105 motion-reduce:transition-none ${
              isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-400 text-slate-950'
            }`}>
              <Factory size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`text-sm font-bold tracking-wide truncate ${isLight ? 'text-[#30251F]' : 'text-white'}`} style={{ fontFamily: FONT_MONO }}>
                  {BRAND.name}
                </span>
                <span className={`hidden sm:inline ${isLight ? 'text-[#DCD5CB]' : 'text-slate-600'}`}>·</span>
                <span className={`hidden sm:inline text-xs font-semibold truncate ${isLight ? 'text-[#B08D62]' : 'text-emerald-400'}`}>
                  {BRAND.description}
                </span>
              </div>
              <p className={`text-[10px] sm:text-[11px] leading-tight truncate ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                {BRAND.tagline}
              </p>
            </div>
          </Link>

          {/* Quick Nav Anchors */}
          <nav className={`hidden md:flex items-center gap-6 text-xs font-medium ${
            isLight ? 'text-[#6B5B52]' : 'text-slate-400'
          }`}>
            <a href="#modules" className={isLight ? 'hover:text-[#49372B] transition-colors' : 'hover:text-emerald-400 transition-colors'}>
              Modules
            </a>
            <a href="#workflow" className={isLight ? 'hover:text-[#49372B] transition-colors' : 'hover:text-emerald-400 transition-colors'}>
              Process Flow
            </a>
            <a href="#capabilities" className={isLight ? 'hover:text-[#49372B] transition-colors' : 'hover:text-emerald-400 transition-colors'}>
              Capabilities
            </a>
            <a href="#security" className={isLight ? 'hover:text-[#49372B] transition-colors' : 'hover:text-emerald-400 transition-colors'}>
              Enterprise Security
            </a>
          </nav>

          {/* Action CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={entryPath}
              className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition-colors ${
                isLight
                  ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                  : `bg-emerald-400 text-slate-950 hover:bg-emerald-300 ${FOCUS}`
              }`}
            >
              {isAuthenticated ? (
                <>
                  <span>Dashboard</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </>
              ) : (
                <>
                  <LogIn size={14} aria-hidden="true" />
                  <span>Sign In</span>
                </>
              )}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ── Hero Section ── */}
        <section className={`relative overflow-hidden border-b py-14 sm:py-20 ${
          isLight ? 'border-[#E6E0D8] bg-gradient-to-b from-[#F5EBE1]/45 via-[#F7F5F0] to-[#F7F5F0]' : 'border-slate-800/80'
        }`}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              <div className="lg:col-span-7">
                {/* Headline */}
                <h1 className={`text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] ${
                  isLight ? 'text-[#30251F]' : 'text-white'
                }`}>
                  <span className={`block ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>{BRAND.name}</span>
                  Industrial Loom Fleet Operations Platform
                </h1>

                {/* Subtitle */}
                <p className={`mt-4 text-base sm:text-lg leading-relaxed max-w-xl ${
                  isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                }`}>
                  Engineered for both Airjet and Waterjet weaving industries. A single connected operations system
                  coordinating yarn inventory, warp beams, loom telemetry, shift production sheets, OEE analytics,
                  worker payroll, and TFO job-work reconciliation.
                </p>

                {/* Action Buttons */}
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    to={entryPath}
                    className={`inline-flex items-center justify-center gap-2 rounded-md px-6 py-3 text-sm font-bold transition-colors ${
                      isLight
                        ? 'bg-[#49372B] text-white hover:bg-[#30251F] shadow-md shadow-[#49372B]/15'
                        : `bg-emerald-400 text-slate-950 hover:bg-emerald-300 ${FOCUS}`
                    }`}
                  >
                    {isAuthenticated ? (
                      <>
                        <span>Open Manufacturing Dashboard</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <LogIn size={16} aria-hidden="true" />
                        <span>Sign In to Platform</span>
                      </>
                    )}
                  </Link>

                  <a
                    href="#modules"
                    className={`inline-flex items-center justify-center gap-2 rounded-md border px-6 py-3 text-sm font-semibold transition-colors ${
                      isLight
                        ? 'border-[#D8C4B6] bg-white text-[#49372B] hover:bg-[#FAF8F5] hover:border-[#B08D62]'
                        : `border-slate-800 bg-slate-900/60 text-slate-200 hover:border-slate-700 hover:bg-slate-900 ${FOCUS}`
                    }`}
                  >
                    <span>Explore Modules</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* 3D Yarn Package on the right side of hero */}
              <div className="lg:col-span-5 w-full">
                <Yarn3DCanvas />
              </div>
            </div>

            {/* KPI Telemetry Strip */}
            <div className="mt-14 grid grid-cols-2 sm:grid-cols-4 gap-4">
              {STATS.map((s, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-4 transition-colors ${
                    isLight
                      ? 'border-[#E6E0D8] bg-white shadow-xs hover:border-[#B08D62]/50'
                      : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                  }`}
                >
                  <p className={`text-2xl sm:text-3xl font-bold ${
                    isLight ? 'text-[#49372B]' : 'text-emerald-400'
                  }`} style={{ fontFamily: FONT_MONO }}>
                    {s.value}
                  </p>
                  <p className={`mt-1 text-xs font-semibold ${
                    isLight ? 'text-[#30251F]' : 'text-slate-200'
                  }`}>{s.label}</p>
                  <p className={`text-[11px] truncate mt-0.5 ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-400'
                  }`}>{s.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Modules Grid ── */}
        <section id="modules" className={`scroll-mt-16 py-16 sm:py-20 border-b ${
          isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
        }`}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className={`text-xs font-mono font-semibold uppercase tracking-wider ${
                isLight ? 'text-[#B08D62]' : 'text-emerald-400'
              }`}>
                Core Capabilities
              </p>
              <h2 className={`mt-2 text-2xl sm:text-3xl font-bold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                8 Integrated Manufacturing Modules
              </h2>
              <p className={`mt-2 text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                From yarn receipt and beam godowns to weaving floor telemetry and multi-tier payroll.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {MODULES.map((m) => {
                const Icon = m.icon;
                return (
                  <Link
                    key={m.id}
                    to={isAuthenticated ? m.path : '/login'}
                    className={`group flex h-full flex-col justify-between rounded-lg border p-5 transition-all duration-200 ${
                      isLight
                        ? 'border-[#E6E0D8] bg-white hover:border-[#B08D62] hover:shadow-md hover:shadow-[#49372B]/5'
                        : `border-slate-800 bg-slate-900/50 hover:border-emerald-400/50 hover:bg-slate-900/80 ${FOCUS}`
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <span className={`grid h-10 w-10 place-items-center rounded-md transition-colors ${
                          isLight
                            ? 'bg-[#F5EBE1] text-[#49372B] group-hover:bg-[#49372B] group-hover:text-white'
                            : 'bg-slate-800 text-emerald-400 group-hover:bg-emerald-400 group-hover:text-slate-950'
                        }`}>
                          <Icon size={20} aria-hidden="true" />
                        </span>
                        <ArrowUpRight
                          size={18}
                          aria-hidden="true"
                          className={`transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${
                            isLight
                              ? 'text-[#8A786E] group-hover:text-[#49372B]'
                              : 'text-slate-500 group-hover:text-emerald-400'
                          }`}
                        />
                      </div>
                      <div className="mt-4">
                        <span className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded border ${
                          isLight
                            ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#E6E0D8]'
                            : 'bg-slate-800 text-slate-400 border-slate-700/50'
                        }`}>
                          {m.badge}
                        </span>
                        <h3 className={`mt-2.5 text-base font-semibold ${
                          isLight
                            ? 'text-[#30251F] group-hover:text-[#49372B]'
                            : 'text-slate-100 group-hover:text-white'
                        }`}>
                          {m.title}
                        </h3>
                        <p className={`text-xs font-medium mt-0.5 ${
                          isLight ? 'text-[#92714F]' : 'text-emerald-400'
                        }`}>{m.subtitle}</p>
                        <p className={`mt-2 text-xs leading-relaxed ${
                          isLight ? 'text-[#6B5B52]' : 'text-slate-400'
                        }`}>{m.desc}</p>
                      </div>
                    </div>

                    <div className={`mt-4 pt-3 border-t flex flex-wrap gap-1.5 ${
                      isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
                    }`}>
                      {m.tags.map((t, i) => (
                        <span key={i} className={`text-[10px] font-mono ${
                          isLight ? 'text-[#8A786E]' : 'text-slate-400'
                        }`}>
                          #{t}
                        </span>
                      ))}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── 5-Stage Manufacturing Workflow ── */}
        <section id="workflow" className={`scroll-mt-16 py-16 sm:py-20 border-b ${
          isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
        }`}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className={`text-xs font-mono font-semibold uppercase tracking-wider ${
                isLight ? 'text-[#B08D62]' : 'text-emerald-400'
              }`}>
                Process Integration
              </p>
              <h2 className={`mt-2 text-2xl sm:text-3xl font-bold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                The Complete Textile Weaving Pipeline
              </h2>
              <p className={`mt-2 text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                End-to-end material flow from yarn arrival and twister job-work through to finalized fabric meters.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {WORKFLOW_STEPS.map((s, idx) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.step}
                    className={`relative flex flex-col justify-between rounded-lg border p-5 transition-colors ${
                      isLight
                        ? 'border-[#E6E0D8] bg-white hover:border-[#B08D62]'
                        : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <span
                          className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${
                            isLight
                              ? 'bg-[#F5EBE1] text-[#49372B] border-[#D8C4B6]'
                              : 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
                          }`}
                        >
                          {s.step}
                        </span>
                        <Icon size={18} className={isLight ? 'text-[#92714F]' : 'text-slate-400'} />
                      </div>
                      <h3 className={`text-sm font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{s.title}</h3>
                      <p className={`mt-2 text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{s.desc}</p>
                    </div>
                    {idx < 4 && (
                      <div className={`hidden md:block mt-4 pt-2 text-right text-[11px] font-mono ${
                        isLight ? 'text-[#8A786E]' : 'text-slate-600'
                      }`}>
                        → Next Stage
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Capabilities & Loom Architecture ── */}
        <section id="capabilities" className={`scroll-mt-16 py-16 sm:py-20 border-b ${
          isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
        }`}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
              <div>
                <p className={`text-xs font-mono font-semibold uppercase tracking-wider ${
                  isLight ? 'text-[#B08D62]' : 'text-emerald-400'
                }`}>
                  Universal Weaving Support
                </p>
                <h2 className={`mt-2 text-2xl sm:text-3xl font-bold tracking-tight ${
                  isLight ? 'text-[#30251F]' : 'text-white'
                }`}>
                  Calibrated for Airjet & Waterjet Looms
                </h2>
                <p className={`mt-3 text-sm leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                  VASTRON is architected specifically to handle the unique production requirements, stoppage codes,
                  and efficiency calculations of modern airjet and waterjet loom industries.
                </p>

                <div className="mt-6 space-y-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 size={18} className={`shrink-0 mt-0.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                    <div>
                      <p className={`text-sm font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Airjet Loom Weaving</p>
                      <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        High-speed air insertion telemetry, warp tension tracking, and CFM air-pressure yield monitoring.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <CheckCircle2 size={18} className={`shrink-0 mt-0.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                    <div>
                      <p className={`text-sm font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Waterjet Loom Weaving</p>
                      <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        Precision hydraulic insertion, water pump RPM calibration, and specialized synthetic filament handling.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <CheckCircle2 size={18} className={`shrink-0 mt-0.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                    <div>
                      <p className={`text-sm font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Dual-Shift Production Mathematics</p>
                      <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        Day Shift (11 hrs) and Night Shift (13 hrs) standard configurations with automated theoretical meter formulas.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Loom Architecture Preview Card */}
              <div className={`rounded-lg border p-6 space-y-4 ${
                isLight ? 'border-[#E6E0D8] bg-white shadow-sm' : 'border-slate-800 bg-slate-900/60'
              }`}>
                <div className={`flex items-center justify-between border-b pb-3 ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}>
                  <div className="flex items-center gap-2">
                    <Activity size={16} className={isLight ? 'text-[#49372B]' : 'text-emerald-400'} />
                    <span className={`text-xs font-mono font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                      LOOM TELEMETRY ENGINE
                    </span>
                  </div>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                    isLight
                      ? 'bg-[#F5EBE1] text-[#49372B] border-[#D8C4B6]'
                      : 'bg-emerald-400/10 text-emerald-400 border-emerald-400/30'
                  }`}>
                    ONLINE
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className={`p-3 rounded-md border ${
                    isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                  }`}>
                    <p className={`text-[10px] uppercase font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Airjet Calibrated Speed</p>
                    <p className={`text-lg font-bold font-mono mt-1 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>750 - 950 RPM</p>
                  </div>
                  <div className={`p-3 rounded-md border ${
                    isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                  }`}>
                    <p className={`text-[10px] uppercase font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Waterjet Calibrated Speed</p>
                    <p className={`text-lg font-bold font-mono mt-1 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>650 - 850 RPM</p>
                  </div>
                  <div className={`p-3 rounded-md border ${
                    isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                  }`}>
                    <p className={`text-[10px] uppercase font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>OEE Precision</p>
                    <p className={`text-lg font-bold font-mono mt-1 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>±0.01% Accurate</p>
                  </div>
                  <div className={`p-3 rounded-md border ${
                    isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                  }`}>
                    <p className={`text-[10px] uppercase font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Data Isolation</p>
                    <p className={`text-lg font-bold font-mono mt-1 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Per-Plant DB</p>
                  </div>
                </div>

                <p className={`text-[11px] leading-relaxed ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                  Formula: <span className={`font-mono ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Theoretical (m) = (RPM × Minutes × 60) / (PPI × 39.37)</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Enterprise Security ── */}
        <section id="security" className={`scroll-mt-16 py-16 sm:py-20 border-b ${
          isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
        }`}>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className={`text-xs font-mono font-semibold uppercase tracking-wider ${
                isLight ? 'text-[#B08D62]' : 'text-emerald-400'
              }`}>
                Industrial Reliability
              </p>
              <h2 className={`mt-2 text-2xl sm:text-3xl font-bold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}>
                Enterprise Multi-Plant Security
              </h2>
              <p className={`mt-2 text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Built from the ground up for strict confidentiality and operational continuity.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SECURITY_CARDS.map((card, idx) => {
                const Icon = card.icon;
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border p-6 transition-colors ${
                      isLight
                        ? 'border-[#E6E0D8] bg-white hover:border-[#B08D62]'
                        : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                    }`}
                  >
                    <span className={`grid h-10 w-10 place-items-center rounded-md mb-4 ${
                      isLight ? 'bg-[#F5EBE1] text-[#49372B]' : 'bg-slate-800 text-emerald-400'
                    }`}>
                      <Icon size={20} />
                    </span>
                    <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{card.title}</h3>
                    <p className={`mt-2 text-xs leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{card.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ── Closing CTA ── */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className={`rounded-lg border p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 ${
              isLight
                ? 'border-[#D8C4B6] bg-gradient-to-r from-[#F5EBE1] via-[#FAF6F0] to-[#F5EBE1] shadow-sm'
                : 'border-emerald-400/30 bg-emerald-400/[0.04]'
            }`}>
              <div className="max-w-xl">
                <div className={`flex items-center gap-2 text-xs font-mono font-semibold mb-2 ${
                  isLight ? 'text-[#49372B]' : 'text-emerald-400'
                }`}>
                  <ShieldCheck size={16} />
                  <span>{BRAND.tagline}</span>
                </div>
                <h2 className={`text-2xl sm:text-3xl font-bold tracking-tight ${
                  isLight ? 'text-[#30251F]' : 'text-white'
                }`}>
                  Ready to modernize your textile manufacturing plant?
                </h2>
                <p className={`mt-2 text-sm leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                  Record daily shift production, track beam godown cut marks, audit Karigar wages,
                  and reconcile TFO delivery challans across Airjet and Waterjet weaving sheds.
                </p>
              </div>

              <Link
                to={entryPath}
                className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md px-6 text-sm font-bold transition-colors ${
                  isLight
                    ? 'bg-[#49372B] text-white hover:bg-[#30251F] shadow-md shadow-[#49372B]/20'
                    : `bg-emerald-400 text-slate-950 hover:bg-emerald-300 ${FOCUS}`
                }`}
              >
                {isAuthenticated ? (
                  <>
                    <span>Go to Dashboard</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <LogIn size={16} aria-hidden="true" />
                    <span>Sign In to VASTRON</span>
                  </>
                )}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Global Footer */}
      <GlobalFooter />
    </div>
  );
}
