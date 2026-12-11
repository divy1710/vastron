import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  Edit2,
  FileDown,
  Printer,
  Loader2,
  ClipboardCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import { FabricDefectService } from '../services/fabric-defect.service';
import { exportFabricDefectPdf } from '../utils/fabric-defect-pdf';
import type { DailyFabricDefectReport } from '../types/fabric-defect.types';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';

export const FabricDefectDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const { t, language } = useLanguage();
  const isLight = actualTheme === 'light';

  const [report, setReport] = useState<DailyFabricDefectReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [pdfLang, setPdfLang] = useState<'en' | 'gu' | 'hi'>(language);
  const [exporting, setExporting] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'card' : 'table',
  );

  useEffect(() => {
    setPdfLang(language);
  }, [language]);

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    setLoading(true);
    FabricDefectService.getReportById(id)
      .then((res) => {
        if (mounted) setReport(res);
      })
      .catch((err: any) => {
        toast.error(err?.response?.data?.message || t('fabricDefect.loadError'));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [id, t]);

  const handleDownloadPdf = async () => {
    if (!report) return;
    setExporting(true);
    try {
      await exportFabricDefectPdf({
        report,
        factoryName: user?.factoryName || 'VASTRON',
        language: pdfLang,
      });
      toast.success(t('fabricDefect.pdfSuccess'));
    } catch {
      toast.error(t('fabricDefect.pdfError'));
    } finally {
      setExporting(false);
    }
  };

  const cardBg = isLight
    ? 'bg-white border-[#E6E0D8] text-[#30251F]'
    : 'bg-slate-900 border-slate-800 text-slate-100';

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
        <p className="text-sm opacity-75">{t('common.loading')}</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="max-w-3xl mx-auto p-6 text-center space-y-4">
        <p className="text-sm font-semibold">{t('fabricDefect.notFound')}</p>
        <Link to="/fabric-defect" className="text-xs underline">
          {t('fabricDefect.backToReports')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            to="/fabric-defect"
            className={`p-2 rounded-lg border transition-colors ${
              isLight ? 'bg-white border-[#E6E0D8] text-[#49372B]' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              <ClipboardCheck className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <span>{t('fabricDefect.detailTitle')}</span>
            </h1>
            <p className={`text-xs sm:text-sm ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {formatDateDDMMYY(report.reportDate)}
              {report.inspectorName ? ` · ${report.inspectorName}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={pdfLang}
            onChange={(e) => setPdfLang(e.target.value as 'en' | 'gu' | 'hi')}
            className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
              isLight ? 'bg-white border-[#D8CEC3] text-[#30251F]' : 'bg-slate-900 border-slate-700 text-slate-200'
            }`}
            title="PDF Language"
          >
            <option value="en">PDF: English</option>
            <option value="gu">PDF: ગુજરાતી</option>
            <option value="hi">PDF: हिन्दी</option>
          </select>

          <Link
            to={`/fabric-defect/${report.id}/edit`}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
              isLight ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#F7F5F0]' : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>{t('fabricDefect.editReportBtn')}</span>
          </Link>

          <button
            type="button"
            onClick={() => void handleDownloadPdf()}
            disabled={exporting}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              isLight ? 'bg-[#49372B] text-white hover:bg-[#30251F]' : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
            }`}
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
            <span>{t('fabricDefect.downloadPdf')}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              isLight ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#F7F5F0]' : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('fabricDefect.printReport')}</span>
          </button>
        </div>
      </div>

      {/* Summary Metadata Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className={`rounded-xl border p-3.5 ${cardBg}`}>
          <span className={`block text-[10px] uppercase font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
            {t('fabricDefect.reportDate')}
          </span>
          <span className="text-sm font-bold font-mono mt-1 block">{formatDateDDMMYY(report.reportDate)}</span>
        </div>
        <div className={`rounded-xl border p-3.5 ${cardBg}`}>
          <span className={`block text-[10px] uppercase font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
            {t('fabricDefect.inspectorName')}
          </span>
          <span className="text-sm font-bold mt-1 block truncate">{report.inspectorName || '—'}</span>
        </div>
        <div className={`rounded-xl border p-3.5 ${cardBg}`}>
          <span className={`block text-[10px] uppercase font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
            {t('fabricDefect.totalPipes')}
          </span>
          <span className="text-sm font-bold font-mono mt-1 block">{report.totals.totalPipes}</span>
        </div>
        <div className={`rounded-xl border p-3.5 ${cardBg}`}>
          <span className={`block text-[10px] uppercase font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
            {t('fabricDefect.totalMeter')}
          </span>
          <span className="text-sm font-bold font-mono mt-1 block">{report.totals.totalPipeMeter.toFixed(2)} m</span>
        </div>
        <div className={`rounded-xl border p-3.5 ${cardBg}`}>
          <span className={`block text-[10px] uppercase font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
            {t('fabricDefect.createdBy')}
          </span>
          <span className="text-xs font-semibold mt-1 block truncate">{report.createdByName || '—'}</span>
          <span className="text-[10px] opacity-70 font-mono">{formatDateDDMMYY(report.createdAt)}</span>
        </div>
        <div className={`rounded-xl border p-3.5 ${cardBg}`}>
          <span className={`block text-[10px] uppercase font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
            {t('fabricDefect.lastUpdated')}
          </span>
          <span className="text-xs font-semibold mt-1 block truncate">{report.updatedByName || '—'}</span>
          <span className="text-[10px] opacity-70 font-mono">{formatDateDDMMYY(report.updatedAt)}</span>
        </div>
      </div>

      {/* View Mode Switcher */}
      <div className="flex items-center justify-end">
        <ViewModeToggle mode={viewMode} onChange={setViewMode} />
      </div>

      {/* Inspection Table or Card View */}
      {viewMode === 'card' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {report.entries.map((e, idx) => (
              <div key={e.id || idx} className={`rounded-xl border p-4 space-y-3 shadow-xs ${cardBg}`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                        isLight
                          ? 'bg-[#F7F5F0] text-[#49372B] border border-[#D8CEC3]'
                          : 'bg-slate-800 text-emerald-300'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className="font-mono font-bold text-sm">{e.machineNumber}</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-bold ${
                      isLight
                        ? 'bg-[#F7F5F0] text-[#49372B] border border-[#D8CEC3]'
                        : 'bg-slate-800 text-emerald-300'
                    }`}
                  >
                    {e.pipeMeter.toFixed(2)} m
                  </span>
                </div>

                <div
                  className={`grid grid-cols-3 gap-2 pt-2 border-t text-xs font-mono ${
                    isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                  }`}
                >
                  <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.akali')}</span>{e.akali} Nos.</div>
                  <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.dhakli')}</span>{e.dhakli} Nos.</div>
                  <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.cheera')}</span>{e.cheera.toFixed(2)} m</div>
                  <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.bandpick')}</span>{e.bandpick} Nos.</div>
                  <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.satpick')}</span>{e.satpick} Nos.</div>
                  <div><span className="text-[10px] font-sans opacity-70 block">{t('fabricDefect.niloCut')}</span>{e.niloCut.toFixed(2)} m</div>
                </div>

                {e.remarks && (
                  <p className={`pt-2 border-t text-xs opacity-85 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                    <span className="font-semibold opacity-75">{t('fabricDefect.remarks')}: </span>
                    {e.remarks}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Daily Totals Summary Card */}
          <div
            className={`rounded-xl border-2 p-4 shadow-xs ${
              isLight
                ? 'bg-[#F7F5F0] border-[#B08D62] text-[#30251F]'
                : 'bg-slate-950 border-slate-700 text-emerald-300'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-wider">
                {t('fabricDefect.dailyTotal')} ({report.totals.totalPipes})
              </span>
              <span className="text-sm font-mono font-bold">
                {t('fabricDefect.pipeMeter')}: {report.totals.totalPipeMeter.toFixed(2)} m
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs font-mono">
              <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.akali')}</span>{report.totals.totalAkali} Nos.</div>
              <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.dhakli')}</span>{report.totals.totalDhakli} Nos.</div>
              <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.cheera')}</span>{report.totals.totalCheera.toFixed(2)} m</div>
              <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.bandpick')}</span>{report.totals.totalBandpick} Nos.</div>
              <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.satpick')}</span>{report.totals.totalSatpick} Nos.</div>
              <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.niloCut')}</span>{report.totals.totalNiloCut.toFixed(2)} m</div>
            </div>
          </div>
        </div>
      ) : (
        <div className={`rounded-xl border overflow-hidden shadow-xs ${cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[900px]">
            <thead
              className={`border-b uppercase tracking-wider font-semibold text-[11px] ${
                isLight ? 'bg-[#49372B] text-white border-[#49372B]' : 'bg-slate-950/90 text-slate-300 border-slate-800'
              }`}
            >
              <tr>
                <th className="px-3 py-3 text-center w-10">#</th>
                <th className="px-4 py-3">{t('fabricDefect.machineNo')}</th>
                <th className="px-3 py-3 text-right">{t('fabricDefect.pipeMeter')} (m)</th>
                <th className="px-3 py-3 text-right">{t('fabricDefect.akali')} (Nos.)</th>
                <th className="px-3 py-3 text-right">{t('fabricDefect.dhakli')} (Nos.)</th>
                <th className="px-3 py-3 text-right">{t('fabricDefect.cheera')} (m)</th>
                <th className="px-3 py-3 text-right">{t('fabricDefect.bandpick')} (Nos.)</th>
                <th className="px-3 py-3 text-right">{t('fabricDefect.satpick')} (Nos.)</th>
                <th className="px-3 py-3 text-right">{t('fabricDefect.niloCut')} (m)</th>
                <th className="px-4 py-3">{t('fabricDefect.remarks')}</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800'}`}>
              {report.entries.map((e, idx) => (
                <tr key={e.id || idx} className={isLight ? 'hover:bg-[#F7F5F0]' : 'hover:bg-slate-800/30'}>
                  <td className="px-3 py-2.5 text-center font-mono opacity-70">{idx + 1}</td>
                  <td className="px-4 py-2.5 font-mono font-bold">{e.machineNumber}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold">{e.pipeMeter.toFixed(2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{e.akali}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{e.dhakli}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{e.cheera.toFixed(2)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{e.bandpick}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{e.satpick}</td>
                  <td className="px-3 py-2.5 text-right font-mono">{e.niloCut.toFixed(2)}</td>
                  <td className="px-4 py-2.5 opacity-85">{e.remarks || '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr
                className={`border-t-2 font-bold font-mono text-xs ${
                  isLight ? 'bg-[#F7F5F0] border-[#B08D62] text-[#30251F]' : 'bg-slate-950 border-slate-700 text-emerald-300'
                }`}
              >
                <td className="px-3 py-3"></td>
                <td className="px-4 py-3 font-sans">
                  {t('fabricDefect.dailyTotal')} ({report.totals.totalPipes})
                </td>
                <td className="px-3 py-3 text-right">{report.totals.totalPipeMeter.toFixed(2)} m</td>
                <td className="px-3 py-3 text-right">{report.totals.totalAkali} Nos.</td>
                <td className="px-3 py-3 text-right">{report.totals.totalDhakli} Nos.</td>
                <td className="px-3 py-3 text-right">{report.totals.totalCheera.toFixed(2)} m</td>
                <td className="px-3 py-3 text-right">{report.totals.totalBandpick} Nos.</td>
                <td className="px-3 py-3 text-right">{report.totals.totalSatpick} Nos.</td>
                <td className="px-3 py-3 text-right">{report.totals.totalNiloCut.toFixed(2)} m</td>
                <td className="px-4 py-3"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};
