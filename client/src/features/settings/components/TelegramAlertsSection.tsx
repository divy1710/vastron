import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Send,
  Save,
  Loader2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Radio,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { UserRole } from '@/features/auth/types/auth.types';
import { settingsService } from '../services/settings.service';
import { formatDateDDMMYY } from '@/utils/dateFormat';

interface AlertLog {
  id: string;
  beamId: string;
  beamNumber: string;
  machineNumber?: string | null;
  qualityName?: string | null;
  remainingMeters: number;
  thresholdMeters: number;
  averageProduction?: number | null;
  estimatedBhidan?: string | null;
  telegramMessageId?: string | null;
  status: 'SENT' | 'FAILED';
  errorMessage?: string | null;
  createdAt: string;
}

export const TelegramAlertsSection: React.FC = () => {
  const { actualTheme } = useTheme();
  const { user } = useAuth();
  const isLight = actualTheme === 'light';
  const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [sendingCurrent, setSendingCurrent] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const [botConfigured, setBotConfigured] = useState(false);
  const [factoryName, setFactoryName] = useState('');
  const [telegramEnabled, setTelegramEnabled] = useState(false);
  const [telegramChatIdConfigured, setTelegramChatIdConfigured] = useState(false);
  const [telegramChatId, setTelegramChatId] = useState('');
  const [history, setHistory] = useState<AlertLog[]>([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, logs] = await Promise.all([
        settingsService.getTelegramSettings(),
        settingsService.getTelegramAlertHistory(50),
      ]);
      setBotConfigured(cfg.botConfigured);
      setFactoryName(cfg.factoryName);
      setTelegramEnabled(cfg.telegramEnabled);
      setTelegramChatIdConfigured(cfg.telegramChatIdConfigured);
      setTelegramChatId(cfg.telegramChatId || '');
      setHistory(logs);
    } catch {
      toast.error('Failed to load Telegram alert settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (telegramEnabled && !telegramChatIdConfigured && (!isSuperAdmin || !telegramChatId.trim())) {
      toast.error('Telegram Chat ID must be configured by Super Admin before enabling alerts.');
      return;
    }
    setSaving(true);
    try {
      const updated = await settingsService.updateTelegramSettings({
        telegramEnabled,
        ...(isSuperAdmin ? { telegramChatId: telegramChatId.trim() } : {}),
      });
      setTelegramEnabled(updated.telegramEnabled);
      setTelegramChatIdConfigured(updated.telegramChatIdConfigured);
      if (isSuperAdmin) setTelegramChatId(updated.telegramChatId || '');
      toast.success('Telegram alert settings saved');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save Telegram settings');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!telegramChatIdConfigured && (!isSuperAdmin || !telegramChatId.trim())) {
      toast.error('Telegram Chat ID is not configured for this factory.');
      return;
    }
    setTesting(true);
    try {
      await settingsService.testTelegramSettings(isSuperAdmin ? telegramChatId.trim() : undefined);
      toast.success('Test Telegram message delivered!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send test Telegram message');
    } finally {
      setTesting(false);
    }
  };

  const handleSendCurrentLowBeams = async () => {
    setSendingCurrent(true);
    try {
      const res = await settingsService.sendCurrentLowBeamAlerts();
      if (res.sent) {
        toast.success(res.message);
        await loadAll();
      } else {
        toast.info(res.message);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to send current low beam alerts');
    } finally {
      setSendingCurrent(false);
    }
  };

  const handleRetry = async (alertId: string) => {
    setRetryingId(alertId);
    try {
      const updatedLogs = await settingsService.retryTelegramAlert(alertId);
      setHistory(updatedLogs);
      toast.success('Alert retry processed');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Retry failed');
    } finally {
      setRetryingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 gap-2 text-xs text-slate-500">
        <Loader2 size={16} className="animate-spin" />
        <span>Loading Telegram alert settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Configuration Card */}
      <div
        className={`rounded-2xl p-5 sm:p-6 border ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'glass border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 mb-5 border-b border-[#E6E0D8] dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl ${
                isLight ? 'bg-[#49372B]/10 text-[#49372B]' : 'bg-emerald-500/15 text-emerald-400'
              }`}
            >
              <Bell size={18} />
            </div>
            <div>
              <h2 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                Telegram Low Beam Meter Alerts
              </h2>
              <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                Factory: <strong>{factoryName}</strong> • Triggers once when a loaded beam reaches its Low Meter Threshold
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
              botConfigured
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
            }`}
          >
            {botConfigured ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
            <span>{botConfigured ? 'Bot Connected' : 'Bot Token Not Set'}</span>
          </span>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <label className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-[#E6E0D8] dark:border-slate-800 cursor-pointer">
            <div>
              <div className="text-xs font-bold">Enable Low Beam Telegram Notifications</div>
              <div className="text-[11px] text-slate-500">
                Automatically notifies this factory&apos;s Telegram chat when remaining meters ≤ alert threshold
              </div>
            </div>
            <input
              type="checkbox"
              checked={telegramEnabled}
              onChange={(e) => setTelegramEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#49372B]"
            />
          </label>

          {isSuperAdmin ? (
            <div>
              <label className="block text-xs font-semibold mb-1">
                Factory Telegram Chat ID (Super Admin Only)
              </label>
              <input
                type="text"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="e.g. -1001234567890"
                className={`w-full rounded-lg border px-3 py-2 text-xs font-mono outline-hidden ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#49372B]'
                    : 'border-slate-700 bg-slate-900 text-slate-100 focus:border-emerald-400'
                }`}
              />
            </div>
          ) : (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between ${
                isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <span className="font-semibold">Factory Telegram Chat ID</span>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  telegramChatIdConfigured
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                }`}
              >
                {telegramChatIdConfigured
                  ? 'Configured by Super Admin'
                  : 'Not Configured (Contact Super Admin)'}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>

            <button
              type="button"
              disabled={sendingCurrent || !botConfigured || !telegramChatIdConfigured}
              onClick={() => void handleSendCurrentLowBeams()}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border disabled:opacity-50 ${
                isLight
                  ? 'border-[#92714F] bg-amber-50 text-[#49372B] hover:bg-amber-100'
                  : 'border-amber-400/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              {sendingCurrent ? <Loader2 size={14} className="animate-spin" /> : <Radio size={14} />}
              <span>{sendingCurrent ? 'Sending...' : 'Send Current Low Beam Msgs'}</span>
            </button>

            <button
              type="button"
              disabled={testing || !botConfigured || (!telegramChatIdConfigured && (!isSuperAdmin || !telegramChatId.trim()))}
              onClick={() => void handleSendTest()}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border disabled:opacity-50 ${
                isLight
                  ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {testing ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              <span>{testing ? 'Sending...' : 'Send Test Message'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Alert History Card */}
      <div
        className={`rounded-2xl p-5 sm:p-6 border ${
          isLight ? 'bg-white border-[#E6E0D8] shadow-sm' : 'glass border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className={`text-sm font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
            Low Beam Alert History
          </h3>
          <button
            type="button"
            onClick={() => void loadAll()}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
              isLight ? 'border-[#D8CEC3] text-[#49372B]' : 'border-slate-700 text-slate-300'
            }`}
          >
            <RefreshCw size={12} />
            <span>Refresh</span>
          </button>
        </div>

        {history.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No low beam Telegram alerts have been triggered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b text-[11px] uppercase ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#6B5B52]' : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
              >
                <tr>
                  <th className="p-2.5">Date &amp; Time</th>
                  <th className="p-2.5">Beam</th>
                  <th className="p-2.5">M/C</th>
                  <th className="p-2.5">Quality</th>
                  <th className="p-2.5 text-right">Remaining / Limit</th>
                  <th className="p-2.5">Avg Prod &amp; Bhidan</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D8] dark:divide-slate-800">
                {history.map((log) => (
                  <tr key={log.id}>
                    <td className="p-2.5 font-mono whitespace-nowrap">
                      {formatDateDDMMYY(log.createdAt)}{' '}
                      {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="p-2.5 font-mono font-bold">{log.beamNumber}</td>
                    <td className="p-2.5 font-mono">{log.machineNumber || '—'}</td>
                    <td className="p-2.5 truncate max-w-[160px]">{log.qualityName || '—'}</td>
                    <td className="p-2.5 text-right font-mono">
                      {log.remainingMeters} m / {log.thresholdMeters} m
                    </td>
                    <td className="p-2.5">
                      <div className="font-mono text-[11px]">
                        {log.averageProduction ? `${log.averageProduction} m/day` : '—'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {log.estimatedBhidan || '—'}
                      </div>
                    </td>
                    <td className="p-2.5">
                      {log.status === 'SENT' ? (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                          SENT
                        </span>
                      ) : (
                        <span
                          className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600"
                          title={log.errorMessage || 'Failed'}
                        >
                          FAILED
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 text-right">
                      {log.status === 'FAILED' ? (
                        <button
                          type="button"
                          disabled={retryingId === log.id}
                          onClick={() => void handleRetry(log.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline"
                        >
                          <RotateCcw size={11} />
                          <span>Retry</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-slate-400">
                          {log.telegramMessageId ? `#${log.telegramMessageId}` : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
