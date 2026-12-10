import React from 'react';
import { X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import type { Beam } from '../types/beam.types';

interface BeamStatusDialogProps {
  beam: Beam | null;
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export const BeamStatusDialog: React.FC<BeamStatusDialogProps> = ({
  beam,
  isOpen,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  if (!isOpen || !beam) return null;

  const isActivating = !beam.isActive;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
      <div
        className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between px-6 py-4 border-b ${
          isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800'
        }`}>
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl ${
                isLight
                  ? isActivating
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                    : 'bg-amber-50 text-amber-800 border border-amber-300'
                  : isActivating
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-amber-500/10 text-amber-400'
              }`}
            >
              {isActivating ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            </div>
            <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
              {isActivating ? 'Activate Beam' : 'Deactivate Beam'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={`p-1.5 rounded-lg transition ${
              isLight
                ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-3">
          <p className={`text-sm leading-relaxed ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
            Are you sure you want to {isActivating ? 'activate' : 'deactivate'} beam{' '}
            <strong className={`font-mono font-bold ${isLight ? 'text-[#49372B]' : 'text-teal-300'}`}>
              {beam.beamNumber}
            </strong>?
          </p>
          {!isActivating && (
            <div className={`p-3 rounded-xl border text-xs ${
              isLight
                ? 'bg-amber-50 border-amber-300 text-amber-900 font-medium'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
            }`}>
              Deactivated beams will be hidden from new floor allocations and production sheets, but all historical loading records are strictly preserved.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`flex items-center justify-end gap-3 px-6 py-4 border-t ${
          isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
        }`}>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={`px-4 py-2 text-sm font-semibold transition cursor-pointer ${
              isLight ? 'text-[#6B5B52] hover:text-[#30251F]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-semibold text-sm transition shadow-sm cursor-pointer ${
              isActivating
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {isSubmitting && <Loader2 size={15} className="animate-spin" />}
            {isActivating ? 'Activate Beam' : 'Deactivate Beam'}
          </button>
        </div>
      </div>
    </div>
  );
};
