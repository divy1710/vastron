import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowUpRight,
  ArrowDownLeft,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import type { Beam } from '../types/beam.types';
import { BeamStatus } from '../types/beam.types';
import { MachineService } from '@/features/machine/services/machine.service';
import type { Machine } from '@/features/machine/types/machine.types';

interface BeamLoadDialogProps {
  beam: Beam | null;
  mode: 'load' | 'unload';
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onLoadSubmit: (machineNumber?: string, notes?: string, loadedAt?: string) => Promise<void>;
  onUnloadSubmit: (
    outcomeStatus: BeamStatus.IN_GODOWN | BeamStatus.FINISHED | BeamStatus.SHORTAGE,
    endingMeters?: number,
    notes?: string,
    unloadedAt?: string,
  ) => Promise<void>;
}

export const BeamLoadDialog: React.FC<BeamLoadDialogProps> = ({
  beam,
  mode,
  isOpen,
  isSubmitting,
  onClose,
  onLoadSubmit,
  onUnloadSubmit,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [machineNumber, setMachineNumber] = useState('');
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loadingMachines, setLoadingMachines] = useState(false);
  const [loadedAt, setLoadedAt] = useState('');
  const [unloadedAt, setUnloadedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [outcomeStatus, setOutcomeStatus] = useState<
    BeamStatus.IN_GODOWN | BeamStatus.FINISHED | BeamStatus.SHORTAGE
  >(BeamStatus.IN_GODOWN);
  const [endingMeters, setEndingMeters] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (beam && isOpen) {
      setMachineNumber(beam.loadedMachineNumber || '');
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const nowLocal = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
      setLoadedAt(nowLocal);
      setUnloadedAt(nowLocal);
      setNotes('');
      setEndingMeters(beam.remainingLengthMeters);
      setOutcomeStatus(
        beam.remainingLengthMeters === 0 ? BeamStatus.FINISHED : BeamStatus.IN_GODOWN,
      );
      setError(null);

      if (mode === 'load') {
        let cancelled = false;
        setLoadingMachines(true);
        MachineService.getMachines({
          isActive: true,
          limit: 200,
          sortBy: 'machineNumber',
          sortOrder: 'asc',
        })
          .then((res) => {
            if (!cancelled) setMachines(res.machines || []);
          })
          .catch(() => {
            if (!cancelled) setMachines([]);
          })
          .finally(() => {
            if (!cancelled) setLoadingMachines(false);
          });
        return () => {
          cancelled = true;
        };
      }
    }
    return undefined;
  }, [beam, isOpen, mode]);

  if (!isOpen || !beam) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'load') {
      const isoLoadedAt = loadedAt ? new Date(loadedAt).toISOString() : undefined;
      await onLoadSubmit(machineNumber.trim() || undefined, notes.trim() || undefined, isoLoadedAt);
    } else {
      if (endingMeters < 0) {
        setError('Ending meters cannot be negative');
        return;
      }
      if (endingMeters > beam.remainingLengthMeters) {
        setError(
          `Ending meters (${endingMeters}m) cannot exceed remaining meters (${beam.remainingLengthMeters}m)`,
        );
        return;
      }
      const isoUnloadedAt = unloadedAt ? new Date(unloadedAt).toISOString() : undefined;
      await onUnloadSubmit(outcomeStatus, endingMeters, notes.trim() || undefined, isoUnloadedAt);
    }
  };

  const isLoad = mode === 'load';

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
                  ? isLoad
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                    : 'bg-amber-50 text-amber-800 border border-amber-300'
                  : isLoad
                    ? 'bg-emerald-500/10 text-emerald-400'
                    : 'bg-amber-500/10 text-amber-400'
              }`}
            >
              {isLoad ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
            </div>
            <div>
              <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                {isLoad ? 'Load Beam onto Machine' : 'Unload Beam from Machine'}
              </h3>
              <p className={`text-xs font-mono font-medium ${isLight ? 'text-[#49372B]' : 'text-slate-400'}`}>
                Beam: {beam.beamNumber}
              </p>
            </div>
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className={`flex items-center gap-2 p-3 rounded-xl border text-xs ${
              isLight ? 'bg-rose-50 border-rose-300 text-rose-800 font-medium' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}>
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isLoad ? (
            <>
              <div>
                <label className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}>
                  Loom / Machine Number <span className={`font-normal ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>(Optional)</span>
                </label>
                <select
                  value={machineNumber}
                  onChange={(e) => setMachineNumber(e.target.value)}
                  disabled={isSubmitting || loadingMachines}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 transition cursor-pointer ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]/20'
                      : 'bg-slate-800/80 border-slate-700 text-slate-100 focus:ring-emerald-500/20'
                  }`}
                >
                  <option value="">
                    {loadingMachines ? 'Loading machines...' : 'Select Loom / Machine...'}
                  </option>
                  {machines.map((m) => {
                    const occupied = Boolean(m.loadedBeamId && m.loadedBeamId !== beam.id);
                    const inMaint = m.status === 'MAINTENANCE';
                    const disabled = occupied || inMaint;
                    return (
                      <option key={m.id} value={m.machineNumber} disabled={disabled}>
                        {m.machineNumber}
                        {m.name ? ` — ${m.name}` : ''}
                        {occupied && m.loadedBeam ? ` (Loaded: ${m.loadedBeam.beamNumber})` : ''}
                        {inMaint ? ' (Maintenance)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}>
                  Mount Date &amp; Time <span className="text-rose-400">*</span>
                </label>
                <input
                  type="datetime-local"
                  required
                  value={loadedAt}
                  onChange={(e) => setLoadedAt(e.target.value)}
                  disabled={isSubmitting}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 transition ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]/20'
                      : 'bg-slate-800/80 border-slate-700 text-slate-100 focus:ring-emerald-500/20'
                  }`}
                />
              </div>

              <div className={`p-3 rounded-xl border text-xs space-y-1 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#6B5B52]' : 'bg-slate-800/40 border-slate-700/50 text-slate-400'
              }`}>
                <div>
                  Starting meters: <strong className={`font-mono ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{beam.remainingLengthMeters} m</strong>
                </div>
                <div>
                  Quality: <strong className={isLight ? 'text-[#30251F]' : 'text-slate-200'}>{beam.fabric?.name || '—'}</strong>
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}>
                  Ending Remaining Meters <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max={beam.remainingLengthMeters}
                  value={endingMeters}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setEndingMeters(val);
                    if (val === 0) setOutcomeStatus(BeamStatus.FINISHED);
                  }}
                  disabled={isSubmitting}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 transition ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]/20'
                      : 'bg-slate-800/80 border-slate-700 text-slate-100 focus:ring-amber-500/20'
                  }`}
                />
                <span className={`text-[11px] mt-1 block ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  Current: {beam.remainingLengthMeters}m | Used this run:{' '}
                  {Math.max(0, beam.remainingLengthMeters - endingMeters)}m
                </span>
              </div>

              <div>
                <label className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}>
                  Outcome Status <span className="text-rose-400">*</span>
                </label>
                <select
                  value={outcomeStatus}
                  onChange={(e) =>
                    setOutcomeStatus(
                      e.target.value as
                        | BeamStatus.IN_GODOWN
                        | BeamStatus.FINISHED
                        | BeamStatus.SHORTAGE,
                    )
                  }
                  disabled={isSubmitting}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 transition ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]/20'
                      : 'bg-slate-800/80 border-slate-700 text-slate-100 focus:ring-amber-500/20'
                  }`}
                >
                  <option value={BeamStatus.FINISHED}>Bhidan</option>
                  <option value={BeamStatus.IN_GODOWN}>Partial</option>
                </select>
              </div>

              <div>
                <label className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}>
                  Unload Date &amp; Time <span className="text-rose-400">*</span>
                </label>
                <input
                  type="datetime-local"
                  required
                  value={unloadedAt}
                  onChange={(e) => setUnloadedAt(e.target.value)}
                  disabled={isSubmitting}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 transition ${
                    isLight
                      ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]/20'
                      : 'bg-slate-800/80 border-slate-700 text-slate-100 focus:ring-amber-500/20'
                  }`}
                />
              </div>
            </>
          )}

          <div>
            <label className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
              isLight ? 'text-[#49372B]' : 'text-slate-300'
            }`}>
              Event Notes <span className={`font-normal ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>(Optional)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Add loading or unloading remarks…"
              disabled={isSubmitting}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 resize-none transition ${
                isLight
                  ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-[#B08D62]/20'
                  : 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:ring-teal-500/20'
              }`}
            />
          </div>

          {/* Actions */}
          <div className={`flex items-center justify-end gap-3 pt-3 border-t ${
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
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-semibold text-sm transition shadow-sm cursor-pointer ${
                isLoad
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {isSubmitting && <Loader2 size={15} className="animate-spin" />}
              {isLoad ? 'Confirm Load' : 'Confirm Unload'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
