import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Disc,
  Plus,
  Search,
  RefreshCw,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
  FileDown,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { BRAND } from '@/config/branding';
import type {
  Beam,
  CreateBeamInput,
  UpdateBeamInput,
  BeamQueryParams,
  BeamPagination,
  FabricOption,
} from '../types/beam.types';
import { BeamStatus } from '../types/beam.types';
import { BeamService } from '../services/beam.service';
import { MachineService } from '@/features/machine/services/machine.service';
import type { Machine } from '@/features/machine/types/machine.types';
import { BeamTable } from '../components/BeamTable';
import { BeamFormDialog } from '../components/BeamFormDialog';
import { BeamDetailDialog } from '../components/BeamDetailDialog';
import { BeamStatusDialog } from '../components/BeamStatusDialog';
import { BeamLoadDialog } from '../components/BeamLoadDialog';
import {
  exportBeamMasterPdf,
  BEAM_REPORT_TYPE_LABELS,
  type BeamPdfReportType,
} from '../utils/beam-pdf';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import axios from 'axios';

/*
 * Design system (UI UX Pro Max): Swiss Style & Industrial Minimalism
 * Harmonized with AuthenticatedHomePage, YarnMasterPage, and FabricMasterPage:
 *  - Flat surfaces, hairline slate-800 borders
 *  - Emerald primary accent (#34d399)
 *  - Inter for readable UI copy, Fira Code for technical labels & metrics
 */
const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

export const BeamMasterPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const { t, formatNumber } = useLanguage();
  const isLight = actualTheme === 'light';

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

  // ── State ───────────────────────────────────────────────────────────────────
  const [beams, setBeams] = useState<Beam[]>([]);
  const [pagination, setPagination] = useState<BeamPagination>({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [machineFilter, setMachineFilter] = useState<string>('');
  const [fabricFilter, setFabricFilter] = useState<string>('');
  const [loadedDateFilter, setLoadedDateFilter] = useState<string>('');
  const [lowMetersOnly, setLowMetersOnly] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<string>('true');
  const [sortOption, setSortOption] = useState<string>('updatedAt:desc');
  const [currentPage, setCurrentPage] = useState(1);

  const [machineOptions, setMachineOptions] = useState<Machine[]>([]);
  const [fabricOptions, setFabricOptions] = useState<FabricOption[]>([]);

  // Dialog states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [beamToEdit, setBeamToEdit] = useState<Beam | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [detailBeam, setDetailBeam] = useState<Beam | null>(null);
  const [statusBeam, setStatusBeam] = useState<Beam | null>(null);

  const [loadDialogState, setLoadDialogState] = useState<{
    isOpen: boolean;
    beam: Beam | null;
    mode: 'load' | 'unload';
  }>({
    isOpen: false,
    beam: null,
    mode: 'load',
  });

  // PDF Report Modal
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfReportType, setPdfReportType] = useState<BeamPdfReportType>('ALL');
  const [pdfIncludeInactive, setPdfIncludeInactive] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // ── Fetch Beams ─────────────────────────────────────────────────────────────
  const fetchBeams = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sortByField, sortOrderVal] = sortOption.split(':') as [
        BeamQueryParams['sortBy'],
        'asc' | 'desc',
      ];
      const params: BeamQueryParams = {
        page: currentPage,
        limit: 10,
        sortBy: sortByField || 'updatedAt',
        sortOrder: sortOrderVal || 'desc',
      };
      if (activeSearch.trim()) params.search = activeSearch.trim();
      if (statusFilter) params.status = statusFilter as BeamStatus;
      if (machineFilter) params.machineNumber = machineFilter;
      if (fabricFilter) params.fabricId = fabricFilter;
      if (loadedDateFilter) params.loadedDate = loadedDateFilter;
      if (lowMetersOnly) params.lowMeters = true;
      if (activeFilter !== 'all') params.isActive = activeFilter === 'true';

      const result = await BeamService.getBeams(params);
      setBeams(result.items);
      setPagination(result.pagination);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(err.response?.data?.message || 'Failed to load beams');
      } else {
        setError('An unexpected error occurred while fetching beams');
      }
    } finally {
      setLoading(false);
    }
  }, [
    currentPage,
    activeSearch,
    statusFilter,
    machineFilter,
    fabricFilter,
    loadedDateFilter,
    lowMetersOnly,
    activeFilter,
    sortOption,
  ]);

  useEffect(() => {
    void fetchBeams();
  }, [fetchBeams]);

  useEffect(() => {
    Promise.all([
      MachineService.getMachines({ isActive: true, limit: 200, sortBy: 'machineNumber', sortOrder: 'asc' }).catch(() => null),
      BeamService.getActiveFabrics().catch(() => [] as FabricOption[]),
    ]).then(([mRes, fList]) => {
      if (mRes?.machines) {
        const sortedMachines = [...mRes.machines].sort((a, b) =>
          a.machineNumber.localeCompare(b.machineNumber, undefined, { numeric: true, sensitivity: 'base' }),
        );
        setMachineOptions(sortedMachines);
      }
      if (Array.isArray(fList)) setFabricOptions(fList);
    });
  }, []);

  // Quick stats
  const stats = useMemo(() => {
    const total = pagination.totalItems;
    const inGodownCount = beams.filter((b) => b.status === BeamStatus.IN_GODOWN).length;
    const loadedCount = beams.filter((b) => b.status === BeamStatus.LOADED).length;
    const lowMetersCount = beams.filter((b) => b.isLowMeters).length;
    return { total, inGodownCount, loadedCount, lowMetersCount };
  }, [pagination.totalItems, beams]);

  // Handle Search
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveSearch('');
    setStatusFilter('');
    setMachineFilter('');
    setFabricFilter('');
    setLoadedDateFilter('');
    setLowMetersOnly(false);
    setActiveFilter('true');
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    activeSearch ||
      statusFilter ||
      machineFilter ||
      fabricFilter ||
      loadedDateFilter ||
      lowMetersOnly ||
      activeFilter !== 'true',
  );

  // ── Form Submissions (Create / Edit) ─────────────────────────────────────────
  const handleFormSubmit = async (data: CreateBeamInput | UpdateBeamInput) => {
    setIsSubmitting(true);
    try {
      if (beamToEdit) {
        await BeamService.updateBeam(beamToEdit.id, data as UpdateBeamInput);
        toast.success(`Beam ${beamToEdit.beamNumber} updated successfully`);
      } else {
        await BeamService.createBeam(data as CreateBeamInput);
        toast.success('New beam registered into Godown successfully');
      }
      setIsFormOpen(false);
      setBeamToEdit(null);
      void fetchBeams();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || 'Operation failed');
      } else {
        toast.error('An unexpected error occurred');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Soft Toggle Active Status ───────────────────────────────────────────────
  const handleToggleStatusConfirm = async () => {
    if (!statusBeam) return;
    setIsSubmitting(true);
    try {
      const updated = await BeamService.toggleBeamActive(statusBeam.id, !statusBeam.isActive);
      toast.success(
        `Beam ${updated.beamNumber} ${updated.isActive ? 'activated' : 'deactivated'} successfully`,
      );
      setStatusBeam(null);
      void fetchBeams();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || 'Failed to update beam status');
      } else {
        toast.error('An unexpected error occurred');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Load & Unload Handlers ──────────────────────────────────────────────────
  const handleLoadSubmit = async (machineNumber?: string, notes?: string, loadedAt?: string) => {
    if (!loadDialogState.beam) return;
    setIsSubmitting(true);
    try {
      await BeamService.loadBeam(loadDialogState.beam.id, { machineNumber, notes, loadedAt });
      toast.success(`Beam ${loadDialogState.beam.beamNumber} loaded onto loom successfully`);
      setLoadDialogState({ isOpen: false, beam: null, mode: 'load' });
      void fetchBeams();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || 'Failed to load beam');
      } else {
        toast.error('Failed to load beam');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnloadSubmit = async (
    outcomeStatus: BeamStatus.IN_GODOWN | BeamStatus.FINISHED | BeamStatus.SHORTAGE,
    endingMeters?: number,
    notes?: string,
    unloadedAt?: string,
  ) => {
    if (!loadDialogState.beam) return;
    setIsSubmitting(true);
    try {
      await BeamService.unloadBeam(loadDialogState.beam.id, {
        outcomeStatus,
        endingMeters,
        notes,
        unloadedAt,
      });
      toast.success(`Beam ${loadDialogState.beam.beamNumber} unloaded successfully`);
      setLoadDialogState({ isOpen: false, beam: null, mode: 'unload' });
      void fetchBeams();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || 'Failed to unload beam');
      } else {
        toast.error('Failed to unload beam');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (beam: Beam) => {
    if (
      !window.confirm(
        `Are you sure you want to permanently delete beam #${beam.beamNumber}? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await BeamService.deleteBeam(beam.id);
      toast.success(`Beam #${beam.beamNumber} deleted successfully.`);
      void fetchBeams();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        toast.error(err.response?.data?.message || 'Failed to delete beam');
      } else {
        toast.error('Failed to delete beam');
      }
    }
  };

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 transition-colors ${
        isLight ? 'text-[#30251F]' : 'text-slate-100'
      }`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* ── Main Body ── */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* ── Page Heading & Actions ── */}
        <section
          aria-labelledby="beam-page-heading"
          className={`flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between ${
            isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
          }`}
        >
          <div className="min-w-0">
            <p
              className={`mb-1.5 text-xs font-medium uppercase tracking-[0.18em] ${
                isLight ? 'text-[#92714F]' : 'text-emerald-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('nav.groups.master')} · {BRAND.shortName}
            </p>
            <h1
              id="beam-page-heading"
              className={`text-3xl font-semibold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-slate-50'
              }`}
            >
              {t('beam.title')}
            </h1>
            <p className={`mt-1.5 text-sm leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              {t('beam.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPdfModalOpen(true)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                isLight
                  ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                  : 'border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:text-white'
              } ${FOCUS}`}
            >
              <FileDown size={14} />
              <span>Export PDF</span>
            </button>

            <button
              onClick={() => void fetchBeams()}
              title={t('common.refresh')}
              disabled={loading}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                isLight
                  ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                  : 'border-slate-700 bg-slate-900/60 text-slate-300 hover:bg-slate-800 hover:text-white'
              } ${FOCUS}`}
            >
              <RefreshCw
                size={13}
                className={loading ? `animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}` : ''}
              />
              <span>{t('common.refresh')}</span>
            </button>

            {canManage && (
              <button
                onClick={() => {
                  setBeamToEdit(null);
                  setIsFormOpen(true);
                }}
                id="btn-add-beam"
                className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors motion-reduce:transition-none ${
                  isLight
                    ? 'bg-[#49372B] text-white hover:bg-[#30251F] shadow-xs'
                    : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                } ${FOCUS}`}
              >
                <Plus size={16} aria-hidden="true" />
                <span>{t('beam.addBeam')}</span>
              </button>
            )}
          </div>
        </section>

        {/* ── Summary Counters Strip (Swiss Style) ── */}
        <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div
            className={`rounded-lg border p-4 transition-colors ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <p
              className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                isLight ? 'text-[#8A786E]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('common.total')} {t('beam.title')}
            </p>
            <p
              className={`mt-1 text-2xl font-semibold ${
                isLight ? 'text-[#30251F]' : 'text-slate-50'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.total)}
            </p>
          </div>
          <div
            className={`rounded-lg border p-4 transition-colors ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <p
              className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                isLight ? 'text-[#8A786E]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('beam.statusGodown')}
            </p>
            <p
              className={`mt-1 text-2xl font-semibold ${
                isLight ? 'text-sky-700 font-bold' : 'text-sky-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.inGodownCount)}
            </p>
          </div>
          <div
            className={`rounded-lg border p-4 transition-colors ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <p
              className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                isLight ? 'text-[#8A786E]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('beam.statusMounted')}
            </p>
            <p
              className={`mt-1 text-2xl font-semibold ${
                isLight ? 'text-emerald-700 font-bold' : 'text-emerald-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.loadedCount)}
            </p>
          </div>
          <div
            className={`rounded-lg border p-4 transition-colors ${
              isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <p
              className={`text-[11px] font-medium uppercase tracking-[0.14em] flex items-center gap-1 ${
                isLight ? 'text-[#8A786E]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              <AlertTriangle size={12} className={isLight ? 'text-amber-600' : 'text-amber-400'} />
              {t('beam.remainingMeters')}
            </p>
            <p
              className={`mt-1 text-2xl font-semibold ${
                isLight ? 'text-amber-700 font-bold' : 'text-amber-300'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.lowMetersCount)}
            </p>
          </div>
        </div>

        {/* ── Filter / Search Bar ── */}
        <div
          className={`mb-6 rounded-lg border p-4 backdrop-blur transition-colors ${
            isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50'
          }`}
        >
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
                className={`w-full rounded-md border py-2 pl-9 pr-24 text-sm transition-colors focus:outline-none focus:ring-1 ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:ring-emerald-400'
                }`}
              />
              <button
                type="submit"
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 rounded px-3 py-1 text-xs font-semibold transition-colors ${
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
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-1 ${
                  isLight
                    ? statusFilter !== ''
                      ? 'border-[#49372B] bg-[#49372B] text-white focus:ring-[#B08D62]'
                      : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-emerald-400'
                }`}
              >
                <option value="">{t('common.all')} {t('common.status')}</option>
                <option value={BeamStatus.IN_GODOWN}>{t('beam.statusGodown')}</option>
                <option value={BeamStatus.LOADED}>{t('beam.statusMounted')}</option>
                <option value={BeamStatus.FINISHED}>{t('beam.statusExhausted')}</option>
                <option value={BeamStatus.SHORTAGE}>{t('common.filter')}</option>
              </select>

              {/* Machine Wise Filter */}
              <select
                value={machineFilter}
                onChange={(e) => {
                  setMachineFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by Machine"
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-1 ${
                  isLight
                    ? machineFilter !== ''
                      ? 'border-[#49372B] bg-[#49372B] text-white focus:ring-[#B08D62]'
                      : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-emerald-400'
                }`}
              >
                <option value="">All Machines</option>
                {machineOptions.map((m) => (
                  <option key={m.id} value={m.machineNumber}>
                    {m.machineNumber}
                  </option>
                ))}
              </select>

              {/* Fabric Quality Wise Filter */}
              <select
                value={fabricFilter}
                onChange={(e) => {
                  setFabricFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by Fabric Quality"
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-1 max-w-[180px] ${
                  isLight
                    ? fabricFilter !== ''
                      ? 'border-[#49372B] bg-[#49372B] text-white focus:ring-[#B08D62]'
                      : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-emerald-400'
                }`}
              >
                <option value="">All Fabrics</option>
                {fabricOptions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>

              {/* Date Loaded Wise Filter */}
              <div
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold ${
                  isLight
                    ? loadedDateFilter
                      ? 'border-[#49372B] bg-[#FAF8F5] text-[#49372B]'
                      : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#6B5B52]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200'
                }`}
              >
                <span className="text-[11px] whitespace-nowrap">Loaded:</span>
                <input
                  type="date"
                  value={loadedDateFilter}
                  onChange={(e) => {
                    setLoadedDateFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filter by Loaded Date"
                  className="bg-transparent text-xs font-mono focus:outline-none cursor-pointer"
                />
              </div>

              {/* Low Meters Toggle */}
              <button
                type="button"
                onClick={() => {
                  setLowMetersOnly(!lowMetersOnly);
                  setCurrentPage(1);
                }}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  lowMetersOnly
                    ? isLight
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                    : isLight
                      ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                      : 'border-slate-700 bg-slate-950/80 text-slate-300 hover:border-slate-600'
                } ${FOCUS}`}
              >
                <AlertTriangle
                  size={12}
                  className={
                    lowMetersOnly
                      ? isLight
                        ? 'text-amber-800'
                        : 'text-amber-400'
                      : isLight
                        ? 'text-[#8A786E]'
                        : 'text-slate-500'
                  }
                />
                <span>Low Meters Only</span>
              </button>

              {/* Active Status Filter */}
              <select
                value={activeFilter}
                onChange={(e) => {
                  setActiveFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-1 ${
                  isLight
                    ? activeFilter !== 'all'
                      ? 'border-[#49372B] bg-[#49372B] text-white focus:ring-[#B08D62]'
                      : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-emerald-400'
                }`}
              >
                <option value="true">Active Only</option>
                <option value="false">Archived Only</option>
                <option value="all">All Beams</option>
              </select>

              {/* Sort Order */}
              <select
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Sort Beams"
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-1 ${
                  isLight
                    ? sortOption !== 'updatedAt:desc'
                      ? 'border-[#49372B] bg-[#49372B] text-white focus:ring-[#B08D62]'
                      : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-emerald-400'
                }`}
              >
                <option value="updatedAt:desc">Sort: Recent</option>
                <option value="machineNumber:asc">Sort: Machine Wise (1 → 24)</option>
                <option value="machineNumber:desc">Sort: Machine Wise (24 → 1)</option>
                <option value="beamNumber:asc">Sort: Beam No. (A → Z)</option>
                <option value="remainingLengthMeters:asc">Sort: Remaining (Low → High)</option>
              </select>

              {/* Clear Filters */}
              {hasActiveFilters && (
                <button
                  onClick={handleClearSearch}
                  title="Clear all filters"
                  className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    isLight
                      ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300'
                  } ${FOCUS}`}
                >
                  <X size={13} aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── Content States ── */}
        {loading ? (
          <div
            className={`flex flex-col items-center justify-center gap-3 rounded-lg border py-20 ${
              isLight
                ? 'border-[#E6E0D8] bg-white text-[#6B5B52] shadow-xs'
                : 'border-slate-800 bg-slate-900/30 text-slate-400'
            }`}
          >
            <Loader2
              size={28}
              className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}
            />
            <p className="text-sm font-medium">Loading beam inventory…</p>
          </div>
        ) : error ? (
          <div
            className={`mx-auto max-w-lg rounded-lg border p-8 text-center ${
              isLight
                ? 'border-rose-300 bg-rose-50 text-rose-900'
                : 'border-rose-500/30 bg-rose-500/[0.06] text-rose-300'
            }`}
          >
            <AlertCircle size={32} className="mx-auto mb-3 text-rose-400" />
            <h2
              className={`text-base font-semibold ${
                isLight ? 'text-rose-900' : 'text-slate-100'
              }`}
            >
              Failed to load beams
            </h2>
            <p className={`mt-1 text-sm ${isLight ? 'text-rose-800' : 'text-slate-400'}`}>{error}</p>
            <button
              onClick={() => void fetchBeams()}
              className={`mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                isLight
                  ? 'border border-rose-300 bg-white text-rose-800 hover:bg-rose-100'
                  : 'bg-rose-600 text-white hover:bg-rose-500'
              } ${FOCUS}`}
            >
              Try Again
            </button>
          </div>
        ) : beams.length === 0 ? (
          <div
            className={`rounded-lg border border-dashed px-4 py-16 text-center ${
              isLight
                ? 'border-[#D8CEC3] bg-[#FAF8F5]'
                : 'border-slate-800 bg-slate-900/30'
            }`}
          >
            <div
              className={`mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg ${
                isLight ? 'bg-[#F2EFEB] text-[#49372B]' : 'bg-slate-800/80 text-slate-400'
              }`}
            >
              <Disc size={22} aria-hidden="true" />
            </div>
            <h2
              className={`text-base font-semibold ${
                isLight ? 'text-[#30251F]' : 'text-slate-100'
              }`}
            >
              {hasActiveFilters ? 'No matching beams found' : 'No beams registered in Godown'}
            </h2>
            <p
              className={`mx-auto mt-1 max-w-md text-sm ${
                isLight ? 'text-[#6B5B52]' : 'text-slate-400'
              }`}
            >
              {hasActiveFilters
                ? 'No beams match the selected filters. Try clearing your search parameters.'
                : 'No beam specifications registered yet. Register your first beam into Godown inventory.'}
            </p>
            <div className="mt-5">
              {hasActiveFilters ? (
                <button
                  onClick={handleClearSearch}
                  className={`inline-flex min-h-9 items-center rounded-md border px-4 py-1.5 text-xs font-semibold transition-colors ${
                    isLight
                      ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  } ${FOCUS}`}
                >
                  Clear Filters
                </button>
              ) : (
                canManage && (
                  <button
                    onClick={() => {
                      setBeamToEdit(null);
                      setIsFormOpen(true);
                    }}
                    className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors ${
                      isLight
                        ? 'bg-[#49372B] text-white hover:bg-[#30251F] shadow-xs'
                        : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                    } ${FOCUS}`}
                  >
                    <Plus size={16} aria-hidden="true" />
                    <span>Register First Beam</span>
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <BeamTable
              beams={beams}
              startIndex={(pagination.page - 1) * pagination.limit + 1}
              canManage={canManage}
              canOperate={canOperate}
              onView={(b) => setDetailBeam(b)}
              onEdit={(b) => {
                setBeamToEdit(b);
                setIsFormOpen(true);
              }}
              onToggleStatus={(b) => setStatusBeam(b)}
              onLoad={(b) =>
                setLoadDialogState({
                  isOpen: true,
                  beam: b,
                  mode: 'load',
                })
              }
              onUnload={(b) =>
                setLoadDialogState({
                  isOpen: true,
                  beam: b,
                  mode: 'unload',
                })
              }
              onDelete={handleDelete}
            />

            {/* ── Pagination ── */}
            <div
              className={`flex flex-col items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs transition-colors sm:flex-row ${
                isLight
                  ? 'border-[#E6E0D8] bg-white text-[#6B5B52] shadow-xs'
                  : 'border-slate-800 bg-slate-900/50 text-slate-400'
              }`}
            >
              <div style={{ fontFamily: FONT_MONO }}>
                Showing{' '}
                <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>
                  {(pagination.page - 1) * pagination.limit + 1}
                </strong>{' '}
                to{' '}
                <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>
                  {Math.min(pagination.page * pagination.limit, pagination.totalItems)}
                </strong>{' '}
                of <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>{pagination.totalItems}</strong> beams
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={pagination.page <= 1}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-3 py-1.5 font-semibold transition-colors disabled:opacity-40 motion-reduce:transition-none ${
                    isLight
                      ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#30251F] hover:bg-[#F2EFEB]'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                  } ${FOCUS}`}
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>Previous</span>
                </button>

                <span
                  className={`px-2 font-semibold ${
                    isLight ? 'text-[#49372B]' : 'text-slate-300'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  Page {pagination.page} of {pagination.totalPages || 1}
                </span>

                <button
                  onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={pagination.page >= pagination.totalPages}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-3 py-1.5 font-semibold transition-colors disabled:opacity-40 motion-reduce:transition-none ${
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
          </div>
        )}
      </main>

      <GlobalFooter className="mt-auto" />

      {/* ── Dialogs ── */}
      <BeamFormDialog
        isOpen={isFormOpen}
        beamToEdit={beamToEdit}
        isSubmitting={isSubmitting}
        onClose={() => {
          setIsFormOpen(false);
          setBeamToEdit(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <BeamDetailDialog
        beam={detailBeam}
        isOpen={Boolean(detailBeam)}
        onClose={() => setDetailBeam(null)}
        onEdit={(b) => {
          setDetailBeam(null);
          setBeamToEdit(b);
          setIsFormOpen(true);
        }}
        canManage={canManage}
      />

      <BeamStatusDialog
        beam={statusBeam}
        isOpen={Boolean(statusBeam)}
        isSubmitting={isSubmitting}
        onClose={() => setStatusBeam(null)}
        onConfirm={handleToggleStatusConfirm}
      />

      <BeamLoadDialog
        beam={loadDialogState.beam}
        mode={loadDialogState.mode}
        isOpen={loadDialogState.isOpen}
        isSubmitting={isSubmitting}
        onClose={() =>
          setLoadDialogState({
            isOpen: false,
            beam: null,
            mode: 'load',
          })
        }
        onLoadSubmit={handleLoadSubmit}
        onUnloadSubmit={handleUnloadSubmit}
      />

      {/* ── Beam Master PDF Report Modal ── */}
      {pdfModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
          onClick={() => !exportingPdf && setPdfModalOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4 ${
              isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-slate-100'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`p-2 rounded-xl border ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                      : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  }`}
                >
                  <FileDown size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold">Export Beam Master PDF</h3>
                  <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    Select the beam report type to download
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => setPdfModalOpen(false)}
                className={`p-1 rounded-lg ${isLight ? 'text-[#6B5B52] hover:bg-[#FAF8F5]' : 'text-slate-400 hover:bg-slate-800'}`}
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <label className={`block text-xs font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                Report Type
              </label>
              <div className="grid grid-cols-1 gap-2">
                {(Object.keys(BEAM_REPORT_TYPE_LABELS) as BeamPdfReportType[]).map((type) => {
                  const active = pdfReportType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setPdfReportType(type)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                        active
                          ? isLight
                            ? 'bg-[#49372B] text-white border-[#49372B]'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                          : isLight
                            ? 'bg-[#FAF8F5] text-[#30251F] border-[#E6E0D8] hover:border-[#D8CEC3]'
                            : 'bg-slate-950/60 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {BEAM_REPORT_TYPE_LABELS[type]}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pdfIncludeInactive}
                onChange={(e) => setPdfIncludeInactive(e.target.checked)}
                className={`w-4 h-4 rounded ${isLight ? 'accent-[#49372B]' : 'accent-emerald-500'}`}
              />
              <span>Include inactive / archived beams</span>
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => setPdfModalOpen(false)}
                className={`px-4 py-2 rounded-lg border text-xs font-semibold ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#6B5B52] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={async () => {
                  try {
                    setExportingPdf(true);
                    const collected: Beam[] = [];
                    let p = 1;
                    let totalP = 1;
                    do {
                      const query: BeamQueryParams = {
                        page: p,
                        limit: 100,
                        sortBy: 'beamNumber',
                        sortOrder: 'asc',
                      };
                      if (!pdfIncludeInactive) query.isActive = true;
                      if (pdfReportType === 'LOW_METERS') {
                        query.lowMeters = true;
                      } else if (pdfReportType !== 'ALL') {
                        query.status = pdfReportType as BeamStatus;
                      }
                      const res = await BeamService.getBeams(query);
                      collected.push(...res.items);
                      totalP = res.pagination.totalPages || 1;
                      p++;
                    } while (p <= totalP);

                    if (collected.length === 0) {
                      toast.info('No beams found for the selected report type.');
                      return;
                    }

                    exportBeamMasterPdf({
                      beams: collected,
                      reportType: pdfReportType,
                      factoryName: user?.factoryName || BRAND.name,
                    });
                    toast.success(`Downloaded ${BEAM_REPORT_TYPE_LABELS[pdfReportType]}`);
                    setPdfModalOpen(false);
                  } catch (err: any) {
                    toast.error(err.response?.data?.message || 'Failed to generate Beam Master PDF');
                  } finally {
                    setExportingPdf(false);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-60 ${
                  isLight ? 'bg-[#49372B] hover:bg-[#30251F]' : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {exportingPdf ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
                <span>Download PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BeamMasterPage;
