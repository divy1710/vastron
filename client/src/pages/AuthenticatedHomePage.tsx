import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  Play,
  Square,
  Wrench,
  ChevronRight,
  RefreshCw,
  Search,
  X,
  Shirt,
  Disc,
  Layers,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '@/lib/axios';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { GlobalFooter } from '@/components/common/GlobalFooter';

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D62] dark:focus-visible:ring-emerald-400 focus-visible:ring-offset-1';

export interface OverviewMachineItem {
  id: string;
  machineNumber: string;
  name: string;
  loomType: 'AIRJET' | 'WATERJET' | 'OTHER';
  status: 'RUNNING' | 'STOPPED' | 'MAINTENANCE';
  rpm: number;
  ppi: number;
  notes?: string;
  isActive: boolean;
  fabric: {
    id: string;
    name: string;
    code: string;
    ppi: number;
    panno: number;
    recommendedRpm?: number;
    wastagePercent?: number;
  } | null;
  yarn: {
    warpYarn: {
      id: string;
      name: string;
      denier: number;
      yarnType: string;
      rate?: number;
      rateUnit?: string;
    } | null;
    weftYarn: {
      id: string;
      name: string;
      denier: number;
      yarnType: string;
      rate?: number;
      rateUnit?: string;
    } | null;
  };
  beam: {
    id: string;
    beamNumber: string;
    pipeNumber?: string;
    originalLengthMeters: number;
    remainingLengthMeters: number;
    usedLengthMeters: number;
    ends?: number;
    widthInches?: number;
    status: string;
    isLowMeters: boolean;
  } | null;
  production: {
    todayMeters: number;
    currentShiftMeters: number;
    shift: 'DAY' | 'NIGHT' | null;
    efficiencyPercent: number | null;
    theoreticalMeters: number | null;
    machineStatusSnapshot?: string;
    productionDate?: string;
    hasRecordedData: boolean;
  };
}

export interface OverviewResponseData {
  factory: {
    id: string;
    name: string;
    code: string;
  };
  summary: {
    totalMachines: number;
    running: number;
    stopped: number;
    maintenance: number;
    utilization: number;
    totalTodayProductionMeters: number;
    averageEfficiency: number | null;
    currentShift: 'DAY' | 'NIGHT';
  };
  machines: OverviewMachineItem[];
  filters: {
    loomTypes: string[];
    fabrics: Array<{ id: string; name: string; code: string }>;
    yarns: Array<{ id: string; name: string; denier: number }>;
    beams: Array<{ id: string; beamNumber: string }>;
    rpms: number[];
    picks: number[];
  };
}

export default function AuthenticatedHomePage() {
  const { actualTheme } = useTheme();
  const { t, formatNumber } = useLanguage();
  const isLight = actualTheme === 'light';

  const [data, setData] = useState<OverviewResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Selected Machine for Detail Modal ─────────────────────────────────────
  const [selectedMachine, setSelectedMachine] = useState<OverviewMachineItem | null>(null);

  // ── Multi-parameter Filter States ─────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'RUNNING' | 'STOPPED' | 'MAINTENANCE'>('ALL');
  const [loomTypeFilter, setLoomTypeFilter] = useState<string>('ALL');
  const [fabricFilter, setFabricFilter] = useState<string>('ALL');
  const [yarnFilter, setYarnFilter] = useState<string>('ALL');
  const [beamFilter, setBeamFilter] = useState<'ALL' | 'MOUNTED' | 'UNMOUNTED'>('ALL');
  const [rpmFilter, setRpmFilter] = useState<string>('ALL');
  const [pickFilter, setPickFilter] = useState<string>('ALL');

  // ── Fetch Overview Data from Backend ──────────────────────────────────────
  const loadOverview = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const response = await apiClient.get<{ success: boolean; data: OverviewResponseData }>(
        '/dashboard/machine-overview',
      );
      if (response.data?.data) {
        setData(response.data.data);
      } else {
        throw new Error('No data received from overview API');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load machine overview data';
      setError(msg);
      toast.error('Unable to load machine floor telemetry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  // ── Filtered Machine Fleet ────────────────────────────────────────────────
  const filteredMachines = useMemo(() => {
    if (!data?.machines) return [];

    return data.machines.filter((m) => {
      // 1. Text Search: machineNumber, name, fabric name, fabric code
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const numMatch = m.machineNumber.toLowerCase().includes(q);
        const nameMatch = m.name?.toLowerCase().includes(q);
        const fabricMatch =
          m.fabric?.name.toLowerCase().includes(q) || m.fabric?.code.toLowerCase().includes(q);
        const beamMatch = m.beam?.beamNumber.toLowerCase().includes(q);
        if (!numMatch && !nameMatch && !fabricMatch && !beamMatch) return false;
      }

      // 2. Status filter
      if (statusFilter !== 'ALL' && m.status !== statusFilter) {
        return false;
      }

      // 3. Loom Type filter (Airjet / Waterjet)
      if (loomTypeFilter !== 'ALL' && m.loomType !== loomTypeFilter) {
        return false;
      }

      // 4. Fabric Quality filter
      if (fabricFilter !== 'ALL') {
        if (!m.fabric || m.fabric.id !== fabricFilter) return false;
      }

      // 5. Yarn Quality filter
      if (yarnFilter !== 'ALL') {
        const warpMatch = m.yarn.warpYarn?.id === yarnFilter;
        const weftMatch = m.yarn.weftYarn?.id === yarnFilter;
        if (!warpMatch && !weftMatch) return false;
      }

      // 6. Beam Mounted filter
      if (beamFilter === 'MOUNTED' && !m.beam) return false;
      if (beamFilter === 'UNMOUNTED' && m.beam) return false;

      // 7. RPM filter
      if (rpmFilter !== 'ALL') {
        if (rpmFilter === '<500' && m.rpm >= 500) return false;
        else if (rpmFilter === '500-700' && (m.rpm < 500 || m.rpm > 700)) return false;
        else if (rpmFilter === '700-850' && (m.rpm < 700 || m.rpm > 850)) return false;
        else if (rpmFilter === '>850' && m.rpm <= 850) return false;
      }

      // 8. Pick (PPI) filter
      if (pickFilter !== 'ALL') {
        if (pickFilter === '<50' && m.ppi >= 50) return false;
        else if (pickFilter === '50-65' && (m.ppi < 50 || m.ppi > 65)) return false;
        else if (pickFilter === '65-80' && (m.ppi < 65 || m.ppi > 80)) return false;
        else if (pickFilter === '>80' && m.ppi <= 80) return false;
      }

      return true;
    });
  }, [
    data?.machines,
    searchQuery,
    statusFilter,
    loomTypeFilter,
    fabricFilter,
    yarnFilter,
    beamFilter,
    rpmFilter,
    pickFilter,
  ]);

  // ── Reset Filters ─────────────────────────────────────────────────────────
  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setLoomTypeFilter('ALL');
    setFabricFilter('ALL');
    setYarnFilter('ALL');
    setBeamFilter('ALL');
    setRpmFilter('ALL');
    setPickFilter('ALL');
  };

  const isFiltered =
    searchQuery !== '' ||
    statusFilter !== 'ALL' ||
    loomTypeFilter !== 'ALL' ||
    fabricFilter !== 'ALL' ||
    yarnFilter !== 'ALL' ||
    beamFilter !== 'ALL' ||
    rpmFilter !== 'ALL' ||
    pickFilter !== 'ALL';

  const summary = data?.summary || {
    totalMachines: 0,
    running: 0,
    stopped: 0,
    maintenance: 0,
    utilization: 0,
    totalTodayProductionMeters: 0,
    averageEfficiency: null,
    currentShift: 'DAY',
  };

  return (
    <div
      className={`flex-1 flex flex-col min-w-0 ${
        isLight ? 'text-[#30251F]' : 'text-slate-100'
      }`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* ── Main Container ── */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* ── Top Header Title & Actions ── */}
        <div
          className={`flex flex-col md:flex-row md:items-end md:justify-between gap-4 border-b pb-6 ${
            isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-semibold uppercase tracking-[0.2em] font-mono ${
                  isLight ? 'text-[#92714F]' : 'text-emerald-400'
                }`}
              >
                {data?.factory?.name || 'Production Floor'}
              </span>
              <span className={isLight ? 'text-[#D8CEC3]' : 'text-slate-600'}>·</span>
              <span className={`text-xs font-mono ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                Airjet & Waterjet Looms
              </span>
            </div>
            <h1
              className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}
            >
              {t('home.title')}
            </h1>
            <p className={`text-xs sm:text-sm ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {t('home.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadOverview(true)}
              disabled={refreshing || loading}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                isLight
                  ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5] shadow-xs'
                  : 'border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:text-white'
              } ${FOCUS}`}
            >
              <RefreshCw
                size={14}
                className={refreshing ? `animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}` : ''}
              />
              <span>{refreshing ? t('common.loading') : t('common.refresh')}</span>
            </button>

            <Link
              to="/machines"
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition-colors shadow-xs ${
                isLight
                  ? 'bg-[#49372B] text-white hover:bg-[#30251F] border border-[#49372B]'
                  : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
              } ${FOCUS}`}
            >
              <Cpu size={14} />
              <span>{t('nav.machineFleet')}</span>
              <ChevronRight size={13} />
            </Link>
          </div>
        </div>

        {/* ── Error Banner if any ── */}
        {error && (
          <div
            className={`rounded-lg border p-4 text-xs flex items-center justify-between ${
              isLight
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className={isLight ? 'text-rose-600 shrink-0' : 'text-rose-400 shrink-0'} />
              <span>{error}</span>
            </div>
            <button
              onClick={() => void loadOverview()}
              className="text-xs font-semibold underline hover:opacity-80"
            >
              Try Again
            </button>
          </div>
        )}

        {/* ── KPI Overview Cards (Interactive: Clicking card filters status) ── */}
        <section aria-label="Machine Fleet Telemetry Cards">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* 1. Total Machines */}
            <div
              onClick={() => setStatusFilter('ALL')}
              className={`cursor-pointer rounded-xl border p-4 sm:p-5 transition-all ${
                isLight
                  ? statusFilter === 'ALL'
                    ? 'border-[#49372B] bg-white ring-2 ring-[#49372B]/30 shadow-md'
                    : 'border-[#E6E0D8] bg-white hover:border-[#B08D62] hover:shadow-xs'
                  : statusFilter === 'ALL'
                    ? 'border-emerald-400/50 bg-slate-900/90 shadow-md shadow-emerald-500/5'
                    : 'border-slate-800 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-[11px] font-mono font-semibold uppercase tracking-wider ${
                    isLight ? 'text-[#49372B]' : 'text-slate-400'
                  }`}
                >
                  {t('home.totalLooms')}
                </span>
                <span
                  className={`grid h-7 w-7 place-items-center rounded ${
                    isLight ? 'bg-[#F5EBE1] text-[#49372B]' : 'bg-slate-800/80 text-slate-300'
                  }`}
                >
                  <Cpu size={15} />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`text-2xl sm:text-3xl font-extrabold font-mono ${
                    isLight ? 'text-[#30251F]' : 'text-white'
                  }`}
                >
                  {loading ? '…' : summary.totalMachines}
                </span>
                <span className={`text-xs ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                  {t('home.activeLooms')}
                </span>
              </div>
              <p className={`mt-1 text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                {t('machine.subtitle')}
              </p>
            </div>

            {/* 2. Running Machines */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'RUNNING' ? 'ALL' : 'RUNNING')}
              className={`cursor-pointer rounded-xl border p-4 sm:p-5 transition-all ${
                isLight
                  ? statusFilter === 'RUNNING'
                    ? 'border-emerald-600 bg-white ring-2 ring-emerald-600/30 shadow-md'
                    : 'border-[#E6E0D8] bg-white hover:border-emerald-500 hover:shadow-xs'
                  : statusFilter === 'RUNNING'
                    ? 'border-emerald-400 bg-emerald-400/[0.08] shadow-md shadow-emerald-500/10'
                    : 'border-slate-800 bg-slate-900/40 hover:border-emerald-400/30 hover:bg-slate-900/60'
              }`}
            >
              <div className={`flex items-center justify-between ${isLight ? 'text-emerald-800' : 'text-emerald-400'}`}>
                <div className="flex items-center gap-1.5">
                  <span className="relative flex h-2 w-2">
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        isLight ? 'bg-emerald-500' : 'bg-emerald-400'
                      }`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-2 w-2 ${
                        isLight ? 'bg-emerald-600' : 'bg-emerald-500'
                      }`}
                    />
                  </span>
                  <span className="text-[11px] font-mono font-semibold uppercase tracking-wider">
                    {t('home.running')}
                  </span>
                </div>
                <span
                  className={`grid h-7 w-7 place-items-center rounded ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-emerald-400/10 text-emerald-400'
                  }`}
                >
                  <Play size={14} className={isLight ? 'fill-emerald-700' : 'fill-emerald-400'} />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`text-2xl sm:text-3xl font-extrabold font-mono ${
                    isLight ? 'text-emerald-700' : 'text-emerald-300'
                  }`}
                >
                  {loading ? '…' : summary.running}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    isLight ? 'text-emerald-700/90' : 'text-emerald-400/80'
                  }`}
                >
                  {summary.utilization}% {t('production.efficiency')}
                </span>
              </div>
              <p className={`mt-1 text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                {summary.currentShift === 'DAY' ? t('production.dayShift') : t('production.nightShift')}
              </p>
            </div>

            {/* 3. Under Maintenance */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'MAINTENANCE' ? 'ALL' : 'MAINTENANCE')}
              className={`cursor-pointer rounded-xl border p-4 sm:p-5 transition-all ${
                isLight
                  ? statusFilter === 'MAINTENANCE'
                    ? 'border-amber-600 bg-white ring-2 ring-amber-600/30 shadow-md'
                    : 'border-[#E6E0D8] bg-white hover:border-amber-500 hover:shadow-xs'
                  : statusFilter === 'MAINTENANCE'
                    ? 'border-amber-400 bg-amber-400/[0.08] shadow-md shadow-amber-500/10'
                    : 'border-slate-800 bg-slate-900/40 hover:border-amber-400/30 hover:bg-slate-900/60'
              }`}
            >
              <div className={`flex items-center justify-between ${isLight ? 'text-amber-800' : 'text-amber-400'}`}>
                <span className="text-[11px] font-mono font-semibold uppercase tracking-wider">
                  {t('home.maintenance')}
                </span>
                <span
                  className={`grid h-7 w-7 place-items-center rounded ${
                    isLight
                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-amber-400/10 text-amber-400'
                  }`}
                >
                  <Wrench size={14} />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`text-2xl sm:text-3xl font-extrabold font-mono ${
                    isLight ? 'text-amber-700' : 'text-amber-300'
                  }`}
                >
                  {loading ? '…' : summary.maintenance}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    isLight ? 'text-amber-700/90' : 'text-amber-400/80'
                  }`}
                >
                  {t('home.maintenance')}
                </span>
              </div>
              <p className={`mt-1 text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                {t('home.beamEmpty')}
              </p>
            </div>

            {/* 4. Stopped Machines */}
            <div
              onClick={() => setStatusFilter(statusFilter === 'STOPPED' ? 'ALL' : 'STOPPED')}
              className={`cursor-pointer rounded-xl border p-4 sm:p-5 transition-all ${
                isLight
                  ? statusFilter === 'STOPPED'
                    ? 'border-rose-600 bg-white ring-2 ring-rose-600/30 shadow-md'
                    : 'border-[#E6E0D8] bg-white hover:border-rose-500 hover:shadow-xs'
                  : statusFilter === 'STOPPED'
                    ? 'border-rose-400 bg-rose-400/[0.08] shadow-md shadow-rose-500/10'
                    : 'border-slate-800 bg-slate-900/40 hover:border-rose-400/30 hover:bg-slate-900/60'
              }`}
            >
              <div className={`flex items-center justify-between ${isLight ? 'text-rose-800' : 'text-rose-400'}`}>
                <span className="text-[11px] font-mono font-semibold uppercase tracking-wider">
                  {t('home.stopped')}
                </span>
                <span
                  className={`grid h-7 w-7 place-items-center rounded ${
                    isLight
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-rose-400/10 text-rose-400'
                  }`}
                >
                  <Square size={14} className={isLight ? 'fill-rose-700' : 'fill-rose-400'} />
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  className={`text-2xl sm:text-3xl font-extrabold font-mono ${
                    isLight ? 'text-rose-700' : 'text-rose-300'
                  }`}
                >
                  {loading ? '…' : summary.stopped}
                </span>
                <span
                  className={`text-xs font-semibold ${
                    isLight ? 'text-rose-700/90' : 'text-rose-400/80'
                  }`}
                >
                  {t('home.stopped')}
                </span>
              </div>
              <p className={`mt-1 text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                {t('home.beamEmpty')}
              </p>
            </div>
          </div>
        </section>

        {/* ── Multi-Parameter Filters Toolbar ── */}
        <section
          aria-label="Floor Filters"
          className={`rounded-xl border p-4 space-y-3.5 backdrop-blur ${
            isLight
              ? 'border-[#E6E0D8] bg-white shadow-xs'
              : 'border-slate-800 bg-slate-900/50'
          }`}
        >
          {/* Row 1: Search + Quick Status Pills + Clear */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search
                size={15}
                className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('common.search') + '...'}
                className={`w-full rounded-md border pl-9 pr-3 py-1.5 text-xs ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F] placeholder:text-[#92714F] focus-visible:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-100 placeholder:text-slate-400'
                } ${FOCUS}`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 ${
                    isLight ? 'text-[#92714F] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Status Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
              {(
                [
                  { id: 'ALL', label: t('home.allMachines'), count: summary.totalMachines },
                  { id: 'RUNNING', label: t('home.running'), count: summary.running },
                  { id: 'MAINTENANCE', label: t('home.maintenance'), count: summary.maintenance },
                  { id: 'STOPPED', label: t('home.stopped'), count: summary.stopped },
                ] as const
              ).map((pill) => {
                const active = statusFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setStatusFilter(pill.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
                      isLight
                        ? active
                          ? 'bg-[#49372B] text-white border border-[#49372B] font-semibold shadow-xs'
                          : 'bg-white text-[#49372B] border border-[#D8CEC3] font-medium hover:bg-[#FAF8F5] hover:border-[#B08D62]'
                        : active
                          ? 'border border-emerald-400/40 bg-emerald-400/15 text-emerald-300 font-semibold'
                          : 'border border-slate-800 bg-slate-950/50 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span className="font-mono text-[10px] opacity-80">({pill.count})</span>
                  </button>
                );
              })}
            </div>

            {/* Reset Filters button */}
            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 text-xs text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 font-semibold shrink-0"
              >
                <X size={14} />
                <span>{t('common.reset')}</span>
              </button>
            )}
          </div>

          {/* Row 2: Master Data Dropdowns (Loom Type, Fabric, Yarn, Beam, RPM, Pick) */}
          <div
            className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
            }`}
          >
            {/* Loom Type */}
            <div>
              <label
                className={`block text-[10px] font-mono mb-1 uppercase font-semibold ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                {t('machine.loomType')}
              </label>
              <select
                value={loomTypeFilter}
                onChange={(e) => setLoomTypeFilter(e.target.value)}
                className={`w-full rounded-md border px-2.5 py-1.5 text-xs ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200'
                } ${FOCUS}`}
              >
                <option value="ALL">{t('common.all')}</option>
                <option value="AIRJET">Airjet</option>
                <option value="WATERJET">Waterjet</option>
              </select>
            </div>

            {/* Fabric Master */}
            <div>
              <label
                className={`block text-[10px] font-mono mb-1 uppercase font-semibold ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                {t('fabric.title')}
              </label>
              <select
                value={fabricFilter}
                onChange={(e) => setFabricFilter(e.target.value)}
                className={`w-full rounded-md border px-2.5 py-1.5 text-xs truncate ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200'
                } ${FOCUS}`}
              >
                <option value="ALL">{t('common.all')}</option>
                {data?.filters?.fabrics?.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Yarn Master */}
            <div>
              <label
                className={`block text-[10px] font-mono mb-1 uppercase font-semibold ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                {t('yarn.title')}
              </label>
              <select
                value={yarnFilter}
                onChange={(e) => setYarnFilter(e.target.value)}
                className={`w-full rounded-md border px-2.5 py-1.5 text-xs truncate ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200'
                } ${FOCUS}`}
              >
                <option value="ALL">{t('common.all')}</option>
                {data?.filters?.yarns?.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name} ({y.denier}D)
                  </option>
                ))}
              </select>
            </div>

            {/* Beam Master */}
            <div>
              <label
                className={`block text-[10px] font-mono mb-1 uppercase font-semibold ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                {t('beam.title')}
              </label>
              <select
                value={beamFilter}
                onChange={(e) => setBeamFilter(e.target.value as any)}
                className={`w-full rounded-md border px-2.5 py-1.5 text-xs ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200'
                } ${FOCUS}`}
              >
                <option value="ALL">{t('common.all')}</option>
                <option value="MOUNTED">{t('beam.statusMounted')}</option>
                <option value="UNMOUNTED">{t('beam.statusGodown')}</option>
              </select>
            </div>

            {/* RPM Filter */}
            <div>
              <label
                className={`block text-[10px] font-mono mb-1 uppercase font-semibold ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                {t('machine.rpm')}
              </label>
              <select
                value={rpmFilter}
                onChange={(e) => setRpmFilter(e.target.value)}
                className={`w-full rounded-md border px-2.5 py-1.5 text-xs ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200'
                } ${FOCUS}`}
              >
                <option value="ALL">{t('common.all')}</option>
                <option value="<500">&lt; 500 RPM</option>
                <option value="500-700">500 – 700 RPM</option>
                <option value="700-850">700 – 850 RPM</option>
                <option value=">850">&gt; 850 RPM</option>
              </select>
            </div>

            {/* Pick (PPI) Filter */}
            <div>
              <label
                className={`block text-[10px] font-mono mb-1 uppercase font-semibold ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                Picks (PPI)
              </label>
              <select
                value={pickFilter}
                onChange={(e) => setPickFilter(e.target.value)}
                className={`w-full rounded-md border px-2.5 py-1.5 text-xs ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200'
                } ${FOCUS}`}
              >
                <option value="ALL">{t('common.all')}</option>
                <option value="<50">&lt; 50 Pick</option>
                <option value="50-65">50 – 65 Pick</option>
                <option value="65-80">65 – 80 Pick</option>
                <option value=">80">&gt; 80 Pick</option>
              </select>
            </div>
          </div>
        </section>

        {/* ── Status Bar / Counter ── */}
        <div
          className={`flex items-center justify-between text-xs px-1 ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}
        >
          <p>
            {t('home.allMachines')}:{' '}
            <span className={`font-bold font-mono ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              {filteredMachines.length}
            </span>{' '}
            / {' '}
            <span className={`font-bold font-mono ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              {summary.totalMachines}
            </span>
          </p>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border ${
                isLight
                  ? 'text-[#49372B] bg-[#F5EBE1] border-[#D8CEC3] font-semibold'
                  : 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20'
              }`}
            >
              {t('production.shift')}: {summary.currentShift === 'DAY' ? t('production.dayShift') : t('production.nightShift')}
            </span>
            {summary.totalTodayProductionMeters > 0 && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border ${
                  isLight
                    ? 'text-amber-900 bg-amber-50 border-amber-200 font-semibold'
                    : 'text-cyan-300 bg-cyan-400/10 border-cyan-400/20'
                }`}
              >
                {t('common.date')}: {formatNumber(summary.totalTodayProductionMeters)} m
              </span>
            )}
          </div>
        </div>

        {/* ── Responsive Machine Grid (3 columns on mobile showing only machine and fabric name) ── */}
        {loading ? (
          <div className="grid grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3 md:gap-4 py-8">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
              <div
                key={i}
                className={`h-24 md:h-64 rounded-lg md:rounded-xl border animate-pulse p-2.5 md:p-4 space-y-2 md:space-y-4 ${
                  isLight
                    ? 'border-[#E6E0D8] bg-white'
                    : 'border-slate-800 bg-slate-900/30'
                }`}
              >
                <div className={`h-4 md:h-6 rounded w-1/2 ${isLight ? 'bg-[#F5EBE1]' : 'bg-slate-800'}`} />
                <div className={`h-3 md:h-4 rounded w-3/4 ${isLight ? 'bg-[#F5EBE1]/70' : 'bg-slate-800/60'}`} />
                <div className={`hidden md:block h-16 rounded ${isLight ? 'bg-[#FAF8F5]' : 'bg-slate-800/40'}`} />
              </div>
            ))}
          </div>
        ) : filteredMachines.length === 0 ? (
          <div
            className={`rounded-xl border border-dashed p-12 text-center space-y-3 ${
              isLight
                ? 'border-[#D8CEC3] bg-white/70'
                : 'border-slate-800 bg-slate-950/40'
            }`}
          >
            <span
              className={`grid h-12 w-12 place-items-center rounded-full mx-auto ${
                isLight
                  ? 'bg-[#F5EBE1] text-[#49372B]'
                  : 'bg-slate-900 text-slate-400'
              }`}
            >
              <Cpu size={24} />
            </span>
            <h3
              className={`text-sm font-semibold ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}
            >
              No Machines Match Selected Criteria
            </h3>
            <p
              className={`text-xs max-w-sm mx-auto ${
                isLight ? 'text-[#92714F]' : 'text-slate-400'
              }`}
            >
              {isFiltered
                ? 'Try adjusting your loom type, status, fabric quality, or RPM filter combination.'
                : 'No machines are currently registered in Machine Master for this factory.'}
            </p>
            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-1.5 text-xs font-semibold ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-900 text-emerald-400 hover:bg-slate-800'
                }`}
              >
                <RefreshCw size={13} />
                <span>Reset All Filters</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 sm:gap-3 md:gap-4">
            {filteredMachines.map((m) => {
              const isRunning = m.status === 'RUNNING';
              const isMaint = m.status === 'MAINTENANCE';

              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedMachine(m)}
                  className={`cursor-pointer md:cursor-default rounded-lg md:rounded-xl border transition-all flex flex-col justify-between overflow-hidden group ${
                    isLight
                      ? 'border-[#E5DDD3] bg-white hover:border-[#B08D62] hover:shadow-md shadow-xs'
                      : 'border-slate-800 bg-slate-900/40 hover:bg-slate-900/70 hover:border-slate-700 shadow-xs'
                  }`}
                >
                  {/* ── MOBILE VIEW: 3-column compact tile showing ONLY machine name and fabric name ── */}
                  <div className="md:hidden p-2 sm:p-2.5 flex flex-col justify-between h-full min-h-[82px] space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-bold font-mono truncate ${
                          isLight ? 'text-[#49372B]' : 'text-white'
                        }`}
                      >
                        #{m.machineNumber}
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          isRunning
                            ? isLight ? 'bg-emerald-600 animate-pulse' : 'bg-emerald-400 animate-pulse'
                            : isMaint
                              ? isLight ? 'bg-amber-600' : 'bg-amber-400'
                              : isLight ? 'bg-rose-600' : 'bg-rose-400'
                        }`}
                        title={m.status}
                      />
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`text-[11px] font-medium line-clamp-2 leading-tight ${
                          isLight ? 'text-[#30251F]' : 'text-slate-200'
                        }`}
                      >
                        {m.fabric?.name || (
                          <span className={isLight ? 'text-[#92714F] italic' : 'text-slate-500 italic'}>
                            Not Assigned
                          </span>
                        )}
                      </p>
                      {m.fabric?.code && (
                        <span
                          className={`text-[9px] font-mono truncate block mt-0.5 ${
                            isLight ? 'text-[#92714F]' : 'text-emerald-400/90'
                          }`}
                        >
                          {m.fabric.code}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* ── DESKTOP VIEW: Full rich specification card (Hidden on mobile) ── */}
                  <div className="hidden md:flex md:flex-col md:justify-between md:h-full">
                    <div className="p-4 space-y-3.5">
                      {/* Card Header: Loom #, Loom Type Badge, Status */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-sm font-bold font-mono tracking-wide ${
                              isLight ? 'text-[#49372B]' : 'text-white'
                            }`}
                          >
                            Loom #{m.machineNumber}
                          </span>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded border uppercase font-semibold ${
                              isLight
                                ? 'bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                                : m.loomType === 'AIRJET'
                                  ? 'bg-sky-400/10 text-sky-300 border-sky-400/30'
                                  : 'bg-cyan-400/10 text-cyan-300 border-cyan-400/30'
                            }`}
                          >
                            {m.loomType}
                          </span>
                        </div>

                        {/* Status Badge */}
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                            isRunning
                              ? isLight
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-emerald-400/10 text-emerald-300 border-emerald-400/30'
                              : isMaint
                                ? isLight
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-amber-400/10 text-amber-300 border-amber-400/30'
                                : isLight
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-rose-400/10 text-rose-300 border-rose-400/30'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isRunning
                                ? isLight ? 'bg-emerald-600 animate-pulse' : 'bg-emerald-400 animate-pulse'
                                : isMaint
                                  ? isLight ? 'bg-amber-600' : 'bg-amber-400'
                                  : isLight ? 'bg-rose-600' : 'bg-rose-400'
                            }`}
                          />
                          {m.status}
                        </span>
                      </div>

                      {/* Fabric Quality & Code */}
                      <div
                        className={`rounded-lg p-2.5 space-y-1 border ${
                          isLight
                            ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                            : 'bg-slate-950/60 border-slate-800/80'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className={`text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                            Assigned Fabric:
                          </span>
                          {m.fabric?.code && (
                            <span
                              className={`text-[10px] font-mono font-semibold ${
                                isLight ? 'text-[#49372B]' : 'text-emerald-400'
                              }`}
                            >
                              {m.fabric.code}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs font-semibold truncate ${
                            isLight ? 'text-[#30251F]' : 'text-slate-200'
                          }`}
                        >
                          {m.fabric?.name || (
                            <span className={isLight ? 'text-[#92714F] italic' : 'text-slate-400 italic'}>
                              Not Assigned
                            </span>
                          )}
                        </p>
                        {m.fabric?.panno ? (
                          <p
                            className={`text-[10px] font-mono ${
                              isLight ? 'text-[#92714F]' : 'text-slate-400'
                            }`}
                          >
                            Panno (Width):{' '}
                            <span className={isLight ? 'text-[#30251F]' : 'text-slate-300'}>
                              {m.fabric.panno}&quot;
                            </span>
                          </p>
                        ) : null}
                      </div>

                      {/* Operational RPM & Pick */}
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div
                          className={`rounded p-2 border ${
                            isLight
                              ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                              : 'bg-slate-950/40 border-slate-800/50'
                          }`}
                        >
                          <span
                            className={`text-[10px] block font-mono ${
                              isLight ? 'text-[#92714F]' : 'text-slate-400'
                            }`}
                          >
                            {t('home.speedRpm')}
                          </span>
                          <span
                            className={`text-xs font-bold font-mono ${
                              isLight ? 'text-[#30251F]' : 'text-white'
                            }`}
                          >
                            {m.rpm > 0 ? `${m.rpm} RPM` : '—'}
                          </span>
                        </div>
                        <div
                          className={`rounded p-2 border ${
                            isLight
                              ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                              : 'bg-slate-950/40 border-slate-800/50'
                          }`}
                        >
                          <span
                            className={`text-[10px] block font-mono ${
                              isLight ? 'text-[#92714F]' : 'text-slate-400'
                            }`}
                          >
                            PPI
                          </span>
                          <span
                            className={`text-xs font-bold font-mono ${
                              isLight ? 'text-[#30251F]' : 'text-white'
                            }`}
                          >
                            {m.ppi > 0 ? `${m.ppi} Pick` : '—'}
                          </span>
                        </div>
                      </div>

                      {/* Mounted Beam Details */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span
                            className={`flex items-center gap-1 ${
                              isLight ? 'text-[#92714F]' : 'text-slate-400'
                            }`}
                          >
                            <Disc size={12} className={isLight ? 'text-[#92714F]' : 'text-slate-400'} />
                            <span>{t('beam.title')}:</span>
                          </span>
                          {m.beam ? (
                            <span
                              className={`font-mono font-semibold truncate max-w-[130px] ${
                                isLight ? 'text-[#30251F]' : 'text-slate-200'
                              }`}
                            >
                              {m.beam.beamNumber}
                            </span>
                          ) : (
                            <span className={isLight ? 'text-[#92714F] italic' : 'text-slate-400 italic'}>
                              {t('beam.statusGodown')}
                            </span>
                          )}
                        </div>

                        {m.beam && (
                          <div>
                            <div
                              className={`flex items-center justify-between text-[10px] font-mono mb-1 ${
                                isLight ? 'text-[#92714F]' : 'text-slate-400'
                              }`}
                            >
                              <span>{t('beam.remainingMeters')}:</span>
                              <span
                                className={
                                  m.beam.isLowMeters
                                    ? isLight ? 'text-amber-700 font-bold' : 'text-amber-400 font-bold'
                                    : isLight ? 'text-[#30251F]' : 'text-slate-300'
                                }
                              >
                                {m.beam.remainingLengthMeters}m / {m.beam.originalLengthMeters}m
                              </span>
                            </div>
                            <div
                              className={`h-1.5 w-full rounded-full overflow-hidden ${
                                isLight ? 'bg-[#E6E0D8]' : 'bg-slate-800'
                              }`}
                            >
                              <div
                                className={`h-full rounded-full transition-all ${
                                  m.beam.isLowMeters
                                    ? isLight ? 'bg-amber-500' : 'bg-amber-400'
                                    : isLight ? 'bg-emerald-600' : 'bg-emerald-400'
                                }`}
                                style={{
                                  width: `${
                                    m.beam.originalLengthMeters > 0
                                      ? Math.min(
                                          100,
                                          Math.max(
                                            0,
                                            (m.beam.remainingLengthMeters / m.beam.originalLengthMeters) * 100,
                                          ),
                                        )
                                      : 0
                                  }%`,
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Production Output & Efficiency if available */}
                      {m.production.hasRecordedData && (
                        <div
                          className={`pt-2 border-t flex items-center justify-between text-xs ${
                            isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
                          }`}
                        >
                          <div>
                            <span
                              className={`text-[10px] block ${
                                isLight ? 'text-[#92714F]' : 'text-slate-400'
                              }`}
                            >
                              {t('home.totalProductionMeters')}
                            </span>
                            <span
                              className={`font-mono font-bold ${
                                isLight ? 'text-[#49372B]' : 'text-cyan-300'
                              }`}
                            >
                              {m.production.todayMeters} m
                            </span>
                          </div>
                          {m.production.efficiencyPercent !== null && (
                            <div className="text-right">
                              <span
                                className={`text-[10px] block ${
                                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                                }`}
                              >
                                {t('home.efficiency')}
                              </span>
                              <span
                                className={`font-mono font-bold ${
                                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                                }`}
                              >
                                {m.production.efficiencyPercent}%
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card Actions Footer */}
                    <div
                      className={`px-4 py-3 border-t flex items-center justify-between gap-2 ${
                        isLight
                          ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                          : 'bg-slate-950/60 border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMachine(m);
                        }}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                          isLight
                            ? 'text-[#49372B] hover:text-[#30251F]'
                            : 'text-emerald-400 hover:text-emerald-300'
                        }`}
                      >
                        <Info size={13} />
                        <span>{t('common.details')}</span>
                      </button>

                      <Link
                        to={`/machines/${m.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className={`inline-flex items-center gap-1 text-xs transition-colors ${
                          isLight
                            ? 'text-[#92714F] hover:text-[#49372B]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <span>{t('nav.machineFleet')}</span>
                        <ArrowUpRight size={12} />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ── Machine Detail Modal (Specifications, Yarn, Beam, Production) ── */}
      {selectedMachine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className={`w-full max-w-2xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
              isLight
                ? 'border-[#E6E0D8] bg-white text-[#30251F]'
                : 'border-slate-800 bg-slate-900 text-slate-300'
            }`}
            style={{ fontFamily: FONT_SANS }}
          >
            {/* Modal Header */}
            <div
              className={`flex items-center justify-between px-6 py-4 border-b ${
                isLight
                  ? 'border-[#E6E0D8] bg-[#FAF8F5]'
                  : 'border-slate-800 bg-slate-950'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`grid h-9 w-9 place-items-center rounded font-bold ${
                    isLight
                      ? 'bg-[#49372B] text-white'
                      : 'bg-emerald-400 text-slate-950'
                  }`}
                >
                  <Cpu size={18} />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      className={`text-base font-bold font-mono ${
                        isLight ? 'text-[#30251F]' : 'text-white'
                      }`}
                    >
                      Loom #{selectedMachine.machineNumber}
                    </h2>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border font-semibold ${
                        isLight
                          ? 'bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                          : selectedMachine.loomType === 'AIRJET'
                            ? 'bg-sky-400/10 text-sky-300 border-sky-400/30'
                            : 'bg-cyan-400/10 text-cyan-300 border-cyan-400/30'
                      }`}
                    >
                      {selectedMachine.loomType}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                        selectedMachine.status === 'RUNNING'
                          ? isLight
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-emerald-400/10 text-emerald-300 border-emerald-400/30'
                          : selectedMachine.status === 'MAINTENANCE'
                            ? isLight
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-amber-400/10 text-amber-300 border-amber-400/30'
                            : isLight
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-rose-400/10 text-rose-300 border-rose-400/30'
                      }`}
                    >
                      {selectedMachine.status}
                    </span>
                  </div>
                  <p
                    className={`text-xs mt-0.5 ${
                      isLight ? 'text-[#92714F]' : 'text-slate-400'
                    }`}
                  >
                    {selectedMachine.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedMachine(null)}
                className={`p-1 rounded ${
                  isLight
                    ? 'text-[#92714F] hover:text-[#30251F] hover:bg-[#F5EBE1]'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body: Deep sections */}
            <div
              className={`p-6 overflow-y-auto space-y-6 text-xs ${
                isLight ? 'text-[#30251F]' : 'text-slate-300'
              }`}
            >
              {/* Section 1: Machine Technical Parameters */}
              <div className="space-y-2.5">
                <h3
                  className={`text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                    isLight ? 'text-[#49372B]' : 'text-emerald-400'
                  }`}
                >
                  <Cpu size={14} />
                  <span>1. Machine Configuration</span>
                </h3>
                <div
                  className={`grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg border ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                      : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div>
                    <span
                      className={`block text-[10px] font-mono ${
                        isLight ? 'text-[#92714F]' : 'text-slate-400'
                      }`}
                    >
                      Operating RPM
                    </span>
                    <span
                      className={`text-sm font-bold font-mono ${
                        isLight ? 'text-[#30251F]' : 'text-white'
                      }`}
                    >
                      {selectedMachine.rpm > 0 ? selectedMachine.rpm : '—'}
                    </span>
                  </div>
                  <div>
                    <span
                      className={`block text-[10px] font-mono ${
                        isLight ? 'text-[#92714F]' : 'text-slate-400'
                      }`}
                    >
                      Picks Per Inch (PPI)
                    </span>
                    <span
                      className={`text-sm font-bold font-mono ${
                        isLight ? 'text-[#30251F]' : 'text-white'
                      }`}
                    >
                      {selectedMachine.ppi > 0 ? selectedMachine.ppi : '—'}
                    </span>
                  </div>
                  <div>
                    <span
                      className={`block text-[10px] font-mono ${
                        isLight ? 'text-[#92714F]' : 'text-slate-400'
                      }`}
                    >
                      Loom Technology
                    </span>
                    <span
                      className={`text-sm font-semibold ${
                        isLight ? 'text-[#30251F]' : 'text-slate-200'
                      }`}
                    >
                      {selectedMachine.loomType}
                    </span>
                  </div>
                  <div>
                    <span
                      className={`block text-[10px] font-mono ${
                        isLight ? 'text-[#92714F]' : 'text-slate-400'
                      }`}
                    >
                      Current Status
                    </span>
                    <span
                      className={`text-sm font-semibold ${
                        isLight ? 'text-[#30251F]' : 'text-slate-200'
                      }`}
                    >
                      {selectedMachine.status}
                    </span>
                  </div>
                </div>
                {selectedMachine.notes && (
                  <p
                    className={`text-[11px] italic p-2.5 rounded border ${
                      isLight
                        ? 'text-[#92714F] bg-[#FAF8F5] border-[#E6E0D8]'
                        : 'text-slate-400 bg-slate-950/40 border-slate-800/60'
                    }`}
                  >
                    Notes: {selectedMachine.notes}
                  </p>
                )}
              </div>

              {/* Section 2: Fabric Quality Master */}
              <div className="space-y-2.5">
                <h3
                  className={`text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                    isLight ? 'text-[#49372B]' : 'text-emerald-400'
                  }`}
                >
                  <Shirt size={14} />
                  <span>2. Fabric Quality Specifications</span>
                </h3>
                {selectedMachine.fabric ? (
                  <div
                    className={`grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg border ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div className="col-span-2">
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Fabric Quality Name
                      </span>
                      <span
                        className={`text-sm font-semibold ${
                          isLight ? 'text-[#30251F]' : 'text-white'
                        }`}
                      >
                        {selectedMachine.fabric.name}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Quality Code
                      </span>
                      <span
                        className={`text-sm font-mono font-bold ${
                          isLight ? 'text-[#49372B]' : 'text-emerald-400'
                        }`}
                      >
                        {selectedMachine.fabric.code}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Fell Width (Panno)
                      </span>
                      <span
                        className={`text-sm font-mono ${
                          isLight ? 'text-[#30251F]' : 'text-slate-200'
                        }`}
                      >
                        {selectedMachine.fabric.panno ? `${selectedMachine.fabric.panno}"` : '—'}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Fabric PPI
                      </span>
                      <span
                        className={`text-sm font-mono ${
                          isLight ? 'text-[#30251F]' : 'text-slate-200'
                        }`}
                      >
                        {selectedMachine.fabric.ppi || '—'}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Recommended RPM
                      </span>
                      <span
                        className={`text-sm font-mono ${
                          isLight ? 'text-[#30251F]' : 'text-slate-200'
                        }`}
                      >
                        {selectedMachine.fabric.recommendedRpm || '—'}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Wastage %
                      </span>
                      <span
                        className={`text-sm font-mono ${
                          isLight ? 'text-[#30251F]' : 'text-slate-200'
                        }`}
                      >
                        {selectedMachine.fabric.wastagePercent !== undefined
                          ? `${selectedMachine.fabric.wastagePercent}%`
                          : '—'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`p-4 rounded-lg border italic text-center ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#92714F]'
                        : 'bg-slate-950/40 border-slate-800 text-slate-400'
                    }`}
                  >
                    No fabric quality assigned to this loom in Machine Master.
                  </div>
                )}
              </div>

              {/* Section 3: Yarn Master (Warp & Weft) */}
              <div className="space-y-2.5">
                <h3
                  className={`text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                    isLight ? 'text-[#49372B]' : 'text-emerald-400'
                  }`}
                >
                  <Layers size={14} />
                  <span>3. Yarn Specifications (Connected via Fabric Master)</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Warp Yarn */}
                  <div
                    className={`p-3.5 rounded-lg border space-y-1.5 ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-mono uppercase font-semibold block ${
                        isLight ? 'text-[#49372B]' : 'text-sky-400'
                      }`}
                    >
                      Warp Yarn (Taana)
                    </span>
                    {selectedMachine.yarn.warpYarn ? (
                      <div className="space-y-1">
                        <p
                          className={`text-sm font-bold ${
                            isLight ? 'text-[#30251F]' : 'text-white'
                          }`}
                        >
                          {selectedMachine.yarn.warpYarn.name}
                        </p>
                        <p
                          className={`text-xs font-mono ${
                            isLight ? 'text-[#92714F]' : 'text-slate-300'
                          }`}
                        >
                          Denier:{' '}
                          <span
                            className={`font-bold ${
                              isLight ? 'text-[#49372B]' : 'text-emerald-400'
                            }`}
                          >
                            {selectedMachine.yarn.warpYarn.denier}D
                          </span>
                        </p>
                        {selectedMachine.yarn.warpYarn.rate && (
                          <p
                            className={`text-[11px] ${
                              isLight ? 'text-[#92714F]' : 'text-slate-400'
                            }`}
                          >
                            Rate: ₹{selectedMachine.yarn.warpYarn.rate} / {selectedMachine.yarn.warpYarn.rateUnit || 'kg'}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p
                        className={`italic text-xs ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        No warp yarn specification assigned.
                      </p>
                    )}
                  </div>

                  {/* Weft Yarn */}
                  <div
                    className={`p-3.5 rounded-lg border space-y-1.5 ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-mono uppercase font-semibold block ${
                        isLight ? 'text-[#92714F]' : 'text-teal-400'
                      }`}
                    >
                      Weft Yarn (Baana)
                    </span>
                    {selectedMachine.yarn.weftYarn ? (
                      <div className="space-y-1">
                        <p
                          className={`text-sm font-bold ${
                            isLight ? 'text-[#30251F]' : 'text-white'
                          }`}
                        >
                          {selectedMachine.yarn.weftYarn.name}
                        </p>
                        <p
                          className={`text-xs font-mono ${
                            isLight ? 'text-[#92714F]' : 'text-slate-300'
                          }`}
                        >
                          Denier:{' '}
                          <span
                            className={`font-bold ${
                              isLight ? 'text-[#49372B]' : 'text-emerald-400'
                            }`}
                          >
                            {selectedMachine.yarn.weftYarn.denier}D
                          </span>
                        </p>
                        {selectedMachine.yarn.weftYarn.rate && (
                          <p
                            className={`text-[11px] ${
                              isLight ? 'text-[#92714F]' : 'text-slate-400'
                            }`}
                          >
                            Rate: ₹{selectedMachine.yarn.weftYarn.rate} / {selectedMachine.yarn.weftYarn.rateUnit || 'kg'}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p
                        className={`italic text-xs ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        No weft yarn specification assigned.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 4: Beam Inventory & Remaining Meters */}
              <div className="space-y-2.5">
                <h3
                  className={`text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                    isLight ? 'text-[#49372B]' : 'text-emerald-400'
                  }`}
                >
                  <Disc size={14} />
                  <span>4. Mounted Beam Details</span>
                </h3>
                {selectedMachine.beam ? (
                  <div
                    className={`p-3.5 rounded-lg border space-y-3 ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <span
                          className={`block text-[10px] font-mono ${
                            isLight ? 'text-[#92714F]' : 'text-slate-400'
                          }`}
                        >
                          Beam Number
                        </span>
                        <span
                          className={`text-sm font-bold font-mono ${
                            isLight ? 'text-[#30251F]' : 'text-white'
                          }`}
                        >
                          {selectedMachine.beam.beamNumber}
                        </span>
                      </div>
                      <div>
                        <span
                          className={`block text-[10px] font-mono ${
                            isLight ? 'text-[#92714F]' : 'text-slate-400'
                          }`}
                        >
                          Pipe Number
                        </span>
                        <span
                          className={`text-sm font-mono ${
                            isLight ? 'text-[#30251F]' : 'text-slate-200'
                          }`}
                        >
                          {selectedMachine.beam.pipeNumber || '—'}
                        </span>
                      </div>
                      <div>
                        <span
                          className={`block text-[10px] font-mono ${
                            isLight ? 'text-[#92714F]' : 'text-slate-400'
                          }`}
                        >
                          Original Warp Length
                        </span>
                        <span
                          className={`text-sm font-mono ${
                            isLight ? 'text-[#30251F]' : 'text-slate-200'
                          }`}
                        >
                          {selectedMachine.beam.originalLengthMeters} m
                        </span>
                      </div>
                      <div>
                        <span
                          className={`block text-[10px] font-mono ${
                            isLight ? 'text-[#92714F]' : 'text-slate-400'
                          }`}
                        >
                          Remaining Length
                        </span>
                        <span
                          className={`text-sm font-mono font-bold ${
                            selectedMachine.beam.isLowMeters
                              ? isLight ? 'text-amber-700' : 'text-amber-400'
                              : isLight ? 'text-emerald-700' : 'text-emerald-400'
                          }`}
                        >
                          {selectedMachine.beam.remainingLengthMeters} m
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div>
                      <div
                        className={`flex items-center justify-between text-[10px] font-mono mb-1 ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        <span>Woven / Used: {selectedMachine.beam.usedLengthMeters}m</span>
                        <span>
                          {selectedMachine.beam.originalLengthMeters > 0
                            ? Math.round(
                                (selectedMachine.beam.remainingLengthMeters /
                                  selectedMachine.beam.originalLengthMeters) *
                                  100,
                              )
                            : 0}
                          % Warp Left
                        </span>
                      </div>
                      <div
                        className={`h-2 w-full rounded-full overflow-hidden ${
                          isLight ? 'bg-[#E6E0D8]' : 'bg-slate-800'
                        }`}
                      >
                        <div
                          className={`h-full rounded-full ${
                            selectedMachine.beam.isLowMeters
                              ? isLight ? 'bg-amber-500' : 'bg-amber-400'
                              : isLight ? 'bg-emerald-600' : 'bg-emerald-400'
                          }`}
                          style={{
                            width: `${
                              selectedMachine.beam.originalLengthMeters > 0
                                ? Math.min(
                                    100,
                                    Math.max(
                                      0,
                                      (selectedMachine.beam.remainingLengthMeters /
                                        selectedMachine.beam.originalLengthMeters) *
                                        100,
                                    ),
                                  )
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`p-4 rounded-lg border italic text-center ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#92714F]'
                        : 'bg-slate-950/40 border-slate-800 text-slate-400'
                    }`}
                  >
                    No beam currently mounted on this loom.
                  </div>
                )}
              </div>

              {/* Section 5: Production Records */}
              <div className="space-y-2.5">
                <h3
                  className={`text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                    isLight ? 'text-[#49372B]' : 'text-emerald-400'
                  }`}
                >
                  <TrendingUp size={14} />
                  <span>5. Latest Production Sheet Records</span>
                </h3>
                {selectedMachine.production.hasRecordedData ? (
                  <div
                    className={`grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-lg border ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8]'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Actual Output
                      </span>
                      <span
                        className={`text-sm font-bold font-mono ${
                          isLight ? 'text-[#49372B]' : 'text-cyan-300'
                        }`}
                      >
                        {selectedMachine.production.todayMeters} m
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Efficiency Rate
                      </span>
                      <span
                        className={`text-sm font-bold font-mono ${
                          isLight ? 'text-emerald-700' : 'text-emerald-400'
                        }`}
                      >
                        {selectedMachine.production.efficiencyPercent !== null
                          ? `${selectedMachine.production.efficiencyPercent}%`
                          : '—'}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Theoretical Output
                      </span>
                      <span
                        className={`text-sm font-mono ${
                          isLight ? 'text-[#30251F]' : 'text-slate-200'
                        }`}
                      >
                        {selectedMachine.production.theoreticalMeters
                          ? `${selectedMachine.production.theoreticalMeters} m`
                          : '—'}
                      </span>
                    </div>
                    <div>
                      <span
                        className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#92714F]' : 'text-slate-400'
                        }`}
                      >
                        Shift & Date
                      </span>
                      <span
                        className={`text-xs font-mono ${
                          isLight ? 'text-[#30251F]' : 'text-slate-200'
                        }`}
                      >
                        {selectedMachine.production.shift} ({selectedMachine.production.productionDate || 'Today'})
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`p-4 rounded-lg border italic text-center ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#92714F]'
                        : 'bg-slate-950/40 border-slate-800 text-slate-400'
                    }`}
                  >
                    No production entries recorded for this machine on the active shift sheet.
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div
              className={`flex items-center justify-between px-6 py-3.5 border-t ${
                isLight
                  ? 'border-[#E6E0D8] bg-[#FAF8F5]'
                  : 'border-slate-800 bg-slate-950'
              }`}
            >
              <Link
                to={`/machines/${selectedMachine.id}`}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isLight
                    ? 'text-[#49372B] hover:text-[#30251F]'
                    : 'text-emerald-400 hover:text-emerald-300'
                }`}
              >
                <span>Edit in Machine Master</span>
                <ArrowUpRight size={13} />
              </Link>

              <button
                type="button"
                onClick={() => setSelectedMachine(null)}
                className={`rounded-md border px-4 py-1.5 text-xs font-semibold ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Global Footer Branding ── */}
      <GlobalFooter />
    </div>
  );
}
