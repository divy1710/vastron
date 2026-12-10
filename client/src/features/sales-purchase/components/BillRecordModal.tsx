import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  FileText,
  UploadCloud,
  Plus,
  Loader2,
  Calendar,
  Hash,
  Building2,
  AlertCircle,
  Eye,
  ChevronDown,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import { TradePartyModal } from './TradePartyModal';
import type { Invoice, TradeParty, InvoiceAttachment } from '../types/sales-purchase.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";

interface BillRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceType: 'PURCHASE' | 'SALES';
  editingInvoice?: Invoice | null;
  onSaved: (invoice: Invoice) => void;
}

export const BillRecordModal: React.FC<BillRecordModalProps> = ({
  isOpen,
  onClose,
  invoiceType,
  editingInvoice,
  onSaved,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  // Form State
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0] || '');
  const [selectedParty, setSelectedParty] = useState<TradeParty | null>(null);
  const [challanNo, setChallanNo] = useState('');
  const [challanDate, setChallanDate] = useState('');
  const [billFile, setBillFile] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<InvoiceAttachment | null>(null);

  // Party selector state
  const [parties, setParties] = useState<TradeParty[]>([]);
  const [loadingParties, setLoadingParties] = useState(false);
  const [isNewPartyModalOpen, setIsNewPartyModalOpen] = useState(false);

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load parties list
  const loadParties = async (selectPartyId?: string) => {
    setLoadingParties(true);
    try {
      // Fetch active trade parties
      const list = await SalesPurchaseService.getParties({ isActive: true });
      const preferredType = invoiceType === 'PURCHASE' ? 'SUPPLIER' : 'CUSTOMER';
      const sorted = [...list].sort((a, b) => {
        const aMatches = a.partyType === preferredType || a.partyType === 'BOTH';
        const bMatches = b.partyType === preferredType || b.partyType === 'BOTH';
        if (aMatches && !bMatches) return -1;
        if (!aMatches && bMatches) return 1;
        return a.name.localeCompare(b.name);
      });
      setParties(sorted);

      if (selectPartyId) {
        const found = sorted.find((p) => p._id === selectPartyId);
        if (found) {
          setSelectedParty(found);
        }
      } else if (editingInvoice) {
        const match = sorted.find(
          (p) =>
            (editingInvoice.partyId && p._id === (editingInvoice.partyId as any)) ||
            p.name.toLowerCase() === editingInvoice.partyName.toLowerCase(),
        );
        if (match) {
          setSelectedParty(match);
        }
      }
    } catch {
      // Fallback
    } finally {
      setLoadingParties(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadParties();
      setErrors({});

      if (editingInvoice) {
        setInvoiceNumber(editingInvoice.invoiceNumber || '');
        setInvoiceDate(
          editingInvoice.invoiceDate
            ? new Date(editingInvoice.invoiceDate).toISOString().split('T')[0] || ''
            : new Date().toISOString().split('T')[0] || '',
        );
        setChallanNo(editingInvoice.challanNo || '');
        setChallanDate(
          editingInvoice.challanDate
            ? new Date(editingInvoice.challanDate).toISOString().split('T')[0] || ''
            : '',
        );
        setSelectedParty({
          _id: (editingInvoice.partyId as any) || '',
          name: editingInvoice.partyName || '',
          partyType: invoiceType === 'PURCHASE' ? 'SUPPLIER' : 'CUSTOMER',
          gstin: editingInvoice.partyGstin,
          address: editingInvoice.partyAddress,
        } as TradeParty);
        setExistingAttachment(editingInvoice.attachments?.[0] || null);
        setBillFile(null);
      } else {
        // Reset form for new bill
        setInvoiceNumber('');
        setInvoiceDate(new Date().toISOString().split('T')[0] || '');
        setSelectedParty(null);
        setChallanNo('');
        setChallanDate('');
        setBillFile(null);
        setExistingAttachment(null);
      }
    }
  }, [isOpen, editingInvoice, invoiceType]);

  if (!isOpen) return null;

  const handlePartyChange = (partyId: string) => {
    if (!partyId) {
      setSelectedParty(null);
      return;
    }
    const found = parties.find((p) => p._id === partyId) || null;
    setSelectedParty(found);
    if (errors.party) {
      setErrors((prev) => ({ ...prev, party: '' }));
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setBillFile(file);
      setErrors((prev) => ({ ...prev, billFile: '' }));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setBillFile(file);
      setErrors((prev) => ({ ...prev, billFile: '' }));
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!invoiceNumber.trim()) {
      errs.invoiceNumber = 'Invoice Number is required';
    }
    if (!selectedParty || !selectedParty.name.trim()) {
      errs.party = `Please select a ${invoiceType === 'PURCHASE' ? 'Supplier' : 'Customer'} from the dropdown`;
    }
    if (!invoiceDate) {
      errs.invoiceDate = 'Bill Date is required';
    }
    if (!editingInvoice && !billFile) {
      errs.billFile = 'Bill PDF document is required';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please fill all required fields');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('invoiceType', invoiceType);
      formData.append('invoiceNumber', invoiceNumber.trim());
      formData.append('invoiceDate', invoiceDate);

      if (selectedParty) {
        if (selectedParty._id) formData.append('partyId', selectedParty._id);
        formData.append('partyName', selectedParty.name.trim());
        if (selectedParty.gstin) formData.append('partyGstin', selectedParty.gstin.trim());
        if (selectedParty.address) formData.append('partyAddress', selectedParty.address.trim());
      }

      if (challanNo.trim()) {
        formData.append('challanNo', challanNo.trim());
      }
      if (challanDate) {
        formData.append('challanDate', challanDate);
      }

      if (billFile) {
        formData.append('billFile', billFile);
      }

      const saved = await SalesPurchaseService.saveBill(formData, editingInvoice?._id);

      toast.success(
        editingInvoice
          ? `${invoiceType === 'PURCHASE' ? 'Purchase' : 'Sales'} bill updated successfully`
          : `${invoiceType === 'PURCHASE' ? 'Purchase' : 'Sales'} bill saved to Google Drive successfully`,
      );

      onSaved(saved);
      onClose();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to save bill record';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      style={{ fontFamily: FONT_SANS }}
    >
      <div
        className={`w-full max-w-xl my-6 rounded-2xl border shadow-2xl transition-all ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-[#181310] border-stone-800'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-stone-800 bg-[#251E19]'
          } rounded-t-2xl`}
        >
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl ${
                isLight ? 'bg-[#49372B]/10 text-[#49372B]' : 'bg-emerald-500/20 text-emerald-400'
              }`}
            >
              <FileText size={18} />
            </div>
            <div>
              <h2 className={`text-base font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                {editingInvoice
                  ? `Edit ${invoiceType === 'PURCHASE' ? 'Purchase' : 'Sales'} Bill`
                  : `New ${invoiceType === 'PURCHASE' ? 'Purchase' : 'Sales'} Bill`}
              </h2>
              <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-stone-400'}`}>
                Enter bill details and upload invoice PDF to Google Drive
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Row 1: Invoice Number & Bill Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                className={`block text-xs font-semibold mb-1 ${
                  isLight ? 'text-[#49372B]' : 'text-stone-300'
                }`}
              >
                Invoice Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Hash
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => {
                    setInvoiceNumber(e.target.value);
                    if (errors.invoiceNumber) setErrors((prev) => ({ ...prev, invoiceNumber: '' }));
                  }}
                  placeholder="e.g. 1615, INV-2026-08"
                  className={`w-full pl-9 pr-3 py-2 text-xs rounded-lg border font-mono transition-colors outline-hidden ${
                    errors.invoiceNumber
                      ? 'border-rose-500 bg-rose-50/20'
                      : isLight
                        ? 'border-[#D8CEC3] bg-[#FAF8F5] focus:border-[#49372B] focus:bg-white text-slate-900'
                        : 'border-stone-700 bg-stone-900 focus:border-emerald-400 focus:bg-stone-950 text-slate-100'
                  }`}
                  disabled={submitting}
                />
              </div>
              {errors.invoiceNumber && (
                <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                  <AlertCircle size={11} /> {errors.invoiceNumber}
                </p>
              )}
            </div>

            <div>
              <label
                className={`block text-xs font-semibold mb-1 ${
                  isLight ? 'text-[#49372B]' : 'text-stone-300'
                }`}
              >
                Bill Date <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                />
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => {
                    setInvoiceDate(e.target.value);
                    if (errors.invoiceDate) setErrors((prev) => ({ ...prev, invoiceDate: '' }));
                  }}
                  className={`w-full pl-9 pr-3 py-2 text-xs rounded-lg border transition-colors outline-hidden ${
                    errors.invoiceDate
                      ? 'border-rose-500 bg-rose-50/20'
                      : isLight
                        ? 'border-[#D8CEC3] bg-[#FAF8F5] focus:border-[#49372B] focus:bg-white text-slate-900'
                        : 'border-stone-700 bg-stone-900 focus:border-emerald-400 focus:bg-stone-950 text-slate-100'
                  }`}
                  disabled={submitting}
                />
              </div>
              {errors.invoiceDate && (
                <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                  <AlertCircle size={11} /> {errors.invoiceDate}
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Party Dropdown */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="party-dropdown-select"
                className={`text-xs font-semibold ${
                  isLight ? 'text-[#49372B]' : 'text-stone-300'
                }`}
              >
                Party ({invoiceType === 'PURCHASE' ? 'Supplier' : 'Customer'}){' '}
                <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setIsNewPartyModalOpen(true)}
                className={`inline-flex items-center gap-1 text-[11px] font-semibold hover:underline ${
                  isLight ? 'text-[#92714F]' : 'text-emerald-400'
                }`}
              >
                <Plus size={12} />
                <span>Add New Party</span>
              </button>
            </div>

            <div className="relative">
              <Building2
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <select
                id="party-dropdown-select"
                value={selectedParty?._id || ''}
                onChange={(e) => handlePartyChange(e.target.value)}
                className={`w-full pl-9 pr-9 py-2.5 text-xs rounded-lg border appearance-none transition-colors outline-hidden font-medium cursor-pointer ${
                  errors.party
                    ? 'border-rose-500 bg-rose-50/20'
                    : isLight
                      ? 'border-[#D8CEC3] bg-[#FAF8F5] focus:border-[#49372B] focus:bg-white text-slate-900'
                      : 'border-stone-700 bg-stone-900 focus:border-emerald-400 focus:bg-stone-950 text-slate-100'
                }`}
                disabled={submitting || loadingParties}
              >
                <option value="">
                  {loadingParties
                    ? 'Loading parties list...'
                    : parties.length === 0
                      ? `-- No parties registered yet (Click + Add New Party) --`
                      : `-- Select ${invoiceType === 'PURCHASE' ? 'Supplier' : 'Customer'} Party --`}
                </option>
                {parties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} {p.gstin ? `[GSTIN: ${p.gstin}]` : ''} {p.city ? `• ${p.city}` : ''}
                  </option>
                ))}
              </select>

              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                {loadingParties ? <Loader2 size={14} className="animate-spin" /> : <ChevronDown size={14} />}
              </div>
            </div>

            {/* Selected Party Summary Pill */}
            {selectedParty && (
              <div
                className={`mt-1.5 p-2.5 rounded-lg text-[11px] flex items-center justify-between border ${
                  isLight
                    ? 'bg-[#F2EFEB] border-[#D8CEC3] text-[#49372B]'
                    : 'bg-stone-900/60 border-stone-800 text-stone-300'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-xs">{selectedParty.name}</span>
                  {selectedParty.gstin && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10 font-medium">
                      GSTIN: {selectedParty.gstin}
                    </span>
                  )}
                  {selectedParty.address && (
                    <span className="text-[10px] text-slate-500 dark:text-stone-400 truncate max-w-[260px]">
                      {selectedParty.address}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedParty(null)}
                  className="text-slate-400 hover:text-rose-500 ml-2"
                  title="Clear party selection"
                >
                  <X size={13} />
                </button>
              </div>
            )}

            {errors.party && (
              <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                <AlertCircle size={11} /> {errors.party}
              </p>
            )}
          </div>

          {/* Row 3: Optional Challan Number & Challan Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                className={`block text-xs font-medium mb-1 ${
                  isLight ? 'text-[#49372B]' : 'text-stone-300'
                }`}
              >
                Challan Number <span className="text-slate-400 text-[10px] font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={challanNo}
                onChange={(e) => setChallanNo(e.target.value)}
                placeholder="e.g. CH-2910, DC-948"
                className={`w-full px-3 py-2 text-xs rounded-lg border font-mono transition-colors outline-hidden ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] focus:border-[#49372B] focus:bg-white text-slate-900'
                    : 'border-stone-700 bg-stone-900 focus:border-emerald-400 focus:bg-stone-950 text-slate-100'
                }`}
                disabled={submitting}
              />
            </div>

            <div>
              <label
                className={`block text-xs font-medium mb-1 ${
                  isLight ? 'text-[#49372B]' : 'text-stone-300'
                }`}
              >
                Challan Date <span className="text-slate-400 text-[10px] font-normal">(Optional)</span>
              </label>
              <input
                type="date"
                value={challanDate}
                onChange={(e) => setChallanDate(e.target.value)}
                className={`w-full px-3 py-2 text-xs rounded-lg border transition-colors outline-hidden ${
                  isLight
                    ? 'border-[#D8CEC3] bg-[#FAF8F5] focus:border-[#49372B] focus:bg-white text-slate-900'
                    : 'border-stone-700 bg-stone-900 focus:border-emerald-400 focus:bg-stone-950 text-slate-100'
                }`}
                disabled={submitting}
              />
            </div>
          </div>

          {/* Row 4: Bill PDF Upload Area */}
          <div>
            <label
              className={`block text-xs font-semibold mb-1 ${
                isLight ? 'text-[#49372B]' : 'text-stone-300'
              }`}
            >
              Upload Bill PDF{' '}
              {!editingInvoice ? (
                <span className="text-rose-500">*</span>
              ) : (
                <span className="text-slate-400 text-[10px] font-normal">(Optional replacement)</span>
              )}
            </label>

            {/* If editing and has existing attachment */}
            {existingAttachment && !billFile && (
              <div
                className={`mb-2 p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-stone-900 border-stone-800'
                }`}
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <FileText size={16} className="text-[#92714F] shrink-0" />
                  <div className="truncate">
                    <span className="font-semibold block truncate">
                      {existingAttachment.originalName}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Uploaded on {formatDateDDMMYY(existingAttachment.uploadDate)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {existingAttachment.driveFileId && (
                    <a
                      href={SalesPurchaseService.getFileStreamUrl(
                        existingAttachment.driveFileId || (existingAttachment as any)._id,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md border ${
                        isLight
                          ? 'border-[#92714F]/30 bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                          : 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                      }`}
                    >
                      <Eye size={12} />
                      <span>View</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-semibold text-emerald-600 hover:underline"
                  >
                    Replace PDF
                  </button>
                </div>
              </div>
            )}

            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`p-4 rounded-xl border-2 border-dashed cursor-pointer text-center transition-all ${
                dragActive
                  ? isLight
                    ? 'border-[#49372B] bg-[#49372B]/5'
                    : 'border-emerald-400 bg-emerald-500/10'
                  : errors.billFile
                    ? 'border-rose-400 bg-rose-50/20'
                    : isLight
                      ? 'border-[#D8CEC3] hover:border-[#92714F] bg-[#FAF8F5]/60 hover:bg-[#FAF8F5]'
                      : 'border-stone-700 hover:border-stone-500 bg-stone-900/40 hover:bg-stone-900'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf,image/png,image/jpeg,image/jpg,image/webp"
                onChange={handleFileChange}
                className="hidden"
                disabled={submitting}
              />

              {billFile ? (
                <div className="flex items-center justify-center gap-3">
                  <FileText size={22} className="text-emerald-500 shrink-0" />
                  <div className="text-left overflow-hidden">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate max-w-[280px]">
                      {billFile.name}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {(billFile.size / 1024).toFixed(1)} KB • Ready to upload to Google Drive
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setBillFile(null);
                    }}
                    className="text-slate-400 hover:text-rose-500 ml-2"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  <UploadCloud size={24} className="mx-auto text-slate-400" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Click to select or drag and drop invoice PDF
                  </p>
                  <p className="text-[10px] text-slate-400">
                    PDF format (up to 25MB) • Stored in factory Google Drive
                  </p>
                </div>
              )}
            </div>

            {errors.billFile && (
              <p className="text-[11px] text-rose-500 mt-1 flex items-center gap-1">
                <AlertCircle size={11} /> {errors.billFile}
              </p>
            )}
          </div>

          {/* Action Footer */}
          <div
            className={`pt-4 border-t flex items-center justify-end gap-3 ${
              isLight ? 'border-[#E6E0D8]' : 'border-stone-800'
            }`}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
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
              className={`inline-flex items-center gap-2 px-5 py-2 text-xs font-bold rounded-lg shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] ${
                isLight
                  ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Saving & Uploading to Drive...</span>
                </>
              ) : (
                <span>{editingInvoice ? 'Update Bill Record' : 'Save Bill Record'}</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Inline Trade Party Modal for quick creation */}
      <TradePartyModal
        isOpen={isNewPartyModalOpen}
        onClose={() => setIsNewPartyModalOpen(false)}
        defaultType={invoiceType === 'PURCHASE' ? 'SUPPLIER' : 'CUSTOMER'}
        onSuccess={(newParty) => {
          setIsNewPartyModalOpen(false);
          loadParties(newParty._id);
          setSelectedParty(newParty);
          toast.success(`Party "${newParty.name}" created and selected`);
        }}
      />
    </div>
  );
};
