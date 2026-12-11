import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { X, Loader2, Layers, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { MachineStatus, LoomType } from '../types/machine.types';
import { MachineService, type FabricOption } from '../services/machine.service';
import axios from 'axios';

interface MachineBulkAddDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

function generatePreviewNumbers(startingNumber: string, count: number): string[] {
  const trimmed = startingNumber.trim().toUpperCase();
  if (!trimmed || count < 1) return [];
  const safeCount = Math.min(Math.max(1, count), 200);
  const match = trimmed.match(/^(.*?)(\d+)$/);
  const result: string[] = [];

  if (match) {
    const prefix = match[1];
    const numStr = match[2];
    const startNum = parseInt(numStr, 10);
    const padLen = numStr.length;
    for (let i = 0; i < safeCount; i++) {
      result.push(`${prefix}${String(startNum + i).padStart(padLen, '0')}`);
    }
  } else {
    for (let i = 0; i < safeCount; i++) {
      result.push(`${trimmed}-${String(i + 1).padStart(2, '0')}`);
    }
  }
  return result;
}

export const MachineBulkAddDialog: React.FC<MachineBulkAddDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [startingMachineNumber, setStartingMachineNumber] = useState('WJ-01');
  const [count, setCount] = useState<number | ''>(24);
  const [namePrefix, setNamePrefix] = useState('Loom');
  const [fabricId, setFabricId] = useState('');
  const [loomType, setLoomType] = useState<LoomType>(LoomType.WATERJET);
  const [rpm, setRpm] = useState<number | ''>(700);
  const [ppi, setPpi] = useState<number | ''>(68);
  const [status, setStatus] = useState<MachineStatus>(MachineStatus.STOPPED);
  const [notes, setNotes] = useState('');

  const [fabrics, setFabrics] = useState<FabricOption[]>([]);
  const [loadingFabrics, setLoadingFabrics] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadFabrics = useCallback(async () => {
    setLoadingFabrics(true);
    try {
      const data = await MachineService.getActiveFabrics();
      setFabrics(data);
      if (data.length > 0 && !fabricId) {
        setFabricId(data[0].id);
        setPpi(data[0].ppi);
        if (data[0].recommendedRpm) setRpm(data[0].recommendedRpm);
      }
    } catch {
      toast.error('Failed to load active fabrics.');
    } finally {
      setLoadingFabrics(false);
    }
  }, [fabricId]);

  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      void loadFabrics();
    }
  }, [isOpen, loadFabrics]);

  const previewNumbers = useMemo(() => {
    const qty = typeof count === 'number' ? count : 0;
    return generatePreviewNumbers(startingMachineNumber, qty);
  }, [startingMachineNumber, count]);

  const handleFabricChange = (id: string) => {
    setFabricId(id);
    const f = fabrics.find((x) => x.id === id);
    if (f) {
      setPpi(f.ppi);
      if (f.recommendedRpm) setRpm(f.recommendedRpm);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!startingMachineNumber.trim()) {
      setFormError('Starting machine number pattern is required (e.g. WJ-01).');
      return;
    }
    if (!count || count < 1 || count > 200) {
      setFormError('Quantity must be between 1 and 200 machines.');
      return;
    }
    if (!fabricId) {
      setFormError('Please select an assigned fabric.');
      return;
    }
    if (!rpm || rpm < 1) {
      setFormError('Valid RPM is required.');
      return;
    }
    if (!ppi || ppi < 1) {
      setFormError('Valid PPI is required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await MachineService.bulkCreateMachines({
        startingMachineNumber: startingMachineNumber.trim(),
        count: Number(count),
        namePrefix: namePrefix.trim() || undefined,
        fabricId,
        loomType,
        rpm: Number(rpm),
        ppi: Number(ppi),
        status,
        notes: notes.trim() || undefined,
      });
      toast.success(`Successfully created ${res.createdCount} machines.`);
      onSuccess();
      onClose();
    } catch (err: unknown) {
      let msg = 'Failed to bulk create machines.';
      if (axios.isAxiosError(err)) {
        msg = err.response?.data?.message || msg;
      } else if (err instanceof Error) {
        msg = err.message;
      }
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const inputCls = `w-full rounded-md border px-3 py-2 text-sm transition-colors focus:outline-none focus:ring-2 ${
    isLight
      ? 'border-[#E6E0D8] bg-white text-[#30251F] focus:border-[#49372B] focus:ring-[#B08D62]/30'
      : 'border-slate-700 bg-slate-900 text-slate-100 focus:border-emerald-400 focus:ring-emerald-400/20'
  }`;

  const labelCls = `block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
    isLight ? 'text-[#6D5B51]' : 'text-slate-400'
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-machine-dialog-title"
        className={`w-full max-w-xl rounded-xl border shadow-2xl max-h-[90vh] flex flex-col ${
          isLight ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#30251F]' : 'border-slate-800 bg-slate-950 text-slate-100'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b px-5 py-4 ${
            isLight ? 'border-[#E6E0D8] bg-white rounded-t-xl' : 'border-slate-800 bg-slate-900/60 rounded-t-xl'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`grid h-8 w-8 place-items-center rounded-lg ${
                isLight ? 'bg-[#FAF8F5] text-[#49372B] border border-[#E6E0D8]' : 'bg-emerald-400/10 text-emerald-400'
              }`}
            >
              <Layers size={16} />
            </span>
            <div>
              <h2 id="bulk-machine-dialog-title" className="text-base font-semibold">
                Bulk Add Machines
              </h2>
              <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                Auto-generate sequential loom numbers from a starting pattern
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-md p-1.5 transition-colors cursor-pointer ${
              isLight ? 'text-[#8A786E] hover:bg-[#FAF8F5]' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {formError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Starting Pattern *</label>
              <input
                type="text"
                value={startingMachineNumber}
                onChange={(e) => setStartingMachineNumber(e.target.value)}
                placeholder="e.g. WJ-01"
                className={inputCls}
                required
              />
            </div>

            <div>
              <label className={labelCls}>Quantity (1–200) *</label>
              <input
                type="number"
                min={1}
                max={200}
                value={count}
                onChange={(e) => setCount(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="24"
                className={inputCls}
                required
              />
            </div>

            <div>
              <label className={labelCls}>Name Prefix</label>
              <input
                type="text"
                value={namePrefix}
                onChange={(e) => setNamePrefix(e.target.value)}
                placeholder="e.g. Loom"
                className={inputCls}
              />
            </div>
          </div>

          {previewNumbers.length > 0 && (
            <div
              className={`rounded-lg border p-3 ${
                isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <p className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${
                isLight ? 'text-[#6D5B51]' : 'text-slate-400'
              }`}>
                Preview ({previewNumbers.length} machines):
              </p>
              <p className={`text-xs font-mono leading-relaxed ${
                isLight ? 'text-[#49372B]' : 'text-emerald-300'
              }`}>
                {previewNumbers.length <= 8
                  ? previewNumbers.join(', ')
                  : `${previewNumbers.slice(0, 5).join(', ')} ... ${previewNumbers.slice(-2).join(', ')}`}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Assigned Fabric *</label>
              <select
                value={fabricId}
                onChange={(e) => handleFabricChange(e.target.value)}
                className={inputCls}
                disabled={loadingFabrics}
                required
              >
                <option value="">{loadingFabrics ? 'Loading fabrics...' : 'Select fabric'}</option>
                {fabrics.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Loom Type</label>
              <select
                value={loomType}
                onChange={(e) => setLoomType(e.target.value as LoomType)}
                className={inputCls}
              >
                <option value={LoomType.WATERJET}>Waterjet</option>
                <option value={LoomType.AIRJET}>Airjet</option>
                <option value={LoomType.OTHER}>Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>RPM *</label>
              <input
                type="number"
                min={1}
                max={3000}
                value={rpm}
                onChange={(e) => setRpm(e.target.value === '' ? '' : Number(e.target.value))}
                className={inputCls}
                required
              />
            </div>

            <div>
              <label className={labelCls}>PPI *</label>
              <input
                type="number"
                step="0.01"
                min={1}
                max={1000}
                value={ppi}
                onChange={(e) => setPpi(e.target.value === '' ? '' : Number(e.target.value))}
                className={inputCls}
                required
              />
            </div>

            <div>
              <label className={labelCls}>Initial Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MachineStatus)}
                className={inputCls}
              >
                <option value={MachineStatus.STOPPED}>Stopped</option>
                <option value={MachineStatus.RUNNING}>Running</option>
                <option value={MachineStatus.MAINTENANCE}>Maintenance</option>
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Notes (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Shed A new looms"
              className={inputCls}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className={`rounded-md border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                isLight
                  ? 'border-[#E6E0D8] bg-white text-[#30251F] hover:bg-[#FAF8F5]'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                isLight
                  ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                  : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
              }`}
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              <span>Create {count || 0} Machines</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
