import React, { useState, useEffect } from 'react';
import { X, Loader2, Disc, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import type { Machine, MachineLoadBeamInput } from '../types/machine.types';
import { MachineService, type AvailableBeamOption } from '../services/machine.service';

interface MachineLoadBeamDialogProps {
  isOpen: boolean;
  onClose: () => void;
  machine: Machine | null;
  onSubmit: (machineId: string, data: MachineLoadBeamInput) => Promise<void>;
}

export const MachineLoadBeamDialog: React.FC<MachineLoadBeamDialogProps> = ({
  isOpen,
  onClose,
  machine,
  onSubmit,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const [beamId, setBeamId] = useState('');
  const [loadedAt, setLoadedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [availableBeams, setAvailableBeams] = useState<AvailableBeamOption[]>([]);
  const [loadingBeams, setLoadingBeams] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !machine) return;

    let mounted = true;
    setLoadingBeams(true);
    setBeamId('');
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    setLoadedAt(
      `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`,
    );
    setNotes('');
    setError(null);

    MachineService.getAvailableBeams()
      .then((beams) => {
        if (mounted) setAvailableBeams(beams);
      })
      .catch(() => {
        toast.error('Failed to load available godown beams.');
      })
      .finally(() => {
        if (mounted) setLoadingBeams(false);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen, machine]);

  if (!isOpen || !machine) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!beamId) {
      setError('Please select a beam to load onto the machine.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(machine.id, {
        beamId,
        notes: notes.trim() || undefined,
        loadedAt: loadedAt ? new Date(loadedAt).toISOString() : undefined,
      });
      toast.success(`Beam loaded onto machine ${machine.machineNumber} successfully.`);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load beam';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedBeam = availableBeams.find((b) => b.id === beamId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
      }`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between ${
          isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/40'
        }`}>
          <div>
            <h2 className={`text-base font-bold font-display flex items-center gap-2 ${
              isLight ? 'text-[#30251F]' : 'text-slate-100'
            }`}>
              <Disc size={17} className={isLight ? 'text-emerald-700' : 'text-teal-400'} />
              Load Beam onto {machine.machineNumber}
            </h2>
            <p className={`text-xs mt-0.5 ${
              isLight ? 'text-[#8A786E]' : 'text-slate-400'
            }`}>
              Assign an available Godown beam to this active loom.
            </p>
          </div>
          <button
            onClick={onClose}
            className={`p-1 rounded-lg transition cursor-pointer ${
              isLight ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              isLight ? 'bg-rose-50 border-rose-300 text-rose-800 font-medium' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}>
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Machine Info Card */}
          <div className={`p-3 rounded-xl border text-xs space-y-1 ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-800/40 border-slate-800'
          }`}>
            <div className="flex justify-between">
              <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Machine:</span>
              <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                {machine.machineNumber} — {machine.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className={isLight ? 'text-[#8A786E]' : 'text-slate-400'}>Fabric Quality:</span>
              <span className={`font-semibold ${isLight ? 'text-[#49372B]' : 'text-teal-400'}`}>
                {machine.fabric ? `${machine.fabric.name} (${machine.fabric.code})` : 'Unassigned'}
              </span>
            </div>
          </div>

          {/* Beam Dropdown */}
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${
              isLight ? 'text-[#49372B]' : 'text-slate-300'
            }`}>
              Select Available Beam <span className="text-rose-500">*</span>
            </label>
            {loadingBeams ? (
              <div className={`flex items-center gap-2 text-xs py-2 ${
                isLight ? 'text-[#8A786E]' : 'text-slate-400'
              }`}>
                <Loader2 size={14} className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-teal-400'}`} />
                <span>Loading available godown beams...</span>
              </div>
            ) : availableBeams.length === 0 ? (
              <div className={`p-3 rounded-xl border text-xs font-medium ${
                isLight ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
              }`}>
                No available beams currently in Godown. Please create or finish beams first.
              </div>
            ) : (
              <select
                value={beamId}
                onChange={(e) => setBeamId(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none transition cursor-pointer ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                    : 'bg-slate-800/80 border-slate-700 text-slate-100 focus:border-teal-500'
                }`}
                required
              >
                <option value="">Select a beam...</option>
                {availableBeams.map((b) => (
                  <option key={b.id} value={b.id}>
                    Beam {b.beamNumber} {b.pipeNumber ? `(${b.pipeNumber})` : ''} — {b.remainingLengthMeters.toLocaleString()} m
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Starting Meters preview */}
          {selectedBeam && (
            <div className={`p-3 rounded-xl border text-xs ${
              isLight ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-teal-500/10 border-teal-500/20'
            }`}>
              <span className={`font-semibold ${isLight ? 'text-emerald-900' : 'text-teal-300'}`}>Starting Meters:</span>{' '}
              <span className={`font-mono font-bold ${isLight ? 'text-emerald-950' : 'text-slate-100'}`}>
                {selectedBeam.remainingLengthMeters.toLocaleString()} m
              </span>
            </div>
          )}

          {/* Mount Date & Time */}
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
              disabled={submitting}
              className={`w-full px-3.5 py-2 rounded-xl border text-xs focus:outline-none transition ${
                isLight
                  ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                  : 'bg-slate-800/80 border-slate-700 text-slate-100 focus:border-teal-500'
              }`}
            />
          </div>

          {/* Notes */}
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${
              isLight ? 'text-[#49372B]' : 'text-slate-300'
            }`}>
              Loading Notes / Remarks
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Loaded for Shift A by operator"
              className={`w-full px-3 py-2 rounded-xl border text-xs resize-none transition focus:outline-none ${
                isLight
                  ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                  : 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder-slate-500 focus:border-teal-500'
              }`}
            />
          </div>

          {/* Footer Actions */}
          <div className={`pt-3 border-t flex items-center justify-end gap-3 ${
            isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
          }`}>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                isLight ? 'text-[#6B5B52] hover:bg-[#F2EFEB]' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || availableBeams.length === 0 || !beamId}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                isLight
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                  : 'bg-teal-400 hover:bg-teal-300 text-slate-950 shadow-lg shadow-teal-500/20'
              }`}
            >
              {submitting && <Loader2 size={13} className="animate-spin" />}
              Confirm &amp; Load Beam
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
