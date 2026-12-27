import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Plus,
  Search,
  Trash2,
  Download,
  FileImage,
  FileText,
  X,
  ExternalLink,
  Loader2,
  RefreshCw,
  LayoutGrid,
  Table2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import { PaymentRecordModal } from '../components/PaymentRecordModal';
import type { InvoiceAttachment, Payment, PaymentType } from '../types/sales-purchase.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";

export const PaymentsPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [paymentTypeFilter, setPaymentTypeFilter] = useState<'' | PaymentType>('');

  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'card' : 'table',
  );

  const [viewerAttachment, setViewerAttachment] = useState<{
    att: InvoiceAttachment;
    payment: Payment;
    viewUrl: string;
    downloadUrl: string;
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await SalesPurchaseService.getPayments({
        ...(paymentTypeFilter ? { paymentType: paymentTypeFilter } : {}),
      });
      setPayments(data);
    } catch {
      toast.error('Failed to load payments');
    } finally {
      setLoading(false);
    }
  }, [paymentTypeFilter]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter((p) => {
      const inv = typeof p.invoiceId === 'object' ? p.invoiceId : null;
      return (
        inv?.invoiceNumber?.toLowerCase().includes(q) ||
        inv?.partyName?.toLowerCase().includes(q) ||
        p.chequeNumber?.toLowerCase().includes(q)
      );
    });
  }, [payments, search]);

  const handleOpenProof = async (att: InvoiceAttachment, payment: Payment) => {
    const fileId = att.storedFileId || att.driveFileId || att._id || '';
    if (!fileId) return;

    setLoadingPreview(true);
    try {
      const isNeon = att.storageProvider === 'neon_s3' || Boolean(att.objectKey);
      let viewUrl = SalesPurchaseService.getFileStreamUrl(fileId);
      let downloadUrl = SalesPurchaseService.getFileStreamUrl(fileId, true);

      if (isNeon) {
        const [v, d] = await Promise.all([
          SalesPurchaseService.getPresignedFileUrl(fileId, false),
          SalesPurchaseService.getPresignedFileUrl(fileId, true),
        ]);
        if (v.url) viewUrl = v.url;
        if (d.url) downloadUrl = d.url;
      }

      setViewerAttachment({ att, payment, viewUrl, downloadUrl });
    } catch {
      toast.error('Unable to load cheque photo');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDeletePayment = async (id: string) => {
    if (!window.confirm('Delete this payment record?')) {
      return;
    }
    setDeletingId(id);
    try {
      await SalesPurchaseService.deletePayment(id);
      toast.success('Payment deleted');
      await loadPayments();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete payment');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-5" style={{ fontFamily: FONT_SANS }}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
            Cheque Payments & Photos
          </h1>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-stone-400'}`}>
            Bill-wise paid date, cheque number, and cheque photo stored in Neon Object Storage
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex rounded-lg border p-0.5 ${
              isLight ? 'border-[#D8CEC3] bg-white' : 'border-stone-700 bg-stone-900'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('card')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'card'
                  ? isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-500 text-slate-950'
                  : 'text-slate-500'
              }`}
              title="Card View"
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'table'
                  ? isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-500 text-slate-950'
                  : 'text-slate-500'
              }`}
              title="Table View"
            >
              <Table2 size={14} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => void loadPayments()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              isLight
                ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setIsRecordOpen(true)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-all ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            <Plus size={15} />
            <span>Record Payment</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div
        className={`rounded-xl border p-3 flex flex-wrap items-center gap-2.5 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-stone-900/70 border-stone-800'
        }`}
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by bill #, party name, or cheque #..."
            className={`w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-1 ${
              isLight
                ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
                : 'border-stone-700 bg-stone-950 text-slate-100 focus:border-emerald-400 focus:ring-emerald-400'
            }`}
          />
        </div>

        <select
          value={paymentTypeFilter}
          onChange={(e) => setPaymentTypeFilter(e.target.value as '' | PaymentType)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            isLight
              ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F]'
              : 'border-stone-700 bg-stone-950 text-slate-200'
          }`}
        >
          <option value="">All Bills</option>
          <option value="PAYMENT_MADE">Purchase Bills</option>
          <option value="PAYMENT_RECEIVED">Sales Bills</option>
        </select>
      </div>

      {/* Table */}
      <div
        className={`rounded-xl border overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-stone-900/70 border-stone-800'
        }`}
      >
        {loading ? (
          <div className="flex items-center justify-center py-16 gap-2 text-xs text-slate-500">
            <Loader2 size={16} className="animate-spin" />
            <span>Loading payments...</span>
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <CreditCard size={32} className="text-slate-400 mb-2" />
            <p className="text-sm font-semibold">No payments recorded yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Click &ldquo;Record Payment&rdquo; to select a bill, enter paid date, cheque number, and upload cheque photo.
            </p>
          </div>
        ) : viewMode === 'card' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3">
              {filteredPayments.map((p) => {
                const inv = typeof p.invoiceId === 'object' ? p.invoiceId : null;
                return (
                  <div
                    key={`m-${p._id}`}
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]/60' : 'border-stone-800 bg-stone-950/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono font-bold text-sm">{inv?.invoiceNumber || '—'}</div>
                        <div className="text-xs font-medium text-slate-600 dark:text-stone-300">
                          {inv?.partyName || '—'}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          p.paymentType === 'PAYMENT_MADE'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {p.paymentType === 'PAYMENT_MADE' ? 'Purchase' : 'Sales'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono">Paid: {formatDateDDMMYY(p.paymentDate)}</span>
                      <span className="font-mono font-semibold">Chq: {p.chequeNumber || '—'}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap gap-1.5">
                        {p.proofAttachments && p.proofAttachments.length > 0 ? (
                          p.proofAttachments.map((att, idx) => (
                            <button
                              key={att._id || idx}
                              type="button"
                              disabled={loadingPreview}
                              onClick={() => void handleOpenProof(att, p)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold ${
                                isLight
                                  ? 'border-[#92714F]/30 bg-[#FAF8F5] text-[#49372B]'
                                  : 'border-stone-700 bg-stone-800 text-emerald-400'
                              }`}
                            >
                              {att.mimeType === 'application/pdf' ? <FileText size={12} /> : <FileImage size={12} />}
                              <span>View Cheque</span>
                            </button>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400">No photo</span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={deletingId === p._id}
                        onClick={() => void handleDeletePayment(p._id)}
                        className="p-1.5 rounded text-rose-500"
                        title="Delete Payment"
                      >
                        {deletingId === p._id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b text-[11px] uppercase tracking-wider ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#6B5B52]' : 'bg-stone-950 border-stone-800 text-stone-400'
                }`}
              >
                <tr>
                  <th className="p-3 font-semibold">Paid Date</th>
                  <th className="p-3 font-semibold">Bill No.</th>
                  <th className="p-3 font-semibold">Party</th>
                  <th className="p-3 font-semibold">Cheque No.</th>
                  <th className="p-3 font-semibold text-center">Cheque Photo</th>
                  <th className="p-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D8] dark:divide-stone-800">
                {filteredPayments.map((p) => {
                  const inv = typeof p.invoiceId === 'object' ? p.invoiceId : null;
                  return (
                    <tr key={p._id} className="hover:bg-[#FAF8F5]/60 dark:hover:bg-stone-800/40">
                      <td className="p-3 font-mono whitespace-nowrap">
                        {formatDateDDMMYY(p.paymentDate)}
                      </td>
                      <td className="p-3 font-mono font-semibold whitespace-nowrap">
                        <div>{inv?.invoiceNumber || '—'}</div>
                        <span
                          className={`inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded font-sans font-semibold ${
                            p.paymentType === 'PAYMENT_MADE'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {p.paymentType === 'PAYMENT_MADE' ? 'Purchase' : 'Sales'}
                        </span>
                      </td>
                      <td className="p-3 font-medium max-w-[200px] truncate" title={inv?.partyName || ''}>
                        {inv?.partyName || '—'}
                      </td>
                      <td className="p-3 font-mono font-semibold">
                        {p.chequeNumber || '—'}
                      </td>
                      <td className="p-3 text-center">
                        {p.proofAttachments && p.proofAttachments.length > 0 ? (
                          <div className="flex flex-wrap items-center justify-center gap-1">
                            {p.proofAttachments.map((att, idx) => (
                              <button
                                key={att._id || idx}
                                type="button"
                                disabled={loadingPreview}
                                onClick={() => void handleOpenProof(att, p)}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-semibold transition-colors ${
                                  isLight
                                    ? 'border-[#92714F]/30 bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                                    : 'border-stone-700 bg-stone-800 text-emerald-400 hover:bg-stone-700'
                                }`}
                                title={`View ${att.originalName}`}
                              >
                                {att.mimeType === 'application/pdf' ? (
                                  <FileText size={12} className="text-rose-500" />
                                ) : (
                                  <FileImage size={12} className="text-emerald-600" />
                                )}
                                <span className="max-w-[110px] truncate">{att.originalName}</span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          disabled={deletingId === p._id}
                          onClick={() => void handleDeletePayment(p._id)}
                          className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 transition-colors"
                          title="Delete Payment"
                        >
                          {deletingId === p._id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
        )}
      </div>

      <PaymentRecordModal
        isOpen={isRecordOpen}
        onClose={() => setIsRecordOpen(false)}
        onSuccess={() => void loadPayments()}
      />

      {viewerAttachment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-xs">
          <div
            className={`w-full max-w-4xl h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-[#181310] border-stone-800'
            }`}
          >
            <div
              className={`px-4 py-3 border-b flex items-center justify-between gap-3 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-[#251E19] border-stone-800'
              }`}
            >
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{viewerAttachment.att.originalName}</div>
                <div className="text-[11px] text-slate-500">
                  Paid: {formatDateDDMMYY(viewerAttachment.payment.paymentDate)}
                  {viewerAttachment.payment.chequeNumber && ` • Chq: ${viewerAttachment.payment.chequeNumber}`}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={viewerAttachment.viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                    isLight ? 'border-[#D8CEC3] text-[#49372B]' : 'border-stone-700 text-stone-200'
                  }`}
                >
                  <ExternalLink size={13} />
                  <span>Open</span>
                </a>
                <a
                  href={viewerAttachment.downloadUrl}
                  download={viewerAttachment.att.originalName}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                    isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  <Download size={13} />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setViewerAttachment(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-950/90 flex items-center justify-center overflow-auto p-4">
              {viewerAttachment.att.mimeType?.startsWith('image/') ? (
                <img
                  src={viewerAttachment.viewUrl}
                  alt={viewerAttachment.att.originalName}
                  className="max-w-full max-h-full object-contain rounded-lg shadow-lg"
                />
              ) : (
                <iframe
                  src={viewerAttachment.viewUrl}
                  title={viewerAttachment.att.originalName}
                  className="w-full h-full rounded-lg border-0 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
