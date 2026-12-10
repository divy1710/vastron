import React, { useState } from 'react';
import { X, Loader2, Play, Square, Wrench, AlertCircle } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import type { Machine, UpdateMachineStatusInput } from '../types/machine.types';
import { MachineStatus } from '../types/machine.types';

interface MachineStatusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  machine: Machine | null;
  onSubmit: (machineId: string, data: UpdateMachineStatusInput) => Promise<void>;
}

export const MachineStatusDialog: React.FC<MachineStatusDialogProps> = ({
  isOpen,
  onClose,
  machine,
  onSubmit,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [selectedStatus, setSelectedStatus] = useState<MachineStatus>(
    machine?.status || MachineStatus.STOPPED,
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (machine) {
      setSelectedStatus(machine.status);
      setNotes('');
      setError(null);
    }
  }, [machine, isOpen]);

  if (!isOpen || !machine) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await onSubmit(machine.id, {
        status: selectedStatus,
        notes: notes.trim() || undefined,
      });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update machine status';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const statusOptions = [
    {
      value: MachineStatus.RUNNING,
      title: 'Running',
      desc: 'Machine is actively operating and producing fabric.',
      icon: Play,
      color: isLight
        ? 'text-emerald-800 bg-emerald-50 border-emerald-300'
        : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    },
    {
      value: MachineStatus.STOPPED,
      title: 'Stopped',
      desc: 'Machine is idle between shifts, waiting for yarn, or stopped by operator.',
      icon: Square,
      color: isLight
        ? 'text-rose-800 bg-rose-50 border-rose-300'
        : 'text-rose-400 bg-rose-500/10 border-rose-500/30',
    },
    {
      value: MachineStatus.MAINTENANCE,
      title: 'Maintenance',
      desc: 'Undergoing mechanical repair, preventive check, or oiling. Cannot load new beams.',
      icon: Wrench,
      color: isLight
        ? 'text-amber-800 bg-amber-50 border-amber-300'
        : 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    },
  ];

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
            <h2 className={`text-base font-bold font-display ${
              isLight ? 'text-[#30251F]' : 'text-slate-100'
            }`}>
              Change Machine Status: {machine.machineNumber}
            </h2>
            <p className={`text-xs mt-0.5 ${
              isLight ? 'text-[#8A786E]' : 'text-slate-400'
            }`}>
              Select current operational state for {machine.name}.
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              isLight ? 'bg-rose-50 border-rose-300 text-rose-800 font-medium' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}>
              <AlertCircle size={14} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Status Cards */}
          <div className="space-y-2.5">
            {statusOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = selectedStatus === opt.value;

              return (
                <div
                  key={opt.value}
                  onClick={() => setSelectedStatus(opt.value)}
                  className={`p-3 rounded-xl border cursor-pointer transition flex items-start gap-3 ${
                    isSelected
                      ? isLight
                        ? 'bg-white border-[#B08D62] ring-2 ring-[#B08D62]/30 shadow-xs'
                        : 'bg-slate-800/90 border-teal-500 ring-1 ring-teal-500'
                      : isLight
                        ? 'bg-[#FAF8F5] border-[#E6E0D8] hover:bg-white'
                        : 'bg-slate-800/30 border-slate-800 hover:bg-slate-800/60'
                  }`}
                >
                  <div className={`p-2 rounded-lg border ${opt.color} mt-0.5`}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className={`font-bold text-xs ${
                        isLight ? 'text-[#30251F]' : 'text-slate-200'
                      }`}>{opt.title}</span>
                      {isSelected && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isLight
                            ? 'text-[#49372B] bg-[#B08D62]/20 border-[#B08D62]/40'
                            : 'text-teal-400 bg-teal-500/10 border-teal-500/20'
                        }`}>
                          Selected
                        </span>
                      )}
                    </div>
                    <p className={`text-[11px] mt-0.5 ${
                      isLight ? 'text-[#6B5B52]' : 'text-slate-400'
                    }`}>{opt.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Notes */}
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${
              isLight ? 'text-[#49372B]' : 'text-slate-300'
            }`}>
              Reason / Status Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Changed weft feeder sensor, resumed production"
              className={`w-full px-3 py-2 rounded-xl border text-xs resize-none transition focus:outline-none ${
                isLight
                  ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62]'
                  : 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder-slate-500 focus:border-teal-500'
              }`}
            />
          </div>

          {/* Footer */}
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
              disabled={submitting}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
                  : 'bg-teal-400 hover:bg-teal-300 text-slate-950 shadow-lg shadow-teal-500/20'
              }`}
            >
              {submitting && <Loader2 size={13} className="animate-spin" />}
              Update Status
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
