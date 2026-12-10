import React from 'react';
import { X, Layers, Tag, DollarSign, Calendar, Info, CheckCircle2, XCircle } from 'lucide-react';
import type { Yarn } from '../types/yarn.types';
import { formatDate } from '@/lib/utils';
import { useTheme } from '@/context/ThemeContext';

interface YarnDetailDialogProps {
  yarn: Yarn | null;
  isOpen: boolean;
  onClose: () => void;
}

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

export const YarnDetailDialog: React.FC<YarnDetailDialogProps> = ({
  yarn,
  isOpen,
  onClose,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  if (!isOpen || !yarn) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in ${
        isLight ? 'bg-[#30251F]/40 backdrop-blur-xs' : 'bg-slate-950/80 backdrop-blur-sm'
      }`}
      style={{ fontFamily: FONT_SANS }}
    >
      <div
        className={`w-full max-w-lg rounded-md border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] transition-colors ${
          isLight
            ? 'border-[#E6E0D8] bg-white text-[#30251F]'
            : 'border-slate-800 bg-[#060d1f] text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-900/40'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-md font-bold ${
                isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-400 text-slate-950'
              }`}
            >
              <Layers size={18} />
            </div>
            <div>
              <p
                className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                Specification
              </p>
              <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                {yarn.name}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1.5 rounded-md transition ${
              isLight
                ? 'text-[#8A786E] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 overflow-y-auto">
          {/* Main Status & Type Banner */}
          <div
            className={`flex items-center justify-between gap-4 p-4 rounded-md border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/60 border-slate-800'
            }`}
          >
            <div>
              <span
                className={`text-[11px] font-semibold uppercase tracking-wider block ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                Yarn Name
              </span>
              <p className={`text-sm font-semibold mt-0.5 ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                {yarn.name}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#49372B]'
                    : 'border-slate-700 bg-slate-800/80 text-slate-200'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                {yarn.yarnType}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium border ${
                  yarn.isActive
                    ? isLight
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                    : isLight
                      ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#92714F]'
                      : 'border-slate-800 bg-slate-900 text-slate-400'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                {yarn.isActive ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                {yarn.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>

          {/* Grid Info */}
          <div className="grid grid-cols-2 gap-3">
            <div
              className={`p-3.5 rounded-md border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/40 border-slate-800'
              }`}
            >
              <div
                className={`flex items-center gap-1.5 text-xs mb-1 ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                <Tag size={13} className={isLight ? 'text-[#92714F]' : 'text-emerald-400'} />
                <span style={{ fontFamily: FONT_MONO }} className="text-[11px] uppercase tracking-wider">
                  Denier
                </span>
              </div>
              <p
                className={`text-lg font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}
                style={{ fontFamily: FONT_MONO }}
              >
                {yarn.denier} D
              </p>
            </div>

            <div
              className={`p-3.5 rounded-md border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/40 border-slate-800'
              }`}
            >
              <div
                className={`flex items-center gap-1.5 text-xs mb-1 ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                <DollarSign size={13} className={isLight ? 'text-[#92714F]' : 'text-emerald-400'} />
                <span style={{ fontFamily: FONT_MONO }} className="text-[11px] uppercase tracking-wider">
                  Rate
                </span>
              </div>
              <p
                className={`text-lg font-semibold ${isLight ? 'text-[#49372B]' : 'text-slate-100'}`}
                style={{ fontFamily: FONT_MONO }}
              >
                ₹{yarn.rate.toFixed(2)}{' '}
                <span className={`text-xs font-normal ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                  / {yarn.rateUnit}
                </span>
              </p>
            </div>
          </div>

          {/* Description */}
          {yarn.description ? (
            <div
              className={`p-3.5 rounded-md border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/40 border-slate-800'
              }`}
            >
              <div
                className={`flex items-center gap-1.5 text-xs mb-1 ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              >
                <Info size={13} className={isLight ? 'text-[#92714F]' : 'text-emerald-400'} />
                <span style={{ fontFamily: FONT_MONO }} className="text-[11px] uppercase tracking-wider">
                  Description
                </span>
              </div>
              <p className={`text-sm leading-relaxed whitespace-pre-wrap ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                {yarn.description}
              </p>
            </div>
          ) : (
            <div
              className={`p-3.5 rounded-md border border-dashed text-xs italic ${
                isLight
                  ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#8A786E]'
                  : 'border-slate-800 bg-slate-900/20 text-slate-500'
              }`}
            >
              No description provided for this yarn.
            </div>
          )}

          {/* Timestamps */}
          <div
            className={`flex items-center justify-between text-[11px] pt-2 border-t ${
              isLight
                ? 'border-[#E6E0D8] text-[#8A786E]'
                : 'border-slate-800/80 text-slate-400'
            }`}
          >
            <span className="flex items-center gap-1">
              <Calendar size={12} />
              Created: {formatDate(yarn.createdAt)}
            </span>
            <span>Last updated: {formatDate(yarn.updatedAt)}</span>
          </div>
        </div>

        {/* Footer */}
        <div
          className={`px-6 py-3.5 border-t flex justify-end ${
            isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-900/40'
          }`}
        >
          <button
            onClick={onClose}
            className={`rounded-md border px-4 py-2 text-xs font-semibold transition ${
              isLight
                ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white'
            }`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
