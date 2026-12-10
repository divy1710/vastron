import React, { useEffect, useState, useCallback } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Layers, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import type { Fabric, CreateFabricInput, UpdateFabricInput, YarnOption } from '../types/fabric.types';
import { FabricService } from '../services/fabric.service';
import { useTheme } from '@/context/ThemeContext';

// ─── Zod Form Schema ──────────────────────────────────────────────────────────
const fabricFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Fabric name is required')
    .max(120, 'Fabric name cannot exceed 120 characters'),
  code: z
    .string()
    .trim()
    .min(1, 'Fabric code is required')
    .max(40, 'Fabric code cannot exceed 40 characters'),
  warpYarnId: z.string().min(1, 'Warp yarn is required'),
  weftYarnId: z.string().min(1, 'Weft yarn is required'),
  ppi: z
    .number({ invalid_type_error: 'PPI must be a number' })
    .int('PPI must be a whole number')
    .min(1, 'PPI must be at least 1'),
  panno: z
    .number({ invalid_type_error: 'Panno must be a number' })
    .min(0, 'Panno must be zero or greater'),
  wastagePercent: z
    .number({ invalid_type_error: 'Wastage percent must be a number' })
    .min(0, 'Cannot be negative')
    .max(100, 'Cannot exceed 100'),
  recommendedRpm: z
    .number({ invalid_type_error: 'RPM must be a number' })
    .int('RPM must be a whole number')
    .min(1, 'RPM must be at least 1')
    .optional()
    .or(z.literal(undefined)),
  description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
});

type FabricFormData = z.infer<typeof fabricFormSchema>;

interface FabricFormDialogProps {
  isOpen: boolean;
  fabricToEdit: Fabric | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: CreateFabricInput | UpdateFabricInput) => Promise<void>;
}

// ─── Input field styling helper ────────────────────────────────────────────────
const fieldClass = (hasError?: boolean, isLight?: boolean) =>
  `w-full px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 transition ${
    isLight
      ? hasError
        ? 'border border-rose-500 bg-white text-[#30251F] placeholder:text-[#8A786E] focus:ring-rose-500/20'
        : 'border border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-[#B08D62]/20'
      : hasError
        ? 'border border-rose-500/70 bg-slate-800/80 text-slate-100 placeholder:text-slate-500 focus:ring-rose-500/30'
        : 'border border-slate-700 bg-slate-800/80 text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:ring-blue-500/20'
  }`;

export const FabricFormDialog: React.FC<FabricFormDialogProps> = ({
  isOpen,
  fabricToEdit,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const isEditing = Boolean(fabricToEdit);

  const [yarns, setYarns] = useState<YarnOption[]>([]);
  const [yarnsLoading, setYarnsLoading] = useState(false);
  const [yarnsError, setYarnsError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<FabricFormData>({
    resolver: zodResolver(fabricFormSchema),
    defaultValues: {
      name: '',
      code: '',
      warpYarnId: '',
      weftYarnId: '',
      ppi: 60,
      panno: 44.5,
      wastagePercent: 2.0,
      recommendedRpm: undefined,
      description: '',
    },
  });

  // ── Load yarn options with diagnostic error handling and retry support ─────
  const loadYarns = useCallback(() => {
    setYarnsLoading(true);
    setYarnsError(null);

    FabricService.getActiveYarns()
      .then((data) => {
        setYarns(data);
      })
      .catch((err: unknown) => {
        const message =
          err instanceof Error
            ? err.message
            : typeof err === 'object' && err !== null && 'message' in err
              ? String((err as { message: unknown }).message)
              : 'Unknown error occurred';

        if (import.meta.env.DEV) {
          console.error('[FabricForm] Failed to load yarn options:', message);
        }
        setYarnsError('Failed to load yarn options. Please try again.');
      })
      .finally(() => {
        setYarnsLoading(false);
      });
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadYarns();
    }
  }, [isOpen, loadYarns]);

  // ── Populate form when editing or opening ──────────────────────────────────
  useEffect(() => {
    if (fabricToEdit) {
      reset({
        name: fabricToEdit.name,
        code: fabricToEdit.code,
        warpYarnId: fabricToEdit.warpYarnId,
        weftYarnId: fabricToEdit.weftYarnId,
        ppi: fabricToEdit.ppi,
        panno: fabricToEdit.panno,
        wastagePercent: fabricToEdit.wastagePercent,
        recommendedRpm: fabricToEdit.recommendedRpm ?? undefined,
        description: fabricToEdit.description ?? '',
      });
    } else {
      reset({
        name: '',
        code: '',
        warpYarnId: '',
        weftYarnId: '',
        ppi: 60,
        panno: 44.5,
        wastagePercent: 2.0,
        recommendedRpm: undefined,
        description: '',
      });
    }
  }, [fabricToEdit, reset, isOpen]);

  if (!isOpen) return null;

  const onFormSubmit = async (data: FabricFormData) => {
    await onSubmit({
      name: data.name,
      code: data.code.toUpperCase(),
      warpYarnId: data.warpYarnId,
      weftYarnId: data.weftYarnId,
      ppi: Number(data.ppi),
      panno: Number(data.panno),
      wastagePercent: Number(data.wastagePercent),
      recommendedRpm: data.recommendedRpm ? Number(data.recommendedRpm) : undefined,
      description: data.description?.trim() || undefined,
    });
  };

  // ── Filter yarn options according to requirements ─────────────────────────
  const warpOptions = yarns.filter(
    (y) => (y.isActive === undefined || y.isActive === true) && (y.yarnType === 'WARP' || y.yarnType === 'BOTH'),
  );

  const weftOptions = yarns.filter(
    (y) => (y.isActive === undefined || y.isActive === true) && (y.yarnType === 'WEFT' || y.yarnType === 'BOTH'),
  );

  const renderYarnSelect = (
    label: string,
    name: 'warpYarnId' | 'weftYarnId',
    yarnRole: 'WARP' | 'WEFT',
    options: YarnOption[],
  ) => {
    const emptyNotice =
      yarnRole === 'WARP'
        ? 'No active warp yarns found. Add a compatible yarn in Yarn Master.'
        : 'No active weft yarns found. Add a compatible yarn in Yarn Master.';

    return (
      <div>
        <label
          className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
            isLight ? 'text-[#49372B]' : 'text-slate-300'
          }`}
        >
          {label} <span className="text-rose-500">*</span>
        </label>

        {yarnsLoading ? (
          <div
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
              isLight
                ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#8A786E]'
                : 'bg-slate-800/80 border-slate-700 text-slate-400'
            }`}
          >
            <Loader2 size={13} className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-blue-400'}`} />
            <span>Loading yarn options…</span>
          </div>
        ) : yarnsError ? (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500">
            <div className="flex items-center gap-2">
              <AlertCircle size={14} className="shrink-0" />
              <span>{yarnsError}</span>
            </div>
            <button
              type="button"
              onClick={loadYarns}
              disabled={yarnsLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-600 text-xs font-medium transition cursor-pointer"
            >
              <RefreshCw size={12} className={yarnsLoading ? 'animate-spin' : ''} />
              Retry
            </button>
          </div>
        ) : options.length === 0 ? (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700">
            <AlertCircle size={14} className="shrink-0 text-amber-600" />
            <span>{emptyNotice}</span>
          </div>
        ) : (
          <Controller
            name={name}
            control={control}
            render={({ field }) => (
              <select
                {...field}
                disabled={isSubmitting || yarnsLoading}
                className={fieldClass(Boolean(errors[name]), isLight)}
              >
                <option value="">— Select {label} —</option>
                {options.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name} — {y.denier} Denier — {y.yarnType}
                  </option>
                ))}
              </select>
            )}
          />
        )}

        {errors[name] && (
          <p className="text-xs text-rose-500 mt-1">{errors[name]?.message}</p>
        )}
      </div>
    );
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fade-in ${
        isLight ? 'bg-[#30251F]/40' : 'bg-black/70'
      }`}
    >
      <div
        className={`w-full max-w-2xl rounded-xl border shadow-2xl overflow-hidden flex flex-col max-h-[94vh] transition-colors ${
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
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-lg font-bold ${
                isLight ? 'bg-[#49372B] text-white' : 'bg-teal-500/10 text-teal-400'
              }`}
            >
              <Layers size={18} />
            </div>
            <div>
              <h3 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                {isEditing ? 'Edit Fabric Specification' : 'Add New Fabric Quality'}
              </h3>
              <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                {isEditing
                  ? `Editing: ${fabricToEdit?.name} (${fabricToEdit?.code})`
                  : 'Define quality parameters, yarn allocations, and standard loom thresholds.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={`p-1.5 rounded-lg transition disabled:opacity-50 ${
              isLight
                ? 'text-[#8A786E] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onFormSubmit)} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Identity: Name & Code */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
              >
                Fabric Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                placeholder="e.g. Cotton Twill 40s x 40s"
                disabled={isSubmitting}
                className={fieldClass(Boolean(errors.name), isLight)}
              />
              {errors.name && (
                <p className="text-xs text-rose-500 mt-1">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
              >
                Quality Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                {...register('code')}
                placeholder="e.g. FAB-TWILL-01"
                disabled={isSubmitting}
                className={`${fieldClass(Boolean(errors.code), isLight)} uppercase font-mono`}
              />
              {errors.code && (
                <p className="text-xs text-rose-500 mt-1">{errors.code.message}</p>
              )}
            </div>
          </div>

          {/* Yarn Allocation Section */}
          <div
            className={`p-4 rounded-xl border space-y-4 ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'bg-slate-800/40 border-slate-700/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <p
                className={`text-xs font-bold uppercase tracking-wider ${
                  isLight ? 'text-[#92714F]' : 'text-teal-400'
                }`}
              >
                Yarn Allocations
              </p>
              <button
                type="button"
                onClick={loadYarns}
                disabled={yarnsLoading}
                className={`text-xs font-semibold hover:underline inline-flex items-center gap-1 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <RefreshCw size={11} className={yarnsLoading ? 'animate-spin' : ''} />
                Refresh Yarns
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {renderYarnSelect('Warp Yarn', 'warpYarnId', 'WARP', warpOptions)}
              {renderYarnSelect('Weft Yarn', 'weftYarnId', 'WEFT', weftOptions)}
            </div>
          </div>

          {/* Weaving Quality Specifications */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
              >
                PPI (Picks / Inch) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="1"
                {...register('ppi', { valueAsNumber: true })}
                placeholder="60"
                disabled={isSubmitting}
                className={fieldClass(Boolean(errors.ppi), isLight)}
              />
              {errors.ppi && <p className="text-xs text-rose-500 mt-1">{errors.ppi.message}</p>}
            </div>

            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
              >
                Panno (Width) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                {...register('panno', { valueAsNumber: true })}
                placeholder="44.5"
                disabled={isSubmitting}
                className={fieldClass(Boolean(errors.panno), isLight)}
              />
              {errors.panno && (
                <p className="text-xs text-rose-500 mt-1">{errors.panno.message}</p>
              )}
            </div>

            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
              >
                Standard Wastage % <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.1"
                {...register('wastagePercent', { valueAsNumber: true })}
                placeholder="2.0"
                disabled={isSubmitting}
                className={fieldClass(Boolean(errors.wastagePercent), isLight)}
              />
              {errors.wastagePercent && (
                <p className="text-xs text-rose-500 mt-1">{errors.wastagePercent.message}</p>
              )}
            </div>
          </div>

          {/* Machine & Production Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
              >
                Recommended RPM{' '}
                <span className={`font-normal ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  (Optional)
                </span>
              </label>
              <input
                type="number"
                step="1"
                {...register('recommendedRpm', {
                  setValueAs: (v: string) => (v === '' || v === undefined ? undefined : Number(v)),
                })}
                placeholder="e.g. 550"
                disabled={isSubmitting}
                className={fieldClass(Boolean(errors.recommendedRpm), isLight)}
              />
              {errors.recommendedRpm && (
                <p className="text-xs text-rose-500 mt-1">{errors.recommendedRpm.message}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label
                className={`block text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
              >
                Description{' '}
                <span className={`font-normal ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  (Optional)
                </span>
              </label>
              <textarea
                {...register('description')}
                rows={2}
                placeholder="Add fabric notes, construction details, or client specifications…"
                disabled={isSubmitting}
                className={`${fieldClass(Boolean(errors.description), isLight)} resize-none`}
              />
              {errors.description && (
                <p className="text-xs text-rose-500 mt-1">{errors.description.message}</p>
              )}
            </div>
          </div>

          {/* Form Actions */}
          <div
            className={`flex items-center justify-end gap-3 pt-4 border-t ${
              isLight ? 'border-[#E6E0D8]' : 'border-slate-800'
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className={`px-4 py-2 text-sm font-semibold rounded-lg border transition ${
                isLight
                  ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                  : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || yarnsLoading}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm transition cursor-pointer disabled:opacity-50 ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-xs'
                  : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
              }`}
            >
              {isSubmitting && <Loader2 size={15} className="animate-spin" />}
              {isEditing ? 'Save Changes' : 'Create Fabric'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
