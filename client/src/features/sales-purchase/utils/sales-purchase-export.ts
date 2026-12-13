import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import type { Invoice, LedgerEntry, TradeParty } from '../types/sales-purchase.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export function exportSingleInvoicePDF(
  invoice: Invoice,
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('portrait');
  applyWatermarkToPdf(doc);

  const title =
    invoice.invoiceType === 'PURCHASE'
      ? 'PURCHASE INVOICE RECORD'
      : 'TAX INVOICE / SALES BILL';

  // Header
  doc.setFontSize(16);
  doc.setTextColor(48, 37, 31); // #30251F
  doc.text(factoryName.toUpperCase(), 14, 20);

  doc.setFontSize(11);
  doc.setTextColor(146, 113, 79); // #92714F
  doc.text(title, 14, 27);

  doc.setFontSize(9);
  doc.setTextColor(48, 37, 31);
  doc.text(`Invoice No: ${invoice.invoiceNumber}`, 135, 20);
  doc.text(
    `Date: ${formatDateDDMMYY(invoice.invoiceDate)}`,
    135,
    25,
  );
  doc.text(
    `Due Date: ${formatDateDDMMYY(invoice.dueDate)} (${invoice.dueDays} Days)`,
    135,
    30,
  );
  doc.text(`Status: ${invoice.status}`, 135, 35);

  doc.setDrawColor(230, 224, 216); // #E6E0D8
  doc.line(14, 38, 196, 38);

  // Party Details Box
  doc.setFontSize(10);
  doc.setTextColor(73, 55, 43); // #49372B
  doc.text(
    invoice.invoiceType === 'PURCHASE' ? 'SUPPLIER DETAILS:' : 'CUSTOMER DETAILS:',
    14,
    45,
  );

  doc.setFontSize(9);
  doc.setTextColor(48, 37, 31);
  doc.text(`Name: ${invoice.partyName}`, 14, 51);
  if (invoice.partyGstin) doc.text(`GSTIN: ${invoice.partyGstin}`, 14, 56);
  if (invoice.partyAddress) doc.text(`Address: ${invoice.partyAddress}`, 14, 61);
  if (invoice.placeOfSupply) doc.text(`Place of Supply: ${invoice.placeOfSupply}`, 14, 66);

  // Line Items Table
  const tableRows = invoice.items.map((it, idx) => [
    idx + 1,
    it.itemName,
    it.hsnSac || '—',
    `${it.quantity} ${it.unit}`,
    `₹${it.rate.toLocaleString('en-IN')}`,
    it.discount ? `₹${it.discount.toLocaleString('en-IN')}` : '—',
    `₹${it.taxableAmount.toLocaleString('en-IN')}`,
    `${it.gstPercentage}%`,
    `₹${(it.cgst + it.sgst + it.igst).toLocaleString('en-IN')}`,
    `₹${it.totalAmount.toLocaleString('en-IN')}`,
  ]);

  autoTable(doc, {
    startY: 72,
    head: [
      [
        '#',
        'Item Description',
        'HSN',
        'Qty',
        'Rate',
        'Disc',
        'Taxable',
        'GST%',
        'Tax Amt',
        'Total',
      ],
    ],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43], // #49372B
      textColor: [255, 255, 255],
      fontSize: 9.5,
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 3,
      textColor: [24, 20, 18],
    },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 42 },
      2: { cellWidth: 16 },
      3: { cellWidth: 18 },
      4: { cellWidth: 16 },
      5: { cellWidth: 14 },
      6: { cellWidth: 20 },
      7: { cellWidth: 12 },
      8: { cellWidth: 18 },
      9: { cellWidth: 22 },
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 8;

  // Financial Summary
  doc.setFontSize(9);
  doc.setTextColor(48, 37, 31);
  doc.text(`Taxable Amount: ₹${invoice.taxableAmount.toLocaleString('en-IN')}`, 130, finalY);
  doc.text(`CGST Total: ₹${invoice.cgstTotal.toLocaleString('en-IN')}`, 130, finalY + 5);
  doc.text(`SGST Total: ₹${invoice.sgstTotal.toLocaleString('en-IN')}`, 130, finalY + 10);
  if (invoice.igstTotal > 0) {
    doc.text(`IGST Total: ₹${invoice.igstTotal.toLocaleString('en-IN')}`, 130, finalY + 15);
  }
  doc.setFontSize(10);
  doc.setTextColor(73, 55, 43);
  doc.text(`Grand Total: ₹${invoice.grandTotal.toLocaleString('en-IN')}`, 130, finalY + 22);

  doc.setFontSize(9);
  doc.setTextColor(16, 185, 129); // green
  doc.text(`Amount Settled: ₹${invoice.paidAmount.toLocaleString('en-IN')}`, 130, finalY + 28);
  doc.setTextColor(225, 29, 72); // rose
  doc.text(`Balance Outstanding: ₹${invoice.outstandingAmount.toLocaleString('en-IN')}`, 130, finalY + 34);

  doc.save(`${invoice.invoiceType}_${invoice.invoiceNumber}.pdf`);
}

export function exportOutstandingReportPDF(
  title: string,
  invoices: Invoice[],
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);

  doc.setFontSize(16);
  doc.setTextColor(48, 37, 31);
  doc.text(factoryName.toUpperCase(), 14, 16);

  doc.setFontSize(11);
  doc.setTextColor(146, 113, 79);
  doc.text(title.toUpperCase(), 14, 23);

  doc.setFontSize(8);
  doc.setTextColor(48, 37, 31);
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 235, 16);

  const tableRows = invoices.map((inv, idx) => [
    idx + 1,
    inv.partyName,
    inv.partyGstin || '—',
    inv.invoiceNumber,
    formatDateDDMMYY(inv.invoiceDate),
    `${inv.dueDays}d`,
    formatDateDDMMYY(inv.dueDate),
    `₹${inv.grandTotal.toLocaleString('en-IN')}`,
    `₹${inv.paidAmount.toLocaleString('en-IN')}`,
    `₹${inv.outstandingAmount.toLocaleString('en-IN')}`,
    inv.overdueDays > 0 ? `${inv.overdueDays} days` : 'On Time',
    inv.status,
  ]);

  autoTable(doc, {
    startY: 28,
    head: [
      [
        '#',
        'Party Name',
        'GSTIN',
        'Invoice #',
        'Inv Date',
        'Terms',
        'Due Date',
        'Inv Total',
        'Paid/Recd',
        'Outstanding',
        'Overdue',
        'Status',
      ],
    ],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontSize: 9.5,
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 2.8,
      textColor: [24, 20, 18],
    },
  });

  const totalOutstanding = invoices.reduce((s, i) => s + i.outstandingAmount, 0);
  const totalOverdue = invoices.filter((i) => i.overdueDays > 0).reduce((s, i) => s + i.outstandingAmount, 0);

  const finalY = (doc as any).lastAutoTable.finalY + 6;
  doc.setFontSize(9);
  doc.setTextColor(48, 37, 31);
  doc.text(`Total Invoices: ${invoices.length}`, 14, finalY);
  doc.text(`Total Outstanding: ₹${totalOutstanding.toLocaleString('en-IN')}`, 80, finalY);
  doc.setTextColor(225, 29, 72);
  doc.text(`Total Overdue Balance: ₹${totalOverdue.toLocaleString('en-IN')}`, 160, finalY);

  doc.save(`${title.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
}

export function exportOutstandingReportExcel(title: string, invoices: Invoice[]) {
  const rows = invoices.map((inv, idx) => ({
    'Sr No': idx + 1,
    'Type': inv.invoiceType,
    'Party Name': inv.partyName,
    'GSTIN': inv.partyGstin || '',
    'Invoice Number': inv.invoiceNumber,
    'Invoice Date': formatDateDDMMYY(inv.invoiceDate),
    'Due Days': inv.dueDays,
    'Due Date': formatDateDDMMYY(inv.dueDate),
    'Grand Total': inv.grandTotal,
    'Paid / Received': inv.paidAmount,
    'Outstanding Amount': inv.outstandingAmount,
    'Overdue Days': inv.overdueDays,
    'Status': inv.status,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Outstanding');
  XLSX.writeFile(
    workbook,
    `${title.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`,
  );
}

export function exportBillRecordsExcel(title: string, invoices: Invoice[]) {
  const rows = invoices.map((inv, idx) => ({
    'Sr No': idx + 1,
    'Invoice Type': inv.invoiceType,
    'Invoice Number': inv.invoiceNumber,
    'Bill Date': formatDateDDMMYY(inv.invoiceDate),
    'Party Name': inv.partyName,
    'GSTIN': inv.partyGstin || '—',
    'Challan Number': inv.challanNo || '—',
    'Challan Date': inv.challanDate ? formatDateDDMMYY(inv.challanDate) : '—',
    'Attachment Name': inv.attachments?.[0]?.originalName || 'No attachment',
    'Storage': inv.attachments?.[0]?.isDriveStorage ? 'Google Drive' : 'Local Backup',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Bills');
  XLSX.writeFile(
    workbook,
    `${title.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`,
  );
}

export function exportPartyLedgerPDF(
  party: TradeParty,
  entries: LedgerEntry[],
  closingBalance: number,
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('portrait');
  applyWatermarkToPdf(doc);

  doc.setFontSize(16);
  doc.setTextColor(48, 37, 31);
  doc.text(factoryName.toUpperCase(), 14, 16);

  doc.setFontSize(11);
  doc.setTextColor(146, 113, 79);
  doc.text(`PARTY FINANCIAL STATEMENT / LEDGER`, 14, 23);

  doc.setFontSize(9);
  doc.setTextColor(48, 37, 31);
  doc.text(`Party: ${party.name}`, 14, 30);
  if (party.gstin) doc.text(`GSTIN: ${party.gstin}`, 14, 35);
  if (party.phone) doc.text(`Phone: ${party.phone}`, 14, 40);

  doc.text(`Closing Net Balance: ₹${closingBalance.toLocaleString('en-IN')}`, 120, 30);
  doc.text(
    `Default Terms: Purchase ${party.defaultPurchaseDueDays}d | Sales ${party.defaultSalesDueDays}d`,
    120,
    35,
  );

  const tableRows = entries.map((entry) => [
    formatDateDDMMYY(entry.date),
    entry.transactionType,
    entry.referenceNo,
    entry.description,
    entry.debit ? `₹${entry.debit.toLocaleString('en-IN')}` : '—',
    entry.credit ? `₹${entry.credit.toLocaleString('en-IN')}` : '—',
    `₹${entry.runningBalance.toLocaleString('en-IN')}`,
  ]);

  autoTable(doc, {
    startY: 46,
    head: [['Date', 'Type', 'Reference #', 'Particulars', 'Debit (₹)', 'Credit (₹)', 'Balance (₹)']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontSize: 9.5,
      fontStyle: 'bold',
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 2.8,
      textColor: [24, 20, 18],
    },
  });

  doc.save(`Ledger_${party.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
}

export function exportPartyLedgerExcel(party: TradeParty, entries: LedgerEntry[]) {
  const rows = entries.map((entry) => ({
    'Date': formatDateDDMMYY(entry.date),
    'Transaction Type': entry.transactionType,
    'Reference #': entry.referenceNo,
    'Description': entry.description,
    'Debit (₹)': entry.debit,
    'Credit (₹)': entry.credit,
    'Running Balance (₹)': entry.runningBalance,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Ledger');
  XLSX.writeFile(
    workbook,
    `Ledger_${party.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`,
  );
}

