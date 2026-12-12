import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Shirt,
  Plus,
  Search,
  RefreshCw,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
  Scale,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { BRAND } from '@/config/branding';
import type {
  Fabric,
  CreateFabricInput,
  UpdateFabricInput,
  FabricQueryParams,
  FabricPagination,
} from '../types/fabric.types';
import { FabricService } from '../services/fabric.service';
import { FabricTable } from '../components/FabricTable';
import { FabricFormDialog } from '../components/FabricFormDialog';
import { FabricDetailDialog } from '../components/FabricDetailDialog';
import { FabricStatusDialog } from '../components/FabricStatusDialog';
import { FabricYarnRequirementPanel } from '../components/FabricYarnRequirementPanel';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import axios from 'axios';

/*
 * Design system (UI UX Pro Max): Swiss Style & Industrial Minimalism
 * Harmonized with AuthenticatedHomePage and YarnMasterPage:
 *  - Flat surfaces, hairline slate-800 borders
 *  - Single emerald accent (#34d399)
 *  - Inter for readable UI copy, Fira Code for technical labels & metrics
 */
const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

export const FabricMasterPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const { t, formatNumber } = useLanguage();
  const isLight = actualTheme === 'light';

  // ── Permissions ─────────────────────────────────────────────────────────────
  const canManage = Boolean(
    user && (user.role === UserRole.SUPER_ADMIN || user.role === UserRole.FACTORY_ADMIN),
  );
  const isRestrictedToActive = Boolean(
    user && (user.role === UserRole.OPERATOR || user.role === UserRole.VIEWER),
  );

  // ── Data & Fetch State ──────────────────────────────────────────────────────
  const [fabrics, setFabrics] = useState<Fabric[]>([]);
  const [pagination, setPagination] = useState<FabricPagination>({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Filters ─────────────────────────────────────────────────────────────────
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeTab, setActiveTab] = useState<'qualities' | 'yarn-requirement'>('qualities');

  // ── Modal State ─────────────────────────────────────────────────────────────
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [fabricToEdit, setFabricToEdit] = useState<Fabric | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  const [selectedFabricForDetail, setSelectedFabricForDetail] = useState<Fabric | null>(null);
  const [fabricForStatusChange, setFabricForStatusChange] = useState<Fabric | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // ── Data Fetching ───────────────────────────────────────────────────────────
  const fetchFabrics = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params: FabricQueryParams = {
        page: currentPage,
        limit: 10,
        search: activeSearch || undefined,
        isActive: isRestrictedToActive
          ? true
          : statusFilter === 'ACTIVE'
          ? true
          : statusFilter === 'INACTIVE'
          ? false
          : undefined,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      };

      const result = await FabricService.getFabrics(params);
      setFabrics(result.items);
      setPagination(result.pagination);
    } catch (err: unknown) {
      let msg = 'Failed to load fabric records.';
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        msg = err.response.data.message as string;
      }
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [currentPage, activeSearch, statusFilter, isRestrictedToActive]);

  useEffect(() => {
    void fetchFabrics();
  }, [fetchFabrics]);

  // ── Stats calculation ───────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = pagination.totalItems;
    const activeCount = fabrics.filter((f) => f.isActive).length;
    const avgPpi =
      fabrics.length > 0
        ? Math.round(fabrics.reduce((acc, f) => acc + (f.ppi || 0), 0) / fabrics.length)
        : 0;
    const avgWastage =
      fabrics.length > 0
        ? (
            fabrics.reduce((acc, f) => acc + (f.wastagePercent || 0), 0) / fabrics.length
          ).toFixed(1)
        : '0.0';
    return { total, activeCount, avgPpi, avgWastage };
  }, [pagination.totalItems, fabrics]);

  // ── Filter Handlers ─────────────────────────────────────────────────────────
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setActiveSearch('');
    setStatusFilter('ALL');
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(activeSearch || statusFilter !== 'ALL');

  // ── Create / Edit ───────────────────────────────────────────────────────────
  const handleOpenAdd = () => {
    setFabricToEdit(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (fabric: Fabric) => {
    setFabricToEdit(fabric);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (data: CreateFabricInput | UpdateFabricInput) => {
    setIsSubmittingForm(true);
    try {
      if (fabricToEdit) {
        await FabricService.updateFabric(fabricToEdit.id, data as UpdateFabricInput);
        toast.success(`Fabric "${(data as UpdateFabricInput).name ?? fabricToEdit.name}" updated successfully.`);
      } else {
        await FabricService.createFabric(data as CreateFabricInput);
        toast.success(`Fabric "${(data as CreateFabricInput).name}" added successfully.`);
      }
      setIsFormOpen(false);
      setFabricToEdit(null);
      void fetchFabrics();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 409) {
          toast.error(
            (err.response.data as { message?: string }).message ??
              'A fabric with the same name or code already exists in this factory.',
          );
        } else if ((err.response?.data as { message?: string })?.message) {
          toast.error((err.response!.data as { message: string }).message);
        } else {
          toast.error('Failed to save fabric. Please check your inputs.');
        }
      } else {
        toast.error('An unexpected error occurred.');
      }
    } finally {
      setIsSubmittingForm(false);
    }
  };

  // ── Status Toggle ───────────────────────────────────────────────────────────
  const handleConfirmStatusToggle = async () => {
    if (!fabricForStatusChange) return;
    setIsUpdatingStatus(true);
    try {
      const nextStatus = !fabricForStatusChange.isActive;
      await FabricService.updateFabricStatus(fabricForStatusChange.id, nextStatus);
      toast.success(
        nextStatus
          ? `Fabric "${fabricForStatusChange.name}" activated.`
          : `Fabric "${fabricForStatusChange.name}" deactivated.`,
      );
      setFabricForStatusChange(null);
      void fetchFabrics();
    } catch (err: unknown) {
      let msg = 'Failed to update fabric status.';
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        msg = (err.response.data as { message: string }).message;
      }
      toast.error(msg);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // ── Delete Fabric ───────────────────────────────────────────────────────────
  const handleDelete = async (fabric: Fabric) => {
    if (
      !window.confirm(
        `Are you sure you want to permanently delete fabric "${fabric.name}" (${fabric.code})? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await FabricService.deleteFabric(fabric.id);
      toast.success(`Fabric "${fabric.name}" deleted successfully.`);
      void fetchFabrics();
    } catch (err: unknown) {
      let msg = 'Failed to delete fabric.';
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        msg = (err.response.data as { message: string }).message;
      }
      toast.error(msg);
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
          aria-labelledby="fabric-page-heading"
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
              id="fabric-page-heading"
              className={`text-3xl font-semibold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-slate-50'
              }`}
            >
              {t('fabric.title')}
            </h1>
            <p className={`mt-1.5 text-sm leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              {t('fabric.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => void fetchFabrics()}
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
                onClick={handleOpenAdd}
                id="btn-add-fabric"
                className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors motion-reduce:transition-none ${
                  isLight
                    ? 'bg-[#49372B] text-white hover:bg-[#30251F] shadow-xs'
                    : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                } ${FOCUS}`}
              >
                <Plus size={16} aria-hidden="true" />
                <span>{t('fabric.addFabric')}</span>
              </button>
            )}
          </div>
        </section>

        {/* ── Feature Tabs ── */}
        <div
          className={`my-5 inline-flex w-full sm:w-auto rounded-lg border p-1 gap-1 ${
            isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-900/60'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab('qualities')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'qualities'
                ? isLight
                  ? 'bg-[#49372B] text-white shadow-xs'
                  : 'bg-emerald-400 text-slate-950'
                : isLight
                ? 'text-[#6B5B52] hover:text-[#30251F]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Shirt size={14} />
            <span>Fabric Qualities</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('yarn-requirement')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'yarn-requirement'
                ? isLight
                  ? 'bg-[#49372B] text-white shadow-xs'
                  : 'bg-emerald-400 text-slate-950'
                : isLight
                ? 'text-[#6B5B52] hover:text-[#30251F]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Scale size={14} />
            <span>Yarn Requirement</span>
          </button>
        </div>

        {activeTab === 'yarn-requirement' ? (
          <FabricYarnRequirementPanel />
        ) : (
          <>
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
              {t('common.total')} {t('fabric.title')}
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
              {t('common.active')}
            </p>
            <p
              className={`mt-1 text-2xl font-semibold ${
                isLight ? 'text-emerald-700 font-bold' : 'text-emerald-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.activeCount)}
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
              Avg. Reed PPI
            </p>
            <p
              className={`mt-1 text-2xl font-semibold ${
                isLight ? 'text-[#49372B]' : 'text-slate-200'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {stats.avgPpi}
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
              Avg. Wastage %
            </p>
            <p
              className={`mt-1 text-2xl font-semibold ${
                isLight ? 'text-[#49372B]' : 'text-slate-200'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {stats.avgWastage}%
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
              {!isRestrictedToActive && (
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-1 ${
                    isLight
                      ? statusFilter !== 'ALL'
                        ? 'border-[#49372B] bg-[#49372B] text-white focus:ring-[#B08D62]'
                        : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
                      : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400 focus:ring-emerald-400'
                  }`}
                >
                  <option value="ALL">{t('common.all')} {t('common.status')}</option>
                  <option value="ACTIVE">{t('common.active')}</option>
                  <option value="INACTIVE">{t('common.inactive')}</option>
                </select>
              )}

              {/* Clear Filters */}
              {hasActiveFilters && (
                <button
                  onClick={handleClearFilters}
                  title={t('common.clear')}
                  className={`inline-flex min-h-9 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    isLight
                      ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300'
                  } ${FOCUS}`}
                >
                  <X size={13} aria-hidden="true" />
                  <span>{t('common.clear')}</span>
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
            <p className="text-sm font-medium">Loading fabric specifications…</p>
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
              Failed to load fabrics
            </h2>
            <p className={`mt-1 text-sm ${isLight ? 'text-rose-800' : 'text-slate-400'}`}>{error}</p>
            <button
              onClick={() => void fetchFabrics()}
              className={`mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
                isLight
                  ? 'border border-rose-300 bg-white text-rose-800 hover:bg-rose-100'
                  : 'bg-rose-600 text-white hover:bg-rose-500'
              } ${FOCUS}`}
            >
              Try Again
            </button>
          </div>
        ) : fabrics.length === 0 ? (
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
              <Shirt size={22} aria-hidden="true" />
            </div>
            <h2
              className={`text-base font-semibold ${
                isLight ? 'text-[#30251F]' : 'text-slate-100'
              }`}
            >
              {hasActiveFilters ? 'No matching fabrics found' : 'No fabric specifications configured'}
            </h2>
            <p
              className={`mx-auto mt-1 max-w-md text-sm ${
                isLight ? 'text-[#6B5B52]' : 'text-slate-400'
              }`}
            >
              {hasActiveFilters
                ? 'Try adjusting your search keywords or clear filters to view all available fabric qualities.'
                : 'Create your first fabric specification to begin managing quality allocations and loom metrics.'}
            </p>
            <div className="mt-5">
              {hasActiveFilters ? (
                <button
                  onClick={handleClearFilters}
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
                    onClick={handleOpenAdd}
                    className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors ${
                      isLight
                        ? 'bg-[#49372B] text-white hover:bg-[#30251F] shadow-xs'
                        : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                    } ${FOCUS}`}
                  >
                    <Plus size={16} aria-hidden="true" />
                    <span>Add First Fabric</span>
                  </button>
                )
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <FabricTable
              fabrics={fabrics}
              startIndex={(pagination.page - 1) * pagination.limit + 1}
              canManage={canManage}
              onView={(fabric) => setSelectedFabricForDetail(fabric)}
              onEdit={(fabric) => handleOpenEdit(fabric)}
              onToggleStatus={(fabric) => setFabricForStatusChange(fabric)}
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
                of{' '}
                <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>
                  {pagination.totalItems}
                </strong>{' '}
                fabrics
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
                  <span>Prev</span>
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
          </>
        )}
      </main>

      <GlobalFooter className="mt-auto" />

      {/* ── Modals ── */}
      <FabricFormDialog
        isOpen={isFormOpen}
        fabricToEdit={fabricToEdit}
        isSubmitting={isSubmittingForm}
        onClose={() => {
          setIsFormOpen(false);
          setFabricToEdit(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <FabricDetailDialog
        fabric={selectedFabricForDetail}
        isOpen={Boolean(selectedFabricForDetail)}
        onClose={() => setSelectedFabricForDetail(null)}
      />

      <FabricStatusDialog
        fabric={fabricForStatusChange}
        isOpen={Boolean(fabricForStatusChange)}
        isUpdating={isUpdatingStatus}
        onClose={() => setFabricForStatusChange(null)}
        onConfirm={handleConfirmStatusToggle}
      />
    </div>
  );
};

export default FabricMasterPage;
