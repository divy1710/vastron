import React, { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { superAdminService } from '../services/super-admin.service';
import type { CrossFactoryAnalyticsSummary } from '../services/super-admin.service';
import {
  BarChart3,
  Zap,
  Cpu,
  TrendingUp,
} from 'lucide-react';

export const CrossFactoryAnalyticsPage: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [data, setData] = useState<CrossFactoryAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const res = await superAdminService.getCrossFactoryAnalytics();
        setData(res);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to fetch cross-factory analytics');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-xl text-sm">
        {error}
      </div>
    );
  }

  const totals = data?.totals || {
    totalActiveFactories: 0,
    totalPlatformMachines: 0,
    totalPlatformUsers: 0,
    overallPlatformEfficiency: 0,
    totalPlatformMeters: 0,
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className={`text-2xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
          Cross-Factory Analytics
        </h1>
        <p className={`text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
          Comparative intelligence, aggregate production meters, and efficiency metrics across all manufacturing facilities.
        </p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className={`p-5 rounded-2xl border transition-all ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'border-indigo-500/20 bg-slate-950/40'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Total Output
            </span>
            <BarChart3 className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
          </div>
          <p className={`text-2xl font-bold mt-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            {totals.totalPlatformMeters.toLocaleString()} <span className={`text-sm font-normal ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>m</span>
          </p>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#92714F]' : 'text-indigo-400'}`}>Combined woven fabric</p>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'border-emerald-500/20 bg-slate-950/40'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Overall Efficiency
            </span>
            <Zap className={`w-5 h-5 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`} />
          </div>
          <p className={`text-2xl font-bold mt-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{totals.overallPlatformEfficiency}%</p>
          <p className={`text-xs mt-1 ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`}>Across completed shifts</p>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'border-sky-500/20 bg-slate-950/40'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Active Looms
            </span>
            <Cpu className={`w-5 h-5 ${isLight ? 'text-[#49372B]' : 'text-sky-400'}`} />
          </div>
          <p className={`text-2xl font-bold mt-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{totals.totalPlatformMachines}</p>
          <p className={`text-xs mt-1 ${isLight ? 'text-[#92714F]' : 'text-sky-400'}`}>Airjet &amp; waterjet looms online</p>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'border-amber-500/20 bg-slate-950/40'
        }`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Active Units
            </span>
            <TrendingUp className={`w-5 h-5 ${isLight ? 'text-amber-700' : 'text-amber-400'}`} />
          </div>
          <p className={`text-2xl font-bold mt-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{totals.totalActiveFactories}</p>
          <p className={`text-xs mt-1 ${isLight ? 'text-amber-700' : 'text-amber-400'}`}>Operating manufacturing sites</p>
        </div>
      </div>

      {/* Comparative Table */}
      <div className={`border rounded-2xl overflow-hidden shadow-sm p-6 ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800 shadow-xl'
      }`}>
        <h2 className={`text-lg font-semibold mb-1 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Comparative Production Performance</h2>
        <p className={`text-xs mb-6 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
          Real database aggregations scoping machines, completed shift sheets, and efficiency scores per factory.
        </p>

        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
            <thead className={`text-xs uppercase border-b ${
              isLight
                ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#E6E0D8]'
                : 'bg-slate-900/90 text-slate-400 border-slate-800'
            }`}>
              <tr>
                <th className="py-3.5 px-4">Factory</th>
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-4">Loom Count</th>
                <th className="py-3.5 px-4">Personnel</th>
                <th className="py-3.5 px-4">Production Output</th>
                <th className="py-3.5 px-4">Shift Sheets</th>
                <th className="py-3.5 px-4">Average Efficiency</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
              {data?.factories && data.factories.length > 0 ? (
                data.factories.map((f) => (
                  <tr key={f.id} className={`transition-colors ${isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-900/40'}`}>
                    <td className={`py-4 px-4 font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{f.name}</td>
                    <td className={`py-4 px-4 font-mono text-xs font-bold ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>{f.code}</td>
                    <td className={`py-4 px-4 font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{f.machineCount}</td>
                    <td className={`py-4 px-4 font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{f.userCount}</td>
                    <td className={`py-4 px-4 font-mono font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{f.totalMeters.toLocaleString()} m</td>
                    <td className={`py-4 px-4 text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>{f.completedSheetsCount} sheets</td>
                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-3">
                        <div className={`w-24 rounded-full h-2 overflow-hidden ${isLight ? 'bg-gray-200' : 'bg-slate-800'}`}>
                          <div
                            className={`h-full rounded-full ${
                              f.averageEfficiency >= 85
                                ? (isLight ? 'bg-emerald-600' : 'bg-emerald-400')
                                : f.averageEfficiency >= 70
                                ? (isLight ? 'bg-amber-600' : 'bg-amber-400')
                                : (isLight ? 'bg-rose-600' : 'bg-rose-400')
                            }`}
                            style={{ width: `${Math.min(100, f.averageEfficiency)}%` }}
                          ></div>
                        </div>
                        <span className={`font-semibold text-xs ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{f.averageEfficiency}%</span>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className={`py-8 text-center ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                    No factory performance data available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
