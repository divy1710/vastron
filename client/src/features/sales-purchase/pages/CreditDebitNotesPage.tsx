import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  FileText,
  Trash2,
  Loader2,
  RefreshCw,
  Edit2,
  Eye,
  Cloud,
  HardDrive,
  LayoutGrid,
  Table2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import { BillRecordModal } from '../components/BillRecordModal';
import { BillPdfViewerModal } from '../components/BillPdfViewerModal';
import type { Invoice, InvoiceType } from '../types/sales-purchase.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";

export const CreditDebitNotesPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [notes, setNotes] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [noteTypeFilter, setNoteTypeFilter] = useState<'ALL' | 'CREDIT_NOTE' | 'DEBIT_NOTE'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'CREDIT_NOTE' | 'DEBIT_NOTE'>('CREDIT_NOTE');
  const [editingNote, setEditingNote] = useState<Invoice | null>(null);
  const [viewerNote, setViewerNote] = useState<Invoice | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'card' | 'table'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'card' : 'table',
  );

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const types: InvoiceType[] =
        noteTypeFilter === 'ALL' ? ['CREDIT_NOTE', 'DEBIT_NOTE'] : [noteTypeFilter];
      const results = await Promise.all(
        types.map((invoiceType) =>
          SalesPurchaseService.getInvoices({
            invoiceType,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            search: search || undefined,
          }),
        ),
      );
      const merged = results
        .flat()
        .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime());
      setNotes(merged);
    } catch {
      toast.error('Failed to load Credit & Debit Notes');
    } finally {
      setLoading(false);
    }
  }, [noteTypeFilter, startDate, endDate, search]);

  useEffect(() => {
    void fetchNotes();
  }, [fetchNotes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.invoiceNumber.toLowerCase().includes(q) ||
        n.partyName.toLowerCase().includes(q),
    );
  }, [notes, search]);

  const handleNewNote = (type: 'CREDIT_NOTE' | 'DEBIT_NOTE') => {
    setModalType(type);
    setEditingNote(null);
    setModalOpen(true);
  };

  const handleEditNote = (note: Invoice) => {
    setModalType(note.invoiceType === 'DEBIT_NOTE' ? 'DEBIT_NOTE' : 'CREDIT_NOTE');
    setEditingNote(note);
    setModalOpen(true);
  };

  const handleDeleteNote = async (note: Invoice) => {
    if (!window.confirm(`Delete ${note.invoiceType === 'CREDIT_NOTE' ? 'Credit Note' : 'Debit Note'} ${note.invoiceNumber}?`)) {
      return;
    }
    setDeletingId(note._id);
    try {
      await SalesPurchaseService.deleteInvoice(note._id);
      toast.success('Note deleted');
      await fetchNotes();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to delete note');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-5" style={{ fontFamily: FONT_SANS }}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
            Credit Note & Debit Note
          </h1>
          <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-stone-400'}`}>
            Store Credit Note and Debit Note PDFs with note number, date, and party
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
            onClick={() => void fetchNotes()}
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
            onClick={() => handleNewNote('CREDIT_NOTE')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold shadow-sm ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            <Plus size={14} />
            <span>Add Credit Note</span>
          </button>
          <button
            type="button"
            onClick={() => handleNewNote('DEBIT_NOTE')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold shadow-sm border ${
              isLight
                ? 'border-[#49372B] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
            }`}
          >
            <Plus size={14} />
            <span>Add Debit Note</span>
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
            placeholder="Search by note # or party..."
            className={`w-full rounded-lg border pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-1 ${
              isLight
                ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] focus:border-[#B08D62] focus:ring-[#B08D62]'
                : 'border-stone-700 bg-stone-950 text-slate-100 focus:border-emerald-400 focus:ring-emerald-400'
            }`}
          />
        </div>

        <select
          value={noteTypeFilter}
          onChange={(e) => setNoteTypeFilter(e.target.value as 'ALL' | 'CREDIT_NOTE' | 'DEBIT_NOTE')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
            isLight
              ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F]'
              : 'border-stone-700 bg-stone-950 text-slate-200'
          }`}
        >
          <option value="ALL">All Notes</option>
          <option value="CREDIT_NOTE">Credit Notes</option>
          <option value="DEBIT_NOTE">Debit Notes</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className={`rounded-lg border px-2.5 py-1.5 text-xs font-mono ${
            isLight
              ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F]'
              : 'border-stone-700 bg-stone-950 text-slate-200'
          }`}
          title="From Date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className={`rounded-lg border px-2.5 py-1.5 text-xs font-mono ${
            isLight
              ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F]'
              : 'border-stone-700 bg-stone-950 text-slate-200'
          }`}
          title="To Date"
        />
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
            <span>Loading notes...</span>
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <FileText size={32} className="text-slate-400 mb-2" />
            <p className="text-sm font-semibold">No Credit or Debit Notes found</p>
            <p className="text-xs text-slate-500 mt-1">
              Use &ldquo;Add Credit Note&rdquo; or &ldquo;Add Debit Note&rdquo; to upload a note PDF.
            </p>
          </div>
        ) : viewMode === 'card' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-3">
              {filteredNotes.map((note) => {
                const att = note.attachments?.[0] || null;
                return (
                  <div
                    key={`m-${note._id}`}
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]/60' : 'border-stone-800 bg-stone-950/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold mb-1 ${
                            note.invoiceType === 'CREDIT_NOTE'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {note.invoiceType === 'CREDIT_NOTE' ? 'Credit Note' : 'Debit Note'}
                        </span>
                        <div className="font-mono font-bold text-sm">{note.invoiceNumber}</div>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500">
                        {formatDateDDMMYY(note.invoiceDate)}
                      </span>
                    </div>

                    <div className="text-xs font-semibold truncate">{note.partyName}</div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {att ? (
                        <button
                          type="button"
                          onClick={() => setViewerNote(note)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                            isLight ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B]' : 'border-stone-700 bg-stone-800 text-emerald-400'
                          }`}
                        >
                          View PDF
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">No PDF</span>
                      )}

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditNote(note)}
                          className="p-1.5 rounded text-[#92714F]"
                          title="Edit"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === note._id}
                          onClick={() => void handleDeleteNote(note)}
                          className="p-1.5 rounded text-rose-500"
                          title="Delete"
                        >
                          {deletingId === note._id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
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
                className={`border-b text-[11px] uppercase tracking-wider ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]'
                    : 'bg-slate-950/80 border-slate-800 text-slate-400'
                }`}
              >
                <tr>
                  <th className="p-3">Type</th>
                  <th className="p-3">Note No.</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Party</th>
                  <th className="p-3 text-center">PDF</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D8] dark:divide-stone-800">
                {filteredNotes.map((note) => {
                  const att = note.attachments?.[0] || null;
                  const isNeon = att?.storageProvider === 'neon_s3' || Boolean(att?.objectKey);
                  return (
                    <tr key={note._id} className="hover:bg-[#FAF8F5]/60 dark:hover:bg-stone-800/40">
                      <td className="p-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            note.invoiceType === 'CREDIT_NOTE'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {note.invoiceType === 'CREDIT_NOTE' ? 'Credit Note' : 'Debit Note'}
                        </span>
                      </td>
                      <td className="p-3 font-mono font-bold">{note.invoiceNumber}</td>
                      <td className="p-3 font-mono">{formatDateDDMMYY(note.invoiceDate)}</td>
                      <td className="p-3 font-semibold">{note.partyName}</td>
                      <td className="p-3 text-center">
                        {att ? (
                          <button
                            type="button"
                            onClick={() => setViewerNote(note)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                              isLight
                                ? 'border-[#92714F]/30 bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                                : 'border-stone-700 bg-stone-800 text-emerald-400'
                            }`}
                          >
                            {isNeon || att.isDriveStorage ? (
                              <Cloud size={12} className="text-emerald-600" />
                            ) : (
                              <HardDrive size={12} className="text-slate-400" />
                            )}
                            <span className="max-w-[120px] truncate">{att.originalName}</span>
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewerNote(note)}
                            className="p-1.5 rounded-md hover:bg-[#F2EFEB] dark:hover:bg-slate-800"
                            title="View PDF"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditNote(note)}
                            className="p-1.5 rounded-md hover:bg-[#F2EFEB] dark:hover:bg-slate-800 text-[#92714F]"
                            title="Edit Note"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === note._id}
                            onClick={() => void handleDeleteNote(note)}
                            className="p-1.5 rounded-md text-rose-500 hover:bg-rose-500/10"
                            title="Delete Note"
                          >
                            {deletingId === note._id ? (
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
      </div>

      <BillRecordModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        invoiceType={modalType}
        editingInvoice={editingNote}
        onSaved={() => void fetchNotes()}
      />

      <BillPdfViewerModal
        isOpen={Boolean(viewerNote)}
        onClose={() => setViewerNote(null)}
        invoice={viewerNote}
        onEdit={(inv) => handleEditNote(inv)}
      />
    </div>
  );
};
