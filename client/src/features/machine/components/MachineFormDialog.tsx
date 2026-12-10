import React, { useState, useEffect, useCallback } from 'react';
import { X, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import type { Machine, CreateMachineInput, UpdateMachineInput } from '../types/machine.types';
import { MachineStatus, LoomType } from '../types/machine.types';
import { MachineService, type FabricOption } from '../services/machine.service';

interface MachineFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateMachineInput | UpdateMachineInput) => Promise<void>;
  initialData?: Machine | null;
}

export const MachineFormDialog: React.FC<MachineFormDialogProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const isEdit = Boolean(initialData);

  // Form Fields
  const [machineNumber, setMachineNumber] = useState('');
  const [name, setName] = useState('');
  const [fabricId, setFabricId] = useState('');
  const [loomType, setLoomType] = useState<LoomType>(LoomType.WATERJET);
  const [rpm, setRpm] = useState<number | ''>(700);
  const [ppi, setPpi] = useState<number | ''>(68);
  const [status, setStatus] = useState<MachineStatus>(MachineStatus.STOPPED);
  const [notes, setNotes] = useState('');

  // Dropdown options & state
  const [fabrics, setFabrics] = useState<FabricOption[]>([]);
  const [loadingFabrics, setLoadingFabrics] = useState(false);
  const [fabricsError, setFabricsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Load Fabrics with Retry capability
  const loadFabrics = useCallback(async () => {
    setLoadingFabrics(true);
    setFabricsError(null);
    try {
      const data = await MachineService.getActiveFabrics();
      setFabrics(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load active fabrics.';
      setFabricsError(msg);
      toast.error(msg);
    } finally {
      setLoadingFabrics(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void loadFabrics();
    }
  }, [isOpen, loadFabrics]);

  // Sync initialData
  useEffect(() => {
    if (initialData) {
      setMachineNumber(initialData.machineNumber);
      setName(initialData.name);
      setFabricId(initialData.fabricId);
      setLoomType(initialData.loomType || LoomType.WATERJET);
      setRpm(initialData.rpm);
      setPpi(initialData.ppi);
      setStatus(initialData.status);
      setNotes(initialData.notes || '');
    } else {
      setMachineNumber('');
      setName('');
      setFabricId('');
      setLoomType(LoomType.WATERJET);
      setRpm(700);
      setPpi(68);
      setStatus(MachineStatus.STOPPED);
      setNotes('');
    }
    setFormError(null);
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  // When fabric changes in create mode, auto-suggest RPM and PPI
  const handleFabricChange = (newFabricId: string) => {
    setFabricId(newFabricId);
    if (!newFabricId) return;

    const selected = fabrics.find((f) => f.id === newFabricId);
    if (selected) {
      if (selected.ppi) setPpi(selected.ppi);
      if (selected.recommendedRpm) setRpm(selected.recommendedRpm);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!machineNumber.trim()) {
      setFormError('Machine number is required.');
      return;
    }
    if (!name.trim()) {
      setFormError('Machine name is required.');
      return;
    }
    if (!fabricId) {
      setFormError('Please select a fabric quality.');
      return;
    }
    if (typeof rpm !== 'number' || rpm <= 0) {
      setFormError('RPM must be a positive number.');
      return;
    }
    if (typeof ppi !== 'number' || ppi <= 0) {
      setFormError('PPI must be a positive number.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit) {
        await onSubmit({
          machineNumber: machineNumber.trim().toUpperCase(),
          name: name.trim(),
          fabricId,
          loomType,
          rpm,
          ppi,
          notes: notes.trim() || undefined,
        });
      } else {
        await onSubmit({
          machineNumber: machineNumber.trim().toUpperCase(),
          name: name.trim(),
          fabricId,
          loomType,
          rpm,
          ppi,
          status,
          notes: notes.trim() || undefined,
        });
      }
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Operation failed';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = isLight
    ? 'w-full px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#D8CEC3] text-[#30251F] text-xs placeholder:text-[#8A786E] focus:outline-none focus:border-[#B08D62] focus:ring-1 focus:ring-[#B08D62] transition'
    : 'w-full px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-100 text-xs placeholder-slate-500 focus:outline-none focus:border-teal-500 transition';

  const labelClass = isLight
    ? 'block text-xs font-semibold text-[#49372B] mb-1.5'
    : 'block text-xs font-semibold text-slate-300 mb-1.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
      }`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between ${
          isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/40'
        }`}>
          <div>
            <h2 className={`text-lg font-bold font-display ${
              isLight ? 'text-[#30251F]' : 'text-slate-100'
            }`}>
              {isEdit ? `Edit Machine: ${initialData?.machineNumber}` : 'Add New Loom Machine'}
            </h2>
            <p className={`text-xs mt-0.5 ${
              isLight ? 'text-[#8A786E]' : 'text-slate-400'
            }`}>
              Configure machine specifications, operating speed, and fabric assignment.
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
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {formError && (
            <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              isLight ? 'bg-rose-50 border-rose-300 text-rose-800 font-medium' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}>
              <AlertCircle size={15} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Machine Number & Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>
                Machine Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={machineNumber}
                onChange={(e) => setMachineNumber(e.target.value.toUpperCase())}
                placeholder="e.g. WJ-01, RP-12"
                className={`${inputClass} font-mono`}
                required
              />
            </div>
            <div>
              <label className={labelClass}>
                Machine Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Loom 01, Airjet A-01, Waterjet W-01"
                className={inputClass}
                required
              />
            </div>
          </div>

          {/* Loom Technology & Type */}
          <div>
            <label className={labelClass}>
              Loom Technology / Machine Type <span className="text-rose-500">*</span>
            </label>
            <select
              value={loomType}
              onChange={(e) => setLoomType(e.target.value as LoomType)}
              className={`${inputClass} cursor-pointer`}
            >
              <option value={LoomType.AIRJET}>Airjet Loom</option>
              <option value={LoomType.WATERJET}>Waterjet Loom</option>
              <option value={LoomType.OTHER}>Other Loom Technology</option>
            </select>
          </div>

          {/* Fabric Selection */}
          <div>
            <label className={labelClass}>
              Assigned Fabric Quality <span className="text-rose-500">*</span>
            </label>

            {loadingFabrics ? (
              <div className={`flex items-center gap-2 text-xs py-2.5 px-3 rounded-xl border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#6B5B52]' : 'bg-slate-800/40 border-slate-700/60 text-slate-400'
              }`}>
                <Loader2 size={14} className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-teal-400'}`} />
                <span>Loading fabrics...</span>
              </div>
            ) : fabricsError ? (
              <div className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                isLight ? 'bg-rose-50 border-rose-300 text-rose-800' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
              }`}>
                <div className="flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{fabricsError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadFabrics()}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                    isLight ? 'bg-rose-100 border-rose-300 text-rose-900 hover:bg-rose-200' : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border-slate-700'
                  }`}
                >
                  Retry
                </button>
              </div>
            ) : fabrics.length === 0 ? (
              <div className={`p-3 rounded-xl border text-xs font-medium ${
                isLight ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
              }`}>
                No active fabrics found. Add or activate a fabric in Fabric Master.
              </div>
            ) : (
              <select
                value={fabricId}
                onChange={(e) => handleFabricChange(e.target.value)}
                className={`${inputClass} cursor-pointer`}
                required
              >
                <option value="">Select Fabric...</option>
                {/* Preserve current fabric in edit mode if not in active list */}
                {isEdit &&
                  initialData?.fabric &&
                  !fabrics.some((f) => f.id === initialData.fabricId) && (
                    <option value={initialData.fabricId}>
                      {initialData.fabric.name} — {initialData.fabric.code} (Current)
                    </option>
                  )}
                {fabrics.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} — {f.code}
                  </option>
                ))}
              </select>
            )}

            {/* Selected Fabric Specifications Display */}
            {(() => {
              const selectedFabric =
                fabrics.find((f) => f.id === fabricId) ||
                (isEdit && initialData?.fabric && initialData.fabricId === fabricId
                  ? initialData.fabric
                  : null);
              if (!selectedFabric) return null;

              return (
                <div className={`mt-2 p-2.5 rounded-xl border text-[11px] flex flex-wrap gap-x-4 gap-y-1 font-mono ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]' : 'bg-slate-800/40 border-slate-700/60 text-slate-300'
                }`}>
                  <span>
                    Quality: <strong className={isLight ? 'text-[#30251F]' : 'text-slate-100'}>{selectedFabric.name}</strong>
                  </span>
                  <span>
                    Code: <strong className={isLight ? 'text-[#92714F]' : 'text-teal-400'}>{selectedFabric.code}</strong>
                  </span>
                  <span>
                    PPI: <strong className={isLight ? 'text-[#30251F]' : 'text-slate-100'}>{selectedFabric.ppi}</strong>
                  </span>
                  <span>
                    Panno: <strong className={isLight ? 'text-[#30251F]' : 'text-slate-100'}>{selectedFabric.panno}&quot;</strong>
                  </span>
                  {selectedFabric.recommendedRpm && (
                    <span>
                      Rec. RPM: <strong className={isLight ? 'text-[#30251F]' : 'text-slate-100'}>{selectedFabric.recommendedRpm}</strong>
                    </span>
                  )}
                </div>
              );
            })()}

            <p className={`text-[11px] mt-1 flex items-center gap-1 ${
              isLight ? 'text-[#8A786E]' : 'text-slate-400'
            }`}>
              <Sparkles size={11} className={isLight ? 'text-[#B08D62]' : 'text-teal-400'} />
              Selecting a fabric auto-suggests PPI and recommended RPM settings.
            </p>
          </div>

          {/* RPM & PPI */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>
                Operating RPM <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                max="5000"
                value={rpm}
                onChange={(e) => setRpm(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="e.g. 700"
                className={`${inputClass} font-mono`}
                required
              />
            </div>
            <div>
              <label className={labelClass}>
                Configured PPI <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                max="500"
                value={ppi}
                onChange={(e) => setPpi(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="e.g. 68"
                className={`${inputClass} font-mono`}
                required
              />
            </div>
          </div>

          {/* Status (Only on Create) */}
          {!isEdit && (
            <div>
              <label className={labelClass}>
                Initial Operational Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MachineStatus)}
                className={`${inputClass} cursor-pointer`}
              >
                <option value={MachineStatus.STOPPED}>Stopped</option>
                <option value={MachineStatus.RUNNING}>Running</option>
                <option value={MachineStatus.MAINTENANCE}>Maintenance</option>
              </select>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className={labelClass}>
              Notes / Remarks
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Shed B, Position 04"
              className={`${inputClass} resize-none`}
            />
          </div>

          {/* Footer Actions */}
          <div className={`pt-4 border-t flex items-center justify-end gap-3 ${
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
              {isEdit ? 'Save Changes' : 'Create Machine'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
