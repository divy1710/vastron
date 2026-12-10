import React from 'react';
import { Link } from 'react-router-dom';
import {
  MoreVertical,
  Eye,
  Edit2,
  Power,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Disc,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { formatDateTimeDDMMYY } from '@/utils/dateFormat';
import type { Machine } from '../types/machine.types';
import { MachineStatus, MACHINE_STATUS_CONFIG } from '../types/machine.types';

interface MachineTableProps {
  machines: Machine[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onView: (machine: Machine) => void;
  onEdit: (machine: Machine) => void;
  onChangeStatus: (machine: Machine) => void;
  onToggleActive: (machine: Machine) => void;
  onLoadBeam: (machine: Machine) => void;
  onUnloadBeam: (machine: Machine) => void;
  canManage: boolean;
  canOperate: boolean;
}

export const MachineTable: React.FC<MachineTableProps> = ({
  machines,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  onView,
  onEdit,
  onChangeStatus,
  onToggleActive,
  onLoadBeam,
  onUnloadBeam,
  canManage,
  canOperate,
}) => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';
  const [openDropdownId, setOpenDropdownId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.machine-actions-menu')) {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const allSelected = machines.length > 0 && selectedIds.length === machines.length;
  const isPartiallySelected = selectedIds.length > 0 && selectedIds.length < machines.length;

  return (
    <div className={`overflow-x-auto rounded-lg border transition-colors ${
      isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-900/50 shadow-sm'
    }`}>
      <table className={`w-full text-left text-xs ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
        <thead className={`text-[11px] font-semibold uppercase tracking-[0.14em] border-b ${
          isLight ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]' : 'bg-slate-950/70 text-slate-400 border-slate-800'
        }`}>
          <tr>
            <th className="py-3.5 pl-4 pr-2 w-10 text-center">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(el) => {
                  if (el) el.indeterminate = isPartiallySelected;
                }}
                onChange={onSelectAll}
                className={`w-4 h-4 rounded cursor-pointer ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B] focus:ring-[#B08D62]/20'
                    : 'border-slate-700 bg-slate-800 text-emerald-400 focus:ring-emerald-400/20'
                }`}
                title="Select all on this page"
              />
            </th>
            <th className="py-3.5 px-3">{t('machine.machineNumber')}</th>
            <th className="py-3.5 px-3">{t('common.name')}</th>
            <th className="py-3.5 px-3">{t('machine.currentQuality')}</th>
            <th className="py-3.5 px-3 text-right font-mono">RPM</th>
            <th className="py-3.5 px-3 text-right font-mono">PPI</th>
            <th className="py-3.5 px-3">{t('machine.currentBeam')}</th>
            <th className="py-3.5 px-3">{t('common.status')}</th>
            <th className="py-3.5 px-3 hidden lg:table-cell">{t('common.date')}</th>
            <th className="py-3.5 px-3 text-center">{t('common.active')}</th>
            <th className="py-3.5 pr-4 pl-2 text-right">{t('common.actions')}</th>
          </tr>
        </thead>
        <tbody className={`divide-y font-medium ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
          {machines.map((machine) => {
            const statusConfig = MACHINE_STATUS_CONFIG[machine.status] || MACHINE_STATUS_CONFIG[MachineStatus.STOPPED];
            const isSelected = selectedIds.includes(machine.id);

            // Light-theme accessible badge styling
            const badgeClasses = isLight
              ? machine.status === MachineStatus.RUNNING
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : machine.status === MachineStatus.STOPPED
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-amber-300 bg-amber-50 text-amber-800'
              : `${statusConfig.bg} ${statusConfig.text} ${statusConfig.border}`;

            const dotClass = isLight
              ? machine.status === MachineStatus.RUNNING
                ? 'bg-emerald-600'
                : machine.status === MachineStatus.STOPPED
                ? 'bg-rose-600'
                : 'bg-amber-600'
              : statusConfig.dot;

            return (
              <tr
                key={machine.id}
                className={`transition-colors ${
                  isLight
                    ? `hover:bg-[#FAF8F5] ${isSelected ? 'bg-[#F5EBE1]/60' : ''} ${!machine.isActive ? 'opacity-60 bg-[#FAF8F5]/40' : ''}`
                    : `hover:bg-slate-800/40 ${isSelected ? 'bg-emerald-400/[0.08]' : ''} ${!machine.isActive ? 'opacity-60 bg-slate-950/20' : ''}`
                }`}
              >
                {/* Selection Checkbox */}
                <td className="py-3.5 pl-4 pr-2 text-center">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(machine.id)}
                    className={`w-4 h-4 rounded cursor-pointer ${
                      isLight
                        ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B] focus:ring-[#B08D62]/20'
                        : 'border-slate-700 bg-slate-800 text-emerald-400 focus:ring-emerald-400/20'
                    }`}
                  />
                </td>

                {/* Machine Number */}
                <td className="py-3.5 px-3">
                  <Link
                    to={`/machines/${machine.id}`}
                    className={`font-mono font-bold hover:underline text-sm ${
                      isLight ? 'text-[#49372B] hover:text-[#30251F]' : 'text-emerald-400 hover:text-emerald-300'
                    }`}
                  >
                    {machine.machineNumber}
                  </Link>
                </td>

                {/* Name & Loom Type */}
                <td className="py-3.5 px-3">
                  <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{machine.name}</div>
                  <span
                    className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-mono border font-semibold ${
                      isLight
                        ? machine.loomType === 'AIRJET'
                          ? 'border-sky-300 bg-sky-50 text-sky-800'
                          : machine.loomType === 'OTHER'
                          ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#92714F]'
                          : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : machine.loomType === 'AIRJET'
                          ? 'border-sky-500/30 bg-sky-500/10 text-sky-400'
                          : machine.loomType === 'OTHER'
                          ? 'border-purple-500/30 bg-purple-500/10 text-purple-400'
                          : 'border-teal-500/30 bg-teal-500/10 text-teal-400'
                    }`}
                  >
                    {machine.loomType === 'AIRJET'
                      ? 'Airjet'
                      : machine.loomType === 'OTHER'
                      ? 'Other'
                      : 'Waterjet'}
                  </span>
                </td>

                {/* Fabric Quality */}
                <td className="py-3.5 px-3">
                  {machine.fabric ? (
                    <div>
                      <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>{machine.fabric.name}</span>
                      <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                        isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3]' : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}>
                        {machine.fabric.code}
                      </span>
                    </div>
                  ) : (
                    <span className={`italic ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Not Assigned</span>
                  )}
                </td>

                {/* RPM */}
                <td className={`py-3.5 px-3 text-right font-mono font-bold ${
                  isLight ? 'text-[#30251F]' : 'text-slate-200'
                }`}>
                  {machine.rpm}
                </td>

                {/* PPI */}
                <td className={`py-3.5 px-3 text-right font-mono font-bold ${
                  isLight ? 'text-[#30251F]' : 'text-slate-200'
                }`}>
                  {machine.ppi}
                </td>

                {/* Loaded Beam */}
                <td className="py-3.5 px-3">
                  {machine.loadedBeam ? (
                    <div className="flex items-center gap-1.5">
                      <div className={`p-1 rounded ${
                        isLight ? 'bg-[#49372B]/10 text-[#49372B]' : 'bg-teal-500/10 text-teal-400'
                      }`}>
                        <Disc size={12} />
                      </div>
                      <div>
                        <span className={`font-mono font-bold ${
                          isLight ? 'text-[#49372B]' : 'text-teal-300'
                        }`}>
                          {machine.loadedBeam.beamNumber}
                        </span>
                        <span className={`block text-[10px] font-mono ${
                          isLight ? 'text-[#8A786E]' : 'text-slate-400'
                        }`}>
                          {machine.loadedBeam.remainingLengthMeters.toLocaleString()} m rem
                        </span>
                      </div>
                    </div>
                  ) : (
                    <span className={isLight ? 'text-[#8A786E]' : 'text-slate-500'}>—</span>
                  )}
                </td>

                {/* Status */}
                <td className="py-3.5 px-3">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeClasses}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                    {statusConfig.label}
                  </span>
                </td>

                {/* Last Updated */}
                <td className={`py-3.5 px-3 hidden lg:table-cell text-[11px] ${
                  isLight ? 'text-[#8A786E]' : 'text-slate-400'
                }`}>
                  {formatDateTimeDDMMYY(machine.updatedAt)}
                </td>

                {/* Active */}
                <td className="py-3.5 px-3 text-center">
                  {machine.isActive ? (
                    <span className={`inline-flex items-center ${isLight ? 'text-emerald-700' : 'text-emerald-400'}`} title="Active">
                      <CheckCircle2 size={15} />
                    </span>
                  ) : (
                    <span className={`inline-flex items-center ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`} title="Inactive">
                      <XCircle size={15} />
                    </span>
                  )}
                </td>

                {/* Actions Dropdown */}
                <td className="py-3.5 pr-4 pl-2 text-right relative">
                  <div className="inline-block machine-actions-menu">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenDropdownId(openDropdownId === machine.id ? null : machine.id);
                      }}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        isLight
                          ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                      }`}
                      title="Machine Actions"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {openDropdownId === machine.id && (
                      <div className={`absolute right-0 mt-1 w-44 rounded-lg border py-1 z-50 text-xs shadow-xl ${
                        isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-700 text-slate-200'
                      }`}>
                        <button
                          onClick={() => {
                            setOpenDropdownId(null);
                            onView(machine);
                          }}
                          className={`w-full flex items-center gap-2 px-3 py-2 transition text-left cursor-pointer font-medium ${
                            isLight ? 'text-[#30251F] hover:bg-[#FAF8F5]' : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          <Eye size={13} className={isLight ? 'text-[#49372B]' : 'text-emerald-400'} />
                          View Details
                        </button>

                        {canManage && (
                          <button
                            onClick={() => {
                              setOpenDropdownId(null);
                              onEdit(machine);
                            }}
                            className={`w-full flex items-center gap-2 px-3 py-2 transition text-left cursor-pointer font-medium ${
                              isLight ? 'text-[#30251F] hover:bg-[#FAF8F5]' : 'text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <Edit2 size={13} className={isLight ? 'text-[#92714F]' : 'text-blue-400'} />
                            Edit Machine
                          </button>
                        )}

                        {canOperate && (
                          <button
                            onClick={() => {
                              setOpenDropdownId(null);
                              onChangeStatus(machine);
                            }}
                            className={`w-full flex items-center gap-2 px-3 py-2 transition text-left cursor-pointer font-medium ${
                              isLight ? 'text-[#30251F] hover:bg-[#FAF8F5]' : 'text-slate-200 hover:bg-slate-800'
                            }`}
                          >
                            <Power size={13} className={isLight ? 'text-amber-700' : 'text-amber-400'} />
                            Change Status
                          </button>
                        )}

                        {canOperate && !machine.loadedBeamId && machine.status !== MachineStatus.MAINTENANCE && machine.isActive && (
                          <button
                            onClick={() => {
                              setOpenDropdownId(null);
                              onLoadBeam(machine);
                            }}
                            className={`w-full flex items-center gap-2 px-3 py-2 transition text-left cursor-pointer font-semibold ${
                              isLight ? 'text-emerald-800 hover:bg-emerald-50' : 'text-slate-200 hover:bg-slate-800'
                            }`}
                            style={isLight ? { color: '#065f46' } : undefined}
                          >
                            <Disc size={13} className={isLight ? 'text-emerald-800' : 'text-emerald-400'} />
                            {t('beam.mountBeam')}
                          </button>
                        )}

                        {canOperate && machine.loadedBeamId && (
                          <button
                            onClick={() => {
                              setOpenDropdownId(null);
                              onUnloadBeam(machine);
                            }}
                            className={`w-full flex items-center gap-2 px-3 py-2 transition text-left cursor-pointer font-semibold ${
                              isLight ? 'text-amber-800 hover:bg-amber-50' : 'text-slate-200 hover:bg-slate-800'
                            }`}
                            style={isLight ? { color: '#92400e' } : undefined}
                          >
                            <Disc size={13} className={isLight ? 'text-amber-800' : 'text-rose-400'} />
                            {t('beam.dismountBeam')}
                          </button>
                        )}

                        {canManage && (
                          <button
                            onClick={() => {
                              setOpenDropdownId(null);
                              onToggleActive(machine);
                            }}
                            disabled={Boolean(machine.isActive && machine.loadedBeamId)}
                            title={
                              machine.isActive && machine.loadedBeamId
                                ? 'Unload beam before deactivating'
                                : undefined
                            }
                            className={`w-full flex items-center gap-2 px-3 py-2 transition text-left border-t cursor-pointer font-semibold ${
                              machine.isActive
                                ? isLight
                                ? 'border-[#E6E0D8] text-rose-800 hover:bg-rose-50'
                                : 'border-slate-800/80 text-rose-400 hover:bg-rose-500/10'
                              : isLight
                                ? 'border-[#E6E0D8] text-emerald-800 hover:bg-emerald-50'
                                : 'border-slate-800/80 text-emerald-400 hover:bg-emerald-500/10'
                            } ${machine.isActive && machine.loadedBeamId ? 'opacity-50 cursor-not-allowed' : ''}`}
                            style={
                              isLight
                                ? { color: machine.isActive ? '#9f1239' : '#065f46' }
                                : undefined
                            }
                          >
                            <RotateCcw size={13} />
                            {machine.isActive ? t('common.inactive') : t('common.active')}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
