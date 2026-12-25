import React, { useEffect, useState } from 'react';
import {
  X,
  Disc,
  AlertTriangle,
  History,
  Layers,
  Ruler,
  Clock,
  Loader2,
} from 'lucide-react';
import type { Beam, BeamHistory } from '../types/beam.types';
import {
  BEAM_STATUS_COLORS,
  BEAM_STATUS_LABELS,
  BeamStatus,
} from '../types/beam.types';
import { BeamService } from '../services/beam.service';
import { useTheme } from '@/context/ThemeContext';
import { formatDateDDMMYY } from '@/utils/dateFormat';

interface BeamDetailDialogProps {
  beam: Beam | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (beam: Beam) => void;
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

export const BeamDetailDialog: React.FC<BeamDetailDialogProps> = ({
  beam,
  isOpen,
  onClose,
  onEdit,
  canManage,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [history, setHistory] = useState<BeamHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (isOpen && beam) {
      setHistoryLoading(true);
      BeamService.getBeamHistory(beam.id)
        .then((res) => setHistory(res))
        .catch(() => setHistory([]))
        .finally(() => setHistoryLoading(false));
    }
  }, [isOpen, beam]);

  if (!isOpen || !beam) return null;

  const usedLength = Math.max(0, beam.originalLengthMeters - beam.remainingLengthMeters);
  const percentUsed =
    beam.originalLengthMeters > 0
      ? Math.min(100, Math.round((usedLength / beam.originalLengthMeters) * 100))
      : 0;

  const getStatusBadge = (status: BeamStatus) => {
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
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fade-in ${
        isLight ? 'bg-[#30251F]/40' : 'bg-black/70'
      }`}
    >
      <div
        className={`w-full max-w-2xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] transition-colors ${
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
              <Disc size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3
                  className={`text-lg font-bold font-mono ${
                    isLight ? 'text-[#30251F]' : 'text-slate-100'
                  }`}
                >
                  {beam.beamNumber}
                </h3>
                {beam.pipeNumber && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full border font-mono ${
                      isLight
                        ? 'border-[#D8CEC3] bg-white text-[#6B5B52]'
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                  >
                    Pipe: {beam.pipeNumber}
                  </span>
                )}
              </div>
              <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                {beam.fabric?.name || 'Beam Details'}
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
          {/* Status & Low-Meter Banner */}
          <div
            className={`flex items-center justify-between p-3.5 rounded-xl border ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'bg-slate-800/40 border-slate-700/50'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${getStatusBadge(
                  beam.status
                )}`}
              >
                {BEAM_STATUS_LABELS[beam.status]}
              </span>
              {beam.loadedMachineNumber && (
                <span
                  className={`text-xs font-mono font-semibold ${
                    isLight ? 'text-emerald-700' : 'text-emerald-400'
                  }`}
                >
                  Loaded on: <strong className="font-bold">Loom #{beam.loadedMachineNumber}</strong>
                </span>
              )}
            </div>

            {beam.isLowMeters && (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                  isLight
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'text-amber-300 bg-amber-500/15 border-amber-500/30'
                }`}
              >
                <AlertTriangle size={13} className={isLight ? 'text-amber-700' : 'text-amber-400'} />
                Low Meters (Remaining &le; {beam.alertAtMeters}m)
              </span>
            )}
          </div>

          {/* Meter Progress Bar */}
          <div
            className={`p-4 rounded-xl border ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'bg-slate-800/30 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between text-xs mb-2">
              <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>
                Production Progress
              </span>
              <span
                className={`font-mono font-bold ${
                  isLight ? 'text-[#30251F]' : 'text-slate-200'
                }`}
              >
                {percentUsed}% Consumed
              </span>
            </div>
            <div
              className={`w-full h-2 rounded-full overflow-hidden ${
                isLight ? 'bg-[#E6E0D8]' : 'bg-slate-800'
              }`}
            >
              <div
                className={`h-full transition-all duration-300 ${
                  beam.isLowMeters
                    ? isLight
                      ? 'bg-amber-600'
                      : 'bg-amber-400'
                    : isLight
                      ? 'bg-emerald-600'
                      : 'bg-emerald-400'
                }`}
                style={{ width: `${percentUsed}%` }}
              />
            </div>
            <div
              className={`grid grid-cols-3 gap-2 mt-3 pt-3 border-t text-center ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800/60'
              }`}
            >
              <div>
                <div
                  className={`text-[10px] uppercase tracking-wider ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-500'
                  }`}
                >
                  Original
                </div>
                <div
                  className={`font-mono text-xs font-semibold mt-0.5 ${
                    isLight ? 'text-[#30251F]' : 'text-slate-200'
                  }`}
                >
                  {beam.originalLengthMeters.toLocaleString()} m
                </div>
              </div>
              <div>
                <div
                  className={`text-[10px] uppercase tracking-wider ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-500'
                  }`}
                >
                  Used
                </div>
                <div
                  className={`font-mono text-xs font-semibold mt-0.5 ${
                    isLight ? 'text-[#6B5B52]' : 'text-slate-300'
                  }`}
                >
                  {usedLength.toLocaleString()} m
                </div>
              </div>
              <div>
                <div
                  className={`text-[10px] uppercase tracking-wider ${
                    isLight ? 'text-[#8A786E]' : 'text-slate-500'
                  }`}
                >
                  Remaining
                </div>
                <div
                  className={`font-mono text-xs font-bold mt-0.5 ${
                    beam.isLowMeters
                      ? isLight
                        ? 'text-amber-700'
                        : 'text-amber-400'
                      : isLight
                        ? 'text-emerald-700'
                        : 'text-emerald-400'
                  }`}
                >
                  {beam.remainingLengthMeters.toLocaleString()} m
                </div>
              </div>
            </div>
          </div>

          {/* Quality & Specifications */}
          <div>
            <p
              className={`text-[10px] font-bold tracking-widest uppercase mb-2 flex items-center gap-1.5 ${
                isLight ? 'text-[#92714F]' : 'text-slate-500'
              }`}
            >
              <Layers size={11} /> Quality &amp; Yarn
            </p>
            <div
              className={`rounded-xl overflow-hidden border ${
                isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800/60'
              }`}
            >
              <DetailRow
                label="Fabric Quality"
                value={
                  beam.fabric ? (
                    <span>
                      {beam.fabric.name}{' '}
                      <span
                        className={`font-mono text-xs font-semibold ${
                          isLight ? 'text-emerald-700' : 'text-emerald-400'
                        }`}
                      >
                        ({beam.fabric.code})
                      </span>
                    </span>
                  ) : null
                }
                isLight={isLight}
              />
              <DetailRow
                label="Warp Yarn"
                value={
                  beam.warpYarn
                    ? `${beam.warpYarn.name} (${beam.warpYarn.denier}D, ${beam.warpYarn.yarnType})`
                    : null
                }
                isLight={isLight}
              />
              <DetailRow label="Total Ends" value={beam.ends} isLight={isLight} />
              {(beam.ppi ?? beam.fabric?.ppi) !== undefined && (
                <DetailRow label="PPI" value={beam.ppi ?? beam.fabric?.ppi} isLight={isLight} />
              )}
              {beam.widthInches && (
                <DetailRow
                  label="Beam Width"
                  value={`${beam.widthInches} inches`}
                  isLight={isLight}
                />
              )}
            </div>
          </div>

          {/* Location & Machine Allocation */}
          <div>
            <p
              className={`text-[10px] font-bold tracking-widest uppercase mb-2 flex items-center gap-1.5 ${
                isLight ? 'text-[#92714F]' : 'text-slate-500'
              }`}
            >
              <Ruler size={11} /> Floor Allocation
            </p>
            <div
              className={`rounded-xl overflow-hidden border ${
                isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800/60'
              }`}
            >
              <DetailRow
                label="Current Location"
                value={
                  beam.loadedMachineNumber ? (
                    <span
                      className={`font-semibold ${
                        isLight ? 'text-emerald-700' : 'text-emerald-400'
                      }`}
                    >
                      Loom #{beam.loadedMachineNumber}
                    </span>
                  ) : (
                    'Godown Storage'
                  )
                }
                isLight={isLight}
              />
              {beam.loadedAt && (
                <DetailRow
                  label="Mounted At"
                  value={new Date(beam.loadedAt).toLocaleString()}
                  isLight={isLight}
                />
              )}
              {beam.unloadedAt && (
                <DetailRow
                  label="Unloaded At"
                  value={new Date(beam.unloadedAt).toLocaleString()}
                  isLight={isLight}
                />
              )}
            </div>
          </div>

          {/* Warping Remarks / Notes */}
          {beam.notes && (
            <div>
              <p
                className={`text-[10px] font-bold tracking-widest uppercase mb-2 ${
                  isLight ? 'text-[#92714F]' : 'text-slate-500'
                }`}
              >
                Notes &amp; Remarks
              </p>
              <div
                className={`p-3.5 rounded-xl text-xs leading-relaxed border ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#6B5B52]'
                    : 'bg-white/[0.03] border-white/[0.05] text-slate-300'
                }`}
              >
                {beam.notes}
              </div>
            </div>
          )}

          {/* Machine Allocation History */}
          <div>
            <p
              className={`text-[10px] font-bold tracking-widest uppercase mb-2 flex items-center gap-1.5 ${
                isLight ? 'text-[#92714F]' : 'text-slate-500'
              }`}
            >
              <History size={11} /> Loom Mount History ({history.length})
            </p>

            {historyLoading ? (
              <div
                className={`flex items-center justify-center p-6 rounded-xl border ${
                  isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800'
                }`}
              >
                <Loader2
                  size={16}
                  className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}
                />
              </div>
            ) : history.length === 0 ? (
              <div
                className={`p-4 rounded-xl border text-center text-xs ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#8A786E]'
                    : 'border-slate-800 bg-slate-800/20 text-slate-500'
                }`}
              >
                No historical loom allocations recorded for this beam yet.
              </div>
            ) : (
              <div
                className={`rounded-xl overflow-hidden border ${
                  isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800/60'
                }`}
              >
                <table className="w-full text-left text-xs">
                  <thead
                    className={`text-[10px] uppercase tracking-wider border-b ${
                      isLight
                        ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#92714F]'
                        : 'border-slate-800 bg-slate-800/40 text-slate-400'
                    }`}
                  >
                    <tr>
                      <th className="p-2.5">Event Date</th>
                      <th className="p-2.5">Machine</th>
                      <th className="p-2.5">Meters</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody
                    className={
                      isLight ? 'divide-y divide-[#E6E0D8]' : 'divide-y divide-slate-800/40'
                    }
                  >
                    {history.map((h) => (
                      <tr
                        key={h.id}
                        className={isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/20'}
                      >
                        <td className={`p-2.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>
                          {formatDateDDMMYY(h.loadedAt)}
                        </td>
                        <td
                          className={`p-2.5 font-mono font-semibold ${
                            isLight ? 'text-emerald-700' : 'text-emerald-300'
                          }`}
                        >
                          {h.machineNumber || '—'}
                        </td>
                        <td
                          className={`p-2.5 font-mono ${
                            isLight ? 'text-[#30251F]' : 'text-slate-300'
                          }`}
                        >
                          {h.startingMeters} m
                          {h.endingMeters !== undefined && ` → ${h.endingMeters} m`}
                        </td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusBadge(
                              h.status
                            )}`}
                          >
                            {BEAM_STATUS_LABELS[h.status]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Audit Information */}
          <div
            className={`pt-2 text-[11px] flex items-center justify-between border-t ${
              isLight ? 'border-[#E6E0D8] text-[#8A786E]' : 'border-slate-800/60 text-slate-500'
            }`}
          >
            <span className="flex items-center gap-1">
              <Clock size={11} /> Created: {new Date(beam.createdAt).toLocaleString()}
            </span>
            <span>Updated: {new Date(beam.updatedAt).toLocaleString()}</span>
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
            className={`px-4 py-2 text-sm font-semibold rounded-lg border transition ${
              isLight
                ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
          >
            Close
          </button>
          {canManage && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(beam);
              }}
              className={`px-4 py-2 text-sm rounded-lg font-semibold transition cursor-pointer ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-xs'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              Edit Beam
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
