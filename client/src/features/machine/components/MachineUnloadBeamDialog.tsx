import React, { useState, useEffect } from 'react';
import { X, Loader2, Disc, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import type { Machine, MachineUnloadBeamInput } from '../types/machine.types';

interface MachineUnloadBeamDialogProps {
  isOpen: boolean;
  onClose: () => void;
  machine: Machine | null;
  onSubmit: (machineId: string, data: MachineUnloadBeamInput) => Promise<void>;
}

export const MachineUnloadBeamDialog: React.FC<MachineUnloadBeamDialogProps> = ({
  isOpen,
  onClose,
  machine,
  onSubmit,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const currentRemaining = machine?.loadedBeam?.remainingLengthMeters ?? 0;

  const [endingMeters, setEndingMeters] = useState<number | ''>(currentRemaining);
  const [outcomeStatus, setOutcomeStatus] = useState<'IN_GODOWN' | 'FINISHED' | 'SHORTAGE'>(
    'IN_GODOWN',
  );
  const [unloadedAt, setUnloadedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (machine?.loadedBeam) {
      setEndingMeters(machine.loadedBeam.remainingLengthMeters);
      setOutcomeStatus('IN_GODOWN');
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      setUnloadedAt(
        `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`,
      );
      setNotes('');
      setError(null);
    }
  }, [machine, isOpen]);

  if (!isOpen || !machine || !machine.loadedBeam) return null;

  const usedMeters =
    typeof endingMeters === 'number'
      ? Math.max(0, currentRemaining - endingMeters)
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machine?.loadedBeam) return;
    setError(null);

    if (typeof endingMeters !== 'number' || endingMeters < 0) {
      setError('Ending meters must be a non-negative number.');
      return;
    }

    if (endingMeters > currentRemaining) {
      setError(
        `Ending meters (${endingMeters} m) cannot exceed current remaining meters (${currentRemaining} m).`,
      );
      return;
    }

    const beamNumber = machine.loadedBeam.beamNumber;
    setSubmitting(true);
    try {
      await onSubmit(machine.id, {
        endingMeters,
        outcomeStatus,
        notes: notes.trim() || undefined,
        unloadedAt: unloadedAt ? new Date(unloadedAt).toISOString() : undefined,
      });
      toast.success(
        `Beam ${beamNumber} successfully unloaded from ${machine.machineNumber}.`,
      );
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to unload beam';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-150 ${
        isLight ? 'bg-black/50' : 'bg-slate-950/80'
      }`}
    >
      <div
        className={`w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col border ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        {/* Header */}
        <div
          className={`px-6 py-4 border-b flex items-center justify-between ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'border-slate-800 bg-slate-950/40'
          }`}
        >
          <div>
            <h2
              className={`text-base font-bold font-display flex items-center gap-2 ${
                isLight ? 'text-[#30251F]' : 'text-slate-100'
              }`}
            >
              <Disc size={17} className={isLight ? 'text-rose-600' : 'text-rose-400'} />
              Unload Beam from {machine.machineNumber}
            </h2>
            <p className={`text-xs mt-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
              Record final cut/doff meters and choose the beam outcome status.
            </p>
          </div>
          <button
            onClick={onClose}
            className={`p-1 rounded-lg transition ${
              isLight
                ? 'text-[#8A786E] hover:text-[#30251F] hover:bg-[#F5EBE1]'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                isLight
                  ? 'bg-rose-50 border border-rose-200 text-rose-800'
                  : 'bg-rose-500/10 border border-rose-500/20 text-rose-400'
              }`}
            >
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Loaded Beam Info */}
          <div
            className={`p-3 rounded-xl border text-xs space-y-1.5 ${
              isLight
                ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#30251F]'
                : 'bg-slate-800/40 border-slate-800 text-slate-100'
            }`}
          >
            <div className="flex justify-between">
              <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Beam Number:</span>
              <span
                className={`font-mono font-bold ${
                  isLight ? 'text-[#49372B]' : 'text-teal-300'
                }`}
              >
                {machine.loadedBeam.beamNumber}
              </span>
            </div>
            <div className="flex justify-between">
              <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Original Length:</span>
              <span className={`font-mono ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                {machine.loadedBeam.originalLengthMeters.toLocaleString()} m
              </span>
            </div>
            <div className="flex justify-between">
              <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Current Remaining:</span>
              <span className={`font-mono font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                {currentRemaining.toLocaleString()} m
              </span>
            </div>
          </div>

          {/* Ending Meters */}
          <div>
            <label
              className={`block text-xs font-semibold mb-1.5 ${
                isLight ? 'text-[#30251F]' : 'text-slate-300'
              }`}
            >
              Ending Meter Reading (Meters Remaining on Beam) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="any"
              min="0"
              max={currentRemaining}
              value={endingMeters}
              onChange={(e) =>
                setEndingMeters(e.target.value === '' ? '' : Number(e.target.value))
              }
              className={`w-full px-3 py-2 rounded-xl text-xs font-mono transition focus:outline-none ${
                isLight
                  ? 'bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] focus:border-[#49372B] focus:ring-1 focus:ring-[#B08D62]'
                  : 'bg-slate-800/80 border border-slate-700 text-slate-100 focus:border-teal-500'
              }`}
              required
            />
            <div
              className={`mt-1 flex items-center justify-between text-[11px] ${
                isLight ? 'text-[#8A786E]' : 'text-slate-400'
              }`}
            >
              <span>Produced / Used Meters:</span>
              <span
                className={`font-mono font-bold ${
                  isLight ? 'text-emerald-700' : 'text-teal-400'
                }`}
              >
                {usedMeters.toLocaleString()} m
              </span>
            </div>
          </div>

          {/* Outcome Status */}
          <div>
            <label
              className={`block text-xs font-semibold mb-1.5 ${
                isLight ? 'text-[#30251F]' : 'text-slate-300'
              }`}
            >
              Beam Outcome Status <span className="text-rose-500">*</span>
            </label>
            <select
              value={outcomeStatus}
              onChange={(e) =>
                setOutcomeStatus(e.target.value as 'IN_GODOWN' | 'FINISHED' | 'SHORTAGE')
              }
              className={`w-full px-3 py-2 rounded-xl text-xs transition cursor-pointer focus:outline-none ${
                isLight
                  ? 'bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                  : 'bg-slate-800/80 border border-slate-700 text-slate-100 focus:border-teal-500'
              }`}
            >
              <option value="FINISHED">Bhidan</option>
              <option value="IN_GODOWN">Partial</option>
            </select>
          </div>

          {/* Unload Date & Time */}
          <div>
            <label
              className={`block text-xs font-semibold mb-1.5 ${
                isLight ? 'text-[#30251F]' : 'text-slate-300'
              }`}
            >
              Unload Date &amp; Time <span className="text-rose-500">*</span>
            </label>
            <input
              type="datetime-local"
              required
              value={unloadedAt}
              onChange={(e) => setUnloadedAt(e.target.value)}
              disabled={submitting}
              className={`w-full px-3 py-2 rounded-xl text-xs transition focus:outline-none ${
                isLight
                  ? 'bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                  : 'bg-slate-800/80 border border-slate-700 text-slate-100 focus:border-teal-500'
              }`}
            />
          </div>

          {/* Notes */}
          <div>
            <label
              className={`block text-xs font-semibold mb-1.5 ${
                isLight ? 'text-[#30251F]' : 'text-slate-300'
              }`}
            >
              Unloading Notes / Remarks
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Doffed beam at shift end"
              className={`w-full px-3 py-2 rounded-xl text-xs transition resize-none focus:outline-none ${
                isLight
                  ? 'bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] placeholder-[#8A786E] focus:border-[#49372B]'
                  : 'bg-slate-800/80 border border-slate-700 text-slate-100 placeholder-slate-500 focus:border-teal-500'
              }`}
            />
          </div>

          {/* Footer Actions */}
          <div
            className={`pt-3 border-t flex items-center justify-end gap-3 ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                isLight
                  ? 'text-[#6B5B52] hover:bg-[#F5EBE1]'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold text-white transition disabled:opacity-50 ${
                isLight
                  ? 'bg-rose-600 hover:bg-rose-700 shadow-md'
                  : 'bg-rose-500 hover:bg-rose-600 shadow-lg shadow-rose-500/20'
              }`}
            >
              {submitting && <Loader2 size={13} className="animate-spin" />}
              Confirm & Unload
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
