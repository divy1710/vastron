import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Save,
  ArrowLeft,
  Loader2,
  AlertCircle,
  ClipboardCheck,
  Globe,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage, type Language } from '@/context/LanguageContext';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { settingsService } from '@/features/settings/services/settings.service';
import { ViewModeToggle, type ViewMode } from '@/components/common/ViewModeToggle';
import { FabricDefectService } from '../services/fabric-defect.service';
import type { InspectionMachineOption, DefectEntryPayload } from '../types/fabric-defect.types';

interface EditableDefectRow {
  localKey: string;
  machineId: string;
  pipeMeter: string;
  akali: string;
  dhakli: string;
  cheera: string;
  bandpick: string;
  satpick: string;
  niloCut: string;
  remarks: string;
}

function createEmptyRow(defaultMachineId = ''): EditableDefectRow {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    machineId: defaultMachineId,
    pipeMeter: '',
    akali: '',
    dhakli: '',
    cheera: '',
    bandpick: '',
    satpick: '',
    niloCut: '',
    remarks: '',
  };
}

function parseWholeNumber(val: string): number | null {
  if (val.trim() === '') return 0;
  if (!/^\d+$/.test(val.trim())) return null;
  return parseInt(val.trim(), 10);
}

function parseDecimalNumber(val: string): number | null {
  if (val.trim() === '') return 0;
  const num = Number(val.trim());
  if (isNaN(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
}

export const FabricDefectFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { actualTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { user, refreshUser } = useAuth();
  const isFabricInspector = user?.role === UserRole.FABRIC_INSPECTOR;
  const isLight = actualTheme === 'light';
  const [savingLang, setSavingLang] = useState<boolean>(false);

  const handleLanguageChange = async (lang: Language) => {
    if (lang === language || savingLang) return;
    setLanguage(lang);
    if (user?.id) {
      try {
        localStorage.setItem(`sbkt_language_${user.id}`, lang);
      } catch {
        // Ignore localStorage errors
      }
    }
    setSavingLang(true);
    try {
      await settingsService.updatePreferences({ language: lang });
      await refreshUser();
    } catch {
      // Preference still saved locally for this user
    } finally {
      setSavingLang(false);
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  const [reportDate, setReportDate] = useState<string>(todayStr);
  const [inspectorName, setInspectorName] = useState<string>('');
  const [rows, setRows] = useState<EditableDefectRow[]>([createEmptyRow()]);
  const [machines, setMachines] = useState<InspectionMachineOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('card');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const machineList = await FabricDefectService.getInspectionMachines();
        if (!mounted) return;
        setMachines(machineList);

        if (isEdit && id) {
          const report = await FabricDefectService.getReportById(id);
          if (!mounted) return;
          setReportDate(report.reportDate);
          setInspectorName(report.inspectorName || '');
          setRows(
            report.entries.length > 0
              ? report.entries.map((e, idx) => ({
                  localKey: e.id || `row-${idx}`,
                  machineId: e.machineId,
                  pipeMeter: String(e.pipeMeter),
                  akali: e.akali ? String(e.akali) : '',
                  dhakli: e.dhakli ? String(e.dhakli) : '',
                  cheera: e.cheera ? String(e.cheera) : '',
                  bandpick: e.bandpick ? String(e.bandpick) : '',
                  satpick: e.satpick ? String(e.satpick) : '',
                  niloCut: e.niloCut ? String(e.niloCut) : '',
                  remarks: e.remarks || '',
                }))
              : [createEmptyRow(machineList[0]?.id || '')],
          );
        } else {
          setRows([createEmptyRow(machineList[0]?.id || '')]);
        }
      } catch (err: any) {
        toast.error(err?.response?.data?.message || t('fabricDefect.loadError'));
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [id, isEdit, t]);

  const totals = useMemo(() => {
    let totalPipeMeter = 0;
    let totalAkali = 0;
    let totalDhakli = 0;
    let totalCheera = 0;
    let totalBandpick = 0;
    let totalSatpick = 0;
    let totalNiloCut = 0;

    for (const r of rows) {
      totalPipeMeter += Number(r.pipeMeter) || 0;
      totalAkali += parseInt(r.akali, 10) || 0;
      totalDhakli += parseInt(r.dhakli, 10) || 0;
      totalCheera += Number(r.cheera) || 0;
      totalBandpick += parseInt(r.bandpick, 10) || 0;
      totalSatpick += parseInt(r.satpick, 10) || 0;
      totalNiloCut += Number(r.niloCut) || 0;
    }

    return {
      totalPipes: rows.length,
      totalPipeMeter: Math.round(totalPipeMeter * 100) / 100,
      totalAkali,
      totalDhakli,
      totalCheera: Math.round(totalCheera * 100) / 100,
      totalBandpick,
      totalSatpick,
      totalNiloCut: Math.round(totalNiloCut * 100) / 100,
    };
  }, [rows]);

  const handleRowChange = (index: number, field: keyof EditableDefectRow, value: string) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const handleAddRow = () => {
    const lastMachineId = rows[rows.length - 1]?.machineId || machines[0]?.id || '';
    setRows((prev) => [...prev, createEmptyRow(lastMachineId)]);
  };

  const handleRemoveRow = (index: number) => {
    if (rows.length <= 1) {
      toast.error(t('fabricDefect.validation.minOneRow'));
      return;
    }
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setValidationError(null);

    if (!reportDate) {
      setValidationError(t('fabricDefect.validation.dateRequired'));
      return;
    }
    if (rows.length === 0) {
      setValidationError(t('fabricDefect.validation.minOneRow'));
      return;
    }

    const entries: DefectEntryPayload[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = i + 1;

      if (!r.machineId) {
        setValidationError(`${t('fabricDefect.row')} #${rowNum}: ${t('fabricDefect.validation.machineRequired')}`);
        return;
      }

      const meterVal = Number(r.pipeMeter);
      if (!r.pipeMeter.trim() || isNaN(meterVal) || meterVal <= 0) {
        setValidationError(`${t('fabricDefect.row')} #${rowNum}: ${t('fabricDefect.validation.pipeMeterPositive')}`);
        return;
      }

      const akali = parseWholeNumber(r.akali);
      const dhakli = parseWholeNumber(r.dhakli);
      const bandpick = parseWholeNumber(r.bandpick);
      const satpick = parseWholeNumber(r.satpick);
      if (akali === null || dhakli === null || bandpick === null || satpick === null) {
        setValidationError(`${t('fabricDefect.row')} #${rowNum}: ${t('fabricDefect.validation.wholeNumbersOnly')}`);
        return;
      }

      const cheera = parseDecimalNumber(r.cheera);
      const niloCut = parseDecimalNumber(r.niloCut);
      if (cheera === null || niloCut === null) {
        setValidationError(`${t('fabricDefect.row')} #${rowNum}: ${t('fabricDefect.validation.nonNegativeDecimal')}`);
        return;
      }

      entries.push({
        machineId: r.machineId,
        pipeMeter: Math.round(meterVal * 100) / 100,
        akali,
        dhakli,
        cheera,
        bandpick,
        satpick,
        niloCut,
        remarks: r.remarks.trim() || undefined,
      });
    }

    setSubmitting(true);
    try {
      if (isEdit && id) {
        const updated = await FabricDefectService.updateReport(id, {
          reportDate,
          inspectorName: inspectorName.trim() || null,
          entries,
        });
        toast.success(t('fabricDefect.updatedSuccess'));
        navigate(`/fabric-defect/${updated.id}`);
      } else {
        const created = await FabricDefectService.createReport({
          reportDate,
          inspectorName: inspectorName.trim() || undefined,
          entries,
        });
        toast.success(t('fabricDefect.createdSuccess'));
        if (isFabricInspector) {
          setRows([createEmptyRow()]);
          setValidationError(null);
        } else {
          navigate(`/fabric-defect/${created.id}`);
        }
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || t('fabricDefect.saveError');
      setValidationError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const cardBg = isLight
    ? 'bg-white border-[#E6E0D8] text-[#30251F]'
    : 'bg-slate-900 border-slate-800 text-slate-100';

  const inputCls = `w-full rounded-lg border px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 ${
    isLight
      ? 'border-[#D8CEC3] bg-[#F7F5F0] text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]/30'
      : 'border-slate-700 bg-slate-950 text-slate-100 focus:border-emerald-400 focus:ring-emerald-400/20'
  }`;

  const numInputCls = `${inputCls} text-right font-mono`;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
        <p className={`text-sm ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>{t('common.loading')}</p>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {!isFabricInspector && (
            <Link
              to="/fabric-defect"
              className={`p-2 rounded-lg border transition-colors ${
                isLight
                  ? 'bg-white border-[#E6E0D8] text-[#49372B] hover:bg-[#F7F5F0]'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
              }`}
              title={t('fabricDefect.backToReports')}
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
          )}
          <div>
            <h1 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              <ClipboardCheck className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <span>{isEdit ? t('fabricDefect.editTitle') : t('fabricDefect.createTitle')}</span>
            </h1>
            <p className={`text-xs sm:text-sm ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
              {t('fabricDefect.subtitle')}
            </p>
          </div>
        </div>

        {/* Per-user Language Selector */}
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border self-start sm:self-auto ${
            isLight
              ? 'bg-white border-[#E6E0D8]'
              : 'bg-slate-900 border-slate-800'
          }`}
        >
          <Globe className={`w-4 h-4 shrink-0 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`} />
          {(
            [
              { code: 'en', label: 'EN' },
              { code: 'gu', label: 'ગુજરાતી' },
              { code: 'hi', label: 'हिन्दी' },
            ] as const
          ).map((opt) => {
            const active = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                disabled={savingLang}
                onClick={() => void handleLanguageChange(opt.code)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? isLight
                      ? 'bg-[#49372B] text-white'
                      : 'bg-emerald-600 text-white'
                    : isLight
                      ? 'text-[#30251F] hover:bg-[#F7F5F0]'
                      : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {validationError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-500 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Report Metadata */}
        <div className={`rounded-xl border p-4 sm:p-5 shadow-xs ${cardBg}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                {t('fabricDefect.reportDate')} *
              </label>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className={inputCls}
                required
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>
                {t('fabricDefect.inspectorName')}
              </label>
              <input
                type="text"
                value={inspectorName}
                onChange={(e) => setInspectorName(e.target.value)}
                placeholder={t('fabricDefect.inspectorPlaceholder')}
                maxLength={120}
                className={inputCls}
              />
            </div>

            <div className="flex items-end justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleAddRow}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-[#F7F5F0] border border-[#B08D62] text-[#49372B] hover:bg-[#EFE9E0]'
                    : 'bg-slate-800 border border-slate-700 text-emerald-300 hover:bg-slate-700'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>{t('fabricDefect.addRow')}</span>
              </button>
              <ViewModeToggle mode={viewMode} onChange={setViewMode} />
            </div>
          </div>
        </div>

        {/* Dynamic Machine-wise Inspection: Card View or Table View */}
        {viewMode === 'card' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {rows.map((row, idx) => (
                <div
                  key={row.localKey}
                  className={`rounded-xl border p-4 space-y-3 shadow-xs ${cardBg}`}
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                        isLight
                          ? 'bg-[#F7F5F0] text-[#49372B] border border-[#D8CEC3]'
                          : 'bg-slate-800 text-emerald-300'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="flex-1">
                      <select
                        value={row.machineId}
                        onChange={(e) => handleRowChange(idx, 'machineId', e.target.value)}
                        className={inputCls}
                        required
                      >
                        <option value="">{t('fabricDefect.selectMachine')} *</option>
                        {machines.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.machineNumber}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                      title={t('fabricDefect.removeRow')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Pipe Meter */}
                  <div>
                    <label
                      className={`block text-[11px] font-semibold uppercase tracking-wider mb-1 ${
                        isLight ? 'text-[#92714F]' : 'text-slate-400'
                      }`}
                    >
                      {t('fabricDefect.pipeMeter')} (m) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="0.00"
                      value={row.pipeMeter}
                      onChange={(e) => handleRowChange(idx, 'pipeMeter', e.target.value)}
                      className={numInputCls}
                      required
                    />
                  </div>

                  {/* 6 Defects Grid */}
                  <div
                    className={`grid grid-cols-3 gap-2 pt-2 border-t ${
                      isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                    }`}
                  >
                    <div>
                      <label className="block text-[10px] font-semibold opacity-75 mb-1 truncate">
                        {t('fabricDefect.akali')} (Nos.)
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="0"
                        value={row.akali}
                        onChange={(e) => handleRowChange(idx, 'akali', e.target.value)}
                        className={numInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold opacity-75 mb-1 truncate">
                        {t('fabricDefect.dhakli')} (Nos.)
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="0"
                        value={row.dhakli}
                        onChange={(e) => handleRowChange(idx, 'dhakli', e.target.value)}
                        className={numInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold opacity-75 mb-1 truncate">
                        {t('fabricDefect.cheera')} (m)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={row.cheera}
                        onChange={(e) => handleRowChange(idx, 'cheera', e.target.value)}
                        className={numInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold opacity-75 mb-1 truncate">
                        {t('fabricDefect.bandpick')} (Nos.)
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="0"
                        value={row.bandpick}
                        onChange={(e) => handleRowChange(idx, 'bandpick', e.target.value)}
                        className={numInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold opacity-75 mb-1 truncate">
                        {t('fabricDefect.satpick')} (Nos.)
                      </label>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="0"
                        value={row.satpick}
                        onChange={(e) => handleRowChange(idx, 'satpick', e.target.value)}
                        className={numInputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold opacity-75 mb-1 truncate">
                        {t('fabricDefect.niloCut')} (m)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={row.niloCut}
                        onChange={(e) => handleRowChange(idx, 'niloCut', e.target.value)}
                        className={numInputCls}
                      />
                    </div>
                  </div>

                  {/* Remarks */}
                  <div>
                    <label
                      className={`block text-[10px] font-semibold uppercase tracking-wider mb-1 ${
                        isLight ? 'text-[#92714F]' : 'text-slate-400'
                      }`}
                    >
                      {t('fabricDefect.remarks')}
                    </label>
                    <input
                      type="text"
                      placeholder={t('fabricDefect.remarksPlaceholder')}
                      value={row.remarks}
                      onChange={(e) => handleRowChange(idx, 'remarks', e.target.value)}
                      maxLength={500}
                      className={inputCls}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Automatic Daily Totals Summary Card */}
            <div
              className={`rounded-xl border-2 p-4 shadow-xs ${
                isLight
                  ? 'bg-[#F7F5F0] border-[#B08D62] text-[#30251F]'
                  : 'bg-slate-950 border-slate-700 text-emerald-300'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold uppercase tracking-wider">
                  {t('fabricDefect.dailyTotal')} ({totals.totalPipes} {t('fabricDefect.pipesLabel')})
                </span>
                <span className="text-sm font-mono font-bold">
                  {t('fabricDefect.pipeMeter')}: {totals.totalPipeMeter.toFixed(2)} m
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs font-mono">
                <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.akali')}</span>{totals.totalAkali} Nos.</div>
                <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.dhakli')}</span>{totals.totalDhakli} Nos.</div>
                <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.cheera')}</span>{totals.totalCheera.toFixed(2)} m</div>
                <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.bandpick')}</span>{totals.totalBandpick} Nos.</div>
                <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.satpick')}</span>{totals.totalSatpick} Nos.</div>
                <div><span className="block text-[10px] font-sans opacity-75">{t('fabricDefect.niloCut')}</span>{totals.totalNiloCut.toFixed(2)} m</div>
              </div>
            </div>
          </div>
        ) : (
          <div className={`rounded-xl border overflow-hidden shadow-xs ${cardBg}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[1050px]">
              <thead
                className={`border-b uppercase tracking-wider font-semibold text-[11px] ${
                  isLight
                    ? 'bg-[#49372B] text-white border-[#49372B]'
                    : 'bg-slate-950/90 text-slate-300 border-slate-800'
                }`}
              >
                <tr>
                  <th className="px-3 py-3 text-center w-10">#</th>
                  <th className="px-3 py-3 min-w-[140px]">{t('fabricDefect.machineNo')} *</th>
                  <th className="px-3 py-3 text-right w-28">{t('fabricDefect.pipeMeter')} (m) *</th>
                  <th className="px-3 py-3 text-right w-24">{t('fabricDefect.akali')} (Nos.)</th>
                  <th className="px-3 py-3 text-right w-24">{t('fabricDefect.dhakli')} (Nos.)</th>
                  <th className="px-3 py-3 text-right w-24">{t('fabricDefect.cheera')} (m)</th>
                  <th className="px-3 py-3 text-right w-24">{t('fabricDefect.bandpick')} (Nos.)</th>
                  <th className="px-3 py-3 text-right w-24">{t('fabricDefect.satpick')} (Nos.)</th>
                  <th className="px-3 py-3 text-right w-24">{t('fabricDefect.niloCut')} (m)</th>
                  <th className="px-3 py-3 min-w-[160px]">{t('fabricDefect.remarks')}</th>
                  <th className="px-3 py-3 text-center w-14">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800'}`}>
                {rows.map((row, idx) => (
                  <tr
                    key={row.localKey}
                    className={isLight ? 'hover:bg-[#F7F5F0]/60' : 'hover:bg-slate-800/30'}
                  >
                    <td className="px-3 py-2 text-center font-mono text-[11px] opacity-70">{idx + 1}</td>
                    <td className="px-2 py-2">
                      <select
                        value={row.machineId}
                        onChange={(e) => handleRowChange(idx, 'machineId', e.target.value)}
                        className={inputCls}
                        required
                      >
                        <option value="">{t('fabricDefect.selectMachine')}</option>
                        {machines.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.machineNumber}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="0.00"
                        value={row.pipeMeter}
                        onChange={(e) => handleRowChange(idx, 'pipeMeter', e.target.value)}
                        className={numInputCls}
                        required
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="0"
                        value={row.akali}
                        onChange={(e) => handleRowChange(idx, 'akali', e.target.value)}
                        className={numInputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="0"
                        value={row.dhakli}
                        onChange={(e) => handleRowChange(idx, 'dhakli', e.target.value)}
                        className={numInputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={row.cheera}
                        onChange={(e) => handleRowChange(idx, 'cheera', e.target.value)}
                        className={numInputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="0"
                        value={row.bandpick}
                        onChange={(e) => handleRowChange(idx, 'bandpick', e.target.value)}
                        className={numInputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder="0"
                        value={row.satpick}
                        onChange={(e) => handleRowChange(idx, 'satpick', e.target.value)}
                        className={numInputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={row.niloCut}
                        onChange={(e) => handleRowChange(idx, 'niloCut', e.target.value)}
                        className={numInputCls}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <input
                        type="text"
                        placeholder={t('fabricDefect.remarksPlaceholder')}
                        value={row.remarks}
                        onChange={(e) => handleRowChange(idx, 'remarks', e.target.value)}
                        maxLength={500}
                        className={inputCls}
                      />
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title={t('fabricDefect.removeRow')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>

              {/* Automatic Daily Totals Row */}
              <tfoot>
                <tr
                  className={`border-t-2 font-bold font-mono text-xs ${
                    isLight
                      ? 'bg-[#F7F5F0] border-[#B08D62] text-[#30251F]'
                      : 'bg-slate-950 border-slate-700 text-emerald-300'
                  }`}
                >
                  <td className="px-3 py-3"></td>
                  <td className="px-3 py-3 font-sans">
                    {t('fabricDefect.totalPipes')}: {totals.totalPipes}
                  </td>
                  <td className="px-3 py-3 text-right">{totals.totalPipeMeter.toFixed(2)} m</td>
                  <td className="px-3 py-3 text-right">{totals.totalAkali} Nos.</td>
                  <td className="px-3 py-3 text-right">{totals.totalDhakli} Nos.</td>
                  <td className="px-3 py-3 text-right">{totals.totalCheera.toFixed(2)} m</td>
                  <td className="px-3 py-3 text-right">{totals.totalBandpick} Nos.</td>
                  <td className="px-3 py-3 text-right">{totals.totalSatpick} Nos.</td>
                  <td className="px-3 py-3 text-right">{totals.totalNiloCut.toFixed(2)} m</td>
                  <td colSpan={2} className="px-3 py-3"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleAddRow}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              isLight
                ? 'bg-white border border-[#D8CEC3] text-[#49372B] hover:bg-[#F7F5F0]'
                : 'bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>{t('fabricDefect.addRow')}</span>
          </button>

          <div className="flex items-center gap-2.5">
            {!isFabricInspector && (
              <Link
                to="/fabric-defect"
                className={`rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
                  isLight
                    ? 'bg-white border-[#D8CEC3] text-[#30251F] hover:bg-[#F7F5F0]'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {t('common.cancel')}
              </Link>
            )}
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                isLight
                  ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                  : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
              }`}
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isEdit ? t('fabricDefect.updateReport') : t('fabricDefect.saveReport')}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
