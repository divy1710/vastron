import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Cpu,
  Plus,
  Search,
  RefreshCw,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
  Play,
  Square,
  Wrench,
  SlidersHorizontal,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { UserRole } from '@/features/auth/types/auth.types';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { BRAND } from '@/config/branding';
import {
  MachineStatus,
  LoomType,
  type Machine,
  type CreateMachineInput,
  type UpdateMachineInput,
  type UpdateMachineStatusInput,
  type BatchUpdateMachineInput,
  type MachineQueryParams,
  type MachinePagination,
  type MachineLoadBeamInput,
  type MachineUnloadBeamInput,
} from '../types/machine.types';
import { MachineService, type FabricOption } from '../services/machine.service';
import { MachineTable } from '../components/MachineTable';
import { MachineFormDialog } from '../components/MachineFormDialog';
import { MachineBulkAddDialog } from '../components/MachineBulkAddDialog';
import { MachineStatusDialog } from '../components/MachineStatusDialog';
import { MachineBatchEditDialog } from '../components/MachineBatchEditDialog';
import { MachineLoadBeamDialog } from '../components/MachineLoadBeamDialog';
import { MachineUnloadBeamDialog } from '../components/MachineUnloadBeamDialog';
import axios from 'axios';

/*
 * Design system (UI UX Pro Max): Swiss Style & Industrial Minimalism
 * Harmonized with AuthenticatedHomePage, YarnMasterPage, FabricMasterPage, and BeamMasterPage:
 *  - Flat surfaces, hairline slate-800 borders
 *  - Emerald primary accent (#34d399)
 *  - Fira Sans for readable UI copy, Fira Code for technical labels & metrics
 */
const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

export const MachineListPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const { t, formatNumber } = useLanguage();
  const isLight = actualTheme === 'light';
  const navigate = useNavigate();

  // ── Permissions ─────────────────────────────────────────────────────────────
  const canManage = Boolean(
    user &&
      (user.role === UserRole.SUPER_ADMIN ||
        user.role === UserRole.FACTORY_ADMIN ||
        user.role === UserRole.MANAGER),
  );
  const canOperate = Boolean(
    user &&
      (user.role === UserRole.SUPER_ADMIN ||
        user.role === UserRole.FACTORY_ADMIN ||
        user.role === UserRole.MANAGER ||
        user.role === UserRole.OPERATOR),
  );

  // ── Data & Fetch State ──────────────────────────────────────────────────────
  const [machines, setMachines] = useState<Machine[]>([]);
  const [pagination, setPagination] = useState<MachinePagination>({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Filters & Search ────────────────────────────────────────────────────────
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<MachineStatus | ''>('');
  const [loomTypeFilter, setLoomTypeFilter] = useState<LoomType | ''>('');
  const [fabricFilter, setFabricFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'true' | 'false'>('true');

  // Dropdown fabrics
  const [fabrics, setFabrics] = useState<FabricOption[]>([]);

  // ── Selection State for Batch Edit ──────────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // ── Modal Dialog States ─────────────────────────────────────────────────────
  const [formDialogOpen, setFormDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [editingMachine, setEditingMachine] = useState<Machine | null>(null);

  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusMachine, setStatusMachine] = useState<Machine | null>(null);

  const [batchDialogOpen, setBatchDialogOpen] = useState(false);

  const [loadBeamDialogOpen, setLoadBeamDialogOpen] = useState(false);
  const [loadBeamMachine, setLoadBeamMachine] = useState<Machine | null>(null);

  const [unloadBeamDialogOpen, setUnloadBeamDialogOpen] = useState(false);
  const [unloadBeamMachine, setUnloadBeamMachine] = useState<Machine | null>(null);

  // ── Load Fabric Options ─────────────────────────────────────────────────────
  useEffect(() => {
    MachineService.getActiveFabrics()
      .then((f) => setFabrics(f))
      .catch(() => {});
  }, []);

  // ── Fetch Machines ──────────────────────────────────────────────────────────
  const fetchMachines = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params: MachineQueryParams = {
          page,
          limit: pagination.limit,
          search: activeSearch || undefined,
          status: statusFilter || undefined,
          loomType: loomTypeFilter || undefined,
          fabricId: fabricFilter || undefined,
          isActive: activeFilter === 'all' ? 'all' : activeFilter === 'true',
          sortBy: 'machineNumber',
          sortOrder: 'asc',
        };

        const result = await MachineService.getMachines(params);
        setMachines(result.machines);
        setPagination(result.pagination);
        setSelectedIds([]);
      } catch (err: unknown) {
        let msg = 'Failed to load machines.';
        if (axios.isAxiosError(err)) {
          msg = err.response?.data?.message || err.message;
        } else if (err instanceof Error) {
          msg = err.message;
        }
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    },
    [pagination.limit, activeSearch, statusFilter, loomTypeFilter, fabricFilter, activeFilter],
  );

  useEffect(() => {
    void fetchMachines(1);
  }, [fetchMachines]);

  // Quick stats
  const stats = useMemo(() => {
    const total = pagination.totalItems;
    const runningCount = machines.filter((m) => m.status === MachineStatus.RUNNING).length;
    const stoppedCount = machines.filter((m) => m.status === MachineStatus.STOPPED).length;
    const maintenanceCount = machines.filter((m) => m.status === MachineStatus.MAINTENANCE).length;
    return { total, runningCount, stoppedCount, maintenanceCount };
  }, [pagination.totalItems, machines]);

  // ── Search handler ──────────────────────────────────────────────────────────
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveSearch('');
    setStatusFilter('');
    setLoomTypeFilter('');
    setFabricFilter('');
    setActiveFilter('true');
  };

  const hasActiveFilters = Boolean(
    activeSearch || statusFilter || loomTypeFilter || fabricFilter || activeFilter !== 'true',
  );

  // ── Selection handlers ──────────────────────────────────────────────────────
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === machines.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(machines.map((m) => m.id));
    }
  };

  // ── Form Actions ────────────────────────────────────────────────────
  const handleOpenAdd = () => {
    setEditingMachine(null);
    setFormDialogOpen(true);
  };

  const handleOpenEdit = (machine: Machine) => {
    setEditingMachine(machine);
    setFormDialogOpen(true);
  };

  const handleFormSubmit = async (data: CreateMachineInput | UpdateMachineInput) => {
    if (editingMachine) {
      await MachineService.updateMachine(editingMachine.id, data as UpdateMachineInput);
      toast.success(`Machine ${editingMachine.machineNumber} updated successfully.`);
    } else {
      await MachineService.createMachine(data as CreateMachineInput);
      toast.success('Machine created successfully.');
    }
    void fetchMachines(pagination.page);
  };

  // ── Status Action ───────────────────────────────────────────────────
  const handleOpenStatus = (machine: Machine) => {
    setStatusMachine(machine);
    setStatusDialogOpen(true);
  };

  const handleStatusSubmit = async (machineId: string, data: UpdateMachineStatusInput) => {
    await MachineService.updateMachineStatus(machineId, data);
    toast.success('Machine status updated successfully.');
    void fetchMachines(pagination.page);
  };

  // ── Active Toggle Action ────────────────────────────────────────────
  const handleToggleActive = async (machine: Machine) => {
    try {
      const updated = await MachineService.toggleMachineActive(machine.id);
      const actionLabel = updated.isActive ? 'activated' : 'deactivated';
      toast.success(`Machine ${machine.machineNumber} ${actionLabel}.`);
      void fetchMachines(pagination.page);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update machine state';
      toast.error(msg);
    }
  };

  // ── Batch Edit ──────────────────────────────────────────────────────
  const handleOpenBatch = () => {
    if (selectedIds.length === 0) return;
    setBatchDialogOpen(true);
  };

  const handleBatchSubmit = async (data: BatchUpdateMachineInput) => {
    return MachineService.batchUpdateMachines(data);
  };

  // ── Load & Unload Beam ──────────────────────────────────────────────
  const handleOpenLoadBeam = (machine: Machine) => {
    setLoadBeamMachine(machine);
    setLoadBeamDialogOpen(true);
  };

  const handleLoadBeamSubmit = async (machineId: string, data: MachineLoadBeamInput) => {
    await MachineService.loadBeam(machineId, data);
    void fetchMachines(pagination.page);
  };

  const handleOpenUnloadBeam = (machine: Machine) => {
    setUnloadBeamMachine(machine);
    setUnloadBeamDialogOpen(true);
  };

  const handleUnloadBeamSubmit = async (machineId: string, data: MachineUnloadBeamInput) => {
    await MachineService.unloadBeam(machineId, data);
    void fetchMachines(pagination.page);
  };

  const selectedMachines = machines.filter((m) => selectedIds.includes(m.id));

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* ── Main Body ── */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* ── Page Heading & Actions ── */}
        <section
          aria-labelledby="machine-page-heading"
          className={`flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between ${
            isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`mb-1.5 text-xs font-semibold uppercase tracking-[0.18em] ${
                isLight ? 'text-[#92714F]' : 'text-emerald-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('nav.groups.master')} · {BRAND.shortName}
            </p>
            <h1
              id="machine-page-heading"
              className={`text-3xl font-semibold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-slate-50'
              }`}
            >
              {t('machine.title')}
            </h1>
            <p className={`mt-1.5 text-sm leading-relaxed ${
              isLight ? 'text-[#8A786E]' : 'text-slate-400'
            }`}>
              {t('machine.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => void fetchMachines(pagination.page)}
              title={t('common.refresh')}
              disabled={loading}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                isLight
                  ? 'border-[#E6E0D8] bg-white text-[#30251F] hover:bg-[#FAF8F5]'
                  : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800 hover:text-white'
              } ${FOCUS}`}
            >
              <RefreshCw size={13} className={loading ? `animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}` : ''} />
              <span>{t('common.refresh')}</span>
            </button>

            {canManage && (
              <>
                <button
                  onClick={handleOpenBatch}
                  disabled={selectedIds.length === 0}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-md border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedIds.length > 0
                      ? isLight
                        ? 'border-[#B08D62] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                        : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
                      : isLight
                        ? 'border-[#E6E0D8] bg-white/50 text-[#8A786E] cursor-not-allowed opacity-50'
                        : 'border-slate-800 bg-slate-900/40 text-slate-500 cursor-not-allowed opacity-50'
                  } ${FOCUS}`}
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>{t('common.edit')}</span>
                  {selectedIds.length > 0 && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-400/20 text-emerald-300'
                    }`}>
                      {selectedIds.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setBulkDialogOpen(true)}
                  id="btn-bulk-add-machine"
                  className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isLight
                      ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                      : 'border-slate-700 bg-slate-900/60 text-emerald-300 hover:bg-slate-800'
                  } ${FOCUS}`}
                >
                  <Layers size={14} aria-hidden="true" />
                  <span>Bulk Add</span>
                </button>

                <button
                  onClick={handleOpenAdd}
                  id="btn-add-machine"
                  className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors motion-reduce:transition-none cursor-pointer ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
                      : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                  } ${FOCUS}`}
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>{t('machine.addMachine')}</span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* ── Summary Counters Strip (Swiss Style) ── */}
        <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className={`rounded-lg border p-4 transition-colors ${
            isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
          }`}>
            <p className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
              isLight ? 'text-[#92714F]' : 'text-slate-400'
            }`} style={{ fontFamily: FONT_MONO }}>
              {t('home.totalLooms')}
            </p>
            <p className={`mt-1 text-2xl font-bold ${
              isLight ? 'text-[#30251F]' : 'text-slate-50'
            }`} style={{ fontFamily: FONT_MONO }}>
              {formatNumber(stats.total)}
            </p>
          </div>

          <div className={`rounded-lg border p-4 transition-colors ${
            isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
          }`}>
            <div className="flex items-center justify-between">
              <p className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                isLight ? 'text-[#92714F]' : 'text-slate-400'
              }`} style={{ fontFamily: FONT_MONO }}>
                {t('home.running')}
              </p>
              <Play size={13} className={isLight ? 'text-emerald-700' : 'text-emerald-400'} />
            </div>
            <p className={`mt-1 text-2xl font-bold ${
              isLight ? 'text-emerald-700' : 'text-emerald-400'
            }`} style={{ fontFamily: FONT_MONO }}>
              {formatNumber(stats.runningCount)}
            </p>
          </div>

          <div className={`rounded-lg border p-4 transition-colors ${
            isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
          }`}>
            <div className="flex items-center justify-between">
              <p className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                isLight ? 'text-[#92714F]' : 'text-slate-400'
              }`} style={{ fontFamily: FONT_MONO }}>
                {t('home.stopped')}
              </p>
              <Square size={13} className={isLight ? 'text-rose-700' : 'text-rose-400'} />
            </div>
            <p className={`mt-1 text-2xl font-bold ${
              isLight ? 'text-rose-700' : 'text-rose-400'
            }`} style={{ fontFamily: FONT_MONO }}>
              {formatNumber(stats.stoppedCount)}
            </p>
          </div>

          <div className={`rounded-lg border p-4 transition-colors ${
            isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
          }`}>
            <div className="flex items-center justify-between">
              <p className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                isLight ? 'text-[#92714F]' : 'text-slate-400'
              }`} style={{ fontFamily: FONT_MONO }}>
                {t('home.maintenance')}
              </p>
              <Wrench size={13} className={isLight ? 'text-amber-700' : 'text-amber-400'} />
            </div>
            <p className={`mt-1 text-2xl font-bold ${
              isLight ? 'text-amber-700' : 'text-amber-300'
            }`} style={{ fontFamily: FONT_MONO }}>
              {formatNumber(stats.maintenanceCount)}
            </p>
          </div>
        </div>

        {/* ── Toolbar: Search & Filters ── */}
        <div className={`mb-6 rounded-lg border p-4 backdrop-blur ${
          isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
        }`}>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            {/* Search Input */}
            <form onSubmit={handleSearchSubmit} className="relative flex-1">
              <Search
                size={15}
                aria-hidden="true"
                className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
                  isLight ? 'text-[#8A786E]' : 'text-slate-500'
                }`}
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('common.search') + '...'}
                className={`w-full rounded-md border py-2 pl-9 pr-24 text-sm transition-colors focus:outline-none ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400'
                }`}
              />
              <button
                type="submit"
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 rounded px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white'
                } ${FOCUS}`}
              >
                {t('common.search')}
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as MachineStatus | '')}
                className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors focus:outline-none cursor-pointer ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400'
                }`}
              >
                <option value="">{t('common.all')} {t('common.status')}</option>
                <option value={MachineStatus.RUNNING}>{t('home.running')}</option>
                <option value={MachineStatus.STOPPED}>{t('home.stopped')}</option>
                <option value={MachineStatus.MAINTENANCE}>{t('home.maintenance')}</option>
              </select>

              {/* Loom Type Filter */}
              <select
                value={loomTypeFilter}
                onChange={(e) => setLoomTypeFilter(e.target.value as LoomType | '')}
                className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors focus:outline-none cursor-pointer ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400'
                }`}
              >
                <option value="">{t('common.all')} {t('machine.loomType')}</option>
                <option value={LoomType.AIRJET}>Airjet</option>
                <option value={LoomType.WATERJET}>Waterjet</option>
                <option value={LoomType.OTHER}>Other</option>
              </select>

              {/* Fabric Filter */}
              <select
                value={fabricFilter}
                onChange={(e) => setFabricFilter(e.target.value)}
                className={`max-w-[170px] truncate rounded-md border px-3 py-2 text-xs font-medium transition-colors focus:outline-none cursor-pointer ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400'
                }`}
              >
                <option value="">{t('common.all')} {t('fabric.title')}</option>
                {fabrics.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} - {f.name}
                  </option>
                ))}
              </select>

              {/* Active Records Filter */}
              <select
                value={activeFilter}
                onChange={(e) => setActiveFilter(e.target.value as 'all' | 'true' | 'false')}
                className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors focus:outline-none cursor-pointer ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400'
                }`}
              >
                <option value="true">{t('common.active')}</option>
                <option value="false">{t('common.inactive')}</option>
                <option value="all">{t('common.all')}</option>
              </select>

              {/* Clear Filters */}
              {hasActiveFilters && (
                <button
                  onClick={handleClearSearch}
                  title={t('common.clear')}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    isLight
                      ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 hover:border-rose-400'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300'
                  } ${FOCUS}`}
                  style={isLight ? { color: '#9f1239' } : undefined}
                >
                  <X size={13} aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── Table Content ── */}
        {loading && machines.length === 0 ? (
          <div className={`flex flex-col items-center justify-center gap-3 rounded-lg border py-20 ${
            isLight ? 'border-[#E6E0D8] bg-white text-[#8A786E]' : 'border-slate-800 bg-slate-900/30 text-slate-400'
          }`}>
            <Loader2 size={28} className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <p className="text-sm font-medium">Loading machine records…</p>
          </div>
        ) : error && machines.length === 0 ? (
          <div className={`mx-auto max-w-lg rounded-lg border p-8 text-center ${
            isLight ? 'border-rose-300 bg-rose-50' : 'border-rose-500/30 bg-rose-500/[0.06]'
          }`}>
            <AlertCircle size={32} className={`mx-auto mb-3 ${isLight ? 'text-rose-700' : 'text-rose-400'}`} />
            <h2 className={`text-base font-bold ${isLight ? 'text-rose-900' : 'text-slate-100'}`}>Failed to load machines</h2>
            <p className={`mt-1 text-sm ${isLight ? 'text-rose-800' : 'text-slate-400'}`}>{error}</p>
            <button
              onClick={() => void fetchMachines(pagination.page)}
              className={`mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer ${
                isLight ? 'bg-rose-700 hover:bg-rose-800' : 'bg-rose-600 hover:bg-rose-500'
              } ${FOCUS}`}
            >
              Try Again
            </button>
          </div>
        ) : machines.length === 0 ? (
          <div className={`rounded-lg border border-dashed px-4 py-16 text-center ${
            isLight ? 'border-[#D8CEC3] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-900/30'
          }`}>
            <div className={`mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg ${
              isLight ? 'bg-white border border-[#E6E0D8] text-[#49372B]' : 'bg-slate-800/80 text-slate-400'
            }`}>
              <Cpu size={22} aria-hidden="true" />
            </div>
            <h2 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
              {hasActiveFilters ? 'No machine records found' : 'No loom machines configured'}
            </h2>
            <p className={`mx-auto mt-1 max-w-md text-sm ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
              {hasActiveFilters
                ? 'No machines matched your current search filters. Try clearing your search parameters.'
                : 'Get started by creating your factory looms and weaving machines.'}
            </p>
            <div className="mt-5">
              {hasActiveFilters ? (
                <button
                  onClick={handleClearSearch}
                  className={`inline-flex min-h-9 items-center rounded-md border px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    isLight
                      ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  } ${FOCUS}`}
                >
                  Clear Filters
                </button>
              ) : (
                canManage && (
                  <button
                    onClick={handleOpenAdd}
                    className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors cursor-pointer ${
                      isLight
                        ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
                        : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                    } ${FOCUS}`}
                  >
                    <Plus size={16} aria-hidden="true" />
                    <span>Add First Machine</span>
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <MachineTable
              machines={machines}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectAll={handleSelectAll}
              onView={(m) => navigate(`/machines/${m.id}`)}
              onEdit={handleOpenEdit}
              onChangeStatus={handleOpenStatus}
              onToggleActive={handleToggleActive}
              onLoadBeam={handleOpenLoadBeam}
              onUnloadBeam={handleOpenUnloadBeam}
              canManage={canManage}
              canOperate={canOperate}
            />

            {/* Pagination Controls */}
            {pagination.totalPages > 1 && (
              <div className={`flex flex-col items-center justify-between gap-3 px-2 text-xs sm:flex-row ${
                isLight ? 'text-[#8A786E]' : 'text-slate-400'
              }`}>
                <div style={{ fontFamily: FONT_MONO }}>
                  Showing <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>{machines.length}</strong> of{' '}
                  <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>{pagination.totalItems}</strong> machines
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => void fetchMachines(pagination.page - 1)}
                    disabled={pagination.page <= 1}
                    className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-3 py-1.5 font-semibold transition-colors disabled:opacity-40 motion-reduce:transition-none cursor-pointer ${
                      isLight
                        ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#30251F] hover:bg-[#F2EFEB]'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                    } ${FOCUS}`}
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  <span className={`px-2 font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`} style={{ fontFamily: FONT_MONO }}>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>

                  <button
                    onClick={() => void fetchMachines(pagination.page + 1)}
                    disabled={pagination.page >= pagination.totalPages}
                    className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-3 py-1.5 font-semibold transition-colors disabled:opacity-40 motion-reduce:transition-none cursor-pointer ${
                      isLight
                        ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#30251F] hover:bg-[#F2EFEB]'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                    } ${FOCUS}`}
                  >
                    <span>Next</span>
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ── Dialog Modals ── */}
      {formDialogOpen && (
        <MachineFormDialog
          isOpen={formDialogOpen}
          onClose={() => setFormDialogOpen(false)}
          onSubmit={handleFormSubmit}
          initialData={editingMachine}
        />
      )}

      {bulkDialogOpen && (
        <MachineBulkAddDialog
          isOpen={bulkDialogOpen}
          onClose={() => setBulkDialogOpen(false)}
          onSuccess={() => void fetchMachines(1)}
        />
      )}

      {statusDialogOpen && (
        <MachineStatusDialog
          isOpen={statusDialogOpen}
          onClose={() => setStatusDialogOpen(false)}
          machine={statusMachine}
          onSubmit={handleStatusSubmit}
        />
      )}

      {batchDialogOpen && (
        <MachineBatchEditDialog
          isOpen={batchDialogOpen}
          onClose={() => setBatchDialogOpen(false)}
          selectedMachines={selectedMachines}
          onSubmit={handleBatchSubmit}
          onSuccess={() => void fetchMachines(pagination.page)}
        />
      )}

      {loadBeamDialogOpen && (
        <MachineLoadBeamDialog
          isOpen={loadBeamDialogOpen}
          onClose={() => setLoadBeamDialogOpen(false)}
          machine={loadBeamMachine}
          onSubmit={handleLoadBeamSubmit}
        />
      )}

      {unloadBeamDialogOpen && (
        <MachineUnloadBeamDialog
          isOpen={unloadBeamDialogOpen}
          onClose={() => setUnloadBeamDialogOpen(false)}
          machine={unloadBeamMachine}
          onSubmit={handleUnloadBeamSubmit}
        />
      )}

      <GlobalFooter className="mt-auto" />
    </div>
  );
};

export default MachineListPage;
