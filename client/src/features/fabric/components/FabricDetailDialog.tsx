import React from 'react';
import { X, Layers, CheckCircle2, XCircle, Tag, Ruler } from 'lucide-react';
import type { Fabric } from '../types/fabric.types';
import { useTheme } from '@/context/ThemeContext';

interface FabricDetailDialogProps {
  fabric: Fabric | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (fabric: Fabric) => void;
  canManage?: boolean;
}

interface DetailRowProps {
  label: string;
  value: React.ReactNode;
  isLight?: boolean;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, value, isLight }) => (
  <div
    className={`flex items-center justify-between py-2.5 px-3.5 border-b last:border-0 text-xs ${
      isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'
    }`}
  >
    <span className={isLight ? 'text-[#8A786E] font-medium' : 'text-slate-400 font-medium'}>
      {label}
    </span>
    <span className={isLight ? 'text-[#30251F] font-semibold' : 'text-slate-100 font-medium'}>
      {value ?? '—'}
    </span>
  </div>
);

export const FabricDetailDialog: React.FC<FabricDetailDialogProps> = ({
  fabric,
  isOpen,
  onClose,
  onEdit,
  canManage,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  if (!isOpen || !fabric) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fade-in ${
        isLight ? 'bg-[#30251F]/40' : 'bg-black/70'
      }`}
    >
      <div
        className={`w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] transition-colors ${
          isLight
            ? 'border-[#E6E0D8] bg-white text-[#30251F]'
            : 'border-slate-800 bg-slate-900 text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-lg font-bold ${
                isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-400 text-slate-950'
              }`}
            >
              <Layers size={18} />
            </div>
            <div>
              <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                {fabric.name}
              </h3>
              <p
                className={`text-xs font-mono font-semibold ${
                  isLight ? 'text-[#92714F]' : 'text-emerald-400'
                }`}
              >
                {fabric.code}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition ${
              isLight
                ? 'text-[#8A786E] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Status badge banner */}
          <div
            className={`flex items-center justify-between p-3.5 rounded-xl border ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'bg-slate-800/40 border-slate-700/50'
            }`}
          >
            <span className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
              Status
            </span>
            {fabric.isActive ? (
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  isLight
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                }`}
              >
                <CheckCircle2 size={11} /> Active Specification
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#92714F]'
                    : 'text-slate-400 bg-slate-800 border border-slate-700'
                }`}
              >
                <XCircle size={11} /> Inactive Specification
              </span>
            )}
          </div>

          {/* Description */}
          {fabric.description && (
            <div
              className={`p-3.5 rounded-xl text-xs leading-relaxed border ${
                isLight
                  ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#6B5B52]'
                  : 'bg-white/[0.03] border-white/[0.05] text-slate-300'
              }`}
            >
              {fabric.description}
            </div>
          )}

          {/* Specification Section */}
          <div>
            <p
              className={`text-[10px] font-bold tracking-widest uppercase mb-2 flex items-center gap-1.5 ${
                isLight ? 'text-[#92714F]' : 'text-slate-500'
              }`}
            >
              <Ruler size={10} /> Fabric Specifications
            </p>
            <div
              className={`rounded-xl overflow-hidden border ${
                isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800/60'
              }`}
            >
              <DetailRow label="PPI" value={`${fabric.ppi} picks/inch`} isLight={isLight} />
              <DetailRow label="Panno" value={fabric.panno} isLight={isLight} />
              <DetailRow
                label="Wastage"
                isLight={isLight}
                value={
                  <span
                    className={`font-semibold ${
                      fabric.wastagePercent > 5
                        ? isLight
                          ? 'text-amber-700'
                          : 'text-amber-400'
                        : isLight
                          ? 'text-emerald-700'
                          : 'text-emerald-400'
                    }`}
                  >
                    {fabric.wastagePercent}%
                  </span>
                }
              />
              {fabric.recommendedRpm !== undefined && (
                <DetailRow
                  label="Rec. RPM"
                  value={`${fabric.recommendedRpm} RPM`}
                  isLight={isLight}
                />
              )}
            </div>
          </div>

          {/* Yarn Reference IDs Section */}
          <div>
            <p
              className={`text-[10px] font-bold tracking-widest uppercase mb-2 flex items-center gap-1.5 ${
                isLight ? 'text-[#92714F]' : 'text-slate-500'
              }`}
            >
              <Tag size={10} /> Yarn References
            </p>
            <div
              className={`rounded-xl overflow-hidden border ${
                isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800/60'
              }`}
            >
              <DetailRow
                label="Warp Yarn"
                isLight={isLight}
                value={
                  <span
                    className={`font-semibold ${
                      isLight ? 'text-[#49372B]' : 'text-blue-300'
                    }`}
                  >
                    {fabric.warpYarn
                      ? `${fabric.warpYarn.name} (${fabric.warpYarn.denier}D • ${fabric.warpYarn.yarnType})`
                      : fabric.warpYarnId}
                  </span>
                }
              />
              <DetailRow
                label="Weft Yarn"
                isLight={isLight}
                value={
                  <span
                    className={`font-semibold ${
                      isLight ? 'text-[#49372B]' : 'text-cyan-300'
                    }`}
                  >
                    {fabric.weftYarn
                      ? `${fabric.weftYarn.name} (${fabric.weftYarn.denier}D • ${fabric.weftYarn.yarnType})`
                      : fabric.weftYarnId}
                  </span>
                }
              />
            </div>
          </div>

          {/* Audit Section */}
          <div>
            <p
              className={`text-[10px] font-bold tracking-widest uppercase mb-2 ${
                isLight ? 'text-[#92714F]' : 'text-slate-500'
              }`}
            >
              Audit Information
            </p>
            <div
              className={`rounded-xl overflow-hidden border ${
                isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800/60'
              }`}
            >
              <DetailRow
                label="Created"
                value={new Date(fabric.createdAt).toLocaleString()}
                isLight={isLight}
              />
              <DetailRow
                label="Last Updated"
                value={new Date(fabric.updatedAt).toLocaleString()}
                isLight={isLight}
              />
            </div>
          </div>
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
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
              isLight
                ? 'border border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Close
          </button>
          {canManage && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(fabric);
              }}
              className={`px-4 py-2 text-sm rounded-lg font-semibold transition cursor-pointer ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-xs'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              Edit Fabric
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
