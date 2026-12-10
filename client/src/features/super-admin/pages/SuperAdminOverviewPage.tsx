import React, { useEffect, useState } from 'react';
import { superAdminService } from '../services/super-admin.service';
import type { CrossFactoryAnalyticsSummary } from '../services/super-admin.service';
import {
  Building2,
  Cpu,
  Users,
  Zap,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

const FONT_SANS = "'Fira Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

export const SuperAdminOverviewPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t, formatNumber } = useLanguage();
  const isLight = actualTheme === 'light';

  const [data, setData] = useState<CrossFactoryAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [analyticsRes] = await Promise.all([
          superAdminService.getCrossFactoryAnalytics(),
        ]);
        setData(analyticsRes);
      } catch (err: any) {
        setError(err.response?.data?.message || 'Failed to load platform overview');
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
      <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 p-4 rounded-xl">
        <p className="font-medium">Error loading platform metrics: {error}</p>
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

  const statCards = [
    {
      title: t('superAdmin.activeTenants'),
      value: formatNumber(totals.totalActiveFactories),
      icon: Building2,
      color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      title: t('superAdmin.totalLooms'),
      value: formatNumber(totals.totalPlatformMachines),
      icon: Cpu,
      color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      title: t('superAdmin.users'),
      value: formatNumber(totals.totalPlatformUsers),
      icon: Users,
      color: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      title: t('production.efficiency'),
      value: `${totals.overallPlatformEfficiency}%`,
      icon: Zap,
      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
  ];

  return (
    <div className="space-y-8" style={{ fontFamily: FONT_SANS }}>
      <div>
        <h1 className={`text-xl sm:text-2xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
          {t('superAdmin.title')}
        </h1>
        <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
          {t('superAdmin.subtitle')}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={idx}
              className={`p-5 rounded-2xl border flex items-center justify-between shadow-xs ${
                isLight ? 'bg-white border-[#E6E0D8]' : 'border-slate-800 bg-slate-900/50'
              }`}
            >
              <div>
                <p className={`text-[11px] font-mono font-medium uppercase tracking-wider ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}>
                  {stat.title}
                </p>
                <p className={`text-2xl font-bold font-mono mt-1.5 ${
                  isLight ? 'text-[#30251F]' : 'text-white'
                }`}>
                  {stat.value}
                </p>
              </div>
              <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${
                isLight ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]' : 'bg-slate-800/80 border-slate-700/60 text-emerald-400'
              }`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Factory Breakdown Grid */}
      <div className={`border rounded-2xl p-5 sm:p-6 shadow-xs ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
      }`}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className={`text-sm sm:text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              Factory Operational Status
            </h2>
            <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Aggregated production and loom performance per facility
            </p>
          </div>
          <Link
            to="/super-admin/factories"
            className={`text-xs font-mono font-semibold transition-colors ${
              isLight ? 'text-[#49372B] hover:text-[#30251F] hover:underline' : 'text-emerald-400 hover:text-emerald-300 hover:underline'
            }`}
          >
            Manage All Factories →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
            <thead className={`text-[11px] font-mono uppercase border-b ${
              isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]' : 'bg-slate-950/80 text-slate-400 border-slate-800'
            }`}>
              <tr>
                <th className="py-3 px-4 font-bold">Factory</th>
                <th className="py-3 px-4 font-bold">Code</th>
                <th className="py-3 px-4 font-bold">Active Machines</th>
                <th className="py-3 px-4 font-bold">Active Users</th>
                <th className="py-3 px-4 font-bold">Total Production</th>
                <th className="py-3 px-4 font-bold">Avg Efficiency</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]/70' : 'divide-slate-800/60'}`}>
              {data?.factories && data.factories.length > 0 ? (
                data.factories.map((f) => (
                  <tr
                    key={f.id}
                    className={`transition-colors ${isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/30'}`}
                  >
                    <td className={`py-3.5 px-4 font-semibold flex items-center space-x-2 ${
                      isLight ? 'text-[#30251F]' : 'text-white'
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${isLight ? 'bg-emerald-600' : 'bg-emerald-400'}`}></span>
                      <span>{f.name}</span>
                    </td>
                    <td className={`py-3.5 px-4 font-mono text-xs font-semibold ${
                      isLight ? 'text-[#49372B]' : 'text-emerald-400/90'
                    }`}>
                      {f.code}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs">{f.machineCount}</td>
                    <td className="py-3.5 px-4 font-mono text-xs">{f.userCount}</td>
                    <td className="py-3.5 px-4 font-mono text-xs font-medium">{f.totalMeters.toLocaleString()} m</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-[6px] text-[11px] font-mono font-semibold border ${
                          f.averageEfficiency >= 85
                            ? isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-400/10 text-emerald-300 border-emerald-400/30'
                            : f.averageEfficiency >= 70
                            ? isLight ? 'bg-amber-50 text-amber-800 border-amber-300' : 'bg-amber-400/10 text-amber-300 border-amber-400/30'
                            : isLight ? 'bg-rose-50 text-rose-800 border-rose-300' : 'bg-rose-400/10 text-rose-300 border-rose-400/30'
                        }`}
                      >
                        {f.averageEfficiency}%
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className={`py-6 text-center text-xs font-mono ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>
                    No active factories found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/super-admin/factories"
          className={`p-5 rounded-2xl border transition-all flex flex-col justify-between shadow-xs ${
            isLight
              ? 'bg-white border-[#E6E0D8] hover:bg-[#FAF8F5] hover:border-[#49372B]'
              : 'border-slate-800 bg-slate-900/40 hover:bg-slate-900/70 hover:border-emerald-400/40'
          }`}
        >
          <div>
            <Building2 className={`w-5 h-5 mb-2 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <h3 className={`font-bold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Create New Factory</h3>
            <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Add a new factory unit, designate location details, and establish factory boundaries.
            </p>
          </div>
          <span className={`text-xs font-mono font-semibold mt-4 ${
            isLight ? 'text-[#49372B]' : 'text-emerald-400'
          }`}>
            Open Factory Management →
          </span>
        </Link>

        <Link
          to="/super-admin/admins"
          className={`p-5 rounded-2xl border transition-all flex flex-col justify-between shadow-xs ${
            isLight
              ? 'bg-white border-[#E6E0D8] hover:bg-[#FAF8F5] hover:border-[#49372B]'
              : 'border-slate-800 bg-slate-900/40 hover:bg-slate-900/70 hover:border-emerald-400/40'
          }`}
        >
          <div>
            <CheckCircle2 className={`w-5 h-5 mb-2 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <h3 className={`font-bold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Assign Factory Admins</h3>
            <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Provision administrators and delegate local management of operators and settings.
            </p>
          </div>
          <span className={`text-xs font-mono font-semibold mt-4 ${
            isLight ? 'text-[#49372B]' : 'text-emerald-400'
          }`}>
            Manage Administrators →
          </span>
        </Link>

        <Link
          to="/super-admin/audit-logs"
          className={`p-5 rounded-2xl border transition-all flex flex-col justify-between shadow-xs ${
            isLight
              ? 'bg-white border-[#E6E0D8] hover:bg-[#FAF8F5] hover:border-[#49372B]'
              : 'border-slate-800 bg-slate-900/40 hover:bg-slate-900/70 hover:border-emerald-400/40'
          }`}
        >
          <div>
            <Clock className={`w-5 h-5 mb-2 ${isLight ? 'text-[#92714F]' : 'text-amber-400'}`} />
            <h3 className={`font-bold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>View Audit Trail</h3>
            <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Review immutable records of administrative actions, user creation, and status modifications.
            </p>
          </div>
          <span className={`text-xs font-mono font-semibold mt-4 ${
            isLight ? 'text-[#92714F]' : 'text-amber-400'
          }`}>
            Inspect Audit Logs →
          </span>
        </Link>
      </div>
    </div>
  );
};
