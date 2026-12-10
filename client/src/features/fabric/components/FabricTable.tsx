import React from 'react';
import { Eye, Pencil, ToggleLeft, ToggleRight, CheckCircle2, XCircle, Trash2 } from 'lucide-react';
import type { Fabric } from '../types/fabric.types';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

interface FabricTableProps {
  fabrics: Fabric[];
  startIndex: number;
  canManage: boolean;
  onView: (fabric: Fabric) => void;
  onEdit: (fabric: Fabric) => void;
  onToggleStatus: (fabric: Fabric) => void;
  onDelete?: (fabric: Fabric) => void;
}

export const FabricTable: React.FC<FabricTableProps> = ({
  fabrics,
  startIndex,
  canManage,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}) => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  return (
    <>
      {/* ── MOBILE VIEW: Card List for Mobile Screens (Hidden on md+) ── */}
      <div className="md:hidden space-y-3">
        {fabrics.map((fabric, idx) => (
          <div
            key={fabric.id}
            onClick={() => onView(fabric)}
            className={`cursor-pointer rounded-xl border p-4 space-y-3 transition-all shadow-xs ${
              isLight
                ? 'border-[#E6E0D8] bg-white hover:border-[#D8CEC3]'
                : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900/80'
            }`}
          >
            {/* Top row: Fabric Index, Code Badge, and Status */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-[10px] ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-500'
                    }`}
                  >
                    #{startIndex + idx}
                  </span>
                  <span
                    className={`font-mono text-xs px-2 py-0.5 rounded border font-semibold ${
                      isLight
                        ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]'
                        : 'bg-slate-800 text-emerald-300 border-slate-700'
                    }`}
                  >
                    {fabric.code}
                  </span>
                </div>
                <h3
                  className={`text-sm font-bold mt-1 leading-snug ${
                    isLight ? 'text-[#30251F]' : 'text-white'
                  }`}
                >
                  {fabric.name}
                </h3>
              </div>

              {/* Status Badge */}
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${
                  fabric.isActive
                    ? isLight
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20'
                    : isLight
                      ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#92714F]'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700'
                }`}
              >
                {fabric.isActive ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                <span>{fabric.isActive ? 'Active' : 'Inactive'}</span>
              </span>
            </div>

            {/* Middle row: Key specifications grid (PPI, Panno, Wastage %) */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div
                className={`rounded p-2 border ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5]'
                    : 'border-slate-800/80 bg-slate-950/60'
                }`}
              >
                <span
                  className={`text-[10px] font-mono block uppercase ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-400'
                  }`}
                >
                  PPI
                </span>
                <span
                  className={`text-xs font-bold font-mono ${
                    isLight ? 'text-[#30251F]' : 'text-white'
                  }`}
                >
                  {fabric.ppi}
                </span>
              </div>
              <div
                className={`rounded p-2 border ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5]'
                    : 'border-slate-800/80 bg-slate-950/60'
                }`}
              >
                <span
                  className={`text-[10px] font-mono block uppercase ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-400'
                  }`}
                >
                  Panno
                </span>
                <span
                  className={`text-xs font-bold font-mono ${
                    isLight ? 'text-[#30251F]' : 'text-white'
                  }`}
                >
                  {fabric.panno}&quot;
                </span>
              </div>
              <div
                className={`rounded p-2 border ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5]'
                    : 'border-slate-800/80 bg-slate-950/60'
                }`}
              >
                <span
                  className={`text-[10px] font-mono block uppercase ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-400'
                  }`}
                >
                  Wastage
                </span>
                <span
                  className={`text-xs font-bold font-mono ${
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
              </div>
            </div>

            {fabric.description && (
              <p
                className={`text-xs line-clamp-2 ${
                  isLight ? 'text-[#6B5B52]' : 'text-slate-400'
                }`}
              >
                {fabric.description}
              </p>
            )}

            {/* Bottom Actions Bar */}
            <div
              className={`pt-2.5 border-t flex items-center justify-between ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => onView(fabric)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isLight
                    ? 'text-[#49372B] hover:text-[#30251F]'
                    : 'text-emerald-400 hover:text-emerald-300'
                }`}
              >
                <Eye size={14} />
                <span>View Details</span>
              </button>

              <div className="flex items-center gap-1.5">
                {canManage && (
                  <button
                    type="button"
                    onClick={() => onEdit(fabric)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      isLight
                        ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#49372B] hover:bg-[#EAE4DC]'
                        : 'border-slate-700 bg-slate-800 text-slate-200 hover:text-white hover:bg-slate-700'
                    }`}
                  >
                    <Pencil size={12} />
                    <span>Edit</span>
                  </button>
                )}

                {canManage && (
                  <button
                    type="button"
                    onClick={() => onToggleStatus(fabric)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      fabric.isActive
                        ? isLight
                          ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:border-amber-400'
                          : 'border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
                        : isLight
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-400'
                          : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
                    }`}
                    style={
                      isLight
                        ? { color: fabric.isActive ? '#92400e' : '#065f46' }
                        : undefined
                    }
                  >
                    {fabric.isActive ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                    <span>{fabric.isActive ? 'Deactivate' : 'Activate'}</span>
                  </button>
                )}

                {canManage && onDelete && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(fabric);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                      isLight
                        ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 hover:border-rose-400'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                    }`}
                    style={isLight ? { color: '#9f1239' } : undefined}
                  >
                    <Trash2 size={12} />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── DESKTOP VIEW: Full Data Table (Hidden on Mobile) ── */}
      <div
        className={`hidden md:block rounded-lg border overflow-hidden shadow-xs transition-colors ${
          isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-900/50'
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className={`border-b text-xs ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#92714F]'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400'
                }`}
              >
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] w-12 font-mono">
                  #
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em]">
                  {t('fabric.fabricQuality')}
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em]">
                  {t('fabric.fabricCode')}
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] font-mono">
                  PPI
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] font-mono">
                  Panno
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em]">
                  {t('production.wastage')} %
                </th>
                <th className="px-4 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em]">
                  {t('common.status')}
                </th>
                <th className="px-4 py-3 text-center text-[11px] font-medium uppercase tracking-[0.14em]">
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody className={isLight ? 'divide-y divide-[#E6E0D8]' : 'divide-y divide-slate-800/60'}>
              {fabrics.map((fabric, idx) => (
                <tr
                  key={fabric.id}
                  className={`group transition-colors duration-150 cursor-pointer ${
                    isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/40'
                  }`}
                  onClick={() => onView(fabric)}
                >
                  <td
                    className={`px-4 py-3.5 text-xs font-mono ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-500'
                    }`}
                  >
                    {startIndex + idx}
                  </td>

                  <td className="px-4 py-3.5">
                    <div
                      className={`font-semibold transition-colors ${
                        isLight
                          ? 'text-[#30251F] group-hover:text-[#49372B]'
                          : 'text-slate-100 group-hover:text-emerald-300'
                      }`}
                    >
                      {fabric.name}
                    </div>
                    {fabric.description && (
                      <div
                        className={`text-xs mt-0.5 truncate max-w-[220px] ${
                          isLight ? 'text-[#8A786E]' : 'text-slate-400'
                        }`}
                      >
                        {fabric.description}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3.5">
                    <span
                      className={`font-mono text-xs px-2.5 py-1 rounded-md border font-semibold ${
                        isLight
                          ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]'
                          : 'border-slate-700 bg-slate-800 text-emerald-300'
                      }`}
                    >
                      {fabric.code}
                    </span>
                  </td>

                  <td
                    className={`px-4 py-3.5 font-mono text-xs ${
                      isLight ? 'text-[#30251F]' : 'text-slate-200'
                    }`}
                  >
                    {fabric.ppi}
                  </td>

                  <td
                    className={`px-4 py-3.5 font-mono text-xs ${
                      isLight ? 'text-[#30251F]' : 'text-slate-200'
                    }`}
                  >
                    {fabric.panno}&quot;
                  </td>

                  <td className="px-4 py-3.5">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        fabric.wastagePercent > 5
                          ? isLight
                            ? 'border-amber-300 bg-amber-50 text-amber-800'
                            : 'bg-amber-400/10 text-amber-300 border-amber-400/20'
                          : isLight
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20'
                      }`}
                    >
                      {fabric.wastagePercent}%
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    {fabric.isActive ? (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                          isLight
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20'
                        }`}
                      >
                        <CheckCircle2 size={12} />
                        Active
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                          isLight
                            ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#92714F]'
                            : 'bg-slate-800/80 text-slate-400 border-slate-700'
                        }`}
                      >
                        <XCircle size={12} />
                        Inactive
                      </span>
                    )}
                  </td>

                  <td
                    className="px-4 py-3.5"
                    onClick={(e) => e.stopPropagation()} // Prevent row click
                  >
                    <div className="flex items-center justify-center gap-1">
                      {/* View Details */}
                      <button
                        type="button"
                        title="View Details"
                        onClick={() => onView(fabric)}
                        className={`p-1.5 rounded-md transition cursor-pointer ${
                          isLight
                            ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                        }`}
                      >
                        <Eye size={15} />
                      </button>

                      {/* Edit (Admin only) */}
                      {canManage && (
                        <button
                          type="button"
                          title="Edit Fabric"
                          onClick={() => onEdit(fabric)}
                          className={`p-1.5 rounded-md transition cursor-pointer ${
                            isLight
                              ? 'text-[#92714F] hover:text-[#49372B] hover:bg-[#F5EBE1]'
                              : 'text-slate-400 hover:text-emerald-300 hover:bg-emerald-400/10'
                          }`}
                        >
                          <Pencil size={15} />
                        </button>
                      )}

                      {/* Toggle Status (Admin only) */}
                      {canManage && (
                        <button
                          type="button"
                          title={fabric.isActive ? 'Deactivate Fabric' : 'Activate Fabric'}
                          onClick={() => onToggleStatus(fabric)}
                          className={`p-1.5 rounded-md transition cursor-pointer ${
                            fabric.isActive
                              ? isLight
                                ? 'text-amber-700 hover:text-amber-900 hover:bg-amber-100'
                                : 'text-slate-400 hover:text-amber-400 hover:bg-amber-400/10'
                              : isLight
                                ? 'text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100'
                                : 'text-slate-400 hover:text-emerald-300 hover:bg-emerald-400/10'
                          }`}
                        >
                          {fabric.isActive ? <ToggleRight size={17} /> : <ToggleLeft size={17} />}
                        </button>
                      )}

                      {/* Delete (Admin only) */}
                      {canManage && onDelete && (
                        <button
                          type="button"
                          title="Delete Fabric"
                          onClick={() => onDelete(fabric)}
                          className={`p-1.5 rounded-md transition cursor-pointer ${
                            isLight
                              ? 'text-rose-700 hover:text-rose-900 hover:bg-rose-100'
                              : 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/10'
                          }`}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};
