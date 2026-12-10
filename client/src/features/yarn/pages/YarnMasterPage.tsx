import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Layers,
  Plus,
  Search,
  RefreshCw,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { UserRole } from '@/features/auth/types/auth.types';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { BRAND } from '@/config/branding';
import type {
  Yarn,
  YarnType,
  CreateYarnInput,
  UpdateYarnInput,
  YarnQueryParams,
  YarnPagination,
} from '../types/yarn.types';
import { YarnService } from '../services/yarn.service';
import { YarnTable } from '../components/YarnTable';
import { YarnFormDialog } from '../components/YarnFormDialog';
import { YarnDetailDialog } from '../components/YarnDetailDialog';
import { YarnStatusDialog } from '../components/YarnStatusDialog';
import axios from 'axios';

/*
 * Design system: Premium VASTRON Industrial Minimalism
 * Fixed Palette: Espresso Brown (#49372B), Muted Bronze (#92714F), Warm Gold (#B08D62),
 * Warm Ivory (#F7F5F0), Pure White (#FFFFFF), Dark Brown (#30251F).
 */
const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D62] dark:focus-visible:ring-emerald-400 focus-visible:ring-offset-1';

export const YarnMasterPage: React.FC = () => {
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
  const [yarns, setYarns] = useState<Yarn[]>([]);
  const [pagination, setPagination] = useState<YarnPagination>({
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
  const [yarnTypeFilter, setYarnTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  // ── Modals State ────────────────────────────────────────────────────────────
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [yarnToEdit, setYarnToEdit] = useState<Yarn | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  const [selectedYarnForDetail, setSelectedYarnForDetail] = useState<Yarn | null>(null);
  const [yarnForStatusChange, setYarnForStatusChange] = useState<Yarn | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // ── Data Fetching ───────────────────────────────────────────────────────────
  const fetchYarns = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params: YarnQueryParams = {
        page: currentPage,
        limit: 10,
        search: activeSearch || undefined,
        yarnType: yarnTypeFilter !== 'ALL' ? (yarnTypeFilter as YarnType) : undefined,
        isActive:
          isRestrictedToActive
            ? true
            : statusFilter === 'ACTIVE'
            ? true
            : statusFilter === 'INACTIVE'
            ? false
            : undefined,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      };

      const result = await YarnService.getYarns(params);
      setYarns(result.items);
      setPagination(result.pagination);
    } catch (err: unknown) {
      let msg = 'Failed to load yarn records.';
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        msg = err.response.data.message;
      }
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [currentPage, activeSearch, yarnTypeFilter, statusFilter, isRestrictedToActive]);

  useEffect(() => {
    void fetchYarns();
  }, [fetchYarns]);

  // ── Stats calculation ───────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const total = pagination.totalItems;
    const warpCount = yarns.filter((y) => y.yarnType === 'WARP' || y.yarnType === 'BOTH').length;
    const weftCount = yarns.filter((y) => y.yarnType === 'WEFT' || y.yarnType === 'BOTH').length;
    const activeCount = yarns.filter((y) => y.isActive).length;
    return { total, warpCount, weftCount, activeCount };
  }, [pagination.totalItems, yarns]);

  // ── Filter Handlers ─────────────────────────────────────────────────────────
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setActiveSearch('');
    setYarnTypeFilter('ALL');
    setStatusFilter('ALL');
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    activeSearch || yarnTypeFilter !== 'ALL' || statusFilter !== 'ALL',
  );

  // ── Create / Edit Handlers ──────────────────────────────────────────────────
  const handleOpenAdd = () => {
    setYarnToEdit(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (yarn: Yarn) => {
    setYarnToEdit(yarn);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (data: CreateYarnInput | UpdateYarnInput) => {
    setIsSubmittingForm(true);
    try {
      if (yarnToEdit) {
        await YarnService.updateYarn(yarnToEdit.id, data);
        toast.success(`Yarn "${data.name ?? yarnToEdit.name}" updated successfully.`);
      } else {
        await YarnService.createYarn(data as CreateYarnInput);
        toast.success(`Yarn "${data.name}" added successfully.`);
      }
      setIsFormOpen(false);
      setYarnToEdit(null);
      void fetchYarns();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 409) {
          toast.error(
            'A yarn with the same name, denier, and type already exists in this factory.',
          );
        } else if (err.response?.data?.message) {
          toast.error(err.response.data.message);
        } else {
          toast.error('Failed to save yarn. Please check your inputs.');
        }
      } else {
        toast.error('An unexpected error occurred.');
      }
    } finally {
      setIsSubmittingForm(false);
    }
  };

  // ── Status Toggle Handler ───────────────────────────────────────────────────
  const handleConfirmStatusToggle = async () => {
    if (!yarnForStatusChange) return;
    setIsUpdatingStatus(true);
    try {
      const nextStatus = !yarnForStatusChange.isActive;
      await YarnService.updateYarnStatus(yarnForStatusChange.id, nextStatus);
      toast.success(
        nextStatus
          ? `Yarn "${yarnForStatusChange.name}" activated.`
          : `Yarn "${yarnForStatusChange.name}" deactivated.`,
      );
      setYarnForStatusChange(null);
      void fetchYarns();
    } catch (err: unknown) {
      let msg = 'Failed to update yarn status.';
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        msg = err.response.data.message;
      }
      toast.error(msg);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // ── Delete Yarn Handler ─────────────────────────────────────────────────────
  const handleDelete = async (yarn: Yarn) => {
    if (
      !window.confirm(
        `Are you sure you want to permanently delete yarn "${yarn.name}" (${yarn.denier}D)? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await YarnService.deleteYarn(yarn.id);
      toast.success(`Yarn "${yarn.name}" deleted successfully.`);
      void fetchYarns();
    } catch (err: unknown) {
      let msg = 'Failed to delete yarn.';
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        msg = err.response.data.message;
      }
      toast.error(msg);
    }
  };

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 ${
        isLight ? 'text-[#30251F]' : 'text-slate-100'
      }`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* ── Main Body ── */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* ── Page Heading & Actions ── */}
        <section
          aria-labelledby="yarn-page-heading"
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
              id="yarn-page-heading"
              className={`text-3xl font-extrabold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-slate-50'
              }`}
            >
              {t('yarn.title')}
            </h1>
            <p className={`mt-1.5 text-sm leading-relaxed ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {t('yarn.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => void fetchYarns()}
              title={t('common.refresh')}
              disabled={loading}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                isLight
                  ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5] shadow-xs'
                  : 'border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800 hover:text-white'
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
                id="btn-add-yarn"
                className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors shadow-xs motion-reduce:transition-none ${
                  isLight
                    ? 'bg-[#49372B] text-white hover:bg-[#30251F] border border-[#49372B]'
                    : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                } ${FOCUS}`}
              >
                <Plus size={16} aria-hidden="true" />
                <span>{t('yarn.addYarn')}</span>
              </button>
            )}
          </div>
        </section>

        {/* ── Summary Counters Strip (Swiss Style) ── */}
        <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {/* Card 1: Total Specifications */}
          <div
            className={`rounded-lg border p-4 transition-all ${
              isLight
                ? 'border-[#E6E0D8] bg-white shadow-xs'
                : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                isLight ? 'text-[#49372B]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('common.total')} {t('yarn.title')}
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold ${
                isLight ? 'text-[#30251F]' : 'text-slate-50'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.total)}
            </p>
          </div>

          {/* Card 2: Active on Floor */}
          <div
            className={`rounded-lg border p-4 transition-all ${
              isLight
                ? 'border-[#E6E0D8] bg-white shadow-xs'
                : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                isLight ? 'text-[#49372B]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('common.active')}
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold ${
                isLight ? 'text-emerald-700' : 'text-emerald-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.activeCount)}
            </p>
          </div>

          {/* Card 3: Warp / Sizing Yarns */}
          <div
            className={`rounded-lg border p-4 transition-all ${
              isLight
                ? 'border-[#E6E0D8] bg-white shadow-xs'
                : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                isLight ? 'text-[#49372B]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('yarn.warp')}
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold ${
                isLight ? 'text-[#49372B]' : 'text-slate-200'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.warpCount)}
            </p>
          </div>

          {/* Card 4: Weft / Insertion Yarns */}
          <div
            className={`rounded-lg border p-4 transition-all ${
              isLight
                ? 'border-[#E6E0D8] bg-white shadow-xs'
                : 'border-slate-800 bg-slate-900/50'
            }`}
          >
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                isLight ? 'text-[#49372B]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {t('yarn.weft')}
            </p>
            <p
              className={`mt-1 text-2xl font-extrabold ${
                isLight ? 'text-[#49372B]' : 'text-slate-200'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              {formatNumber(stats.weftCount)}
            </p>
          </div>
        </div>

        {/* ── Filter / Search Bar ── */}
        <div
          className={`mb-6 rounded-lg border p-4 backdrop-blur ${
            isLight
              ? 'border-[#E6E0D8] bg-white shadow-xs'
              : 'border-slate-800 bg-slate-900/50'
          }`}
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            {/* Search Input */}
            <form onSubmit={handleSearchSubmit} className="relative flex-1">
              <Search
                size={15}
                aria-hidden="true"
                className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
                  isLight ? 'text-[#92714F]' : 'text-slate-500'
                }`}
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('common.search') + '...'}
                className={`w-full rounded-md border py-2 pl-9 pr-24 text-sm transition-colors ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F] placeholder:text-[#92714F] focus:border-[#49372B] focus:outline-none focus:ring-1 focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400'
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

            {/* Type Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={yarnTypeFilter}
                onChange={(e) => {
                  setYarnTypeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Filter by yarn type"
                className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none ${
                  yarnTypeFilter !== 'ALL'
                    ? isLight
                      ? 'border-[#49372B] bg-[#49372B] text-white font-semibold'
                      : 'border-emerald-400/40 bg-emerald-400/20 text-emerald-300 font-semibold'
                    : isLight
                      ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                      : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400'
                }`}
              >
                <option value="ALL">{t('common.all')} {t('yarn.yarnType')}</option>
                <option value="WARP">{t('yarn.warp')}</option>
                <option value="WEFT">{t('yarn.weft')}</option>
                <option value="BOTH">{t('yarn.both')}</option>
              </select>

              {/* Status Filter (Hidden if restricted to active only) */}
              {!isRestrictedToActive && (
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Filter by active status"
                  className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors focus:outline-none ${
                    statusFilter !== 'ALL'
                      ? isLight
                        ? 'border-[#49372B] bg-[#49372B] text-white font-semibold'
                        : 'border-emerald-400/40 bg-emerald-400/20 text-emerald-300 font-semibold'
                      : isLight
                        ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                        : 'border-slate-700 bg-slate-950/80 text-slate-200 focus:border-emerald-400'
                  }`}
                >
                  <option value="ALL">{t('common.all')} {t('common.status')}</option>
                  <option value="ACTIVE">{t('common.active')}</option>
                  <option value="INACTIVE">{t('common.inactive')}</option>
                </select>
              )}

              {/* Clear filters */}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  title="Clear search and filters"
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    isLight
                      ? 'border-rose-200 bg-white text-rose-600 hover:bg-rose-50'
                      : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                  } ${FOCUS}`}
                >
                  <X size={13} /> Clear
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
                ? 'border-[#E6E0D8] bg-white/70 text-[#92714F]'
                : 'border-slate-800 bg-slate-900/30 text-slate-400'
            }`}
          >
            <Loader2
              size={28}
              className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}
            />
            <p className="text-sm font-semibold">Loading yarn specifications…</p>
          </div>
        ) : error ? (
          <div
            className={`mx-auto max-w-lg rounded-lg border p-6 text-center ${
              isLight
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-rose-500/30 bg-rose-500/10'
            }`}
          >
            <AlertCircle size={32} className="mx-auto mb-2 text-rose-500" />
            <h3
              className={`text-base font-semibold ${
                isLight ? 'text-rose-900' : 'text-slate-100'
              }`}
            >
              Failed to load yarns
            </h3>
            <p
              className={`mt-1 text-sm ${
                isLight ? 'text-rose-700' : 'text-slate-300'
              }`}
            >
              {error}
            </p>
            <button
              onClick={() => void fetchYarns()}
              className={`mt-4 rounded-md px-4 py-2 text-xs font-semibold text-white transition-colors ${
                isLight ? 'bg-[#49372B] hover:bg-[#30251F]' : 'bg-rose-600 hover:bg-rose-500'
              } ${FOCUS}`}
            >
              Retry
            </button>
          </div>
        ) : yarns.length === 0 ? (
          <div
            className={`rounded-lg border border-dashed px-4 py-16 text-center ${
              isLight
                ? 'border-[#D8CEC3] bg-white/70'
                : 'border-slate-800 bg-slate-900/30'
            }`}
          >
            <div
              className={`mx-auto mb-3 grid h-12 w-12 place-items-center rounded-md ${
                isLight ? 'bg-[#F5EBE1] text-[#49372B]' : 'bg-slate-800 text-slate-400'
              }`}
            >
              <Layers size={24} />
            </div>
            <h3
              className={`text-base font-semibold ${
                isLight ? 'text-[#30251F]' : 'text-slate-100'
              }`}
            >
              {hasActiveFilters ? 'No matching yarns found' : 'No yarn specifications configured'}
            </h3>
            <p
              className={`mx-auto mt-1 max-w-md text-sm ${
                isLight ? 'text-[#92714F]' : 'text-slate-400'
              }`}
            >
              {hasActiveFilters
                ? 'Try adjusting your search keywords or clear filters to see all available yarns.'
                : 'Create your first yarn specification to begin managing fabric warp and weft parameters.'}
            </p>
            {hasActiveFilters ? (
              <button
                onClick={handleClearFilters}
                className={`mt-4 inline-flex items-center gap-1.5 rounded-md border px-4 py-2 text-xs font-semibold transition-colors ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white'
                } ${FOCUS}`}
              >
                Clear Filters
              </button>
            ) : (
              canManage && (
                <button
                  onClick={handleOpenAdd}
                  className={`mt-4 inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                    isLight
                      ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                      : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                  } ${FOCUS}`}
                >
                  <Plus size={14} /> Add First Yarn
                </button>
              )
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <YarnTable
              yarns={yarns}
              startIndex={(pagination.page - 1) * pagination.limit + 1}
              canManage={canManage}
              onView={(yarn) => setSelectedYarnForDetail(yarn)}
              onEdit={(yarn) => handleOpenEdit(yarn)}
              onToggleStatus={(yarn) => setYarnForStatusChange(yarn)}
              onDelete={handleDelete}
            />

            {/* ── Pagination ── */}
            <div
              className={`flex flex-col items-center justify-between gap-3 px-2 text-xs sm:flex-row ${
                isLight ? 'text-[#92714F]' : 'text-slate-400'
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
                of <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>{pagination.totalItems}</strong> yarns
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={pagination.page <= 1}
                  className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 transition-colors disabled:opacity-40 ${
                    isLight
                      ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                  } ${FOCUS}`}
                >
                  <ChevronLeft size={14} /> Previous
                </button>

                <span
                  className={`px-2 font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  Page {pagination.page} of {pagination.totalPages || 1}
                </span>

                <button
                  onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={pagination.page >= pagination.totalPages}
                  className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 transition-colors disabled:opacity-40 ${
                    isLight
                      ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                  } ${FOCUS}`}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <GlobalFooter className="mt-auto" />

      {/* ── Modals & Dialogs ── */}
      <YarnFormDialog
        isOpen={isFormOpen}
        yarnToEdit={yarnToEdit}
        isSubmitting={isSubmittingForm}
        onClose={() => {
          setIsFormOpen(false);
          setYarnToEdit(null);
        }}
        onSubmit={handleFormSubmit}
      />

      <YarnDetailDialog
        yarn={selectedYarnForDetail}
        isOpen={Boolean(selectedYarnForDetail)}
        onClose={() => setSelectedYarnForDetail(null)}
      />

      <YarnStatusDialog
        yarn={yarnForStatusChange}
        isOpen={Boolean(yarnForStatusChange)}
        isUpdating={isUpdatingStatus}
        onClose={() => setYarnForStatusChange(null)}
        onConfirm={handleConfirmStatusToggle}
      />
    </div>
  );
};

export default YarnMasterPage;
