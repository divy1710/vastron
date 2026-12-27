import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Download,
  FileText,
  Trash2,
  Loader2,
  RefreshCw,
  Edit2,
  Eye,
  Cloud,
  HardDrive,
  FilterX,
  CreditCard,
  LayoutGrid,
  Table2,
  FileStack,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import { BillRecordModal } from '../components/BillRecordModal';
import { BillPdfViewerModal } from '../components/BillPdfViewerModal';
import { PaymentRecordModal } from '../components/PaymentRecordModal';
import { BatchSplitBillModal } from '../components/BatchSplitBillModal';
import { exportBillRecordsExcel } from '../utils/sales-purchase-export';
import type { Invoice, TradeParty } from '../types/sales-purchase.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export const PurchaseBillsPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [parties, setParties] = useState<TradeParty[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [isPdfViewerOpen, setIsPdfViewerOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<Invoice | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);

  // Delete Confirmation state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'card' : 'table',
  );

  const fetchPurchaseBills = async () => {
    setLoading(true);
    try {
      const [invRes, partyRes] = await Promise.all([
        SalesPurchaseService.getInvoices({
          invoiceType: 'PURCHASE',
          partyId: selectedPartyId,
          startDate,
          endDate,
          search,
        }),
        SalesPurchaseService.getParties({ partyType: 'SUPPLIER' }),
      ]);
      setInvoices(invRes);
      setParties(partyRes);
    } catch {
      toast.error('Failed to load purchase bills.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchaseBills();
  }, [selectedPartyId, startDate, endDate]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPurchaseBills();
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedPartyId('');
    setStartDate('');
    setEndDate('');
    fetchPurchaseBills();
  };

  const handleOpenNewBill = () => {
    setEditingInvoice(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditBill = (inv: Invoice) => {
    setEditingInvoice(inv);
    setIsFormModalOpen(true);
  };

  const handleViewPdf = (inv: Invoice) => {
    setSelectedInvoice(inv);
    setIsPdfViewerOpen(true);
  };

  const handleOpenChequePhoto = async (inv: Invoice) => {
    const att = inv.payments?.[0]?.proofAttachments?.[0];
    if (!att) return;
    const fileId = att.storedFileId || att.driveFileId || att._id || '';
    if (!fileId) return;
    try {
      const isNeon = att.storageProvider === 'neon_s3' || Boolean(att.objectKey);
      let url = SalesPurchaseService.getFileStreamUrl(fileId);
      if (isNeon) {
        const res = await SalesPurchaseService.getPresignedFileUrl(fileId, false);
        if (res.url) url = res.url;
      }
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Unable to open cheque photo');
    }
  };

  const handleDeleteInvoice = async (inv: Invoice) => {
    if (!window.confirm(`Are you sure you want to delete purchase bill #${inv.invoiceNumber} for ${inv.partyName}?`)) {
      return;
    }

    setDeletingId(inv._id);
    try {
      await SalesPurchaseService.deleteInvoice(inv._id);
      toast.success(`Purchase bill #${inv.invoiceNumber} deleted.`);
      fetchPurchaseBills();
      if (selectedInvoice?._id === inv._id) {
        setIsPdfViewerOpen(false);
        setSelectedInvoice(null);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete purchase bill.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-8 lg:px-8 space-y-4 sm:space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className={`text-xl sm:text-2xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
            Purchase Bills
          </h1>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Bill No., Bill Date, Supplier &amp; PDF records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div
            className={`inline-flex rounded-lg border p-0.5 ${
              isLight ? 'border-[#D8CEC3] bg-white' : 'border-slate-800 bg-slate-900'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('card')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'card'
                  ? isLight
                    ? 'bg-[#49372B] text-white'
                    : 'bg-emerald-500 text-slate-950'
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
                  ? isLight
                    ? 'bg-[#49372B] text-white'
                    : 'bg-emerald-500 text-slate-950'
                  : 'text-slate-500'
              }`}
              title="Table View"
            >
              <Table2 size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportBillRecordsExcel('Purchase_Bills_Records', invoices)}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              isLight
                ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Download size={14} />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBatchModalOpen(true)}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              isLight
                ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
            title="Split one multi-page PDF into multiple bills"
          >
            <FileStack size={14} />
            <span>Batch PDF</span>
          </button>

          <button
            type="button"
            onClick={handleOpenNewBill}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold shadow-sm transition-all ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            <Plus size={15} />
            <span>Add Purchase Bill</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div
        className={`p-3 sm:p-4 rounded-xl border flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 text-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        <form onSubmit={handleSearchSubmit} className="flex-1 w-full flex items-center gap-2 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bill # or supplier..."
              className={`w-full min-w-0 pl-8 pr-3 py-2 rounded-lg border transition-colors outline-hidden ${
                isLight
                  ? 'border-[#D8CEC3] bg-[#FAF8F5] focus:border-[#49372B] text-slate-900'
                  : 'border-slate-800 bg-slate-950 focus:border-emerald-500 text-slate-200'
              }`}
            />
          </div>
          <button
            type="submit"
            className={`px-3 py-2 rounded-lg font-semibold border transition-colors shrink-0 ${
              isLight
                ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/30'
            }`}
          >
            Search
          </button>
        </form>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
          {/* Party Filter */}
          <select
            value={selectedPartyId}
            onChange={(e) => setSelectedPartyId(e.target.value)}
            className={`w-full sm:w-auto px-3 py-2 rounded-lg border text-xs outline-hidden ${
              isLight
                ? 'border-[#D8CEC3] bg-[#FAF8F5] text-slate-800'
                : 'border-slate-800 bg-slate-950 text-slate-200'
            }`}
          >
            <option value="">All Suppliers</option>
            {parties.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          {/* Date Range + Refresh */}
          <div className="grid grid-cols-[1fr_auto_1fr_auto] sm:flex items-center gap-1.5 w-full sm:w-auto">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={`min-w-0 w-full sm:w-auto px-2 py-2 rounded-lg border text-xs outline-hidden ${
                isLight
                  ? 'border-[#D8CEC3] bg-[#FAF8F5] text-slate-800'
                  : 'border-slate-800 bg-slate-950 text-slate-200'
              }`}
              title="Start Date"
            />
            <span className="text-slate-400 text-[11px] text-center">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={`min-w-0 w-full sm:w-auto px-2 py-2 rounded-lg border text-xs outline-hidden ${
                isLight
                  ? 'border-[#D8CEC3] bg-[#FAF8F5] text-slate-800'
                  : 'border-slate-800 bg-slate-950 text-slate-200'
              }`}
              title="End Date"
            />

            <div className="flex items-center gap-1">
              {(search || selectedPartyId || startDate || endDate) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className={`p-2 rounded-lg border transition-colors ${
                    isLight ? 'border-[#D8CEC3] text-slate-600 hover:bg-slate-100' : 'border-slate-800 text-slate-400 hover:bg-slate-800'
                  }`}
                  title="Reset Filters"
                >
                  <FilterX size={15} />
                </button>
              )}

              <button
                type="button"
                onClick={fetchPurchaseBills}
                className={`p-2 rounded-lg border transition-colors ${
                  isLight ? 'border-[#D8CEC3] text-slate-600 hover:bg-slate-100' : 'border-slate-800 text-slate-400 hover:bg-slate-800'
                }`}
                title="Refresh List"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bill Records Table */}
      <div
        className={`rounded-xl border shadow-xs overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
        }`}
      >
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-3">
            <Loader2 size={32} className="animate-spin text-[#92714F]" />
            <p className="text-xs text-slate-400">Loading purchase bills...</p>
          </div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-16 px-4 space-y-3">
            <FileText size={42} className="mx-auto text-slate-400" />
            <h3 className={`text-sm font-bold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
              No purchase bills recorded yet
            </h3>
            <p className={`text-xs max-w-sm mx-auto ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
              Enter supplier bill records with invoice number, date, party name and upload the invoice PDF.
            </p>
            <button
              type="button"
              onClick={handleOpenNewBill}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-transform hover:scale-[1.02] ${
                isLight
                  ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              }`}
            >
              <Plus size={14} />
              <span>Add First Purchase Bill</span>
            </button>
          </div>
        ) : viewMode === 'card' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3">
              {invoices.map((inv) => {
                const att = inv.attachments && inv.attachments.length > 0 ? inv.attachments[0] : null;
                const latestPayment = inv.payments && inv.payments.length > 0 ? inv.payments[0] : null;
                const isPaid = inv.status === 'PAID' || Boolean(latestPayment);
                return (
                  <div
                    key={`m-${inv._id}`}
                    className={`p-3.5 rounded-xl border space-y-2.5 ${
                      isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]/60' : 'border-stone-800 bg-stone-950/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleViewPdf(inv)}
                        className="text-left inline-flex items-center gap-1.5 font-mono font-bold text-sm text-slate-900 dark:text-slate-100"
                      >
                        <FileText size={15} className={isLight ? 'text-[#92714F]' : 'text-emerald-400'} />
                        <span>{inv.invoiceNumber}</span>
                      </button>
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">
                        {formatDateDDMMYY(inv.invoiceDate)}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {inv.partyName}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {isPaid ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                            PAID {latestPayment ? `• ${formatDateDDMMYY(latestPayment.paymentDate)}` : ''}
                          </span>
                          {latestPayment?.chequeNumber && (
                            <span className="text-[11px] font-mono text-slate-500">Chq: {latestPayment.chequeNumber}</span>
                          )}
                          {latestPayment?.proofAttachments && latestPayment.proofAttachments.length > 0 && (
                            <button
                              type="button"
                              onClick={() => void handleOpenChequePhoto(inv)}
                              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 underline"
                            >
                              View Cheque
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPaymentModalInvoice(inv)}
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300"
                        >
                          NOT PAID • Pay Now
                        </button>
                      )}

                      <div className="flex items-center gap-1">
                        {att?.driveFileId && (
                          <button
                            type="button"
                            onClick={() => handleViewPdf(inv)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                              isLight ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]' : 'border-stone-700 bg-stone-800 text-emerald-400'
                            }`}
                          >
                            PDF
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenEditBill(inv)}
                          className="p-1.5 rounded text-[#92714F]"
                          title="Edit"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteInvoice(inv)}
                          disabled={deletingId === inv._id}
                          className="p-1.5 rounded text-rose-500"
                          title="Delete"
                        >
                          {deletingId === inv._id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b font-semibold uppercase tracking-wider text-[11px] ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]'
                    : 'bg-slate-950/80 border-slate-800 text-slate-400'
                }`}
              >
                <tr>
                  <th className="p-3">Bill No.</th>
                  <th className="p-3">Bill Date</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Paid Date & Cheque</th>
                  <th className="p-3 text-center">Bill PDF</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-inherit">
                {invoices.map((inv) => {
                  const att = inv.attachments && inv.attachments.length > 0 ? inv.attachments[0] : null;
                  const hasDrive = att?.isDriveStorage ?? Boolean(att?.driveFileId && !att?.driveFileId.startsWith('local_'));
                  const latestPayment = inv.payments && inv.payments.length > 0 ? inv.payments[0] : null;
                  const isPaid = inv.status === 'PAID' || Boolean(latestPayment);

                  return (
                    <tr
                      key={inv._id}
                      className={`transition-colors ${
                        isLight ? 'hover:bg-[#FAF8F5]' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      {/* Invoice Number */}
                      <td className="p-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                        <button
                          type="button"
                          onClick={() => handleViewPdf(inv)}
                          className="hover:underline text-left inline-flex items-center gap-1.5 group"
                          title="Click to preview bill PDF"
                        >
                          <FileText
                            size={14}
                            className={`shrink-0 ${
                              isLight ? 'text-[#92714F] group-hover:text-[#49372B]' : 'text-emerald-400'
                            }`}
                          />
                          <span>{inv.invoiceNumber}</span>
                        </button>
                      </td>

                      {/* Bill Date */}
                      <td className="p-3 text-slate-600 dark:text-slate-300 font-mono">
                        {formatDateDDMMYY(inv.invoiceDate)}
                      </td>

                      {/* Supplier Name */}
                      <td className="p-3 font-semibold text-slate-800 dark:text-slate-200 max-w-[200px] truncate">
                        <span title={inv.partyName}>{inv.partyName}</span>
                      </td>

                      {/* Paid Date & Cheque */}
                      <td className="p-3">
                        {isPaid ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                              PAID {latestPayment ? `• ${formatDateDDMMYY(latestPayment.paymentDate)}` : ''}
                            </span>
                            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                              {latestPayment?.chequeNumber && <span>Chq: {latestPayment.chequeNumber}</span>}
                              {latestPayment?.proofAttachments && latestPayment.proofAttachments.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => void handleOpenChequePhoto(inv)}
                                  className="text-emerald-700 dark:text-emerald-400 hover:underline font-sans font-semibold"
                                >
                                  View Cheque
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPaymentModalInvoice(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
                            title="Click to record cheque payment & upload cheque photo"
                          >
                            <span>NOT PAID • Pay Now</span>
                          </button>
                        )}
                      </td>

                      {/* Bill PDF Badge */}
                      <td className="p-3 text-center">
                        {att?.driveFileId ? (
                          <button
                            type="button"
                            onClick={() => handleViewPdf(inv)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all hover:scale-105 ${
                              isLight
                                ? 'border-[#92714F]/30 bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                                : 'border-stone-700 bg-stone-800/80 text-emerald-400 hover:bg-stone-800'
                            }`}
                            title={`Preview ${att.originalName} (${hasDrive ? 'Google Drive' : 'Local Backup'})`}
                          >
                            {hasDrive ? (
                              <Cloud size={13} className="text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <HardDrive size={13} className="text-slate-400" />
                            )}
                            <span className="truncate max-w-[100px]">{att.originalName}</span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleViewPdf(inv)}
                            className={`p-1.5 rounded-md transition-colors ${
                              isLight ? 'hover:bg-[#F2EFEB] text-[#49372B]' : 'hover:bg-slate-800 text-slate-300'
                            }`}
                            title="View PDF"
                          >
                            <Eye size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => setPaymentModalInvoice(inv)}
                            className={`p-1.5 rounded-md transition-colors ${
                              isLight ? 'hover:bg-[#F2EFEB] text-emerald-700' : 'hover:bg-slate-800 text-emerald-400'
                            }`}
                            title="Record Payment / Upload Cheque Photo"
                          >
                            <CreditCard size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEditBill(inv)}
                            className={`p-1.5 rounded-md transition-colors ${
                              isLight ? 'hover:bg-[#F2EFEB] text-[#92714F]' : 'hover:bg-slate-800 text-stone-300'
                            }`}
                            title="Edit Bill Details / Replace PDF"
                          >
                            <Edit2 size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteInvoice(inv)}
                            disabled={deletingId === inv._id}
                            className={`p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10 transition-colors ${
                              deletingId === inv._id ? 'opacity-50 pointer-events-none' : ''
                            }`}
                            title="Delete Bill"
                          >
                            {deletingId === inv._id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Trash2 size={14} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
        )}

        {/* Footer Summary */}
        <div
          className={`p-3 border-t text-[11px] flex flex-wrap items-center justify-between gap-2 ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#6B5B52]' : 'bg-slate-950/60 border-slate-800 text-slate-400'
          }`}
        >
          <span>
            Total Purchase Bills: <strong className="text-slate-800 dark:text-slate-200">{invoices.length}</strong>
          </span>
        </div>
      </div>

      {/* Bill Add / Edit Modal */}
      <BillRecordModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        invoiceType="PURCHASE"
        editingInvoice={editingInvoice}
        onSaved={() => {
          fetchPurchaseBills();
        }}
      />

      {/* Bill PDF Viewer Modal */}
      <BillPdfViewerModal
        isOpen={isPdfViewerOpen}
        onClose={() => {
          setIsPdfViewerOpen(false);
          setSelectedInvoice(null);
        }}
        invoice={selectedInvoice}
        onEdit={(inv) => handleOpenEditBill(inv)}
      />

      {/* Record Payment Modal */}
      <PaymentRecordModal
        isOpen={Boolean(paymentModalInvoice)}
        onClose={() => setPaymentModalInvoice(null)}
        preselectedInvoice={paymentModalInvoice}
        onSuccess={() => {
          fetchPurchaseBills();
        }}
      />

      {/* Batch Split Combined PDF Modal */}
      <BatchSplitBillModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        invoiceType="PURCHASE"
        onSavedAll={() => {
          fetchPurchaseBills();
        }}
      />
    </div>
  );
};
