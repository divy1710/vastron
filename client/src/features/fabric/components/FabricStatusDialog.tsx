import React from 'react';
import { X, CheckCircle2, XCircle, AlertTriangle, Loader2 } from 'lucide-react';
import type { Fabric } from '../types/fabric.types';
import { useTheme } from '@/context/ThemeContext';

interface FabricStatusDialogProps {
  fabric: Fabric | null;
  isOpen: boolean;
  isUpdating: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const FabricStatusDialog: React.FC<FabricStatusDialogProps> = ({
  fabric,
  isOpen,
  isUpdating,
  onClose,
  onConfirm,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  if (!isOpen || !fabric) return null;

  const isDeactivating = fabric.isActive;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fade-in ${
        isLight ? 'bg-[#30251F]/40' : 'bg-black/70'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-xl border shadow-2xl overflow-hidden transition-colors ${
          isLight
            ? 'border-[#E6E0D8] bg-white text-[#30251F]'
            : 'border-slate-800 bg-slate-900 text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-4 border-b ${
            isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-lg font-bold ${
                isDeactivating
                  ? isLight
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-amber-500/10 text-amber-400'
                  : isLight
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-emerald-500/10 text-emerald-400'
              }`}
            >
              {isDeactivating ? <XCircle size={18} /> : <CheckCircle2 size={18} />}
            </div>
            <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
              {isDeactivating ? 'Deactivate Fabric' : 'Activate Fabric'}
            </h3>
          </div>
          <button
            onClick={onClose}
            disabled={isUpdating}
            className={`p-1.5 rounded-lg transition disabled:opacity-50 ${
              isLight
                ? 'text-[#8A786E] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <p className={`text-sm leading-relaxed ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
            Are you sure you want to {isDeactivating ? 'deactivate' : 'activate'} fabric specification{' '}
            <strong className={isLight ? 'text-[#30251F]' : 'text-slate-100'}>
              "{fabric.name}"
            </strong>{' '}
            (<span className="font-mono">{fabric.code}</span>)?
          </p>

          {isDeactivating ? (
            <div
              className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                isLight
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-600" />
                <p>
                  Deactivating this fabric quality prevents workers from attaching it to new beams or production sheets. Existing production sheets and beam allocations will not be affected.
                </p>
              </div>
            </div>
          ) : (
            <div
              className={`p-3.5 rounded-xl border text-xs leading-relaxed ${
                isLight
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              }`}
            >
              <div className="flex items-start gap-2">
                <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-600" />
                <p>
                  Activating this fabric will make it immediately available for beam creation, sizing lot linkage, and weaving allocation across all looms.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className={`flex items-center justify-end gap-3 px-6 py-4 border-t ${
            isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isUpdating}
            className={`px-4 py-2 text-sm font-semibold rounded-lg border transition ${
              isLight
                ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isUpdating}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition cursor-pointer disabled:opacity-50 ${
              isDeactivating
                ? isLight
                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : isLight
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
            }`}
          >
            {isUpdating && <Loader2 size={14} className="animate-spin" />}
            {isDeactivating ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      </div>
    </div>
  );
};
