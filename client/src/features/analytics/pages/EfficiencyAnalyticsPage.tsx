import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Percent,
  AlertCircle,
  Loader2,
  Table as TableIcon,
  ChevronDown,
  ChevronUp,
  Cpu,
  Filter,
  AlertTriangle,
  FileDown,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { AnalyticsHeader } from '../components/AnalyticsHeader';
import { AnalyticsFilterBar } from '../components/AnalyticsFilterBar';
import { AnalyticsService } from '../services/analytics.service';
import { AnalyticsPdfService } from '../services/analyticsPdf.service';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import type { ActiveMachineOption } from '../services/analytics.service';
import type {
  AnalyticsShift,
  EfficiencySummaryData,
  MachineEfficiencyTrendData,
  MachineEfficiencyDetailRow,
  EfficiencyRankingData,
} from '../types/analytics.types';
import {
  formatFriendlyDate,
  getEfficiencyBadgeColor,
} from '@/features/production/utils/production-calc';

export const EfficiencyAnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const defaultDates = useMemo(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 29);

    const fmt = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    return { start: fmt(start), end: fmt(end) };
  }, []);

  const [startDate, setStartDate] = useState<string>(defaultDates.start);
  const [endDate, setEndDate] = useState<string>(defaultDates.end);
  const [shift, setShift] = useState<AnalyticsShift>('ALL');
  const [minThreshold, setMinThreshold] = useState<number>(85);
  const [thresholdInput, setThresholdInput] = useState<string>('85');
  const [loadingRanking, setLoadingRanking] = useState<boolean>(false);
  const minThresholdRef = useRef<number>(85);
  const prevMinThresholdRef = useRef<number>(85);

  const [machines, setMachines] = useState<ActiveMachineOption[]>([]);
  const [selectedMachineId, setSelectedMachineId] = useState<string>('');

  // Data states
  const [summary, setSummary] = useState<EfficiencySummaryData | null>(null);
  const [trend, setTrend] = useState<MachineEfficiencyTrendData | null>(null);
  const [ranking, setRanking] = useState<EfficiencyRankingData | null>(null);

  // Detailed Table modal/toggle
  const [showDetailedTable, setShowDetailedTable] = useState<boolean>(false);
  const [detailedRows, setDetailedRows] = useState<MachineEfficiencyDetailRow[]>([]);
  const [loadingDetails, setLoadingDetails] = useState<boolean>(false);

  // General loading states
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // PDF Export states
  const [isExportingSummaryPdf, setIsExportingSummaryPdf] = useState<boolean>(false);
  const [isExportingDetailedPdf, setIsExportingDetailedPdf] = useState<boolean>(false);
  const [isExportingRankingPdf, setIsExportingRankingPdf] = useState<boolean>(false);

  // Load machines
  useEffect(() => {
    const initMachines = async () => {
      try {
        const list = await AnalyticsService.getActiveMachines();
        setMachines(list);
        if (list.length > 0) {
          setSelectedMachineId(list[0].id);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to load machines';
        toast.error(msg);
      }
    };
    void initMachines();
  }, []);

  // Keep ref in sync for full page loads
  useEffect(() => {
    minThresholdRef.current = minThreshold;
  }, [minThreshold]);

  // Debounce thresholdInput -> minThreshold so multi-digit numbers (e.g. 88, 10, 90) don't refresh on first digit
  useEffect(() => {
    const trimmed = thresholdInput.trim();
    if (!trimmed) return;
    const parsed = parseInt(trimmed, 10);
    if (Number.isNaN(parsed)) return;

    const timer = setTimeout(() => {
      const clamped = Math.min(100, Math.max(1, parsed));
      if (clamped !== minThreshold) {
        setMinThreshold(clamped);
      }
      if (String(clamped) !== thresholdInput) {
        setThresholdInput(String(clamped));
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [thresholdInput, minThreshold]);

  const commitThresholdInput = useCallback(() => {
    const trimmed = thresholdInput.trim();
    const parsed = parseInt(trimmed, 10);
    if (!trimmed || Number.isNaN(parsed)) {
      setThresholdInput(String(minThreshold));
      return;
    }
    const clamped = Math.min(100, Math.max(1, parsed));
    setThresholdInput(String(clamped));
    if (clamped !== minThreshold) {
      setMinThreshold(clamped);
    }
  }, [thresholdInput, minThreshold]);

  // Load primary data
  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumData, rankData] = await Promise.all([
        AnalyticsService.getEfficiencySummary({ startDate, endDate, shift }),
        AnalyticsService.getEfficiencyRanking({
          startDate,
          endDate,
          shift,
          minEfficiencyThreshold: minThresholdRef.current,
        }),
      ]);
      setSummary(sumData);
      setRanking(rankData);

      if (selectedMachineId) {
        const trendData = await AnalyticsService.getMachineEfficiencyTrend({
          machineId: selectedMachineId,
          startDate,
          endDate,
          shift,
        });
        setTrend(trendData);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load efficiency analytics';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, shift, selectedMachineId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Refresh only the ranking section when minThreshold changes (avoids full-page refresh & focus loss)
  useEffect(() => {
    if (prevMinThresholdRef.current === minThreshold) {
      return;
    }
    prevMinThresholdRef.current = minThreshold;
    let cancelled = false;
    const refreshRanking = async () => {
      setLoadingRanking(true);
      try {
        const rankData = await AnalyticsService.getEfficiencyRanking({
          startDate,
          endDate,
          shift,
          minEfficiencyThreshold: minThreshold,
        });
        if (!cancelled) {
          setRanking(rankData);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Failed to update efficiency ranking';
          toast.error(msg);
        }
      } finally {
        if (!cancelled) {
          setLoadingRanking(false);
        }
      }
    };
    void refreshRanking();
    return () => {
      cancelled = true;
    };
  }, [minThreshold, startDate, endDate, shift]);

  // Load detailed entries table when requested
  const handleToggleDetailed = async () => {
    if (!showDetailedTable) {
      if (!selectedMachineId) return;
      setLoadingDetails(true);
      try {
        const res = await AnalyticsService.getMachineEfficiencyDetails({
          machineId: selectedMachineId,
          startDate,
          endDate,
          shift,
          limit: 100,
        });
        setDetailedRows(res.items);
        setShowDetailedTable(true);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to load detailed records';
        toast.error(msg);
      } finally {
        setLoadingDetails(false);
      }
    } else {
      setShowDetailedTable(false);
    }
  };

  const selectedMachine = machines.find((m) => m.id === selectedMachineId);
  const selectedLoomNumber = selectedMachine ? selectedMachine.machineNumber : undefined;

  const handleExportSummaryPdf = async () => {
    if (!summary || !ranking) {
      toast.error('No efficiency analytics data available to export');
      return;
    }

    setIsExportingSummaryPdf(true);
    try {
      const chartImage = await AnalyticsPdfService.captureChart('efficiency-trend-chart');
      AnalyticsPdfService.exportEfficiencySummary({
        summary,
        ranking: ranking.ranking,
        belowThreshold: ranking.belowThreshold,
        minThreshold,
        selectedMachineNumber: selectedLoomNumber,
        chartImage,
        startDate,
        endDate,
        shift,
        factoryName: user?.factoryName,
        factoryLogo: user?.factoryLogo,
        factoryTimezone: user?.factoryTimezone,
      });
      toast.success('Machine Efficiency Analysis PDF report generated successfully');
    } catch (err) {
      console.error('Efficiency summary PDF export failed:', err);
      toast.error('Failed to generate Efficiency Analytics PDF report');
    } finally {
      setIsExportingSummaryPdf(false);
    }
  };

  const handleExportDetailedPdf = async () => {
    if (detailedRows.length === 0) {
      toast.error('No detailed records available to export');
      return;
    }

    setIsExportingDetailedPdf(true);
    try {
      AnalyticsPdfService.exportDetailedEfficiency({
        records: detailedRows,
        machineNumber: selectedLoomNumber,
        startDate,
        endDate,
        shift,
        factoryName: user?.factoryName,
        factoryLogo: user?.factoryLogo,
        factoryTimezone: user?.factoryTimezone,
      });
      toast.success('Detailed Efficiency Log PDF generated successfully');
    } catch (err) {
      console.error('Detailed log PDF export failed:', err);
      toast.error('Failed to generate Detailed Efficiency Log PDF');
    } finally {
      setIsExportingDetailedPdf(false);
    }
  };

  const handleExportRankingPdf = () => {
    if (!ranking || ranking.ranking.length === 0) {
      toast.error('No ranking & benchmark data available to export');
      return;
    }

    setIsExportingRankingPdf(true);
    try {
      AnalyticsPdfService.exportEfficiencyRanking({
        ranking: ranking.ranking,
        belowThreshold: ranking.belowThreshold,
        minThreshold,
        startDate,
        endDate,
        shift,
        factoryName: user?.factoryName,
        factoryLogo: user?.factoryLogo,
        factoryTimezone: user?.factoryTimezone,
      });
      toast.success('Ranking & Benchmark PDF generated successfully');
    } catch (err) {
      console.error('Ranking PDF export failed:', err);
      toast.error('Failed to generate Ranking & Benchmark PDF');
    } finally {
      setIsExportingRankingPdf(false);
    }
  };

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-150 ${isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'bg-slate-950 text-slate-100'}`}>
      <AnalyticsHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div>
          <h2 className={`text-2xl font-black tracking-tight flex items-center gap-2.5 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            <Percent className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-purple-400'}`} />
            Efficiency Analytics
          </h2>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Mill-wide OEE tracking, arithmetic mean comparisons, individual loom trends, and benchmark threshold monitoring.
          </p>
        </div>

        {/* Filters */}
        <AnalyticsFilterBar
          startDate={startDate}
          endDate={endDate}
          shift={shift}
          onDateChange={(s, e) => {
            setStartDate(s);
            setEndDate(e);
          }}
          onShiftChange={setShift}
          onRefresh={loadData}
          loading={loading}
          showMachineSelect={true}
          selectedMachineId={selectedMachineId}
          machines={machines}
          onMachineChange={setSelectedMachineId}
          onExportPdf={handleExportSummaryPdf}
          isExportingPdf={isExportingSummaryPdf}
          exportPdfDisabled={!summary || !ranking}
        />

        {loading ? (
          <div className={`flex flex-col items-center justify-center p-20 rounded-2xl border ${isLight ? 'bg-white border-[#E6E0D8]' : 'border-slate-800 bg-slate-900/40'}`}>
            <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-purple-500'}`} />
            <p className={`text-sm font-medium ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Calculating efficiency statistics...</p>
          </div>
        ) : error ? (
          <div className={`p-12 rounded-2xl border text-center ${isLight ? 'border-rose-300 bg-rose-50 text-rose-900' : 'border-red-500/30 bg-red-500/10 text-red-200'}`}>
            <AlertCircle className={`w-10 h-10 mx-auto mb-2 ${isLight ? 'text-rose-600' : 'text-red-400'}`} />
            <h3 className="text-base font-semibold">Failed to Load Efficiency Analytics</h3>
            <p className={`text-xs mt-1 ${isLight ? 'text-rose-700' : 'text-red-300/80'}`}>{error}</p>
          </div>
        ) : summary && ranking ? (
          <>
            {/* ── Summary Cards ───────────────────────────────────────────── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Overall Average Efficiency */}
              <div className={`p-4 rounded-2xl border shadow-sm flex flex-col justify-between ${
                isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-purple-500/30 shadow-xl backdrop-blur-sm'
              }`}>
                <div>
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-[#92714F]' : 'text-purple-400'}`}>
                    Overall Average Efficiency
                  </span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className={`text-3xl font-black font-mono ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                      {summary.overallAvgEfficiency !== null ? `${summary.overallAvgEfficiency.toFixed(2)}%` : '—'}
                    </span>
                  </div>
                </div>
                <div className={`mt-3 pt-2.5 border-t flex items-center justify-between text-[11px] ${
                  isLight ? 'border-[#E6E0D8] text-[#6B5B52]' : 'border-slate-800/80 text-slate-400'
                }`}>
                  <span>Arithmetic mean</span>
                  <span className={`font-mono font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                    {summary.overallEntriesCount} recorded entries
                  </span>
                </div>
              </div>

              {/* Day-Shift Average Efficiency */}
              <div className={`p-4 rounded-2xl border shadow-sm flex flex-col justify-between ${
                isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-blue-500/30 shadow-xl backdrop-blur-sm'
              }`}>
                <div>
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-[#92714F]' : 'text-blue-400'}`}>
                    Day-Shift Average Efficiency
                  </span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className={`text-3xl font-black font-mono ${isLight ? 'text-[#92714F]' : 'text-blue-400'}`}>
                      {summary.dayAvgEfficiency !== null ? `${summary.dayAvgEfficiency.toFixed(2)}%` : '—'}
                    </span>
                  </div>
                </div>
                <div className={`mt-3 pt-2.5 border-t flex items-center justify-between text-[11px] ${
                  isLight ? 'border-[#E6E0D8] text-[#6B5B52]' : 'border-slate-800/80 text-slate-400'
                }`}>
                  <span>11-hr Day shifts</span>
                  <span className={`font-mono font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                    {summary.dayEntriesCount} entries
                  </span>
                </div>
              </div>

              {/* Night-Shift Average Efficiency */}
              <div className={`p-4 rounded-2xl border shadow-sm flex flex-col justify-between ${
                isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-indigo-500/30 shadow-xl backdrop-blur-sm'
              }`}>
                <div>
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>
                    Night-Shift Average Efficiency
                  </span>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className={`text-3xl font-black font-mono ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>
                      {summary.nightAvgEfficiency !== null ? `${summary.nightAvgEfficiency.toFixed(2)}%` : '—'}
                    </span>
                  </div>
                </div>
                <div className={`mt-3 pt-2.5 border-t flex items-center justify-between text-[11px] ${
                  isLight ? 'border-[#E6E0D8] text-[#6B5B52]' : 'border-slate-800/80 text-slate-400'
                }`}>
                  <span>13-hr Night shifts</span>
                  <span className={`font-mono font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>
                    {summary.nightEntriesCount} entries
                  </span>
                </div>
              </div>
            </div>

            {/* ── Individual Machine Efficiency Trend & Details ──────────── */}
            <div className={`rounded-2xl border p-5 shadow-sm space-y-4 ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-slate-800 shadow-xl'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className={`text-sm font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                    <Cpu className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-purple-400'}`} />
                    Loom Efficiency Trend
                  </h3>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    Chronological performance curve across selected shifts
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleToggleDetailed}
                  disabled={loadingDetails}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all self-start sm:self-auto border ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-slate-200'
                  }`}
                >
                  <TableIcon className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-purple-400'}`} />
                  {showDetailedTable ? 'Hide Detailed Analysis' : 'View Detailed Analysis'}
                  {showDetailedTable ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {trend?.points.length === 0 ? (
                <div className={`h-64 flex items-center justify-center text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  No efficiency records for this loom in the selected period.
                </div>
              ) : (
                <div id="efficiency-trend-chart" className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trend?.points} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isLight ? '#E6E0D8' : '#334155'} opacity={0.6} />
                      <XAxis
                        dataKey="date"
                        stroke={isLight ? '#8A786E' : '#94a3b8'}
                        fontSize={11}
                        tickFormatter={(d: string) => {
                          const parts = d.split('-');
                          return `${parts[2]}/${parts[1]}`;
                        }}
                      />
                      <YAxis stroke={isLight ? '#8A786E' : '#94a3b8'} fontSize={11} domain={[0, 100]} />
                      <Tooltip
                        contentStyle={
                          isLight
                            ? {
                                backgroundColor: '#FFFFFF',
                                borderColor: '#E6E0D8',
                                borderRadius: '8px',
                                fontSize: '12px',
                                color: '#30251F',
                                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                              }
                            : {
                                backgroundColor: '#0f172a',
                                borderColor: '#334155',
                                borderRadius: '8px',
                                fontSize: '12px',
                              }
                        }
                        formatter={(val: any) => [`${val}%`, 'Efficiency']}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      <Line
                        type="monotone"
                        dataKey="efficiencyPercent"
                        name="Efficiency (%)"
                        stroke={isLight ? '#49372B' : '#a855f7'}
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: isLight ? '#49372B' : '#a855f7' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Detailed Breakdown Table (collapsible) */}
              {showDetailedTable && (
                <div className={`pt-4 border-t space-y-3 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'}`}>
                  <div className="flex items-center justify-between gap-3">
                    <h4 className={`text-xs font-bold uppercase tracking-wider ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                      Loom Audit Log (Snapshots)
                    </h4>
                    <button
                      type="button"
                      onClick={handleExportDetailedPdf}
                      disabled={isExportingDetailedPdf || detailedRows.length === 0}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-white rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 ${
                        isLight
                          ? 'bg-[#49372B] hover:bg-[#30251F] disabled:bg-gray-300 disabled:text-gray-500'
                          : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500'
                      }`}
                      title="Export Detailed Machine Efficiency Records as PDF"
                    >
                      {isExportingDetailedPdf ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5 text-amber-200" />
                      )}
                      <span>{isExportingDetailedPdf ? 'Exporting...' : 'Export Detailed Log PDF'}</span>
                    </button>
                  </div>
                  <div className={`overflow-x-auto rounded-xl border ${
                    isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/40'
                  }`}>
                    <table className="w-full text-left text-xs">
                      <thead className={`border-b ${
                        isLight ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]' : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}>
                        <tr>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Shift</th>
                          <th className="py-2.5 px-3">Fabric Quality</th>
                          <th className="py-2.5 px-3 text-right">RPM</th>
                          <th className="py-2.5 px-3 text-right">PPI</th>
                          <th className="py-2.5 px-3 text-center">Mode</th>
                          <th className="py-2.5 px-3 text-right">Theoretical (m)</th>
                          <th className="py-2.5 px-3 text-right">Actual (m)</th>
                          <th className="py-2.5 px-3 text-right">Efficiency</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y font-medium ${
                        isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'
                      }`}>
                        {detailedRows.map((r, idx) => {
                          const badge = getEfficiencyBadgeColor(r.efficiencyPercent);
                          const lightBadgeClass =
                            r.efficiencyPercent === null
                              ? 'bg-neutral-100 text-[#6B5B52] border-neutral-300'
                              : r.efficiencyPercent >= 85
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : r.efficiencyPercent >= 70
                              ? 'bg-amber-50 text-amber-800 border-amber-300'
                              : 'bg-rose-50 text-rose-800 border-rose-300';

                          return (
                            <tr key={idx} className={isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/30'}>
                              <td className={`py-2.5 px-3 font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                                {formatFriendlyDate(r.productionDate)}
                              </td>
                              <td className={`py-2.5 px-3 font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                                {r.shift}
                              </td>
                              <td className={`py-2.5 px-3 ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>{r.fabricQuality}</td>
                              <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{r.rpmSnapshot}</td>
                              <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{r.ppiSnapshot}</td>
                              <td className={`py-2.5 px-3 text-center font-mono text-[11px] ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                                {r.efficiencyMode}
                              </td>
                              <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                                {r.theoreticalProductionMeters !== null ? `${r.theoreticalProductionMeters} m` : '—'}
                              </td>
                              <td className={`py-2.5 px-3 text-right font-mono font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                                {r.actualProductionMeters} m
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded font-mono font-bold text-xs border ${
                                    isLight ? lightBadgeClass : `${badge.bg} ${badge.text} ${badge.border}`
                                  }`}
                                >
                                  {r.efficiencyPercent !== null ? `${r.efficiencyPercent}%` : '—'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* ── Machine Efficiency Ranking & Minimum Threshold ────────── */}
            <div className={`rounded-2xl border p-5 shadow-sm space-y-4 ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-slate-800 shadow-xl'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className={`text-sm font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                    <Filter className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-purple-400'}`} />
                    Loom Efficiency Rankings & Benchmark Target
                  </h3>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    Average efficiency rankings across all recorded looms in selected period.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
                    isLight ? 'bg-[#FAF8F5] border-[#D8CEC3]' : 'bg-slate-950 border-slate-800'
                  }`}>
                    <span className={`text-xs font-semibold whitespace-nowrap ${isLight ? 'text-[#49372B]' : 'text-slate-400'}`}>
                      Minimum Target:
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={thresholdInput}
                      onChange={(e) => setThresholdInput(e.target.value)}
                      onBlur={commitThresholdInput}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          commitThresholdInput();
                          e.currentTarget.blur();
                        }
                      }}
                      className={`w-16 px-2 py-1 text-right font-mono font-bold text-xs rounded border focus:outline-none ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#49372B] focus:border-[#49372B]'
                          : 'bg-slate-900 border-slate-700 text-purple-400'
                      }`}
                    />
                    {loadingRanking && (
                      <Loader2 className={`w-3.5 h-3.5 animate-spin ${isLight ? 'text-[#49372B]' : 'text-purple-400'}`} />
                    )}
                    <span className={`text-xs font-bold ${isLight ? 'text-[#49372B]' : 'text-purple-400'}`}>%</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportRankingPdf}
                    disabled={isExportingRankingPdf || !ranking || ranking.ranking.length === 0}
                    className={`flex items-center gap-1.5 px-3 py-2 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer disabled:cursor-not-allowed ${
                      isLight
                        ? 'bg-[#49372B] hover:bg-[#30251F] disabled:bg-gray-300 disabled:text-gray-500'
                        : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500'
                    }`}
                    title="Export Ranking & Benchmark PDF Only"
                  >
                    {isExportingRankingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                    ) : (
                      <FileDown className="w-3.5 h-3.5 text-amber-200" />
                    )}
                    <span>{isExportingRankingPdf ? 'Exporting...' : 'Export Ranking PDF'}</span>
                  </button>
                </div>
              </div>

              {/* Below threshold banner if any */}
              {ranking.belowThreshold.length > 0 && (
                <div className={`p-3.5 border rounded-xl flex items-center justify-between text-xs ${
                  isLight ? 'bg-rose-50 border-rose-200 text-rose-900' : 'bg-red-500/10 border-red-500/30 text-red-300'
                }`}>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className={`w-4 h-4 ${isLight ? 'text-rose-600' : 'text-red-400'}`} />
                    <span>
                      <strong className={isLight ? 'text-rose-950' : 'text-white'}>{ranking.belowThreshold.length} looms</strong> are
                      operating below the {minThreshold}% efficiency benchmark.
                    </span>
                  </div>
                  {ranking.missingDataLoomsCount > 0 && (
                    <span className={`text-[11px] ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                      ({ranking.missingDataLoomsCount} active looms had no recorded data)
                    </span>
                  )}
                </div>
              )}

              {/* Ranking Table */}
              <div className={`overflow-x-auto rounded-xl border ${
                isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/40'
              }`}>
                <table className="w-full text-left text-xs">
                  <thead className={`border-b ${
                    isLight ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]' : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}>
                    <tr>
                      <th className="py-2.5 px-3">Rank</th>
                      <th className="py-2.5 px-3">Loom</th>
                      <th className="py-2.5 px-3 text-right">Avg Efficiency</th>
                      <th className="py-2.5 px-3 text-right">Day Shift Avg</th>
                      <th className="py-2.5 px-3 text-right">Night Shift Avg</th>
                      <th className="py-2.5 px-3 text-right">Valid Entries</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y font-medium ${
                    isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'
                  }`}>
                    {ranking.ranking.map((r) => {
                      const isBelow = r.avgEfficiency < minThreshold;
                      const badge = getEfficiencyBadgeColor(r.avgEfficiency);
                      const lightBadgeClass =
                        r.avgEfficiency >= 85
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : r.avgEfficiency >= 70
                          ? 'bg-amber-50 text-amber-800 border-amber-300'
                          : 'bg-rose-50 text-rose-800 border-rose-300';

                      return (
                        <tr key={r.machineId} className={isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/30'}>
                          <td className={`py-2.5 px-3 font-mono font-bold ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>#{r.rank}</td>
                          <td className={`py-2.5 px-3 font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Loom {r.machineNumber}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold">
                            <span
                              className={`px-2 py-0.5 rounded border text-xs ${
                                isLight ? lightBadgeClass : `${badge.bg} ${badge.text} ${badge.border}`
                              }`}
                            >
                              {r.avgEfficiency.toFixed(2)}%
                            </span>
                          </td>
                          <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                            {r.dayAvgEfficiency !== null ? `${r.dayAvgEfficiency.toFixed(1)}%` : '—'}
                          </td>
                          <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                            {r.nightAvgEfficiency !== null ? `${r.nightAvgEfficiency.toFixed(1)}%` : '—'}
                          </td>
                          <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                            {r.validEntriesCount}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isBelow ? (
                              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${
                                isLight
                                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                                  : 'text-red-400 bg-red-500/10 border-red-500/20'
                              }`}>
                                Below Target
                              </span>
                            ) : (
                              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${
                                isLight
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                              }`}>
                                On Target
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : null}
      </main>
      <GlobalFooter className="mt-12" />
    </div>
  );
};
