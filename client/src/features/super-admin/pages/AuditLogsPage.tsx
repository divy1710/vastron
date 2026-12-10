import React, { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { superAdminService } from '../services/super-admin.service';
import type { AuditLogItem, FactoryListItem } from '../services/super-admin.service';
import {
  Search,
} from 'lucide-react';

export const AuditLogsPage: React.FC = () => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [factories, setFactories] = useState<FactoryListItem[]>([]);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [factoryFilter, setFactoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      const [logsRes, factoryRes] = await Promise.all([
        superAdminService.getAuditLogs({
          search: search.trim() || undefined,
          action: actionFilter || undefined,
          factoryId: factoryFilter || undefined,
          limit: 100,
        }),
        superAdminService.getFactories({ limit: 100 }),
      ]);
      setLogs(logsRes.logs || []);
      setFactories(factoryRes.factories || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [actionFilter, factoryFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLogs();
  };

  const getActionBadgeColor = (action: string) => {
    if (action.includes('CREATED') || action.includes('RESTORE')) {
      return isLight
        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
        : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    }
    if (action.includes('DEACTIVATED') || action.includes('STATUS')) {
      return isLight
        ? 'bg-rose-50 text-rose-800 border-rose-300'
        : 'bg-rose-500/10 text-rose-400 border-rose-500/20';
    }
    if (action.includes('ASSIGNED') || action.includes('UPDATED')) {
      return isLight
        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
        : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';
    }
    return isLight
      ? 'bg-[#FAF8F5] text-[#49372B] border-[#E6E0D8]'
      : 'bg-slate-800 text-slate-300 border-slate-700';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className={`text-2xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
          Administrative Audit Logs
        </h1>
        <p className={`text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
          Immutable forensic audit trail documenting factory creation, status modifications, admin assignments, and security events.
        </p>
      </div>

      {error && (
        <div className={`p-4 border rounded-xl text-sm ${
          isLight ? 'bg-rose-50 border-rose-200 text-rose-800' : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
        }`}>
          {error}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className={`border rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 ${
        isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'bg-slate-950/60 border-slate-800'
      }`}>
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
          <Search className={`w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by actor or resource..."
            className={`w-full pl-10 pr-4 py-2 border rounded-xl text-sm transition-colors focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] placeholder-[#6B5B52]/70 focus:border-[#49372B]'
                : 'bg-slate-900 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
            }`}
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-sm focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                : 'bg-slate-900 border-slate-800 text-slate-200 focus:border-indigo-500'
            }`}
          >
            <option value="">All Actions</option>
            <option value="FACTORY_CREATED">Factory Created</option>
            <option value="FACTORY_UPDATED">Factory Updated</option>
            <option value="FACTORY_STATUS_CHANGED">Factory Status Changed</option>
            <option value="FACTORY_ADMIN_ASSIGNED">Factory Admin Assigned</option>
            <option value="USER_CREATED">User Created</option>
            <option value="USER_UPDATED">User Updated</option>
            <option value="USER_STATUS_CHANGED">User Status Changed</option>
          </select>

          <select
            value={factoryFilter}
            onChange={(e) => setFactoryFilter(e.target.value)}
            className={`border rounded-xl px-3 py-2 text-sm focus:outline-none ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F] focus:border-[#49372B]'
                : 'bg-slate-900 border-slate-800 text-slate-200 focus:border-indigo-500'
            }`}
          >
            <option value="">All Factory Scopes</option>
            {factories.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className={`border rounded-2xl overflow-hidden shadow-sm ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800 shadow-xl'
      }`}>
        <div className="overflow-x-auto">
          <table className={`w-full text-left text-sm ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
            <thead className={`text-xs uppercase border-b ${
              isLight
                ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#E6E0D8]'
                : 'bg-slate-900/90 text-slate-400 border-slate-800'
            }`}>
              <tr>
                <th className="py-3.5 px-4">Timestamp</th>
                <th className="py-3.5 px-4">Actor</th>
                <th className="py-3.5 px-4">Action</th>
                <th className="py-3.5 px-4">Resource</th>
                <th className="py-3.5 px-4">Factory Context</th>
                <th className="py-3.5 px-4">Outcome</th>
                <th className="py-3.5 px-4">IP Address</th>
              </tr>
            </thead>
            <tbody className={`divide-y font-mono text-xs ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
              {loading ? (
                <tr>
                  <td colSpan={7} className={`py-8 text-center font-sans ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                    Loading audit trail...
                  </td>
                </tr>
              ) : logs.length > 0 ? (
                logs.map((log) => (
                  <tr key={log.id} className={`transition-colors ${isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-900/40'}`}>
                    <td className={`py-3.5 px-4 whitespace-nowrap ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      <p className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{log.actorName}</p>
                      <p className={`text-[11px] font-mono ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>{log.actorRole}</p>
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getActionBadgeColor(
                          log.action,
                        )}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{log.resourceType}</span>
                      {log.resourceId && (
                        <span className={`text-[10px] font-mono block ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>
                          ID: {log.resourceId.slice(-8)}
                        </span>
                      )}
                    </td>
                    <td className={`py-3.5 px-4 font-sans ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                      {log.factoryName || (log.factoryId ? log.factoryId.slice(-8) : 'Platform-wide')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`font-bold ${
                          log.outcome === 'SUCCESS'
                            ? (isLight ? 'text-emerald-700' : 'text-emerald-400')
                            : (isLight ? 'text-rose-700' : 'text-rose-400')
                        }`}
                      >
                        {log.outcome}
                      </span>
                    </td>
                    <td className={`py-3.5 px-4 ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>{log.ipAddress || '—'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className={`py-8 text-center font-sans ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
                    No audit records matching query.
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
