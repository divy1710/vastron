import React from 'react';
import {
  Eye,
  Pencil,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
  Cpu,
  Trash2,
} from 'lucide-react';
import type { Beam } from '../types/beam.types';
import { BeamStatus, BEAM_STATUS_COLORS, BEAM_STATUS_LABELS } from '../types/beam.types';
import { useTheme } from '@/context/ThemeContext';

interface BeamTableProps {
  beams: Beam[];
  startIndex: number;
  canManage: boolean;
  canOperate: boolean;
  onView: (beam: Beam) => void;
  onEdit: (beam: Beam) => void;
  onToggleStatus: (beam: Beam) => void;
  onLoad: (beam: Beam) => void;
  onUnload: (beam: Beam) => void;
  onDelete?: (beam: Beam) => void;
}

export const BeamTable: React.FC<BeamTableProps> = ({
  beams,
  startIndex,
  canManage,
  canOperate,
  onView,
  onEdit,
  onToggleStatus,
  onLoad,
  onUnload,
  onDelete,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const getStatusBadgeClass = (status: BeamStatus) => {
    if (isLight) {
      switch (status) {
        case BeamStatus.IN_GODOWN:
          return 'border-sky-300 bg-sky-50 text-sky-800 font-semibold';
        case BeamStatus.LOADED:
          return 'border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold';
        case BeamStatus.FINISHED:
          return 'border-[#D8CEC3] bg-[#F5EBE1] text-[#92714F] font-semibold';
        case BeamStatus.SHORTAGE:
          return 'border-amber-300 bg-amber-50 text-amber-800 font-semibold';
        default:
          return 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B] font-semibold';
      }
    }
    return (
      BEAM_STATUS_COLORS[status]?.badge ||
      'bg-slate-500/15 text-slate-300 border border-slate-500/30'
    );
  };

  return (
    <>
      {/* ── MOBILE VIEW: Touch-Friendly Responsive Cards (Hidden on md+) ── */}
      <div className="md:hidden space-y-3">
        {beams.map((beam, idx) => {
          const isLoaded = beam.status === BeamStatus.LOADED;
          const pctLeft =
            beam.originalLengthMeters > 0
              ? Math.min(100, Math.max(0, (beam.remainingLengthMeters / beam.originalLengthMeters) * 100))
              : 0;

          return (
            <div
              key={beam.id}
              onClick={() => onView(beam)}
              className={`cursor-pointer rounded-xl border p-4 space-y-3 transition-all shadow-xs ${
                isLight
                  ? 'border-[#E6E0D8] bg-white hover:border-[#D8CEC3]'
                  : 'border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900/80'
              }`}
            >
              {/* Card Header: Beam #, Pipe #, Status Badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`font-mono text-[10px] ${
                        isLight ? 'text-[#8A786E]' : 'text-slate-500'
                      }`}
                    >
                      #{startIndex + idx}
                    </span>
                    <span
                      className={`font-mono text-xs px-2 py-0.5 rounded-md border font-bold inline-flex items-center gap-1 ${
                        beam.loadedMachineNumber
                          ? isLight
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                          : isLight
                            ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#8A786E]'
                            : 'border-slate-700 bg-slate-900 text-slate-400'
                      }`}
                    >
                      <Cpu size={11} />
                      <span>{beam.loadedMachineNumber ? `MC: ${beam.loadedMachineNumber}` : 'MC: —'}</span>
                    </span>
                    <span
                      className={`font-mono text-xs px-2.5 py-0.5 rounded-md border font-bold ${
                        isLight
                          ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]'
                          : 'bg-slate-800 text-emerald-300 border-slate-700'
                      }`}
                    >
                      {beam.beamNumber}
                    </span>
                    {beam.pipeNumber && (
                      <span
                        className={`text-[11px] font-mono ${
                          isLight ? 'text-[#8A786E]' : 'text-slate-400'
                        }`}
                      >
                        Pipe: {beam.pipeNumber}
                      </span>
                    )}
                  </div>
                  <h3
                    className={`text-xs font-semibold mt-1 truncate ${
                      isLight ? 'text-[#30251F]' : 'text-white'
                    }`}
                  >
                    {beam.fabric?.name || (
                      <span className={isLight ? 'text-[#8A786E] italic' : 'text-slate-500 italic'}>
                        No Fabric Assigned
                      </span>
                    )}
                  </h3>
                </div>

                {/* Status Badge */}
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border ${getStatusBadgeClass(
                    beam.status
                  )}`}
                >
                  {BEAM_STATUS_LABELS[beam.status]}
                </span>
              </div>

              {/* Quality & Warp Yarn Details */}
              <div
                className={`grid grid-cols-2 gap-2 text-xs p-2.5 rounded-lg border ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5]'
                    : 'bg-slate-950/60 border-slate-800/80'
                }`}
              >
                <div>
                  <span
                    className={`text-[10px] font-mono block uppercase ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-400'
                    }`}
                  >
                    Fabric Code
                  </span>
                  <span
                    className={`text-xs font-mono font-bold truncate block ${
                      isLight ? 'text-emerald-700' : 'text-emerald-400'
                    }`}
                  >
                    {beam.fabric?.code || '—'}
                  </span>
                </div>
                <div>
                  <span
                    className={`text-[10px] font-mono block uppercase ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-400'
                    }`}
                  >
                    Warp Yarn
                  </span>
                  <span
                    className={`text-xs font-semibold truncate block ${
                      isLight ? 'text-[#30251F]' : 'text-slate-200'
                    }`}
                  >
                    {beam.warpYarn ? `${beam.warpYarn.name} (${beam.warpYarn.denier}D)` : '—'}
                  </span>
                </div>
              </div>

              {/* Length & Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-1.5">
                    {beam.isLowMeters && (
                      <span
                        className={`inline-flex items-center ${
                          isLight ? 'text-amber-700' : 'text-amber-400'
                        }`}
                        title="Low meters alert"
                      >
                        <AlertTriangle size={13} className="animate-pulse" />
                      </span>
                    )}
                    <span
                      className={`text-[11px] ${
                        isLight ? 'text-[#8A786E]' : 'text-slate-400'
                      }`}
                    >
                      Remaining:
                    </span>
                    <span
                      className={`font-bold ${
                        beam.remainingLengthMeters === 0
                          ? isLight
                            ? 'text-[#8A786E]'
                            : 'text-slate-500'
                          : beam.isLowMeters
                            ? isLight
                              ? 'text-amber-700'
                              : 'text-amber-300'
                            : isLight
                              ? 'text-emerald-700'
                              : 'text-emerald-300'
                      }`}
                    >
                      {beam.remainingLengthMeters.toLocaleString()} m
                    </span>
                  </div>
                  <span
                    className={`text-[10px] ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-400'
                    }`}
                  >
                    of {beam.originalLengthMeters.toLocaleString()} m ({Math.round(pctLeft)}%)
                  </span>
                </div>

                <div
                  className={`h-1.5 w-full rounded-full overflow-hidden ${
                    isLight ? 'bg-[#E6E0D8]' : 'bg-slate-800'
                  }`}
                >
                  <div
                    className={`h-full rounded-full transition-all ${
                      beam.isLowMeters
                        ? isLight
                          ? 'bg-amber-600'
                          : 'bg-amber-400'
                        : isLight
                          ? 'bg-emerald-600'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${pctLeft}%` }}
                  />
                </div>

                <div
                  className={`flex items-center justify-between text-[10px] font-mono ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-400'
                  }`}
                >
                  <span>Ends: {beam.ends || '—'}</span>
                  {beam.loadedMachineNumber && (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isLight ? 'text-emerald-700' : 'text-emerald-400'
                      }`}
                    >
                      <Cpu size={11} />
                      <span>Mounted on Loom #{beam.loadedMachineNumber}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons Bar */}
              <div
                className={`pt-2.5 border-t flex items-center justify-between gap-1 ${
                  isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onView(beam)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    isLight
                      ? 'text-[#49372B] hover:text-[#30251F]'
                      : 'text-emerald-400 hover:text-emerald-300'
                  }`}
                >
                  <Eye size={14} />
                  <span>View</span>
                </button>

                <div className="flex items-center gap-1.5">
                  {/* Load / Unload floor buttons */}
                  {canOperate && (
                    <>
                      {!isLoaded && beam.status === BeamStatus.IN_GODOWN && (
                        <button
                          type="button"
                          onClick={() => onLoad(beam)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            isLight
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-400'
                              : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
                          }`}
                          style={isLight ? { color: '#065f46' } : undefined}
                        >
                          <ArrowUpRight size={13} className={isLight ? 'text-emerald-800' : undefined} />
                          <span>Mount</span>
                        </button>
                      )}
                      {isLoaded && (
                        <button
                          type="button"
                          onClick={() => onUnload(beam)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                            isLight
                              ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:border-amber-400'
                              : 'border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
                          }`}
                          style={isLight ? { color: '#92400e' } : undefined}
                        >
                          <ArrowDownLeft size={13} className={isLight ? 'text-amber-800' : undefined} />
                          <span>Unload</span>
                        </button>
                      )}
                    </>
                  )}

                  {/* Edit button */}
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onEdit(beam)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition-colors ${
                        isLight
                          ? 'border-[#D8CEC3] bg-[#F5EBE1] text-[#49372B] hover:bg-[#EAE4DC]'
                          : 'border-slate-700 bg-slate-800 text-slate-200 hover:text-white hover:bg-slate-700'
                      }`}
                    >
                      <Pencil size={12} />
                      <span>Edit</span>
                    </button>
                  )}

                  {/* Soft Toggle */}
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => onToggleStatus(beam)}
                      className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                        beam.isActive
                          ? isLight
                            ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:border-amber-400'
                            : 'border-slate-700 text-slate-400 hover:text-amber-400'
                          : isLight
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:border-emerald-400'
                            : 'border-slate-700 text-slate-400 hover:text-emerald-400'
                      }`}
                      style={
                        isLight
                          ? { color: beam.isActive ? '#92400e' : '#065f46' }
                          : undefined
                      }
                      title={beam.isActive ? 'Deactivate' : 'Activate'}
                    >
                      {beam.isActive ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
                    </button>
                  )}

                  {/* Delete Beam (Admin only) */}
                  {canManage && onDelete && (
                    <button
                      type="button"
                      onClick={() => onDelete(beam)}
                      className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                        isLight
                          ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 hover:border-rose-400'
                          : 'border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'
                      }`}
                      style={isLight ? { color: '#9f1239' } : undefined}
                      title="Delete Beam"
                    >
                      <Trash2 size={14} className={isLight ? 'text-rose-800' : undefined} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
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
                <th className="px-3.5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] w-10 font-mono">
                  #
                </th>
                <th className="px-3.5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] font-mono">
                  M/C No.
                </th>
                <th className="px-3.5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em]">
                  Beam No
                </th>
                <th className="px-3.5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em] font-mono">
                  Pipe No
                </th>
                <th className="px-3.5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em]">
                  Fabric Quality
                </th>
                <th className="px-3.5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em]">
                  Warp Yarn
                </th>
                <th className="px-3.5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.14em] font-mono">
                  Orig. Length
                </th>
                <th className="px-3.5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.14em] font-mono">
                  Remaining
                </th>
                <th className="px-3.5 py-3 text-right text-[11px] font-medium uppercase tracking-[0.14em] font-mono">
                  Ends
                </th>
                <th className="px-3.5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.14em]">
                  Status
                </th>
                <th className="px-3.5 py-3 text-center text-[11px] font-medium uppercase tracking-[0.14em]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className={isLight ? 'divide-y divide-[#E6E0D8]' : 'divide-y divide-slate-800/60'}>
              {beams.map((beam, idx) => {
                const isLoaded = beam.status === BeamStatus.LOADED;

                return (
                  <tr
                    key={beam.id}
                    className={`group transition-colors duration-150 cursor-pointer ${
                      isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/40'
                    }`}
                    onClick={() => onView(beam)}
                  >
                    <td
                      className={`px-3.5 py-3 text-xs font-mono ${
                        isLight ? 'text-[#8A786E]' : 'text-slate-500'
                      }`}
                    >
                      {startIndex + idx}
                    </td>

                    {/* Loaded Machine (1st) */}
                    <td className="px-3.5 py-3 text-xs font-mono">
                      {beam.loadedMachineNumber ? (
                        <span
                          className={`font-bold ${
                            isLight ? 'text-emerald-700' : 'text-emerald-400'
                          }`}
                        >
                          {beam.loadedMachineNumber}
                        </span>
                      ) : (
                        <span className={isLight ? 'text-[#8A786E]' : 'text-slate-600'}>—</span>
                      )}
                    </td>

                    {/* Beam Number (2nd) */}
                    <td className="px-3.5 py-3">
                      <span
                        className={`font-mono text-xs font-bold px-2.5 py-1 rounded-md border ${
                          isLight
                            ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]'
                            : 'border-slate-700 bg-slate-800 text-emerald-300'
                        }`}
                      >
                        {beam.beamNumber}
                      </span>
                    </td>

                    {/* Pipe Number */}
                    <td
                      className={`px-3.5 py-3 font-mono text-xs ${
                        isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                      }`}
                    >
                      {beam.pipeNumber || '—'}
                    </td>

                    {/* Fabric Quality */}
                    <td className="px-3.5 py-3">
                      <div
                        className={`font-semibold text-xs truncate max-w-[150px] transition-colors ${
                          isLight
                            ? 'text-[#30251F] group-hover:text-[#49372B]'
                            : 'text-slate-100 group-hover:text-emerald-300'
                        }`}
                      >
                        {beam.fabric?.name || '—'}
                      </div>
                      {beam.fabric?.code && (
                        <div
                          className={`text-[11px] font-mono ${
                            isLight ? 'text-[#8A786E]' : 'text-slate-400'
                          }`}
                        >
                          {beam.fabric.code}
                        </div>
                      )}
                    </td>

                    {/* Warp Yarn */}
                    <td
                      className={`px-3.5 py-3 text-xs ${
                        isLight ? 'text-[#30251F]' : 'text-slate-300'
                      }`}
                    >
                      <div>{beam.warpYarn?.name || '—'}</div>
                      {beam.warpYarn?.denier && (
                        <div
                          className={`text-[11px] ${
                            isLight ? 'text-[#8A786E]' : 'text-slate-400'
                          }`}
                        >
                          {beam.warpYarn.denier}D ({beam.warpYarn.yarnType})
                        </div>
                      )}
                    </td>

                    {/* Original Length */}
                    <td
                      className={`px-3.5 py-3 text-right font-mono text-xs ${
                        isLight ? 'text-[#49372B]' : 'text-slate-300'
                      }`}
                    >
                      {beam.originalLengthMeters.toLocaleString()} m
                    </td>

                    {/* Remaining Length + Low Meter Alert */}
                    <td className="px-3.5 py-3 text-right font-mono text-xs">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        {beam.isLowMeters && (
                          <span
                            title={`Low Meters Alert! Remaining: ${beam.remainingLengthMeters}m (Threshold: ${beam.alertAtMeters}m)`}
                            className={`inline-flex items-center ${
                              isLight ? 'text-amber-700' : 'text-amber-400'
                            }`}
                          >
                            <AlertTriangle size={12} className="animate-pulse" />
                          </span>
                        )}
                        <span
                          className={`font-semibold ${
                            beam.remainingLengthMeters === 0
                              ? isLight
                                ? 'text-[#8A786E]'
                                : 'text-slate-500'
                              : beam.isLowMeters
                                ? isLight
                                  ? 'text-amber-700 font-bold'
                                  : 'text-amber-300'
                                : isLight
                                  ? 'text-emerald-700 font-bold'
                                  : 'text-emerald-300'
                          }`}
                        >
                          {beam.remainingLengthMeters.toLocaleString()} m
                        </span>
                      </div>
                    </td>

                    {/* Ends */}
                    <td
                      className={`px-3.5 py-3 text-right font-mono text-xs ${
                        isLight ? 'text-[#49372B]' : 'text-slate-300'
                      }`}
                    >
                      {beam.ends}
                    </td>

                    {/* Status */}
                    <td className="px-3.5 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadgeClass(
                          beam.status
                        )}`}
                      >
                        {BEAM_STATUS_LABELS[beam.status]}
                      </span>
                    </td>

                    {/* Actions */}
                    <td
                      className="px-3.5 py-3"
                      onClick={(e) => e.stopPropagation()} // Prevent row click
                    >
                      <div className="flex items-center justify-center gap-1">
                        {/* View */}
                        <button
                          type="button"
                          title="View Details"
                          onClick={() => onView(beam)}
                          className={`p-1.5 rounded-md transition cursor-pointer ${
                            isLight
                              ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                              : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                          }`}
                        >
                          <Eye size={14} />
                        </button>

                        {/* Edit (Admin/Manager only) */}
                        {canManage && (
                          <button
                            type="button"
                            title="Edit Beam"
                            onClick={() => onEdit(beam)}
                            className={`p-1.5 rounded-md transition cursor-pointer ${
                              isLight
                                ? 'text-[#92714F] hover:text-[#49372B] hover:bg-[#F5EBE1]'
                                : 'text-slate-400 hover:text-emerald-300 hover:bg-emerald-400/10'
                            }`}
                          >
                            <Pencil size={14} />
                          </button>
                        )}

                        {/* Load / Unload (Floor operation) */}
                        {canOperate && (
                          <>
                            {!isLoaded && beam.status === BeamStatus.IN_GODOWN && (
                              <button
                                type="button"
                                title="Load onto Loom"
                                onClick={() => onLoad(beam)}
                                className={`p-1.5 rounded-md transition cursor-pointer ${
                                  isLight
                                    ? 'text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100'
                                    : 'text-slate-400 hover:text-emerald-300 hover:bg-emerald-400/10'
                                }`}
                              >
                                <ArrowUpRight size={14} />
                              </button>
                            )}
                            {isLoaded && (
                              <button
                                type="button"
                                title="Unload from Loom"
                                onClick={() => onUnload(beam)}
                                className={`p-1.5 rounded-md transition cursor-pointer ${
                                  isLight
                                    ? 'text-amber-700 hover:text-amber-900 hover:bg-amber-100'
                                    : 'text-slate-400 hover:text-amber-300 hover:bg-amber-400/10'
                                }`}
                              >
                                <ArrowDownLeft size={14} />
                              </button>
                            )}
                          </>
                        )}

                        {/* Soft Toggle (Admin only) */}
                        {canManage && (
                          <button
                            type="button"
                            title={beam.isActive ? 'Deactivate Beam' : 'Activate Beam'}
                            onClick={() => onToggleStatus(beam)}
                            className={`p-1.5 rounded-md transition cursor-pointer ${
                              beam.isActive
                                ? isLight
                                  ? 'text-amber-700 hover:text-amber-900 hover:bg-amber-100'
                                  : 'text-slate-400 hover:text-amber-400 hover:bg-amber-400/10'
                                : isLight
                                  ? 'text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100'
                                  : 'text-slate-400 hover:text-emerald-400 hover:bg-emerald-400/10'
                            }`}
                          >
                            {beam.isActive ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                          </button>
                        )}

                        {/* Delete (Admin only) */}
                        {canManage && onDelete && (
                          <button
                            type="button"
                            title="Delete Beam"
                            onClick={() => onDelete(beam)}
                            className={`p-1.5 rounded-md transition cursor-pointer ${
                              isLight
                                ? 'text-rose-700 hover:text-rose-900 hover:bg-rose-100'
                                : 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/10'
                            }`}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};
