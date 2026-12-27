import React, { useEffect, useState } from 'react';
import {
  X,
  FileStack,
  UploadCloud,
  Sparkles,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import type { InvoiceType, TradeParty } from '../types/sales-purchase.types';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";

interface BatchSplitBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceType: 'PURCHASE' | 'SALES';
  onSavedAll: () => void;
}

interface SplitBillRow {
  id: string;
  pageIndices: number[];
  pageLabel: string;
  invoiceNumber: string;
  invoiceDate: string;
}

function incrementBillNumber(start: string, offset: number): string {
  const trimmed = start.trim();
  if (!trimmed) return '';
  const match = trimmed.match(/^(.*?)(\d+)$/);
  if (!match) return offset === 0 ? trimmed : `${trimmed}-${offset + 1}`;
  const [, prefix, numStr] = match;
  const nextNum = String(Number(numStr) + offset).padStart(numStr.length, '0');
  return `${prefix}${nextNum}`;
}

export const BatchSplitBillModal: React.FC<BatchSplitBillModalProps> = ({
  isOpen,
  onClose,
  invoiceType,
  onSavedAll,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [parties, setParties] = useState<TradeParty[]>([]);
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [defaultDate, setDefaultDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [pagesPerBill, setPagesPerBill] = useState(1);
  const [startBillNo, setStartBillNo] = useState('');

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfBytes, setPdfBytes] = useState<ArrayBuffer | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [rows, setRows] = useState<SplitBillRow[]>([]);

  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  useEffect(() => {
    if (!isOpen) return;
    setPdfFile(null);
    setPdfBytes(null);
    setTotalPages(0);
    setRows([]);
    setSelectedPartyId('');
    setStartBillNo('');
    setPagesPerBill(1);
    setDefaultDate(new Date().toISOString().split('T')[0]);
    setProgress({ current: 0, total: 0 });

    SalesPurchaseService.getParties({ isActive: true })
      .then((list) => {
        const preferred = invoiceType === 'PURCHASE' ? 'SUPPLIER' : 'CUSTOMER';
        const sorted = [...list].sort((a, b) => {
          const am = a.partyType === preferred || a.partyType === 'BOTH';
          const bm = b.partyType === preferred || b.partyType === 'BOTH';
          if (am && !bm) return -1;
          if (!am && bm) return 1;
          return a.name.localeCompare(b.name);
        });
        setParties(sorted);
      })
      .catch(() => toast.error('Failed to load parties'));
  }, [isOpen, invoiceType]);

  const rebuildRows = (pageCount: number, perBill: number, dateStr: string, startNo: string) => {
    const built: SplitBillRow[] = [];
    for (let i = 0; i < pageCount; i += perBill) {
      const indices: number[] = [];
      for (let j = i; j < Math.min(i + perBill, pageCount); j++) {
        indices.push(j);
      }
      const firstPage = indices[0] + 1;
      const lastPage = indices[indices.length - 1] + 1;
      const idx = built.length;
      built.push({
        id: `row-${firstPage}-${lastPage}`,
        pageIndices: indices,
        pageLabel: firstPage === lastPage ? `Page ${firstPage}` : `Pages ${firstPage}–${lastPage}`,
        invoiceNumber: startNo ? incrementBillNumber(startNo, idx) : '',
        invoiceDate: dateStr,
      });
    }
    setRows(built);
  };

  const handlePdfSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Please select a combined PDF file');
      return;
    }

    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf);
      const count = doc.getPageCount();
      if (count === 0) {
        toast.error('Selected PDF has 0 pages');
        return;
      }
      setPdfFile(file);
      setPdfBytes(buf);
      setTotalPages(count);
      rebuildRows(count, pagesPerBill, defaultDate, startBillNo);
    } catch {
      toast.error('Could not read PDF file');
    }
    e.target.value = '';
  };

  const handlePagesPerBillChange = (val: number) => {
    const next = Math.max(1, val);
    setPagesPerBill(next);
    if (totalPages > 0) {
      rebuildRows(totalPages, next, defaultDate, startBillNo);
    }
  };

  const handleAutoFillNumbers = () => {
    if (!startBillNo.trim()) {
      toast.error('Enter a starting bill number first (e.g. 101 or SB-01)');
      return;
    }
    setRows((prev) =>
      prev.map((r, idx) => ({
        ...r,
        invoiceNumber: incrementBillNumber(startBillNo, idx),
        invoiceDate: r.invoiceDate || defaultDate,
      })),
    );
  };

  const handleDefaultDateApply = (newDate: string) => {
    setDefaultDate(newDate);
    setRows((prev) => prev.map((r) => ({ ...r, invoiceDate: newDate })));
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const party = parties.find((p) => p._id === selectedPartyId);
    if (!party) {
      toast.error(`Please select a ${invoiceType === 'PURCHASE' ? 'Supplier' : 'Customer'}`);
      return;
    }
    if (!pdfBytes || rows.length === 0) {
      toast.error('Please upload a combined PDF file');
      return;
    }
    const missingNo = rows.find((r) => !r.invoiceNumber.trim() || !r.invoiceDate);
    if (missingNo) {
      toast.error(`Enter Bill Number and Date for ${missingNo.pageLabel}`);
      return;
    }

    setSaving(true);
    setProgress({ current: 0, total: rows.length });
    let savedCount = 0;

    try {
      const sourceDoc = await PDFDocument.load(pdfBytes);

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        setProgress({ current: i + 1, total: rows.length });

        const singleDoc = await PDFDocument.create();
        const copiedPages = await singleDoc.copyPages(sourceDoc, row.pageIndices);
        copiedPages.forEach((p) => singleDoc.addPage(p));
        const splitBytes = await singleDoc.save();

        const splitBlob = new Blob([new Uint8Array(splitBytes)], { type: 'application/pdf' });
        const splitFile = new File([splitBlob], `bill.pdf`, { type: 'application/pdf' });

        const formData = new FormData();
        formData.append('invoiceType', invoiceType as InvoiceType);
        formData.append('invoiceNumber', row.invoiceNumber.trim());
        formData.append('invoiceDate', row.invoiceDate);
        formData.append('partyId', party._id);
        formData.append('partyName', party.name.trim());
        if (party.gstin) formData.append('partyGstin', party.gstin.trim());
        if (party.address) formData.append('partyAddress', party.address.trim());
        formData.append('billFile', splitFile);

        await SalesPurchaseService.saveBill(formData);
        savedCount++;
      }

      toast.success(`Saved ${savedCount} bills from combined PDF!`);
      onSavedAll();
      onClose();
    } catch (err: any) {
      toast.error(
        `Saved ${savedCount}/${rows.length} bills. Error: ${err?.response?.data?.message || err?.message || 'Upload failed'}`,
      );
      if (savedCount > 0) onSavedAll();
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const inputClass = `w-full rounded-lg border px-3 py-2 text-xs transition-colors focus:outline-none focus:ring-1 ${
    isLight
      ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
      : 'border-stone-700 bg-stone-900 text-slate-100 focus:border-emerald-400 focus:ring-emerald-400'
  }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65 backdrop-blur-xs"
      style={{ fontFamily: FONT_SANS }}
    >
      <div
        className={`w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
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
              <FileStack size={18} />
            </div>
            <div>
              <h2 className={`text-base font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
                Batch Upload — Split Combined {invoiceType === 'SALES' ? 'Sales' : 'Purchase'} PDF
              </h2>
              <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-stone-400'}`}>
                Upload one PDF with multiple bills for the same party and auto-split into separate bills
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSaveAll} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Step 1: Party, Default Date, Pages per Bill */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-[11px] font-semibold mb-1">
                {invoiceType === 'PURCHASE' ? 'Supplier' : 'Customer'} <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedPartyId}
                onChange={(e) => setSelectedPartyId(e.target.value)}
                disabled={saving}
                className={inputClass}
              >
                <option value="">-- Select Party --</option>
                {parties.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Default Bill Date</label>
              <input
                type="date"
                value={defaultDate}
                onChange={(e) => handleDefaultDateApply(e.target.value)}
                disabled={saving}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1">Pages per Bill</label>
              <select
                value={pagesPerBill}
                onChange={(e) => handlePagesPerBillChange(Number(e.target.value))}
                disabled={saving}
                className={inputClass}
              >
                <option value={1}>1 page = 1 bill</option>
                <option value={2}>2 pages = 1 bill</option>
                <option value={3}>3 pages = 1 bill</option>
              </select>
            </div>
          </div>

          {/* Step 2: Combined PDF Dropzone */}
          <div>
            <label className="block text-[11px] font-semibold mb-1">
              Combined Multi-Bill PDF <span className="text-rose-500">*</span>
            </label>
            <label
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center cursor-pointer transition-colors ${
                isLight
                  ? 'border-[#D8CEC3] bg-[#FAF8F5] hover:border-[#92714F]'
                  : 'border-stone-700 bg-stone-900/60 hover:border-emerald-400/50'
              }`}
            >
              <UploadCloud size={22} className={isLight ? 'text-[#92714F] mb-1' : 'text-emerald-400 mb-1'} />
              <span className="text-xs font-semibold">
                {pdfFile ? `${pdfFile.name} (${totalPages} pages detected)` : 'Click to select combined PDF (e.g. 5 bills in 1 PDF)'}
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => void handlePdfSelect(e)}
                disabled={saving}
                className="hidden"
              />
            </label>
          </div>

          {/* Step 3: Auto-Fill Sequential Bill Numbers & Per-Bill Rows */}
          {rows.length > 0 && (
            <div className="space-y-3">
              <div
                className={`p-3 rounded-xl border flex flex-wrap items-end gap-2 ${
                  isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-stone-800 bg-stone-900/60'
                }`}
              >
                <div className="flex-1 min-w-[160px]">
                  <label className="block text-[11px] font-semibold mb-1">
                    Starting Bill No. (Auto-Numbering)
                  </label>
                  <input
                    type="text"
                    value={startBillNo}
                    onChange={(e) => setStartBillNo(e.target.value)}
                    placeholder="e.g. 101 or SB-001"
                    disabled={saving}
                    className={`${inputClass} font-mono`}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAutoFillNumbers}
                  disabled={saving}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold ${
                    isLight
                      ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                      : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  }`}
                >
                  <Sparkles size={13} />
                  <span>Auto-Fill ({rows.length} Bills)</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#E6E0D8] dark:border-stone-800 divide-y divide-[#E6E0D8] dark:divide-stone-800 max-h-60 overflow-y-auto">
                {rows.map((row, idx) => (
                  <div key={row.id} className="p-2.5 grid grid-cols-1 sm:grid-cols-[110px_1fr_140px_36px] gap-2 items-center">
                    <span className="text-xs font-semibold text-slate-600 dark:text-stone-300">
                      {row.pageLabel}
                    </span>
                    <input
                      type="text"
                      value={row.invoiceNumber}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, invoiceNumber: e.target.value } : r)),
                        )
                      }
                      placeholder={`Bill # for ${row.pageLabel}`}
                      disabled={saving}
                      className={`${inputClass} font-mono`}
                    />
                    <input
                      type="date"
                      value={row.invoiceDate}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, invoiceDate: e.target.value } : r)),
                        )
                      }
                      disabled={saving}
                      className={`${inputClass} font-mono`}
                    />
                    <button
                      type="button"
                      disabled={saving || rows.length <= 1}
                      onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded disabled:opacity-30"
                      title="Skip this page"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {saving && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Loader2 size={15} className="animate-spin" />
              <span>
                Splitting &amp; uploading bill {progress.current} of {progress.total}...
              </span>
            </div>
          )}

          <div className="pt-3 border-t border-[#E6E0D8] dark:border-stone-800 flex items-center justify-between gap-2">
            <div className="text-[11px] text-slate-500 flex items-center gap-1">
              {rows.length > 0 ? (
                <>
                  <CheckCircle2 size={13} className="text-emerald-600" />
                  <span>{rows.length} separate PDFs will be saved</span>
                </>
              ) : (
                <>
                  <AlertCircle size={13} />
                  <span>Select a combined PDF to preview split bills</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
                  isLight ? 'border-[#D8CEC3] text-[#49372B]' : 'border-stone-700 text-stone-300'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || rows.length === 0}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold disabled:opacity-50 ${
                  isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-500 text-slate-950'
                }`}
              >
                {saving ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Split &amp; Save All ({rows.length})</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
