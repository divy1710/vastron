import React from 'react';
import { Eye, Edit3, Power, CheckCircle2, XCircle, Trash2 } from 'lucide-react';
import type { Yarn } from '../types/yarn.types';
import { formatDate } from '@/lib/utils';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

interface YarnTableProps {
  yarns: Yarn[];
  startIndex: number;
  canManage: boolean;
  onView: (yarn: Yarn) => void;
  onEdit: (yarn: Yarn) => void;
  onToggleStatus: (yarn: Yarn) => void;
  onDelete?: (yarn: Yarn) => void;
}

const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

export const YarnTable: React.FC<YarnTableProps> = ({
  yarns,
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

  const getYarnTypeBadgeClass = (type: string) => {
    if (isLight) {
      switch (type) {
        case 'WARP':
          return 'bg-[#F5EBE1] text-[#49372B] border border-[#D8CEC3] font-semibold';
        case 'WEFT':
          return 'bg-[#EAE4DC] text-[#30251F] border border-[#D8CEC3] font-semibold';
        case 'BOTH':
          return 'bg-[#FAF0E6] text-[#92714F] border border-[#D8CEC3] font-semibold';
        default:
          return 'bg-[#F2EFEB] text-[#49372B] border border-[#E6E0D8] font-semibold';
      }
    }
    switch (type) {
      case 'WARP':
        return 'bg-sky-400/10 text-sky-300 border border-sky-400/20';
      case 'WEFT':
        return 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/20';
      case 'BOTH':
        return 'bg-purple-400/10 text-purple-300 border border-purple-400/20';
      default:
        return 'bg-slate-800 text-slate-300';
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-lg border backdrop-blur transition-colors ${
        isLight
          ? 'border-[#E6E0D8] bg-white shadow-xs'
          : 'border-slate-800 bg-slate-900/50'
      }`}
    >
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr
              className={`border-b text-[11px] font-medium uppercase tracking-[0.14em] ${
                isLight
                  ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#92714F]'
                  : 'border-slate-800 bg-slate-950/80 text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              <th className="w-12 py-3.5 pl-6 pr-3 text-center">#</th>
              <th className="py-3.5 px-4">{t('yarn.yarnName')}</th>
              <th className="py-3.5 px-4">{t('yarn.denier')}</th>
              <th className="py-3.5 px-4">{t('yarn.yarnType')}</th>
              <th className="py-3.5 px-4">{t('yarn.rate')} (₹)</th>
              <th className="py-3.5 px-4">Unit</th>
              <th className="py-3.5 px-4">{t('common.status')}</th>
              <th className="py-3.5 px-4">{t('common.date')}</th>
              <th className="py-3.5 pl-4 pr-6 text-right">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className={isLight ? 'divide-y divide-[#E6E0D8]' : 'divide-y divide-slate-800/60'}>
            {yarns.map((yarn, idx) => (
              <tr
                key={yarn.id}
                className={`group transition-colors duration-150 ${
                  isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/40'
                }`}
              >
                {/* Index */}
                <td
                  className={`py-3.5 pl-6 pr-3 text-center text-xs ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-500'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  {startIndex + idx}
                </td>

                {/* Yarn Name */}
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={`max-w-[220px] truncate font-semibold ${
                        isLight ? 'text-[#30251F]' : 'text-slate-100'
                      }`}
                      title={yarn.name}
                    >
                      {yarn.name}
                    </span>
                  </div>
                </td>

                {/* Denier */}
                <td
                  className={`py-3.5 px-4 font-medium ${
                    isLight ? 'text-[#30251F]' : 'text-slate-200'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  {yarn.denier}{' '}
                  <span className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                    D
                  </span>
                </td>

                {/* Yarn Type */}
                <td className="py-3.5 px-4">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] ${getYarnTypeBadgeClass(
                      yarn.yarnType
                    )}`}
                    style={{ fontFamily: FONT_MONO }}
                  >
                    {yarn.yarnType}
                  </span>
                </td>

                {/* Rate */}
                <td
                  className={`py-3.5 px-4 font-semibold ${
                    isLight ? 'text-[#49372B]' : 'text-slate-100'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  ₹{yarn.rate.toFixed(2)}
                </td>

                {/* Unit */}
                <td
                  className={`py-3.5 px-4 text-xs ${
                    isLight ? 'text-[#6B5B52]' : 'text-slate-400'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  <span
                    className={`rounded px-2 py-0.5 border ${
                      isLight
                        ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#6B5B52]'
                        : 'border-slate-700/60 bg-slate-950/80 text-slate-300'
                    }`}
                  >
                    {yarn.rateUnit}
                  </span>
                </td>

                {/* Status */}
                <td className="py-3.5 px-4">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-medium ${
                      yarn.isActive
                        ? isLight
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                        : isLight
                          ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#92714F]'
                          : 'border-slate-700 bg-slate-800/60 text-slate-400'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        yarn.isActive
                          ? isLight
                            ? 'bg-emerald-600'
                            : 'bg-emerald-400'
                          : isLight
                            ? 'bg-[#92714F]'
                            : 'bg-slate-500'
                      }`}
                    />
                    {yarn.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>

                {/* Updated At */}
                <td
                  className={`py-3.5 px-4 whitespace-nowrap text-xs ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-400'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  {formatDate(yarn.updatedAt)}
                </td>

                {/* Actions */}
                <td className="py-3.5 pl-4 pr-6 text-right">
                  <div className="flex items-center justify-end gap-1">
                    {/* View Button */}
                    <button
                      type="button"
                      onClick={() => onView(yarn)}
                      title="View Details"
                      className={`rounded-md p-1.5 transition-colors ${
                        isLight
                          ? 'text-[#6B5B52] hover:bg-[#F2EFEB] hover:text-[#30251F]'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-emerald-300'
                      }`}
                    >
                      <Eye size={15} />
                    </button>

                    {/* Edit Button (if authorized) */}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onEdit(yarn)}
                        title="Edit Yarn"
                        className={`rounded-md p-1.5 transition-colors ${
                          isLight
                            ? 'text-[#92714F] hover:bg-[#F5EBE1] hover:text-[#49372B]'
                            : 'text-slate-400 hover:bg-slate-800 hover:text-amber-300'
                        }`}
                      >
                        <Edit3 size={15} />
                      </button>
                    )}

                    {/* Activate / Deactivate Button (if authorized) */}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onToggleStatus(yarn)}
                        title={yarn.isActive ? 'Deactivate Yarn' : 'Reactivate Yarn'}
                        className={`rounded-md p-1.5 transition-colors ${
                          yarn.isActive
                            ? isLight
                              ? 'text-amber-700 hover:bg-amber-100 hover:text-amber-900'
                              : 'text-slate-400 hover:text-rose-400 hover:bg-slate-800'
                            : isLight
                              ? 'text-emerald-700 hover:bg-emerald-100 hover:text-emerald-900'
                              : 'text-slate-400 hover:text-emerald-300 hover:bg-slate-800'
                        }`}
                      >
                        <Power size={15} />
                      </button>
                    )}

                    {/* Delete Button (if authorized) */}
                    {canManage && onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(yarn)}
                        title="Delete Yarn"
                        className={`rounded-md p-1.5 transition-colors cursor-pointer ${
                          isLight
                            ? 'text-rose-700 hover:bg-rose-100 hover:text-rose-900'
                            : 'text-slate-400 hover:bg-rose-500/10 hover:text-rose-400'
                        }`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className={`divide-y md:hidden ${isLight ? 'divide-[#E6E0D8] bg-white' : 'divide-slate-800'}`}>
        {yarns.map((yarn, idx) => (
          <div key={yarn.id} className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  #{startIndex + idx}
                </span>
                <h4
                  className={`text-base font-semibold ${
                    isLight ? 'text-[#30251F]' : 'text-slate-100'
                  }`}
                >
                  {yarn.name}
                </h4>
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] ${getYarnTypeBadgeClass(
                      yarn.yarnType
                    )}`}
                    style={{ fontFamily: FONT_MONO }}
                  >
                    {yarn.yarnType}
                  </span>
                  <span
                    className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}
                    style={{ fontFamily: FONT_MONO }}
                  >
                    {yarn.denier} D
                  </span>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                  yarn.isActive
                    ? isLight
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                    : isLight
                      ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#92714F]'
                      : 'border-slate-700 bg-slate-800 text-slate-400'
                }`}
              >
                {yarn.isActive ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                {yarn.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>

            <div
              className={`flex items-center justify-between border-t pt-2 text-xs ${
                isLight
                  ? 'border-[#E6E0D8] text-[#6B5B52]'
                  : 'border-slate-800/80 text-slate-400'
              }`}
              style={{ fontFamily: FONT_MONO }}
            >
              <div>
                Rate:{' '}
                <strong
                  className={`text-sm font-semibold ${
                    isLight ? 'text-[#49372B]' : 'text-slate-100'
                  }`}
                >
                  ₹{yarn.rate.toFixed(2)}
                </strong>{' '}
                / {yarn.rateUnit}
              </div>
              <div className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>
                {formatDate(yarn.updatedAt)}
              </div>
            </div>

            <div className="flex items-center justify-end gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onView(yarn)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isLight
                    ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#FAF8F5]'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Eye size={13} /> View
              </button>
              {canManage && (
                <button
                  type="button"
                  onClick={() => onEdit(yarn)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    isLight
                      ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#49372B] hover:bg-[#EAE4DC]'
                      : 'border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700'
                  }`}
                >
                  <Edit3 size={13} /> Edit
                </button>
              )}
              {canManage && (
                <button
                  type="button"
                  onClick={() => onToggleStatus(yarn)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    yarn.isActive
                      ? isLight
                        ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:border-amber-400'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                      : isLight
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-400'
                        : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
                  }`}
                  style={
                    isLight
                      ? { color: yarn.isActive ? '#92400e' : '#065f46' }
                      : undefined
                  }
                >
                  <Power
                    size={13}
                    className={
                      isLight
                        ? yarn.isActive
                          ? 'text-amber-800 shrink-0'
                          : 'text-emerald-800 shrink-0'
                        : 'shrink-0'
                    }
                  />
                  <span>{yarn.isActive ? 'Deactivate' : 'Reactivate'}</span>
                </button>
              )}
              {canManage && onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(yarn)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    isLight
                      ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 hover:border-rose-400'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                  }`}
                  style={isLight ? { color: '#9f1239' } : undefined}
                >
                  <Trash2 size={13} className={isLight ? 'text-rose-800 shrink-0' : 'shrink-0'} />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
