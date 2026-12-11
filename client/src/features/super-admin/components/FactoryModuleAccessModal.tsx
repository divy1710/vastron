import React, { useEffect, useState } from 'react';
import { useTheme } from '@/context/ThemeContext';
import {
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Cpu,
  Disc,
  Workflow,
  BarChart3,
  Briefcase,
  FileText,
  Sliders,
  RotateCw,
  Combine,
  Receipt,
} from 'lucide-react';
import { toast } from 'sonner';
import { superAdminService } from '../services/super-admin.service';
import type { FactoryListItem } from '../services/super-admin.service';
import { APP_MODULE_DEFINITIONS, type ModuleKey } from '@/types/modules';

interface FactoryModuleAccessModalProps {
  factory: FactoryListItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

const MODULE_ICONS: Record<ModuleKey, React.ComponentType<{ className?: string }>> = {
  production: Workflow,
  machines: Cpu,
  beams: Disc,
  yarn: Layers,
  fabric: Layers,
  payroll: Briefcase,
  analytics: BarChart3,
  reports: FileText,
  tfo: RotateCw,
  sizing: Combine,
  sales_purchase: Receipt,
  grey_delivery: FileText,
  fabric_defect: FileText,
};

export const FactoryModuleAccessModal: React.FC<FactoryModuleAccessModalProps> = ({
  factory,
  isOpen,
  onClose,
  onSaved,
}) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [modules, setModules] = useState<Record<string, boolean>>({});
  const [initialModules, setInitialModules] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pendingDisableKey, setPendingDisableKey] = useState<ModuleKey | null>(null);

  useEffect(() => {
    if (!isOpen || !factory) return;

    let isMounted = true;
    const fetchModules = async () => {
      try {
        setLoading(true);
        const data = await superAdminService.getFactoryModules(factory.id);
        if (isMounted) {
          setModules(data.modules || {});
          setInitialModules(data.modules || {});
        }
      } catch (err: any) {
        toast.error(err.response?.data?.message || 'Failed to load factory modules');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void fetchModules();
    return () => {
      isMounted = false;
    };
  }, [isOpen, factory]);

  if (!isOpen || !factory) return null;

  const handleToggle = (key: ModuleKey) => {
    const currentValue = Boolean(modules[key]);
    if (currentValue) {
      // Prompt confirmation before turning OFF
      setPendingDisableKey(key);
    } else {
      // Turning ON is safe immediately
      setModules((prev) => ({ ...prev, [key]: true }));
    }
  };

  const confirmDisable = () => {
    if (pendingDisableKey) {
      setModules((prev) => ({ ...prev, [pendingDisableKey]: false }));
      setPendingDisableKey(null);
    }
  };

  const hasChanges = Object.keys(modules).some(
    (key) => modules[key] !== initialModules[key],
  );

  const handleSave = async () => {
    try {
      setSaving(true);
      await superAdminService.updateFactoryModules(factory.id, modules);
      setInitialModules({ ...modules });
      toast.success(`Module access settings updated for ${factory.name}`);
      onSaved?.();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update module access');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm overflow-y-auto animate-fade-in ${
      isLight ? 'bg-black/40' : 'bg-slate-950/80'
    }`}>
      <div className={`border rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col my-8 ${
        isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
      }`}>
        {/* Header */}
        <div className={`p-6 border-b flex items-start justify-between ${
          isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/40 border-slate-800/80'
        }`}>
          <div className="flex items-center space-x-3">
            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]'
                : 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400'
            }`}>
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className={`text-lg font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                <span>Module Access Control</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    factory.status === 'ACTIVE'
                      ? (isLight ? 'bg-emerald-50 text-emerald-800 border border-emerald-300' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30')
                      : (isLight ? 'bg-rose-50 text-rose-800 border border-rose-300' : 'bg-rose-500/10 text-rose-400 border border-rose-500/30')
                  }`}
                >
                  {factory.status}
                </span>
              </h2>
              <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                {factory.name} &bull; <span className={`font-mono font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-300'}`}>{factory.code}</span> (ID: {factory.id})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-lg transition ${
              isLight ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#FAF8F5]' : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh] space-y-4">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className={`w-8 h-8 animate-spin ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
              <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Loading module configuration...</p>
            </div>
          ) : (
            <>
              <div className={`border rounded-xl p-3 text-xs flex items-center justify-between ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#6B5B52]' : 'bg-slate-950/50 border-slate-800/80 text-slate-400'
              }`}>
                <span>Configure which core modules are accessible to this factory's staff.</span>
                <span className={`text-[11px] font-semibold ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>
                  {Object.values(modules).filter(Boolean).length} / {APP_MODULE_DEFINITIONS.length} Enabled
                </span>
              </div>

              <div className={`divide-y border rounded-xl overflow-hidden ${
                isLight ? 'bg-white border-[#E6E0D8] divide-[#E6E0D8]' : 'bg-slate-950/40 border-slate-800/80 divide-slate-800/60'
              }`}>
                {APP_MODULE_DEFINITIONS.map((def) => {
                  const Icon = MODULE_ICONS[def.key] || Layers;
                  const isEnabled = Boolean(modules[def.key]);

                  return (
                    <div
                      key={def.key}
                      className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                        isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <div className="flex items-start space-x-3.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors border ${
                            isEnabled
                              ? (isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#92714F]/40' : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30')
                              : (isLight ? 'bg-gray-100 text-gray-400 border-gray-200' : 'bg-slate-800 text-slate-500 border border-slate-700/60')
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center space-x-2">
                            <span className={`text-sm font-semibold truncate ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                              {def.label}
                            </span>
                            <span className={`text-[10px] px-2 py-0.5 rounded border ${
                              isLight
                                ? 'bg-[#FAF8F5] text-[#6B5B52] border-[#E6E0D8]'
                                : 'bg-slate-800 text-slate-400 border-slate-700/50'
                            }`}>
                              {def.category}
                            </span>
                          </div>
                          <p className={`text-xs mt-0.5 line-clamp-2 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                            {def.description}
                          </p>
                        </div>
                      </div>

                      {/* Toggle Button */}
                      <button
                        type="button"
                        onClick={() => handleToggle(def.key)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#49372B] ${
                          isEnabled
                            ? (isLight ? 'bg-[#49372B]' : 'bg-indigo-600')
                            : (isLight ? 'bg-gray-300' : 'bg-slate-800')
                        }`}
                        role="switch"
                        aria-checked={isEnabled}
                      >
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            isEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Confirmation Modal when disabling a module */}
        {pendingDisableKey && (
          <div className={`p-4 mx-6 mb-4 rounded-xl border flex items-start space-x-3 animate-fade-in ${
            isLight
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-amber-500/10 border-amber-500/30'
          }`}>
            <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${isLight ? 'text-amber-700' : 'text-amber-400'}`} />
            <div className="flex-1 text-xs">
              <p className={`font-semibold ${isLight ? 'text-amber-900' : 'text-amber-300'}`}>
                Confirm Disabling {pendingDisableKey.toUpperCase()}
              </p>
              <p className={`mt-1 leading-relaxed ${isLight ? 'text-amber-800' : 'text-slate-300'}`}>
                Disabling this module will immediately block all users in{' '}
                <strong>{factory.name}</strong> from accessing its pages and APIs. Existing records
                will remain completely safe in the database.
              </p>
              <div className="mt-3 flex items-center space-x-2">
                <button
                  type="button"
                  onClick={confirmDisable}
                  className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium text-xs transition"
                >
                  Yes, Disable Module
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDisableKey(null)}
                  className={`px-3 py-1 rounded-lg text-xs transition border ${
                    isLight
                      ? 'bg-white hover:bg-gray-50 text-gray-700 border-gray-200'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-transparent'
                  }`}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className={`p-5 border-t flex items-center justify-between ${
          isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800/80 bg-slate-950/60'
        }`}>
          <p className={`text-[11px] ${isLight ? 'text-[#92714F]' : 'text-slate-500'}`}>
            {hasChanges ? 'Unsaved changes pending.' : 'Settings synchronized with database.'}
          </p>
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                isLight
                  ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#FAF8F5]'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading || !hasChanges}
              className="inline-flex items-center space-x-2 px-5 py-2 rounded-xl text-xs font-semibold bg-[#49372B] hover:bg-[#30251F] text-white disabled:opacity-50 transition shadow-md"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Save Module Access</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
