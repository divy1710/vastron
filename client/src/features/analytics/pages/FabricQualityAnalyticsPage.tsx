import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Layers,
  AlertCircle,
  Loader2,
  PieChart as PieChartIcon,
  ArrowUpDown,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';
import { AnalyticsHeader } from '../components/AnalyticsHeader';
import { AnalyticsFilterBar } from '../components/AnalyticsFilterBar';
import { AnalyticsService } from '../services/analytics.service';
import { AnalyticsPdfService } from '../services/analyticsPdf.service';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import type {
  AnalyticsShift,
  FabricQualityAnalyticsData,
} from '../types/analytics.types';

const COLORS = [
  '#6366f1', // indigo
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#f59e0b', // amber
  '#10b981', // emerald
  '#f97316', // orange
];

const LIGHT_COLORS = [
  '#49372B', // Espresso Brown
  '#92714F', // Muted Bronze
  '#B08D62', // Warm Gold
  '#0D9488', // Teal
  '#0284C7', // Sky
  '#6366F1', // Indigo
  '#D97706', // Amber
  '#059669', // Emerald
];

export const FabricQualityAnalyticsPage: React.FC = () => {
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

  const [data, setData] = useState<FabricQualityAnalyticsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Sorting
  const [sortField, setSortField] = useState<'totalProductionMeters' | 'percentageShare'>('totalProductionMeters');
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await AnalyticsService.getFabricQuality({
        startDate,
        endDate,
        shift,
      });
      setData(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load fabric analytics';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, shift]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Sorted list for table
  const sortedFabrics = useMemo(() => {
    if (!data?.fabrics) return [];
    return [...data.fabrics].sort((a, b) => {
      const va = a[sortField];
      const vb = b[sortField];
      return sortAsc ? va - vb : vb - va;
    });
  }, [data, sortField, sortAsc]);

  const toggleSort = (field: 'totalProductionMeters' | 'percentageShare') => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  // Pie chart data
  const chartData = useMemo(() => {
    if (!data?.fabrics) return [];
    return data.fabrics.map((f) => ({
      name: f.fabricName,
      value: f.totalProductionMeters,
      share: f.percentageShare,
    }));
  }, [data]);

  const handleExportPdf = async () => {
    if (!data) {
      toast.error('No fabric analytics data available to export');
      return;
    }

    setIsExportingPdf(true);
    try {
      const chartImage = await AnalyticsPdfService.captureChart('fabric-quality-chart');
      AnalyticsPdfService.exportFabricQuality({
        data,
        tableItems: sortedFabrics,
        chartImage,
        startDate,
        endDate,
        shift,
        factoryName: user?.factoryName,
        factoryLogo: user?.factoryLogo,
        factoryTimezone: user?.factoryTimezone,
      });
      toast.success('Fabric Quality Analytics PDF report generated successfully');
    } catch (err) {
      console.error('Fabric PDF export failed:', err);
      toast.error('Failed to generate Fabric Quality Analytics PDF report');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-150 ${isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'bg-slate-950 text-slate-100'}`}>
      <AnalyticsHeader />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div>
          <h2 className={`text-2xl font-black tracking-tight flex items-center gap-2.5 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            <Layers className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`} />
            Fabric Quality Analytics
          </h2>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Production distribution and percentage volume shares across recorded fabric qualities and weaves.
          </p>
        </div>

        {/* Filter bar */}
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
          onExportPdf={handleExportPdf}
          isExportingPdf={isExportingPdf}
          exportPdfDisabled={!data}
        />

        {loading ? (
          <div className={`flex flex-col items-center justify-center p-20 rounded-2xl border ${isLight ? 'bg-white border-[#E6E0D8]' : 'border-slate-800 bg-slate-900/40'}`}>
            <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-cyan-500'}`} />
            <p className={`text-sm font-medium ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>Analyzing fabric quality yields...</p>
          </div>
        ) : error ? (
          <div className={`p-12 rounded-2xl border text-center ${isLight ? 'border-rose-300 bg-rose-50 text-rose-900' : 'border-red-500/30 bg-red-500/10 text-red-200'}`}>
            <AlertCircle className={`w-10 h-10 mx-auto mb-2 ${isLight ? 'text-rose-600' : 'text-red-400'}`} />
            <h3 className="text-base font-semibold">Failed to Load Data</h3>
            <p className={`text-xs mt-1 ${isLight ? 'text-rose-700' : 'text-red-300/80'}`}>{error}</p>
          </div>
        ) : data ? (
          <>
            {/* Top Summary Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className={`p-4 rounded-2xl border flex flex-col justify-between ${
                isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900/80 border-slate-800'
              }`}>
                <span className={`text-[11px] font-bold uppercase ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                  Total Fabric Production
                </span>
                <span className={`text-2xl font-black font-mono mt-1 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                  {data.grandTotalProduction.toLocaleString('en-IN')}{' '}
                  <span className={`text-xs font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-400'}`}>meters</span>
                </span>
              </div>

              <div className={`p-4 rounded-2xl border flex flex-col justify-between ${
                isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900/80 border-slate-800'
              }`}>
                <span className={`text-[11px] font-bold uppercase ${isLight ? 'text-[#92714F]' : 'text-cyan-400'}`}>
                  Active Fabric Qualities
                </span>
                <span className={`text-2xl font-black font-mono mt-1 ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`}>
                  {data.fabricsCount}
                </span>
              </div>

              <div className={`p-4 rounded-2xl border flex flex-col justify-between ${
                isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-900/80 border-slate-800'
              }`}>
                <span className={`text-[11px] font-bold uppercase ${isLight ? 'text-[#92714F]' : 'text-indigo-400'}`}>
                  Dominant Quality
                </span>
                <span className={`text-lg font-black truncate mt-1 ${isLight ? 'text-[#49372B]' : 'text-indigo-300'}`}>
                  {data.topFabric ? data.topFabric.fabricName : '—'}
                </span>
                <span className={`text-[10px] font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  {data.topFabric ? `${data.topFabric.percentageShare}% of total output` : 'No records'}
                </span>
              </div>
            </div>

            {/* Chart & Table Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Doughnut Chart */}
              <div className={`lg:col-span-5 rounded-2xl border p-5 shadow-sm flex flex-col items-center justify-between ${
                isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-slate-800 shadow-xl'
              }`}>
                <div className="w-full flex items-center justify-between mb-2">
                  <h3 className={`text-sm font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                    <PieChartIcon className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`} />
                    Production Share (%)
                  </h3>
                </div>

                {chartData.length === 0 ? (
                  <div className={`h-64 flex items-center justify-center text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                    No fabric records in this period.
                  </div>
                ) : (
                  <div id="fabric-quality-chart" className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={95}
                          paddingAngle={3}
                        >
                          {chartData.map((_, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={(isLight ? LIGHT_COLORS : COLORS)[index % (isLight ? LIGHT_COLORS.length : COLORS.length)]}
                            />
                          ))}
                        </Pie>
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
                          formatter={(value: any, name: any, props: any) => [
                            `${Number(value).toLocaleString('en-IN')} m (${props.payload.share}%)`,
                            name,
                          ]}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Data Table */}
              <div className={`lg:col-span-7 rounded-2xl border p-5 shadow-sm flex flex-col justify-between overflow-hidden ${
                isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-slate-800 shadow-xl'
              }`}>
                <h3 className={`text-sm font-bold mb-3 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Fabric Production Breakdown</h3>

                <div className={`overflow-x-auto rounded-xl border ${
                  isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/40'
                }`}>
                  <table className="w-full text-left text-xs">
                    <thead className={`uppercase tracking-wider border-b ${
                      isLight ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]' : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}>
                      <tr>
                        <th className="py-3 px-3 font-semibold">Fabric Quality</th>
                        <th
                          className={`py-3 px-3 font-semibold text-right cursor-pointer ${isLight ? 'hover:text-[#49372B]' : 'hover:text-white'}`}
                          onClick={() => toggleSort('totalProductionMeters')}
                        >
                          <span className="inline-flex items-center gap-1">
                            Meters <ArrowUpDown className="w-3 h-3" />
                          </span>
                        </th>
                        <th
                          className={`py-3 px-3 font-semibold text-right cursor-pointer ${isLight ? 'hover:text-[#49372B]' : 'hover:text-white'}`}
                          onClick={() => toggleSort('percentageShare')}
                        >
                          <span className="inline-flex items-center gap-1">
                            Share <ArrowUpDown className="w-3 h-3" />
                          </span>
                        </th>
                        <th className="py-3 px-3 font-semibold text-right">Entries</th>
                        <th className="py-3 px-3 font-semibold text-right">Avg / Entry</th>
                      </tr>
                    </thead>
                    <tbody className={`font-medium divide-y ${
                      isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'
                    }`}>
                      {sortedFabrics.length === 0 ? (
                        <tr>
                          <td colSpan={5} className={`py-8 text-center ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                            No fabric records found.
                          </td>
                        </tr>
                      ) : (
                        sortedFabrics.map((f, idx) => (
                          <tr key={idx} className={`transition-colors ${
                            isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/30'
                          }`}>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-col">
                                <span className={`font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{f.fabricName}</span>
                                {f.fabricCode && (
                                  <span className={`text-[10px] font-mono ${isLight ? 'text-[#92714F] font-bold' : 'text-teal-400'}`}>
                                    {f.fabricCode}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className={`py-2.5 px-3 text-right font-mono font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                              {f.totalProductionMeters.toLocaleString('en-IN')}
                            </td>
                            <td className={`py-2.5 px-3 text-right font-mono font-bold ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`}>
                              {f.percentageShare}%
                            </td>
                            <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                              {f.entriesCount}
                            </td>
                            <td className={`py-2.5 px-3 text-right font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                              {f.avgProductionPerEntry} m
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </main>
      <GlobalFooter className="mt-12" />
    </div>
  );
};
