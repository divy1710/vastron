import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardCheck,
  Plus,
  Search,
  Eye,
  Edit2,
  FileDown,
  Trash2,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';
import { FabricDefectService } from '../services/fabric-defect.service';
import { exportFabricDefectPdf } from '../utils/fabric-defect-pdf';
import type { DailyFabricDefectReport } from '../types/fabric-defect.types';

export const FabricDefectListPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const { t, language } = useLanguage();
  const isLight = actualTheme === 'light';

  const canDelete = Boolean(
    user &&
      [UserRole.SUPER_ADMIN, UserRole.FACTORY_ADMIN, UserRole.MANAGER].includes(user.role),
  );

  const [reports, setReports] = useState<DailyFabricDefectReport[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);

  // Filters
  const [reportDate, setReportDate] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [machineNumber, setMachineNumber] = useState<string>('');
  const [inspectorName, setInspectorName] = useState<string>('');
  const [search, setSearch] = useState<string>('');

  // Delete confirmation modal
  const [deletingReport, setDeletingReport] = useState<DailyFabricDefectReport | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const fetchReports = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const res = await FabricDefectService.listReports({
          page: targetPage,
          limit: 20,
          reportDate: reportDate || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          machineNumber: machineNumber.trim() || undefined,
          inspectorName: inspectorName.trim() || undefined,
          search: search.trim() || undefined,
        });
        setReports(res.reports);
        setTotalPages(res.pagination.totalPages);
        setTotalItems(res.pagination.totalItems);
      } catch (err: any) {
        toast.error(err?.response?.data?.message || t('fabricDefect.loadError'));
      } finally {
        setLoading(false);
      }
    },
    [page, reportDate, startDate, endDate, machineNumber, inspectorName, search, t],
  );

  useEffect(() => {
    void fetchReports(page);
  }, [fetchReports, page]);

  const handleReset = () => {
    setReportDate('');
    setStartDate('');
    setEndDate('');
    setMachineNumber('');
    setInspectorName('');
    setSearch('');
    setPage(1);
  };

  const handleDownloadPdf = async (report: DailyFabricDefectReport) => {
    setExportingId(report.id);
    try {
      await exportFabricDefectPdf({
        report,
        factoryName: user?.factoryName || 'VASTRON',
        language,
      });
      toast.success(t('fabricDefect.pdfSuccess'));
    } catch {
      toast.error(t('fabricDefect.pdfError'));
    } finally {
      setExportingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingReport) return;
    setDeleting(true);
    try {
      await FabricDefectService.deleteReport(deletingReport.id);
      toast.success(t('fabricDefect.deletedSuccess'));
      setDeletingReport(null);
      void fetchReports(page);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('fabricDefect.deleteError'));
    } finally {
      setDeleting(false);
    }
  };

  const cardBg = isLight
    ? 'bg-white border-[#E6E0D8] text-[#30251F]'
    : 'bg-slate-900 border-slate-800 text-slate-100';

  const inputCls = `rounded-lg border px-3 py-2 text-xs focus:outline-none focus:ring-2 ${
    isLight
      ? 'border-[#D8CEC3] bg-[#F7F5F0] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]/30'
      : 'border-slate-700 bg-slate-950 text-slate-100 focus:border-emerald-400 focus:ring-emerald-400/20'
  }`;

  return (
    <div className="max-w-[1440px] mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            <ClipboardCheck className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <span>{t('fabricDefect.listTitle')}</span>
          </h1>
          <p className={`text-xs sm:text-sm ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
            {t('fabricDefect.listSubtitle')} ({totalItems})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <Link
            to="/fabric-defect/new"
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              isLight
                ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>{t('fabricDefect.createReportBtn')}</span>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className={`rounded-xl border p-4 shadow-xs ${cardBg}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className={`block text-[10px] font-semibold uppercase mb-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {t('fabricDefect.specificDate')}
            </label>
            <input
              type="date"
              value={reportDate}
              onChange={(e) => {
                setReportDate(e.target.value);
                setPage(1);
              }}
              className={`w-full ${inputCls}`}
            />
          </div>
          <div>
            <label className={`block text-[10px] font-semibold uppercase mb-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {t('fabricDefect.fromDate')}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className={`w-full ${inputCls}`}
            />
          </div>
          <div>
            <label className={`block text-[10px] font-semibold uppercase mb-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {t('fabricDefect.toDate')}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className={`w-full ${inputCls}`}
            />
          </div>
          <div>
            <label className={`block text-[10px] font-semibold uppercase mb-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {t('fabricDefect.machineNo')}
            </label>
            <input
              type="text"
              placeholder="e.g. WJ-01"
              value={machineNumber}
              onChange={(e) => {
                setMachineNumber(e.target.value);
                setPage(1);
              }}
              className={`w-full ${inputCls}`}
            />
          </div>
          <div>
            <label className={`block text-[10px] font-semibold uppercase mb-1 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {t('fabricDefect.inspectorName')}
            </label>
            <input
              type="text"
              placeholder={t('fabricDefect.inspectorPlaceholder')}
              value={inspectorName}
              onChange={(e) => {
                setInspectorName(e.target.value);
                setPage(1);
              }}
              className={`w-full ${inputCls}`}
            />
          </div>
          <div className="flex items-end gap-2">
            <div className="relative flex-1">
              <Search className={`w-3.5 h-3.5 absolute left-2.5 top-2.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`} />
              <input
                type="text"
                placeholder={t('common.search')}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className={`w-full pl-8 ${inputCls}`}
              />
            </div>
            <button
              type="button"
              onClick={handleReset}
              title={t('common.reset')}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                isLight
                  ? 'border-[#D8CEC3] bg-[#F7F5F0] text-[#49372B] hover:bg-[#EFE9E0]'
                  : 'border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Table or Card View */}
      {loading ? (
        <div className={`rounded-xl border p-12 text-center ${cardBg}`}>
          <Loader2 className={`w-7 h-7 animate-spin mx-auto mb-2 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className="text-xs opacity-75">{t('common.loading')}</p>
        </div>
      ) : reports.length === 0 ? (
        <div className={`rounded-xl border p-12 text-center ${cardBg}`}>
          <ClipboardCheck className={`w-10 h-10 mx-auto mb-2 opacity-50 ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`} />
          <p className="text-sm font-semibold">{t('fabricDefect.noReports')}</p>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {reports.map((r) => (
            <div key={r.id} className={`rounded-xl border p-4 space-y-3 shadow-xs ${cardBg}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link
                    to={`/fabric-defect/${r.id}`}
                    className={`font-bold text-sm hover:underline ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}
                  >
                    {formatDateDDMMYY(r.reportDate)}
                  </Link>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                    {r.inspectorName || t('fabricDefect.noInspector')}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                    isLight ? 'bg-[#F7F5F0] text-[#49372B] border border-[#D8CEC3]' : 'bg-slate-800 text-emerald-300'
                  }`}
                >
                  {r.totals.totalPipes} {t('fabricDefect.pipesLabel')} · {r.totals.totalPipeMeter.toFixed(1)} m
                </span>
              </div>

              <div className={`grid grid-cols-3 gap-2 pt-2 border-t text-xs font-mono ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.akali')}</span>{r.totals.totalAkali}</div>
                <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.dhakli')}</span>{r.totals.totalDhakli}</div>
                <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.cheera')}</span>{r.totals.totalCheera.toFixed(2)} m</div>
                <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.bandpick')}</span>{r.totals.totalBandpick}</div>
                <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.satpick')}</span>{r.totals.totalSatpick}</div>
                <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.niloCut')}</span>{r.totals.totalNiloCut.toFixed(2)} m</div>
              </div>

              <div className={`pt-2 border-t flex items-center justify-end gap-1.5 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                <Link
                  to={`/fabric-defect/${r.id}`}
                  className={`p-1.5 rounded-md border ${isLight ? 'border-[#E6E0D8] text-[#49372B] hover:bg-[#F7F5F0]' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}
                  title={t('common.view')}
                >
                  <Eye className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to={`/fabric-defect/${r.id}/edit`}
                  className={`p-1.5 rounded-md border ${isLight ? 'border-[#E6E0D8] text-[#49372B] hover:bg-[#F7F5F0]' : 'border-slate-700 text-slate-300 hover:bg-slate-800'}`}
                  title={t('common.edit')}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf(r)}
                  disabled={exportingId === r.id}
                  className={`p-1.5 rounded-md border cursor-pointer ${isLight ? 'border-[#E6E0D8] text-[#49372B] hover:bg-[#F7F5F0]' : 'border-slate-700 text-emerald-400 hover:bg-slate-800'}`}
                  title={t('fabricDefect.downloadPdf')}
                >
                  {exportingId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setDeletingReport(r)}
                    className="p-1.5 rounded-md border border-transparent text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    title={t('common.delete')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`rounded-xl border overflow-hidden shadow-xs ${cardBg}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[1000px]">
              <thead
                className={`border-b uppercase tracking-wider font-semibold text-[11px] ${
                  isLight ? 'bg-[#49372B] text-white border-[#49372B]' : 'bg-slate-950/80 text-slate-300 border-slate-800'
                }`}
              >
                <tr>
                  <th className="px-4 py-3">{t('fabricDefect.reportDate')}</th>
                  <th className="px-4 py-3">{t('fabricDefect.inspectorName')}</th>
                  <th className="px-3 py-3 text-right">{t('fabricDefect.totalPipes')}</th>
                  <th className="px-3 py-3 text-right">{t('fabricDefect.totalMeter')}</th>
                  <th className="px-3 py-3 text-right">{t('fabricDefect.akali')}</th>
                  <th className="px-3 py-3 text-right">{t('fabricDefect.dhakli')}</th>
                  <th className="px-3 py-3 text-right">{t('fabricDefect.cheera')} (m)</th>
                  <th className="px-3 py-3 text-right">{t('fabricDefect.bandpick')}</th>
                  <th className="px-3 py-3 text-right">{t('fabricDefect.satpick')}</th>
                  <th className="px-3 py-3 text-right">{t('fabricDefect.niloCut')} (m)</th>
                  <th className="px-4 py-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800'}`}>
                {reports.map((r) => (
                  <tr key={r.id} className={isLight ? 'hover:bg-[#F7F5F0]' : 'hover:bg-slate-800/40'}>
                    <td className="px-4 py-3 font-semibold font-mono whitespace-nowrap">
                      <Link to={`/fabric-defect/${r.id}`} className="hover:underline">
                        {formatDateDDMMYY(r.reportDate)}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{r.inspectorName || '—'}</td>
                    <td className="px-3 py-3 text-right font-mono font-bold">{r.totals.totalPipes}</td>
                    <td className="px-3 py-3 text-right font-mono font-bold">{r.totals.totalPipeMeter.toFixed(2)} m</td>
                    <td className="px-3 py-3 text-right font-mono">{r.totals.totalAkali}</td>
                    <td className="px-3 py-3 text-right font-mono">{r.totals.totalDhakli}</td>
                    <td className="px-3 py-3 text-right font-mono">{r.totals.totalCheera.toFixed(2)}</td>
                    <td className="px-3 py-3 text-right font-mono">{r.totals.totalBandpick}</td>
                    <td className="px-3 py-3 text-right font-mono">{r.totals.totalSatpick}</td>
                    <td className="px-3 py-3 text-right font-mono">{r.totals.totalNiloCut.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          to={`/fabric-defect/${r.id}`}
                          className={`p-1.5 rounded-md ${isLight ? 'hover:bg-[#F2EFEB] text-[#49372B]' : 'hover:bg-slate-800 text-slate-300'}`}
                          title={t('common.view')}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          to={`/fabric-defect/${r.id}/edit`}
                          className={`p-1.5 rounded-md ${isLight ? 'hover:bg-[#F2EFEB] text-[#49372B]' : 'hover:bg-slate-800 text-slate-300'}`}
                          title={t('common.edit')}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf(r)}
                          disabled={exportingId === r.id}
                          className={`p-1.5 rounded-md cursor-pointer ${isLight ? 'hover:bg-[#F2EFEB] text-[#49372B]' : 'hover:bg-slate-800 text-emerald-400'}`}
                          title={t('fabricDefect.downloadPdf')}
                        >
                          {exportingId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeletingReport(r)}
                            className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            title={t('common.delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className={`px-4 py-3 border-t flex items-center justify-between text-xs ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
              <span>
                {t('common.page')} {page} / {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 rounded border disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded border disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className={`w-full max-w-md rounded-xl border p-5 space-y-4 shadow-2xl ${cardBg}`}>
            <div className="flex items-center gap-3 text-rose-500">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold">{t('fabricDefect.confirmDeleteTitle')}</h3>
            </div>
            <p className="text-xs opacity-80 leading-relaxed">
              {t('fabricDefect.confirmDeleteMessage')} ({formatDateDDMMYY(deletingReport.reportDate)})
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingReport(null)}
                disabled={deleting}
                className="rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{t('common.delete')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
