import React, { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { Building2, DatabaseBackup, Loader2 } from 'lucide-react';
import { superAdminService, type FactoryListItem } from '../services/super-admin.service';
import { BackupRestoreSection } from '@/features/settings/components/BackupRestoreSection';

export const SuperAdminBackupPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [factories, setFactories] = useState<FactoryListItem[]>([]);
  const [selectedFactoryId, setSelectedFactoryId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const loadFactories = async () => {
      try {
        setLoading(true);
        const res = await superAdminService.getFactories({ limit: 100 });
        if (!mounted) return;
        const list = res.factories || [];
        setFactories(list);
        if (list.length > 0) {
          setSelectedFactoryId(list[0].id);
        }
      } catch (err: any) {
        if (mounted) {
          setError(err?.response?.data?.message || 'Failed to load factories');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void loadFactories();
    return () => {
      mounted = false;
    };
  }, []);

  const selectedFactory = factories.find((f) => f.id === selectedFactoryId);

  return (
    <div className="space-y-6">
      {/* Header & Factory Selector */}
      <div
        className={`rounded-2xl border p-5 sm:p-6 shadow-sm ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/80 border-slate-800'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1
              className={`text-xl sm:text-2xl font-bold flex items-center gap-2.5 ${
                isLight ? 'text-[#30251F]' : 'text-white'
              }`}
            >
              <DatabaseBackup className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              <span>Factory Backup & Restore</span>
            </h1>
            <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Select any factory to export full or module-specific backups, or restore/merge archives into that factory.
            </p>
          </div>

          <div className="w-full lg:w-80">
            <label
              className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${
                isLight ? 'text-[#92714F]' : 'text-slate-400'
              }`}
            >
              Target Factory
            </label>
            <div className="relative">
              <Building2
                className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              />
              <select
                value={selectedFactoryId}
                onChange={(e) => setSelectedFactoryId(e.target.value)}
                disabled={loading || factories.length === 0}
                className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                    : 'bg-slate-950 border-slate-700 text-white focus:border-emerald-400'
                }`}
              >
                {factories.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.code}) {!f.isActive ? '[Inactive]' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {selectedFactory && (
          <div
            className={`mt-4 pt-3 border-t flex flex-wrap items-center gap-3 text-xs ${
              isLight ? 'border-[#E6E0D8] text-[#6B5B52]' : 'border-slate-800 text-slate-400'
            }`}
          >
            <span>
              Selected: <strong className={isLight ? 'text-[#30251F]' : 'text-white'}>{selectedFactory.name}</strong>
            </span>
            <span className="font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              {selectedFactory.code}
            </span>
            <span>Users: {selectedFactory.userCount}</span>
            <span>Machines: {selectedFactory.machineCount}</span>
          </div>
        )}
      </div>

      {loading ? (
        <div
          className={`rounded-2xl border p-12 text-center ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}
        >
          <Loader2 className={`w-7 h-7 animate-spin mx-auto mb-2 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className="text-xs opacity-75">Loading factories...</p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-500">
          {error}
        </div>
      ) : selectedFactoryId ? (
        <BackupRestoreSection key={selectedFactoryId} targetFactoryId={selectedFactoryId} />
      ) : (
        <div
          className={`rounded-2xl border p-10 text-center text-xs ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#6B5B52]' : 'bg-slate-900 border-slate-800 text-slate-400'
          }`}
        >
          No factories found. Create a factory first to manage backups.
        </div>
      )}
    </div>
  );
};
