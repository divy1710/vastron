import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  CreditCard,
  UploadCloud,
  FileImage,
  FileText,
  Trash2,
  Loader2,
  AlertCircle,
  Calendar,
  ChevronDown,
  Check,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { processChequeImageFile } from '@/utils/imageDocumentProcessor';
import { ImageCropModal } from '@/components/common/ImageCropModal';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import type { Invoice, InvoiceType } from '../types/sales-purchase.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";

interface PaymentRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  preselectedInvoice?: Invoice | null;
  defaultInvoiceType?: InvoiceType;
}

export const PaymentRecordModal: React.FC<PaymentRecordModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  preselectedInvoice,
  defaultInvoiceType,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [billTypeFilter, setBillTypeFilter] = useState<'ALL' | 'PURCHASE' | 'SALES'>(
    defaultInvoiceType === 'SALES' ? 'SALES' : defaultInvoiceType === 'PURCHASE' ? 'PURCHASE' : 'ALL',
  );
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingBills, setLoadingBills] = useState(false);

  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>([]);
  const [billDropdownOpen, setBillDropdownOpen] = useState(false);
  const [billSearch, setBillSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [chequeNumber, setChequeNumber] = useState('');
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  const [cropIndex, setCropIndex] = useState<number | null>(null);
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setProofFiles([]);
    setChequeNumber('');
    setBillDropdownOpen(false);
    setBillSearch('');
    setPaymentDate(new Date().toISOString().split('T')[0]);

    if (preselectedInvoice) {
      setBillTypeFilter(
        preselectedInvoice.invoiceType === 'SALES'
          ? 'SALES'
          : preselectedInvoice.invoiceType === 'PURCHASE'
            ? 'PURCHASE'
            : 'ALL',
      );
      setSelectedInvoiceIds([preselectedInvoice._id]);
    } else {
      setBillTypeFilter(
        defaultInvoiceType === 'SALES'
          ? 'SALES'
          : defaultInvoiceType === 'PURCHASE'
            ? 'PURCHASE'
            : 'ALL',
      );
      setSelectedInvoiceIds([]);
    }

    setLoadingBills(true);
    SalesPurchaseService.getInvoices()
      .then((list) => {
        if (preselectedInvoice && !list.some((i) => i._id === preselectedInvoice._id)) {
          setInvoices([preselectedInvoice, ...list]);
        } else {
          setInvoices(list);
        }
      })
      .catch(() => {
        if (preselectedInvoice) setInvoices([preselectedInvoice]);
        else toast.error('Failed to load bills');
      })
      .finally(() => setLoadingBills(false));
  }, [isOpen, preselectedInvoice, defaultInvoiceType]);

  // Close dropdown on outside click
  useEffect(() => {
    if (!billDropdownOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setBillDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [billDropdownOpen]);

  const filteredBills = useMemo(() => {
    const q = billSearch.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (inv.invoiceType !== 'PURCHASE' && inv.invoiceType !== 'SALES') return false;
      if (billTypeFilter !== 'ALL' && inv.invoiceType !== billTypeFilter) return false;
      const isSelected = selectedInvoiceIds.includes(inv._id);
      const hasPayments = (inv.payments && inv.payments.length > 0) || inv.status === 'PAID';
      if (!isSelected && hasPayments) return false;
      if (q) {
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.partyName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [invoices, billTypeFilter, selectedInvoiceIds, billSearch]);

  const selectedBills = useMemo(
    () => invoices.filter((inv) => selectedInvoiceIds.includes(inv._id)),
    [invoices, selectedInvoiceIds],
  );

  const toggleBillSelection = (id: string) => {
    setSelectedInvoiceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setErrors((prev) => ({ ...prev, invoiceId: '' }));
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    const accepted: File[] = [];
    for (const file of files) {
      if (!validTypes.includes(file.type)) {
        toast.error(`Unsupported format for ${file.name}. Use JPG, PNG, WebP, or PDF.`);
        continue;
      }
      if (file.size > 25 * 1024 * 1024) {
        toast.error(`${file.name} exceeds 25 MB limit.`);
        continue;
      }
      accepted.push(file);
    }

    if (accepted.length === 1 && accepted[0].type.startsWith('image/')) {
      setPendingCropFile(accepted[0]);
      setCropIndex(null);
    } else if (accepted.length > 0) {
      setProofFiles((prev) => [...prev, ...accepted].slice(0, 5));
    }
    e.target.value = '';
  };

  const handleRemoveFile = (index: number) => {
    setProofFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (selectedInvoiceIds.length === 0) errs.invoiceId = 'Please select at least one bill';
    if (!paymentDate) errs.paymentDate = 'Paid date is required';
    if (!chequeNumber.trim() && proofFiles.length === 0) {
      errs.chequeNumber = 'Enter cheque number or upload cheque photo';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const processedFiles = await Promise.all(
        proofFiles.map((f) =>
          f.type.startsWith('image/')
            ? processChequeImageFile(f, { autoCrop: false })
            : Promise.resolve(f),
        ),
      );
      await SalesPurchaseService.recordPayment(
        {
          invoiceIds: selectedInvoiceIds,
          paymentDate,
          amount: 0,
          paymentMode: 'CHEQUE',
          chequeNumber: chequeNumber.trim() || undefined,
        },
        processedFiles,
      );
      toast.success(
        selectedInvoiceIds.length > 1
          ? `Cheque payment recorded for ${selectedInvoiceIds.length} bills`
          : 'Cheque payment recorded successfully',
      );
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to record payment');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const inputClass = `w-full rounded-lg border px-3 py-2 text-xs transition-colors focus:outline-none focus:ring-1 ${
    isLight
      ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
      : 'border-stone-700 bg-stone-900 text-slate-100 focus:border-emerald-400 focus:ring-emerald-400'
  }`;

  const labelClass = `block text-[11px] font-semibold mb-1 ${
    isLight ? 'text-[#49372B]' : 'text-stone-300'
  }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      style={{ fontFamily: FONT_SANS }}
    >
      <div
        className={`w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-[#181310] border-stone-800'
        }`}
      >
        <div
          className={`px-5 py-3.5 border-b flex items-center justify-between ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-[#251E19] border-stone-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl ${
                isLight ? 'bg-[#49372B]/10 text-[#49372B]' : 'bg-emerald-500/20 text-emerald-400'
              }`}
            >
              <CreditCard size={18} />
            </div>
            <div>
              <h2 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                Record Cheque Payment
              </h2>
              <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-stone-400'}`}>
                Select one or more bills, enter paid date, cheque number, and cheque photo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors ${
              isLight ? 'hover:bg-slate-100' : 'hover:bg-stone-800'
            }`}
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className={labelClass}>Bill Type</label>
            <div className="inline-flex rounded-lg border p-0.5 gap-1 border-[#D8CEC3] dark:border-stone-700">
              {(['ALL', 'PURCHASE', 'SALES'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setBillTypeFilter(type)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                    billTypeFilter === type
                      ? isLight
                        ? 'bg-[#49372B] text-white'
                        : 'bg-emerald-500 text-slate-950'
                      : isLight
                        ? 'text-[#6B5B52] hover:bg-[#F2EFEB]'
                        : 'text-stone-300 hover:bg-stone-800'
                  }`}
                >
                  {type === 'ALL' ? 'All Unpaid Bills' : type === 'PURCHASE' ? 'Purchase Bills' : 'Sales Bills'}
                </button>
              ))}
            </div>
          </div>

          {/* Multi-Bill Selection Dropdown */}
          <div ref={dropdownRef} className="relative">
            <label className={labelClass}>
              Select Bills (One or Multiple) <span className="text-rose-500">*</span>
            </label>
            <button
              type="button"
              onClick={() => setBillDropdownOpen((prev) => !prev)}
              className={`${inputClass} flex items-center justify-between text-left`}
            >
              <span className={selectedInvoiceIds.length === 0 ? 'text-slate-400' : 'font-semibold'}>
                {loadingBills
                  ? 'Loading unpaid bills...'
                  : selectedInvoiceIds.length === 0
                    ? '-- Select one or more bills --'
                    : `${selectedInvoiceIds.length} bill${selectedInvoiceIds.length > 1 ? 's' : ''} selected`}
              </span>
              <ChevronDown size={15} className="text-slate-400 shrink-0" />
            </button>

            {billDropdownOpen && (
              <div
                className={`absolute z-30 mt-1 w-full rounded-xl border shadow-xl overflow-hidden ${
                  isLight ? 'bg-white border-[#D8CEC3]' : 'bg-stone-900 border-stone-700'
                }`}
              >
                <div className="p-2 border-b border-[#E6E0D8] dark:border-stone-800">
                  <div className="relative">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={billSearch}
                      onChange={(e) => setBillSearch(e.target.value)}
                      placeholder="Search bill # or party..."
                      className={`w-full rounded-md border pl-7 pr-2.5 py-1.5 text-xs focus:outline-none ${
                        isLight
                          ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F]'
                          : 'border-stone-700 bg-stone-950 text-slate-100'
                      }`}
                    />
                  </div>
                </div>

                <div className="max-h-52 overflow-y-auto divide-y divide-[#E6E0D8]/60 dark:divide-stone-800">
                  {filteredBills.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-500">
                      No unpaid bills found
                    </div>
                  ) : (
                    filteredBills.map((inv) => {
                      const checked = selectedInvoiceIds.includes(inv._id);
                      return (
                        <button
                          key={inv._id}
                          type="button"
                          onClick={() => toggleBillSelection(inv._id)}
                          className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                            checked
                              ? isLight
                                ? 'bg-[#F2EFEB]'
                                : 'bg-emerald-500/10'
                              : isLight
                                ? 'hover:bg-[#FAF8F5]'
                                : 'hover:bg-stone-800/70'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                checked
                                  ? isLight
                                    ? 'bg-[#49372B] border-[#49372B] text-white'
                                    : 'bg-emerald-500 border-emerald-500 text-slate-950'
                                  : 'border-slate-300 dark:border-stone-600'
                              }`}
                            >
                              {checked && <Check size={11} />}
                            </span>
                            <div className="min-w-0">
                              <div className="font-mono font-bold truncate">
                                [{inv.invoiceType}] {inv.invoiceNumber}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {inv.partyName} • {formatDateDDMMYY(inv.invoiceDate)}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Selected Bills Chips */}
            {selectedBills.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedBills.map((inv) => (
                  <span
                    key={inv._id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                      isLight
                        ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]'
                        : 'border-stone-700 bg-stone-900 text-emerald-300'
                    }`}
                  >
                    <span className="font-mono">{inv.invoiceNumber}</span>
                    <span className="text-slate-400">•</span>
                    <span className="max-w-[110px] truncate">{inv.partyName}</span>
                    <button
                      type="button"
                      onClick={() => toggleBillSelection(inv._id)}
                      className="text-slate-400 hover:text-rose-500"
                      title="Remove bill"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {errors.invoiceId && (
              <p className="mt-1 flex items-center gap-1 text-[11px] text-rose-500">
                <AlertCircle size={11} /> {errors.invoiceId}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>
                Paid Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => {
                    setPaymentDate(e.target.value);
                    setErrors((prev) => ({ ...prev, paymentDate: '' }));
                  }}
                  className={`${inputClass} pl-8 font-mono`}
                />
              </div>
              {errors.paymentDate && (
                <p className="mt-1 text-[11px] text-rose-500">{errors.paymentDate}</p>
              )}
            </div>

            <div>
              <label className={labelClass}>
                Cheque Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={chequeNumber}
                onChange={(e) => {
                  setChequeNumber(e.target.value);
                  setErrors((prev) => ({ ...prev, chequeNumber: '' }));
                }}
                placeholder="e.g. 004512"
                className={`${inputClass} font-mono`}
              />
              {errors.chequeNumber && (
                <p className="mt-1 text-[11px] text-rose-500">{errors.chequeNumber}</p>
              )}
            </div>
          </div>

          <div>
            <label className={labelClass}>Cheque Photo Upload</label>
            <label
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center cursor-pointer transition-colors ${
                isLight
                  ? 'border-[#D8CEC3] bg-[#FAF8F5] hover:border-[#92714F] hover:bg-[#F2EFEB]'
                  : 'border-stone-700 bg-stone-900/60 hover:border-emerald-400/50'
              }`}
            >
              <UploadCloud size={22} className={isLight ? 'text-[#92714F] mb-1' : 'text-emerald-400 mb-1'} />
              <span className="text-xs font-semibold">
                Click to upload Cheque Photo (JPG, PNG, WebP, PDF)
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5">
                Stored privately &amp; securely
              </span>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFilesSelected}
                className="hidden"
              />
            </label>

            {proofFiles.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {proofFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs ${
                      isLight ? 'border-[#E6E0D8] bg-white' : 'border-stone-800 bg-stone-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {file.type === 'application/pdf' ? (
                        <FileText size={14} className="text-rose-500 shrink-0" />
                      ) : (
                        <FileImage size={14} className="text-emerald-600 shrink-0" />
                      )}
                      <span className="truncate font-medium">{file.name}</span>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        ({(file.size / 1024).toFixed(1)} KB)
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {file.type.startsWith('image/') && (
                        <button
                          type="button"
                          onClick={() => {
                            setCropIndex(idx);
                            setPendingCropFile(file);
                          }}
                          className="px-2 py-0.5 text-[11px] font-semibold text-[#49372B] dark:text-emerald-400 hover:underline"
                        >
                          Crop
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        className="p-1 text-rose-500 hover:bg-rose-500/10 rounded"
                        title="Remove file"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#E6E0D8] dark:border-stone-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                isLight
                  ? 'border-[#D8CEC3] text-[#49372B] hover:bg-[#F2EFEB]'
                  : 'border-stone-700 text-stone-300 hover:bg-stone-800'
              }`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold shadow-sm transition-all ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Saving Payment...</span>
                </>
              ) : (
                <span>
                  {selectedInvoiceIds.length > 1
                    ? `Save Payment (${selectedInvoiceIds.length} Bills)`
                    : 'Save Payment'}
                </span>
              )}
            </button>
          </div>
        </form>
      </div>

      <ImageCropModal
        isOpen={Boolean(pendingCropFile)}
        imageFile={pendingCropFile}
        title="Crop Cheque Photo"
        onCancel={() => {
          setPendingCropFile(null);
          setCropIndex(null);
        }}
        onConfirm={(croppedFile) => {
          if (cropIndex !== null) {
            setProofFiles((prev) => prev.map((f, i) => (i === cropIndex ? croppedFile : f)));
          } else {
            setProofFiles((prev) => [...prev, croppedFile].slice(0, 5));
          }
          setPendingCropFile(null);
          setCropIndex(null);
        }}
      />
    </div>
  );
};
