import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { X, Layers, Loader2 } from 'lucide-react';
import type { Yarn, YarnType, RateUnit, CreateYarnInput, UpdateYarnInput } from '../types/yarn.types';
import { useTheme } from '@/context/ThemeContext';

const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const yarnFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Yarn name is required')
    .max(100, 'Yarn name cannot exceed 100 characters'),
  denier: z
    .number({ invalid_type_error: 'Denier must be a number' })
    .positive('Denier must be greater than zero'),
  yarnType: z.enum(['WARP', 'WEFT', 'BOTH'] as const, {
    errorMap: () => ({ message: 'Please select a yarn type' }),
  }),
  rate: z
    .number({ invalid_type_error: 'Rate must be a number' })
    .min(0, 'Rate must be zero or greater'),
  rateUnit: z.enum(['KG', 'CONE', 'OTHER'] as const, {
    errorMap: () => ({ message: 'Please select a rate unit' }),
  }),
  description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
});

type YarnFormData = z.infer<typeof yarnFormSchema>;

interface YarnFormDialogProps {
  isOpen: boolean;
  yarnToEdit: Yarn | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: CreateYarnInput | UpdateYarnInput) => Promise<void>;
}

export const YarnFormDialog: React.FC<YarnFormDialogProps> = ({
  isOpen,
  yarnToEdit,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const isEditing = Boolean(yarnToEdit);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<YarnFormData>({
    resolver: zodResolver(yarnFormSchema),
    defaultValues: {
      name: '',
      denier: 150,
      yarnType: 'WEFT',
      rate: 100,
      rateUnit: 'KG',
      description: '',
    },
  });

  useEffect(() => {
    if (yarnToEdit) {
      reset({
        name: yarnToEdit.name,
        denier: yarnToEdit.denier,
        yarnType: yarnToEdit.yarnType,
        rate: yarnToEdit.rate,
        rateUnit: yarnToEdit.rateUnit,
        description: yarnToEdit.description ?? '',
      });
    } else {
      reset({
        name: '',
        denier: 150,
        yarnType: 'WEFT',
        rate: 100,
        rateUnit: 'KG',
        description: '',
      });
    }
  }, [yarnToEdit, reset, isOpen]);

  if (!isOpen) return null;

  const onFormSubmit = async (data: YarnFormData) => {
    await onSubmit({
      name: data.name,
      denier: Number(data.denier),
      yarnType: data.yarnType as YarnType,
      rate: Number(data.rate),
      rateUnit: data.rateUnit as RateUnit,
      description: data.description ? data.description.trim() : undefined,
    });
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in ${
        isLight ? 'bg-[#30251F]/40 backdrop-blur-xs' : 'bg-black/75 backdrop-blur-sm'
      }`}
    >
      <div
        className={`w-full max-w-lg rounded-lg border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] transition-colors ${
          isLight
            ? 'border-[#E6E0D8] bg-white text-[#30251F]'
            : 'border-slate-800 bg-slate-900 text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/50'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-md font-bold ${
                isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-400 text-slate-950'
              }`}
            >
              <Layers size={18} aria-hidden="true" />
            </span>
            <div>
              <p
                className={`text-[10px] font-medium uppercase tracking-[0.18em] ${
                  isLight ? 'text-[#92714F]' : 'text-emerald-400'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                {isEditing ? 'Record Update' : 'New Specification'}
              </p>
              <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-50'}`}>
                {isEditing ? 'Edit Yarn Specification' : 'Add Yarn Specification'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={`rounded p-1 transition-colors disabled:opacity-50 ${
              isLight
                ? 'text-[#8A786E] hover:bg-[#F2EFEB] hover:text-[#30251F]'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
            }`}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onFormSubmit)} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {/* Yarn Name */}
            <div>
              <label
                className={`mb-1.5 block text-xs font-medium uppercase tracking-wider ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                Yarn Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                {...register('name')}
                placeholder="e.g. Rayon Slub, Roto, Cotton 40s"
                disabled={isSubmitting}
                className={`w-full rounded-md border px-3.5 py-2 text-sm transition-colors focus:outline-none focus:ring-1 ${
                  isLight
                    ? `border-[#D8CEC3] bg-white text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-[#B08D62] ${
                        errors.name ? 'border-rose-500 ring-rose-500/20' : ''
                      }`
                    : `border-slate-700 bg-slate-950/80 text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:ring-emerald-400 ${
                        errors.name ? 'border-rose-500/70' : ''
                      }`
                }`}
              />
              {errors.name && (
                <p className="text-xs text-rose-500 mt-1">{errors.name.message}</p>
              )}
            </div>

            {/* Denier & Yarn Type Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Denier */}
              <div>
                <label
                  className={`mb-1.5 block text-xs font-medium uppercase tracking-wider ${
                    isLight ? 'text-[#49372B]' : 'text-slate-300'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  Denier Count <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    {...register('denier', { valueAsNumber: true })}
                    placeholder="150"
                    disabled={isSubmitting}
                    className={`w-full rounded-md border px-3.5 py-2 text-sm transition-colors focus:outline-none focus:ring-1 ${
                      isLight
                        ? `border-[#D8CEC3] bg-white text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-[#B08D62] ${
                            errors.denier ? 'border-rose-500 ring-rose-500/20' : ''
                          }`
                        : `border-slate-700 bg-slate-950/80 text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:ring-emerald-400 ${
                            errors.denier ? 'border-rose-500/70' : ''
                          }`
                    }`}
                  />
                  <span
                    className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono pointer-events-none ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-500'
                    }`}
                  >
                    D
                  </span>
                </div>
                {errors.denier && (
                  <p className="text-xs text-rose-500 mt-1">{errors.denier.message}</p>
                )}
              </div>

              {/* Yarn Type */}
              <div>
                <label
                  className={`mb-1.5 block text-xs font-medium uppercase tracking-wider ${
                    isLight ? 'text-[#49372B]' : 'text-slate-300'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  Yarn Application <span className="text-rose-500">*</span>
                </label>
                <select
                  {...register('yarnType')}
                  disabled={isSubmitting}
                  className={`w-full rounded-md border px-3.5 py-2 text-sm transition-colors focus:outline-none ${
                    isLight
                      ? `border-[#D8CEC3] bg-white text-[#30251F] focus:border-[#B08D62] ${
                          errors.yarnType ? 'border-rose-500' : ''
                        }`
                      : `border-slate-700 bg-slate-950/80 text-slate-100 focus:border-emerald-400 ${
                          errors.yarnType ? 'border-rose-500/70' : ''
                        }`
                  }`}
                >
                  <option value="WEFT">WEFT (Insertion)</option>
                  <option value="WARP">WARP (Sizing Beam)</option>
                  <option value="BOTH">BOTH (Warp &amp; Weft)</option>
                </select>
                {errors.yarnType && (
                  <p className="text-xs text-rose-500 mt-1">{errors.yarnType.message}</p>
                )}
              </div>
            </div>

            {/* Rate & Unit Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Rate */}
              <div>
                <label
                  className={`mb-1.5 block text-xs font-medium uppercase tracking-wider ${
                    isLight ? 'text-[#49372B]' : 'text-slate-300'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  Rate Per Unit <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span
                    className={`absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono pointer-events-none ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-500'
                    }`}
                  >
                    ₹
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    {...register('rate', { valueAsNumber: true })}
                    placeholder="180.00"
                    disabled={isSubmitting}
                    className={`w-full rounded-md border pl-8 pr-3.5 py-2 text-sm transition-colors focus:outline-none focus:ring-1 ${
                      isLight
                        ? `border-[#D8CEC3] bg-white text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-[#B08D62] ${
                            errors.rate ? 'border-rose-500 ring-rose-500/20' : ''
                          }`
                        : `border-slate-700 bg-slate-950/80 text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:ring-emerald-400 ${
                            errors.rate ? 'border-rose-500/70' : ''
                          }`
                    }`}
                  />
                </div>
                {errors.rate && (
                  <p className="text-xs text-rose-500 mt-1">{errors.rate.message}</p>
                )}
              </div>

              {/* Rate Unit */}
              <div>
                <label
                  className={`mb-1.5 block text-xs font-medium uppercase tracking-wider ${
                    isLight ? 'text-[#49372B]' : 'text-slate-300'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  Unit of Measure <span className="text-rose-500">*</span>
                </label>
                <select
                  {...register('rateUnit')}
                  disabled={isSubmitting}
                  className={`w-full rounded-md border px-3.5 py-2 text-sm transition-colors focus:outline-none ${
                    isLight
                      ? `border-[#D8CEC3] bg-white text-[#30251F] focus:border-[#B08D62] ${
                          errors.rateUnit ? 'border-rose-500' : ''
                        }`
                      : `border-slate-700 bg-slate-950/80 text-slate-100 focus:border-emerald-400 ${
                          errors.rateUnit ? 'border-rose-500/70' : ''
                        }`
                  }`}
                >
                  <option value="KG">KG (Kilograms)</option>
                  <option value="CONE">CONE</option>
                  <option value="OTHER">OTHER</option>
                </select>
                {errors.rateUnit && (
                  <p className="text-xs text-rose-500 mt-1">{errors.rateUnit.message}</p>
                )}
              </div>
            </div>

            {/* Description */}
            <div>
              <label
                className={`mb-1.5 block text-xs font-medium uppercase tracking-wider ${
                  isLight ? 'text-[#49372B]' : 'text-slate-300'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                Technical Notes{' '}
                <span className={`font-normal lowercase ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>
                  (optional)
                </span>
              </label>
              <textarea
                {...register('description')}
                rows={3}
                placeholder="Supplier batch, TPM, luster, filament count, or lot tracking details..."
                disabled={isSubmitting}
                className={`w-full resize-none rounded-md border px-3.5 py-2 text-sm transition-colors focus:outline-none focus:ring-1 ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#30251F] placeholder:text-[#8A786E] focus:border-[#B08D62] focus:ring-[#B08D62]'
                    : 'border-slate-700 bg-slate-950/80 text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:ring-emerald-400'
                }`}
              />
              {errors.description && (
                <p className="text-xs text-rose-500 mt-1">{errors.description.message}</p>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div
            className={`flex items-center justify-end gap-2.5 border-t px-6 py-4 ${
              isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className={`inline-flex min-h-10 items-center justify-center rounded-md border px-4 text-xs font-medium transition-colors disabled:opacity-50 ${
                isLight
                  ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                  : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                isLight
                  ? 'bg-[#49372B] text-white hover:bg-[#30251F] shadow-xs'
                  : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
              }`}
            >
              {isSubmitting && (
                <Loader2 size={14} className={`animate-spin ${isLight ? 'text-white' : 'text-slate-950'}`} />
              )}
              <span>{isEditing ? 'Save Specification' : 'Add Specification'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
