import React, { useCallback, useEffect, useState } from 'react';
import {
  FileDown,
  FileSpreadsheet,
  FolderArchive,
  RefreshCw,
  Loader2,
  ExternalLink,
  Calendar,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import type { InvoiceType } from '../types/sales-purchase.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";

interface RegisterRow {
  id: string;
  invoiceType: InvoiceType;
  invoiceNumber: string;
  invoiceDate: string;
  partyName: string;
  billFileName: string;
  billPdfUrl: string;
  paidStatus: 'PAID' | 'NOT PAID';
  paidDate: string | null;
  chequeNumber: string;
  chequePhotoName: string;
  chequePhotoUrl: string;
}

export const SalesPurchaseReportsPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [invoiceType, setInvoiceType] = useState<'' | InvoiceType>('');

  const [rows, setRows] = useState<RegisterRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);

  const loadRegister = useCallback(async () => {
    setLoading(true);
    try {
      const data = await SalesPurchaseService.getRegisterReport({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        invoiceType: invoiceType || undefined,
      });
      setRows(data);
    } catch {
      toast.error('Failed to load report data');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, invoiceType]);

  useEffect(() => {
    void loadRegister();
  }, [loadRegister]);

  const handleDownloadPdf = () => {
    if (rows.length === 0) {
      toast.error('No records in selected date range');
      return;
    }

    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(73, 55, 43);
    doc.text('VASTRON — Sales & Purchase Bill Register Report', 36, 38);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.text(
      `Period: ${startDate ? formatDateDDMMYY(startDate) : 'All'} to ${endDate ? formatDateDDMMYY(endDate) : 'All'}   |   Type: ${invoiceType || 'ALL'}   |   Records: ${rows.length}`,
      36,
      56,
    );

    const body = rows.map((r, idx) => [
      String(idx + 1),
      r.invoiceType.replace('_', ' '),
      r.invoiceNumber,
      formatDateDDMMYY(r.invoiceDate),
      r.partyName,
      r.billPdfUrl ? 'Open Bill PDF' : '—',
      r.paidStatus,
      r.paidDate ? formatDateDDMMYY(r.paidDate) : '—',
      r.chequeNumber || '—',
      r.chequePhotoUrl ? 'Open Cheque Photo' : '—',
    ]);

    autoTable(doc, {
      startY: 72,
      head: [
        [
          '#',
          'Type',
          'Bill No.',
          'Bill Date',
          'Party',
          'Bill PDF URL',
          'Status',
          'Paid Date',
          'Cheque No.',
          'Cheque Photo URL',
        ],
      ],
      body,
      styles: { fontSize: 9, cellPadding: 5, textColor: [30, 30, 30] },
      headStyles: { fillColor: [73, 55, 43], textColor: [255, 255, 255], fontStyle: 'bold' },
      didDrawCell: (data) => {
        if (data.section === 'body') {
          const row = rows[data.row.index];
          if (!row) return;
          if (data.column.index === 5 && row.billPdfUrl) {
            doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, {
              url: row.billPdfUrl,
            });
          }
          if (data.column.index === 9 && row.chequePhotoUrl) {
            doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, {
              url: row.chequePhotoUrl,
            });
          }
        }
      },
    });

    doc.save(`VASTRON_Sales_Purchase_Report_${startDate || 'all'}_to_${endDate || 'all'}.pdf`);
    toast.success('PDF report downloaded');
  };

  const handleDownloadSheet = () => {
    if (rows.length === 0) {
      toast.error('No records in selected date range');
      return;
    }

    const sheetRows = rows.map((r, idx) => ({
      'Sr No': idx + 1,
      Type: r.invoiceType.replace('_', ' '),
      'Bill No.': r.invoiceNumber,
      'Bill Date': formatDateDDMMYY(r.invoiceDate),
      Party: r.partyName,
      'Bill PDF URL': r.billPdfUrl || '',
      'Payment Status': r.paidStatus,
      'Paid Date': r.paidDate ? formatDateDDMMYY(r.paidDate) : '',
      'Cheque No.': r.chequeNumber || '',
      'Cheque Photo URL': r.chequePhotoUrl || '',
    }));

    const ws = XLSX.utils.json_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Bill Register');
    XLSX.writeFile(
      wb,
      `VASTRON_Sales_Purchase_Sheet_${startDate || 'all'}_to_${endDate || 'all'}.xlsx`,
    );
    toast.success('Excel sheet downloaded');
  };

  const handleDownloadBillsZip = async () => {
    setExportingZip(true);
    try {
      const blob = await SalesPurchaseService.downloadBillsZip({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        invoiceType: invoiceType || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `VASTRON_Bills_${startDate || 'all'}_to_${endDate || 'all'}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Bills ZIP downloaded');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'No bill PDFs found for selected date range');
    } finally {
      setExportingZip(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-5" style={{ fontFamily: FONT_SANS }}>
      <div>
        <h1 className={`text-xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
          Sales & Purchase Reports & ZIP Export
        </h1>
        <p className={`text-xs mt-0.5 ${isLight ? 'text-[#6B5B52]' : 'text-stone-400'}`}>
          Download bill register (PDF / Excel with Bill PDF & Cheque Photo URLs) or extract all Bill PDFs as a ZIP by date range
        </p>
      </div>

      {/* Filter & Export Controls */}
      <div
        className={`rounded-xl border p-4 space-y-4 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-stone-900/70 border-stone-800'
        }`}
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-semibold mb-1">From Date</label>
            <div className="relative">
              <Calendar size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={`w-full rounded-lg border pl-8 pr-3 py-2 text-xs font-mono ${
                  isLight ? 'border-[#D8CEC3] bg-[#FAF8F5]' : 'border-stone-700 bg-stone-950'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1">To Date</label>
            <div className="relative">
              <Calendar size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={`w-full rounded-lg border pl-8 pr-3 py-2 text-xs font-mono ${
                  isLight ? 'border-[#D8CEC3] bg-[#FAF8F5]' : 'border-stone-700 bg-stone-950'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1">Document Type</label>
            <select
              value={invoiceType}
              onChange={(e) => setInvoiceType(e.target.value as '' | InvoiceType)}
              className={`w-full rounded-lg border px-3 py-2 text-xs font-semibold ${
                isLight ? 'border-[#D8CEC3] bg-[#FAF8F5]' : 'border-stone-700 bg-stone-950'
              }`}
            >
              <option value="">All Types</option>
              <option value="PURCHASE">Purchase Bills</option>
              <option value="SALES">Sales Bills</option>
              <option value="CREDIT_NOTE">Credit Notes</option>
              <option value="DEBIT_NOTE">Debit Notes</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => void loadRegister()}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border ${
              isLight
                ? 'border-[#D8CEC3] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-stone-700 bg-stone-800 text-stone-200'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Load Report</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#E6E0D8] dark:border-stone-800 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={loading || rows.length === 0}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold shadow-sm ${
              isLight
                ? 'bg-[#49372B] hover:bg-[#30251F] text-white'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            <FileDown size={14} />
            <span>Download PDF Report</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSheet}
            disabled={loading || rows.length === 0}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border ${
              isLight
                ? 'border-[#49372B] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            <FileSpreadsheet size={14} />
            <span>Download Excel Sheet</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadBillsZip()}
            disabled={exportingZip || rows.length === 0}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border ${
              isLight
                ? 'border-[#92714F] bg-amber-50 text-[#49372B] hover:bg-amber-100'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            {exportingZip ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <FolderArchive size={14} />
            )}
            <span>{exportingZip ? 'Preparing ZIP...' : 'Download Bills PDF ZIP'}</span>
          </button>
        </div>
      </div>

      {/* Preview Table */}
      <div
        className={`rounded-xl border overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-stone-900/70 border-stone-800'
        }`}
      >
        {loading ? (
          <div className="flex items-center justify-center py-16 gap-2 text-xs text-slate-500">
            <Loader2 size={16} className="animate-spin" />
            <span>Generating report...</span>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500">
            No bills found for the selected date range.
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-[#E6E0D8] dark:divide-stone-800">
              {rows.map((r) => (
                <div key={`m-${r.id}`} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                        {r.invoiceType.replace('_', ' ')}
                      </span>
                      <div className="font-mono font-bold text-sm">{r.invoiceNumber}</div>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      {formatDateDDMMYY(r.invoiceDate)}
                    </span>
                  </div>

                  <div className="text-xs font-medium truncate">{r.partyName}</div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.paidStatus === 'PAID'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {r.paidStatus} {r.paidDate ? `• ${formatDateDDMMYY(r.paidDate)}` : ''}
                      </span>
                      {r.chequeNumber && <span className="text-[11px] font-mono text-slate-500">Chq: {r.chequeNumber}</span>}
                    </div>

                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      {r.billPdfUrl && (
                        <a href={r.billPdfUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 dark:text-emerald-400 underline">
                          Bill PDF
                        </a>
                      )}
                      {r.chequePhotoUrl && (
                        <a href={r.chequePhotoUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 dark:text-emerald-400 underline">
                          Cheque
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead
                className={`border-b text-[11px] uppercase tracking-wider ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8] text-[#49372B]' : 'bg-stone-950 border-stone-800 text-stone-400'
                }`}
              >
                <tr>
                  <th className="p-3">Type</th>
                  <th className="p-3">Bill No.</th>
                  <th className="p-3">Bill Date</th>
                  <th className="p-3">Party</th>
                  <th className="p-3">Bill PDF</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Paid Date</th>
                  <th className="p-3">Cheque No.</th>
                  <th className="p-3">Cheque Photo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E0D8] dark:divide-stone-800">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FAF8F5]/60 dark:hover:bg-stone-800/40">
                    <td className="p-3 text-[11px] font-semibold">{r.invoiceType.replace('_', ' ')}</td>
                    <td className="p-3 font-mono font-bold">{r.invoiceNumber}</td>
                    <td className="p-3 font-mono">{formatDateDDMMYY(r.invoiceDate)}</td>
                    <td className="p-3 font-medium">{r.partyName}</td>
                    <td className="p-3">
                      {r.billPdfUrl ? (
                        <a
                          href={r.billPdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-semibold"
                        >
                          <span>View PDF</span>
                          <ExternalLink size={11} />
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.paidStatus === 'PAID'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {r.paidStatus}
                      </span>
                    </td>
                    <td className="p-3 font-mono">{r.paidDate ? formatDateDDMMYY(r.paidDate) : '—'}</td>
                    <td className="p-3 font-mono">{r.chequeNumber || '—'}</td>
                    <td className="p-3">
                      {r.chequePhotoUrl ? (
                        <a
                          href={r.chequePhotoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 hover:underline font-semibold"
                        >
                          <span>View Photo</span>
                          <ExternalLink size={11} />
                        </a>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
