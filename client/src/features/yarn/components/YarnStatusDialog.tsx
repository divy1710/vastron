import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import type { Yarn } from '../types/yarn.types';
import { useTheme } from '@/context/ThemeContext';

interface YarnStatusDialogProps {
  yarn: Yarn | null;
  isOpen: boolean;
  isUpdating: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

export const YarnStatusDialog: React.FC<YarnStatusDialogProps> = ({
  yarn,
  isOpen,
  isUpdating,
  onClose,
  onConfirm,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  if (!isOpen || !yarn) return null;

  const isDeactivating = yarn.isActive;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in ${
        isLight ? 'bg-[#30251F]/40 backdrop-blur-xs' : 'bg-slate-950/80 backdrop-blur-sm'
      }`}
      style={{ fontFamily: FONT_SANS }}
    >
      <div
        className={`w-full max-w-md rounded-md shadow-2xl p-6 overflow-hidden border transition-colors ${
          isLight
            ? 'bg-white border-[#E6E0D8] text-[#30251F]'
            : 'bg-[#060d1f] border-slate-800 text-slate-100'
        }`}
      >
        <div className="flex items-start gap-4 mb-4">
          <div
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-md ${
              isDeactivating
                ? isLight
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-amber-400 text-slate-950'
                : isLight
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-emerald-400 text-slate-950'
            }`}
          >
            {isDeactivating ? <AlertTriangle size={20} /> : <CheckCircle2 size={20} />}
          </div>
          <div>
            <p
              className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${
                isLight ? 'text-[#92714F]' : 'text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              Status confirmation
            </p>
            <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
              {isDeactivating ? 'Deactivate Yarn' : 'Activate Yarn'}
            </h3>
            <p className={`text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Are you sure you want to {isDeactivating ? 'deactivate' : 'reactivate'}{' '}
              <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>
                "{yarn.name}"
              </strong>{' '}
              ({yarn.denier}D, {yarn.yarnType})?
            </p>
          </div>
        </div>

        {isDeactivating ? (
          <div
            className={`p-3 rounded-md border text-xs mb-5 leading-relaxed ${
              isLight
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
            }`}
          >
            <strong>Important note:</strong> Deactivating this yarn hides it from future fabric or
            beam selection dropdowns. Historical production records and efficiency analytics remain
            completely preserved.
          </div>
        ) : (
          <div
            className={`p-3 rounded-md border text-xs mb-5 leading-relaxed ${
              isLight
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
            }`}
          >
            Reactivating this yarn restores its availability in future fabric and beam selection
            dropdowns.
          </div>
        )}

        <div
          className={`flex items-center justify-end gap-3 pt-2 border-t ${
            isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isUpdating}
            className={`rounded-md border px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              isLight
                ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isUpdating}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              isDeactivating
                ? isLight
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                : isLight
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
            }`}
          >
            {isUpdating && <Loader2 size={14} className="animate-spin" />}
            {isDeactivating ? 'Deactivate' : 'Reactivate'}
          </button>
        </div>
      </div>
    </div>
  );
};
