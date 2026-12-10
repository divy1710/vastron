import React from 'react';
import { Calendar, Sun, Moon, Layers, RefreshCw, Cpu, FileDown, Loader2 } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import type { AnalyticsShift } from '../types/analytics.types';
import type { ActiveMachineOption } from '../services/analytics.service';

interface AnalyticsFilterBarProps {
  startDate: string;
  endDate: string;
  shift: AnalyticsShift;
  onDateChange: (startDate: string, endDate: string) => void;
  onShiftChange: (shift: AnalyticsShift) => void;
  onRefresh: () => void;
  loading?: boolean;

  // Optional machine selector
  showMachineSelect?: boolean;
  selectedMachineId?: string;
  machines?: ActiveMachineOption[];
  onMachineChange?: (machineId: string) => void;

  // Export PDF Action
  onExportPdf?: () => void;
  isExportingPdf?: boolean;
  exportPdfDisabled?: boolean;
}

export const AnalyticsFilterBar: React.FC<AnalyticsFilterBarProps> = ({
  startDate,
  endDate,
  shift,
  onDateChange,
  onShiftChange,
  onRefresh,
  loading = false,
  showMachineSelect = false,
  selectedMachineId,
  machines = [],
  onMachineChange,
  onExportPdf,
  isExportingPdf = false,
  exportPdfDisabled = false,
}) => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  // Preset handlers
  const setPreset = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));

    const fmt = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    onDateChange(fmt(start), fmt(end));
  };

  const setThisMonth = () => {
    const end = new Date();
    const start = new Date(end.getFullYear(), end.getMonth(), 1);

    const fmt = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    onDateChange(fmt(start), fmt(end));
  };

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 ${
        isLight
          ? 'border-[#E6E0D8] bg-white shadow-sm'
          : 'bg-slate-900/60 border-slate-800 shadow-xl backdrop-blur-sm'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Date Inputs & Quick Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border ${
              isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-800'
            }`}
          >
            <Calendar className={`w-4 h-4 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} />
            <input
              type="date"
              value={startDate}
              onChange={(e) => onDateChange(e.target.value, endDate)}
              className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
                isLight ? 'text-[#30251F]' : 'text-slate-200'
              }`}
            />
            <span className={`text-xs font-bold ${isLight ? 'text-[#8A786E]' : 'text-slate-600'}`}>to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => onDateChange(startDate, e.target.value)}
              className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
                isLight ? 'text-[#30251F]' : 'text-slate-200'
              }`}
            />
          </div>

          {/* Quick Presets */}
          <div className="hidden sm:flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPreset(1)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                isLight
                  ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                  : 'bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300'
              }`}
            >
              {t('analytics.today')}
            </button>
            <button
              type="button"
              onClick={() => setPreset(7)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                isLight
                  ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                  : 'bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300'
              }`}
            >
              {t('analytics.last7Days')}
            </button>
            <button
              type="button"
              onClick={() => setPreset(30)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                isLight
                  ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                  : 'bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300'
              }`}
            >
              {t('analytics.last30Days')}
            </button>
            <button
              type="button"
              onClick={setThisMonth}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors ${
                isLight
                  ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                  : 'bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300'
              }`}
            >
              {t('analytics.thisMonth')}
            </button>
          </div>
        </div>

        {/* Shift Filter Buttons */}
        <div className="flex items-center gap-2">
          <div
            className={`inline-flex p-1 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={() => onShiftChange('ALL')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                shift === 'ALL'
                  ? isLight
                    ? 'bg-[#49372B] text-white shadow-xs'
                    : 'bg-indigo-600 text-white shadow-sm'
                  : isLight
                    ? 'text-[#6B5B52] hover:text-[#30251F]'
                    : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3 h-3" />
              {t('common.all')}
            </button>
            <button
              type="button"
              onClick={() => onShiftChange('DAY')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                shift === 'DAY'
                  ? isLight
                    ? 'bg-[#92714F] text-white shadow-xs'
                    : 'bg-blue-600 text-white shadow-sm'
                  : isLight
                    ? 'text-[#6B5B52] hover:text-[#30251F]'
                    : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sun className={`w-3 h-3 ${isLight ? 'text-amber-200' : 'text-amber-400'}`} />
              {t('production.dayShift')}
            </button>
            <button
              type="button"
              onClick={() => onShiftChange('NIGHT')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                shift === 'NIGHT'
                  ? isLight
                    ? 'bg-[#30251F] text-white shadow-xs'
                    : 'bg-purple-600 text-white shadow-sm'
                  : isLight
                    ? 'text-[#6B5B52] hover:text-[#30251F]'
                    : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Moon className={`w-3 h-3 ${isLight ? 'text-amber-100' : 'text-indigo-300'}`} />
              {t('production.nightShift')}
            </button>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={`p-2 rounded-xl transition-all disabled:opacity-50 border ${
              isLight
                ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300 hover:text-white'
            }`}
            title={t('common.refresh')}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {/* Export PDF Button */}
          {onExportPdf && (
            <button
              type="button"
              onClick={onExportPdf}
              disabled={isExportingPdf || exportPdfDisabled || loading}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 disabled:pointer-events-none disabled:opacity-50 ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F]'
                  : 'bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 shadow-indigo-600/20'
              }`}
              title={t('analytics.exportReport')}
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPdf ? t('common.loading') : t('common.exportPdf')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Optional Machine Selector */}
      {showMachineSelect && (
        <div className={`pt-2 border-t flex items-center gap-2 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'}`}>
          <Cpu className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
          <span className={`text-xs font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Select Loom:</span>
          <select
            value={selectedMachineId}
            onChange={(e) => onMachineChange?.(e.target.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                : 'bg-slate-950 border border-slate-800 focus:border-indigo-500 text-slate-100'
            }`}
          >
            {machines.map((m) => (
              <option key={m.id} value={m.id}>
                {m.machineNumber} {m.name ? `(${m.name})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};
