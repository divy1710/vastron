import React, { useState, useEffect } from 'react';
import { Settings, Save, Loader2, IndianRupee, Cpu } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { PayrollService } from '../services/payroll.service';
import type { PayrollSettings } from '../types/payroll.types';
import { useAuth } from '@/features/auth/hooks/useAuth';

export const PayrollSettingsPage: React.FC = () => {
  const { user } = useAuth();
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [settings, setSettings] = useState<PayrollSettings>({
    factoryId: '',
    defaultKarigarRatePerMachine: 100,
    defaultMasterDailyRate: 500,
    currencySymbol: '₹',
    currencyCode: 'INR',
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);
        const res = await PayrollService.getSettings();
        setSettings(res);
      } catch (err: any) {
        toast.error('Failed to load payroll settings');
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const updated = await PayrollService.updateSettings({
        defaultKarigarRatePerMachine: Number(settings.defaultKarigarRatePerMachine),
        defaultMasterDailyRate: Number(settings.defaultMasterDailyRate),
        currencySymbol: settings.currencySymbol,
        currencyCode: settings.currencyCode,
      });
      setSettings(updated);
      toast.success('Payroll settings saved successfully');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
          <Settings className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <span>Payroll & Rate Settings</span>
        </h2>
        <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
          Configure default loom rates and base daily wages applied when registering new employees for{' '}
          <span className={`font-semibold ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>{user?.factoryName || 'your factory unit'}</span>.
        </p>
      </div>

      {loading ? (
        <div className={`flex flex-col items-center justify-center py-20 border rounded-2xl ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className={`text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Loading settings...</p>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className={`border rounded-2xl p-6 shadow-sm space-y-5 ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className={`border-b pb-3 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
              <h3 className={`text-sm font-bold uppercase tracking-wider ${
                isLight ? 'text-[#49372B]' : 'text-emerald-400'
              }`}>
                Default Rate Benchmarks
              </h3>
              <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                These rates prefill the employee registration form and serve as factory standards.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className={`block text-xs font-semibold mb-1.5 flex items-center gap-1.5 ${
                  isLight ? 'text-[#30251F]' : 'text-slate-300'
                }`}>
                  <Cpu className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-cyan-400'}`} />
                  <span>Default Karigar Rate Per Machine (₹)</span>
                </label>
                <div className="relative">
                  <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold ${
                    isLight ? 'text-[#92714F]' : 'text-slate-500'
                  }`}>
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={settings.defaultKarigarRatePerMachine}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultKarigarRatePerMachine: parseFloat(e.target.value) || 0,
                      })
                    }
                    className={`w-full pl-8 pr-4 py-2.5 border rounded-xl text-sm font-mono focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-bold focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
                <p className={`text-[11px] mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>Applied per loom machine operated per day</p>
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 flex items-center gap-1.5 ${
                  isLight ? 'text-[#30251F]' : 'text-slate-300'
                }`}>
                  <IndianRupee className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-amber-400'}`} />
                  <span>Default Master Daily Rate (₹)</span>
                </label>
                <div className="relative">
                  <span className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold ${
                    isLight ? 'text-[#92714F]' : 'text-slate-500'
                  }`}>
                    ₹
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={settings.defaultMasterDailyRate}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultMasterDailyRate: parseFloat(e.target.value) || 0,
                      })
                    }
                    className={`w-full pl-8 pr-4 py-2.5 border rounded-xl text-sm font-mono focus:outline-none ${
                      isLight
                        ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-bold focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
                <p className={`text-[11px] mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>Default daily rate for Master, Running Master, etc.</p>
              </div>
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}>
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Currency Symbol</label>
                <input
                  type="text"
                  required
                  value={settings.currencySymbol}
                  onChange={(e) => setSettings({ ...settings, currencySymbol: e.target.value })}
                  className={`w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-bold focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Currency Code</label>
                <input
                  type="text"
                  required
                  value={settings.currencyCode}
                  onChange={(e) => setSettings({ ...settings, currencyCode: e.target.value })}
                  className={`w-full px-3.5 py-2.5 border rounded-xl text-sm font-mono focus:outline-none ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] font-bold focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-sm transition-all duration-150 disabled:opacity-50 shadow-sm ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-600/20'
              }`}
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Payroll Settings</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
