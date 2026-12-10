import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import type { ProductionSheet } from '../types/production.types';
import { formatFriendlyDate, getShiftTimingText } from './production-calc';
import { applyWatermarkToPdf, VASTRON_WATERMARK_DATA_URL } from '@/utils/pdfWatermark';

export interface ExportPdfOptions {
  sheet: ProductionSheet;
  factoryName: string;
  factoryLogo?: string | null;
  language?: 'en' | 'gu';
}

/**
 * Exports production sheet as PDF with support for English & Gujarati,
 * color-coded status, and Production Sheet Remarks / Shift Log.
 */
export async function exportProductionSheetPdf({
  sheet,
  factoryName,
  factoryLogo,
  language = 'en',
}: ExportPdfOptions): Promise<void> {
  if (language === 'gu') {
    await exportProductionSheetPdfGujarati({ sheet, factoryName, factoryLogo });
    return;
  }

  // ── English PDF via jsPDF + autoTable ───────────────────────────────────────
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Apply VASTRON background watermark to every page
  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();

  // Company Logo
  const logoX = 14;
  const logoY = 9.5;
  const logoSize = 12;

  let drawnImage = false;
  if (factoryLogo && typeof factoryLogo === 'string' && factoryLogo.startsWith('data:image')) {
    try {
      const format =
        factoryLogo.includes('image/jpeg') || factoryLogo.includes('image/jpg') ? 'JPEG' : 'PNG';
      doc.addImage(factoryLogo, format, logoX, logoY, logoSize, logoSize);
      drawnImage = true;
    } catch {
      drawnImage = false;
    }
  }

  if (!drawnImage) {
    doc.setFillColor(29, 78, 216);
    doc.roundedRect(logoX, logoY, logoSize, logoSize, 2.5, 2.5, 'F');
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.55);

    const s = logoSize;
    doc.line(logoX + s * 0.25, logoY + s * 0.38, logoX + s * 0.75, logoY + s * 0.38);
    doc.line(logoX + s * 0.25, logoY + s * 0.5, logoX + s * 0.75, logoY + s * 0.5);
    doc.line(logoX + s * 0.25, logoY + s * 0.62, logoX + s * 0.75, logoY + s * 0.62);
    doc.line(logoX + s * 0.38, logoY + s * 0.26, logoX + s * 0.38, logoY + s * 0.74);
    doc.line(logoX + s * 0.62, logoY + s * 0.26, logoX + s * 0.62, logoY + s * 0.74);
  }

  const textX = logoX + logoSize + 3.5;

  // Header Title
  doc.setFontSize(15);
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON  —  ${factoryName.toUpperCase()}`, textX, 14);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.text('Textile Manufacturing Management  |  Software by Shree Brahmanikrupa Textile', textX, 18);

  doc.setFontSize(10.5);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.text('SHIFT PRODUCTION & EFFICIENCY REPORT', textX, 23);

  // Metadata Card
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  const dateFormatted = formatFriendlyDate(sheet.productionDate);
  const shiftText = `${sheet.shift} SHIFT (${getShiftTimingText(sheet.shift)})`;
  const statusText = `STATUS: ${sheet.status}`;

  doc.text(`Date: ${dateFormatted}`, 14, 30);
  doc.text(`Shift: ${shiftText}`, 70, 30);
  doc.text(statusText, 180, 30);
  doc.text(`Exported: ${new Date().toLocaleString('en-IN')}`, pageWidth - 14, 30, { align: 'right' });

  // Divider
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.line(14, 33, pageWidth - 14, 33);

  // Table Data
  const tableRows = sheet.entries.map((entry) => [
    entry.machineNumberSnapshot,
    entry.fabricCodeSnapshot
      ? `${entry.fabricNameSnapshot} (${entry.fabricCodeSnapshot})`
      : entry.fabricNameSnapshot,
    entry.machineStatusSnapshot,
    entry.rpmSnapshot,
    entry.ppiSnapshot,
    entry.efficiencyMode,
    entry.efficiencyPercent !== null ? `${entry.efficiencyPercent.toFixed(1)}%` : '—',
    entry.actualProductionMeters.toFixed(1),
    entry.notes || '—',
  ]);

  autoTable(doc, {
    startY: 36,
    head: [
      [
        'Machine',
        'Fabric Quality',
        'Status',
        'RPM',
        'PPI',
        'Mode',
        'Efficiency',
        'Meters',
        'Notes',
      ],
    ],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'left',
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: 'bold' },
      1: { cellWidth: 55 },
      2: { cellWidth: 26 },
      3: { cellWidth: 18, halign: 'right' },
      4: { cellWidth: 18, halign: 'right' },
      5: { cellWidth: 20 },
      6: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      8: { cellWidth: 'auto' },
    },
    didParseCell: (data) => {
      // Color-code Status Column: Green for RUNNING, Red for STOPPED, Amber for MAINTENANCE
      if (data.section === 'body' && data.column.index === 2) {
        const val = String(data.cell.raw || '').toUpperCase();
        if (val.includes('RUNNING')) {
          data.cell.styles.textColor = [22, 163, 74]; // emerald-600 #16a34a
          data.cell.styles.fontStyle = 'bold';
        } else if (val.includes('STOPPED')) {
          data.cell.styles.textColor = [220, 38, 38]; // red-600 #dc2626
          data.cell.styles.fontStyle = 'bold';
        } else if (val.includes('MAINTENANCE')) {
          data.cell.styles.textColor = [217, 119, 6]; // amber-600 #d97706
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  // Summary box calculation
  const finalY = (doc as any).lastAutoTable?.finalY || 160;
  const maxDocHeight = doc.internal.pageSize.getHeight();

  let summaryY = finalY + 6;
  if (summaryY + 45 > maxDocHeight) {
    doc.addPage();
    summaryY = 15;
  }

  // Summary box
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, summaryY, pageWidth - 28, 19, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, summaryY, pageWidth - 28, 19, 2, 2, 'S');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);

  const col1 = 20;
  const col2 = 80;
  const col3 = 140;
  const col4 = 200;

  doc.text(`TOTAL PRODUCTION: ${sheet.totalProductionMeters.toLocaleString('en-IN')} m`, col1, summaryY + 7);
  doc.text(
    `AVG EFFICIENCY: ${sheet.averageEfficiency !== null ? `${sheet.averageEfficiency.toFixed(2)}%` : '—'}`,
    col1,
    summaryY + 14,
  );

  doc.setFont('helvetica', 'normal');
  doc.text(`Running Looms: ${sheet.runningMachineCount}`, col2, summaryY + 7);
  doc.text(`Stopped Looms: ${sheet.stoppedMachineCount}`, col2, summaryY + 14);

  doc.text(`Maintenance Looms: ${sheet.maintenanceMachineCount}`, col3, summaryY + 7);
  doc.text(`Total Recorded Looms: ${sheet.entries.length}`, col3, summaryY + 14);

  doc.text(`Status: ${sheet.status}`, col4, summaryY + 7);
  if (sheet.completedAt) {
    doc.text(`Completed: ${new Date(sheet.completedAt).toLocaleTimeString('en-IN')}`, col4, summaryY + 14);
  }

  // ── Production Sheet Remarks / Shift Log Section ─────────────────────────────
  const remarksY = summaryY + 23;
  const remarksText = sheet.notes && sheet.notes.trim() ? sheet.notes.trim() : 'No shift remarks recorded.';
  const splitRemarks = doc.splitTextToSize(remarksText, pageWidth - 36);
  const remarksHeight = Math.max(16, 7 + splitRemarks.length * 4.5);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, remarksY, pageWidth - 28, remarksHeight, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, remarksY, pageWidth - 28, remarksHeight, 2, 2, 'S');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('PRODUCTION SHEET REMARKS / SHIFT LOG:', 18, remarksY + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(30, 41, 59);
  doc.text(splitRemarks, 18, remarksY + 11);

  // ── Apply Footer to All Pages ──
  const totalPages = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 9, pageWidth - 14, pageHeight - 9);
    doc.text('VASTRON  |  Software by Shree Brahmanikrupa Textile', 14, pageHeight - 5);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 5, { align: 'right' });
  }

  // Save PDF
  const filename = `Production_${sheet.shift}_${sheet.productionDate}.pdf`;
  doc.save(filename);
}

/**
 * Renders the production report in Gujarati with native Unicode font shaping,
 * color-coded status, summary, and Shift Log / Remarks.
 */
interface GujaratiPdfPagePlan {
  pageNumber: number;
  totalPages: number;
  isFirstPage: boolean;
  isLastPage: boolean;
  entries: ProductionSheet['entries'];
  includeSummary: boolean;
  includeRemarks: boolean;
}

async function exportProductionSheetPdfGujarati({
  sheet,
  factoryName,
  factoryLogo,
}: ExportPdfOptions): Promise<void> {
  const isNight = sheet.shift === 'NIGHT';
  const shiftText = isNight ? 'રાત્રિ શિફ્ટ (NIGHT)' : 'દિવસ શિફ્ટ (DAY)';
  const statusText = sheet.status === 'COMPLETED' ? 'પૂર્ણ અને લૉક કરેલ' : 'ડ્રાફ્ટ (DRAFT)';
  const friendlyDate = formatFriendlyDate(sheet.productionDate);
  const remarksText = sheet.notes && sheet.notes.trim() ? sheet.notes.trim() : 'આ શિફ્ટ માટે કોઈ નોંધ દાખલ કરેલ નથી.';

  // Build pagination plan
  const totalEntries = sheet.entries.length;
  const pagePlans: GujaratiPdfPagePlan[] = [];

  if (totalEntries <= 11) {
    pagePlans.push({
      pageNumber: 1,
      totalPages: 1,
      isFirstPage: true,
      isLastPage: true,
      entries: sheet.entries,
      includeSummary: true,
      includeRemarks: true,
    });
  } else {
    let cursor = 0;
    while (cursor < totalEntries) {
      const isFirst = cursor === 0;
      const remaining = totalEntries - cursor;

      if (isFirst) {
        const take = Math.min(12, remaining);
        pagePlans.push({
          pageNumber: pagePlans.length + 1,
          totalPages: 0,
          isFirstPage: true,
          isLastPage: false,
          entries: sheet.entries.slice(0, take),
          includeSummary: false,
          includeRemarks: false,
        });
        cursor += take;
      } else if (remaining <= 10) {
        pagePlans.push({
          pageNumber: pagePlans.length + 1,
          totalPages: 0,
          isFirstPage: false,
          isLastPage: true,
          entries: sheet.entries.slice(cursor, totalEntries),
          includeSummary: true,
          includeRemarks: true,
        });
        cursor = totalEntries;
      } else {
        const take = Math.min(13, remaining);
        const after = remaining - take;
        const adjustedTake = after > 0 && after < 3 ? take - 3 : take;
        pagePlans.push({
          pageNumber: pagePlans.length + 1,
          totalPages: 0,
          isFirstPage: false,
          isLastPage: false,
          entries: sheet.entries.slice(cursor, cursor + adjustedTake),
          includeSummary: false,
          includeRemarks: false,
        });
        cursor += adjustedTake;
      }
    }

    if (!pagePlans[pagePlans.length - 1].includeSummary) {
      pagePlans.push({
        pageNumber: pagePlans.length + 1,
        totalPages: 0,
        isFirstPage: false,
        isLastPage: true,
        entries: [],
        includeSummary: true,
        includeRemarks: true,
      });
    }

    const totalPagesCount = pagePlans.length;
    pagePlans.forEach((plan) => {
      plan.totalPages = totalPagesCount;
    });
  }

  // Create temporary container
  const container = document.createElement('div');
  container.id = '__sbkt_gujarati_pdf_container';
  container.style.position = 'fixed';
  container.style.left = '0';
  container.style.top = '0';
  container.style.zIndex = '-9999';
  container.style.width = '1020px';
  container.style.padding = '18px 22px';
  container.style.backgroundColor = '#ffffff';
  container.style.backgroundImage = `url("${VASTRON_WATERMARK_DATA_URL}")`;
  container.style.backgroundSize = 'cover';
  container.style.backgroundPosition = 'center';
  container.style.backgroundRepeat = 'no-repeat';
  container.style.color = '#1e293b';
  container.style.fontFamily = "'Noto Sans Gujarati', 'Nirmala UI', sans-serif";
  container.style.letterSpacing = 'normal';
  container.style.fontStretch = 'normal';
  container.style.boxSizing = 'border-box';

  let logoHtml = '';
  if (factoryLogo && typeof factoryLogo === 'string' && factoryLogo.startsWith('data:image')) {
    logoHtml = `<img src="${factoryLogo}" style="width: 42px; height: 42px; object-fit: contain; border-radius: 6px; margin-right: 12px;" />`;
  } else {
    logoHtml = `
      <div style="width: 38px; height: 38px; background: #1d4ed8; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 18px; margin-right: 12px;">
        ❖
      </div>`;
  }

  const renderPageHtml = (plan: GujaratiPdfPagePlan): string => {
    const tableRowsHtml = plan.entries
      .map((e, index) => {
        const isRunning = e.machineStatusSnapshot === 'RUNNING';
        const isStopped = e.machineStatusSnapshot === 'STOPPED';
        const statusColor = isRunning ? '#16a34a' : isStopped ? '#dc2626' : '#d97706';
        const statusLabel = isRunning ? '▶ ચાલુ (Running)' : isStopped ? '■ બંધ (Stopped)' : '🔧 મેન્ટેનન્સ (Maint.)';
        const bgColor = index % 2 === 0 ? '#ffffff' : '#f8fafc';

        return `
          <tr style="background-color: ${bgColor}; border-bottom: 1px solid #e2e8f0; font-size: 11px; line-height: 1.4;">
            <td style="padding: 6px 8px; font-weight: 700; color: #0f172a;">${e.machineNumberSnapshot}</td>
            <td style="padding: 6px 8px;">
              <div style="font-weight: 600; color: #1e293b;">${e.fabricNameSnapshot}</div>
              ${e.fabricCodeSnapshot ? `<div style="font-size: 9.5px; color: #0d9488; font-family: monospace;">${e.fabricCodeSnapshot}</div>` : ''}
            </td>
            <td style="padding: 6px 8px; text-align: center; color: ${statusColor}; font-weight: 700;">
              ${statusLabel}
            </td>
            <td style="padding: 6px 8px; text-align: right; font-family: monospace; font-size: 11px;">${e.rpmSnapshot}</td>
            <td style="padding: 6px 8px; text-align: right; font-family: monospace; font-size: 11px;">${e.ppiSnapshot}</td>
            <td style="padding: 6px 8px; text-align: center; font-size: 10.5px;">${e.efficiencyMode === 'AUTO' ? 'ઓટો' : 'મેન્યુઅલ'}</td>
            <td style="padding: 6px 8px; text-align: right; font-weight: 700; font-family: monospace; font-size: 11px; color: #1d4ed8;">
              ${e.efficiencyPercent !== null ? `${e.efficiencyPercent.toFixed(1)}%` : '—'}
            </td>
            <td style="padding: 6px 8px; text-align: right; font-weight: 700; font-family: monospace; font-size: 11px; color: #0f172a;">
              ${e.actualProductionMeters.toFixed(1)} m
            </td>
            <td style="padding: 6px 8px; font-size: 10px; color: #64748b; line-height: 1.35;">${e.notes || '—'}</td>
          </tr>
        `;
      })
      .join('');

    const pageHeaderHtml = plan.isFirstPage
      ? `
        <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #cbd5e1; padding-bottom: 8px; margin-bottom: 10px;">
          <div style="display: flex; align-items: center;">
            ${logoHtml}
            <div>
              <h1 style="margin: 0; font-size: 18px; font-weight: 700; color: #0f172a; line-height: 1.2;">${factoryName.toUpperCase()}</h1>
              <div style="font-size: 12px; font-weight: 600; color: #475569; margin-top: 2px;">શિફ્ટ ઉત્પાદન અને કાર્યક્ષમતા અહેવાલ (SHIFT PRODUCTION & EFFICIENCY REPORT)</div>
            </div>
          </div>
          <div style="text-align: right; font-size: 11px; color: #64748b; line-height: 1.4;">
            <div><strong>તારીખ:</strong> ${friendlyDate}</div>
            <div><strong>શિફ્ટ:</strong> ${shiftText}</div>
            <div><strong>સ્થિતિ:</strong> <span style="font-weight: 700; color: #1d4ed8;">${statusText}</span></div>
            <div style="font-size: 9.5px; color: #94a3b8; margin-top: 1px;">બનાવ્યા સમય: ${new Date().toLocaleString('gu-IN')}</div>
          </div>
        </div>
      `
      : `
        <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 6px; margin-bottom: 10px;">
          <div style="font-size: 14px; font-weight: 700; color: #0f172a;">
            ${factoryName.toUpperCase()} — ઉત્પાદન રિપોર્ટ (ચાલુ)
          </div>
          <div style="font-size: 11px; color: #64748b;">
            તારીખ: <strong>${friendlyDate}</strong> | શિફ્ટ: <strong>${shiftText}</strong> | સ્થિતિ: <strong style="color: #1d4ed8;">${statusText}</strong>
          </div>
        </div>
      `;

    const tableHtml =
      plan.entries.length > 0
        ? `
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 10px; border: 1px solid #cbd5e1; table-layout: fixed;">
          <thead>
            <tr style="background: #1e293b; color: #ffffff; font-size: 11px; text-align: left; line-height: 1.35;">
              <th style="padding: 7px 8px; width: 75px;">મશીન</th>
              <th style="padding: 7px 8px; width: 230px;">ફેબ્રિક ગુણવત્તા</th>
              <th style="padding: 7px 8px; width: 135px; text-align: center;">સ્થિતિ</th>
              <th style="padding: 7px 8px; width: 65px; text-align: right;">RPM</th>
              <th style="padding: 7px 8px; width: 65px; text-align: right;">PPI</th>
              <th style="padding: 7px 8px; width: 75px; text-align: center;">મોડ</th>
              <th style="padding: 7px 8px; width: 95px; text-align: right;">કાર્યક્ષમતા</th>
              <th style="padding: 7px 8px; width: 110px; text-align: right;">ઉત્પાદન</th>
              <th style="padding: 7px 8px;">નોંધ</th>
            </tr>
          </thead>
          <tbody>
            ${tableRowsHtml}
          </tbody>
        </table>
      `
        : '';

    const summaryHtml = plan.includeSummary
      ? `
        <div style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; font-size: 11px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;">
          <div>
            <div style="font-size: 9.5px; color: #64748b; text-transform: uppercase; font-weight: 600;">કુલ ઉત્પાદન (TOTAL)</div>
            <div style="font-size: 14px; font-weight: 700; color: #1d4ed8; font-family: monospace; margin-top: 2px;">${sheet.totalProductionMeters.toLocaleString('en-IN')} મીટર</div>
          </div>
          <div>
            <div style="font-size: 9.5px; color: #64748b; text-transform: uppercase; font-weight: 600;">સરેરાશ કાર્યક્ષમતા (EFFICIENCY)</div>
            <div style="font-size: 14px; font-weight: 700; color: #047857; font-family: monospace; margin-top: 2px;">${sheet.averageEfficiency !== null ? `${sheet.averageEfficiency.toFixed(2)}%` : '—'}</div>
          </div>
          <div>
            <div style="font-size: 9.5px; color: #64748b; text-transform: uppercase; font-weight: 600;">મશીન સ્થિતિ ગણતરી</div>
            <div style="font-weight: 600; color: #334155; margin-top: 2px; font-size: 11px;">
              ચાલુ: <span style="color: #16a34a; font-weight: 700;">${sheet.runningMachineCount}</span> | 
              બંધ: <span style="color: #dc2626; font-weight: 700;">${sheet.stoppedMachineCount}</span> | 
              મેન્ટેનન્સ: <span style="color: #d97706; font-weight: 700;">${sheet.maintenanceMachineCount}</span>
            </div>
          </div>
          <div>
            <div style="font-size: 9.5px; color: #64748b; text-transform: uppercase; font-weight: 600;">કુલ રેકોર્ડ લૂમ્સ</div>
            <div style="font-size: 13px; font-weight: 700; color: #1e293b; margin-top: 2px;">${sheet.entries.length} મશીનો</div>
          </div>
        </div>
      `
      : '';

    const remarksHtml = plan.includeRemarks
      ? `
        <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; margin-bottom: 8px; font-size: 11px;">
          <div style="font-weight: 700; color: #475569; font-size: 10px; text-transform: uppercase; margin-bottom: 3px;">
            પ્રોડક્શન શીટ નોંધો / શિફ્ટ લોગ (PRODUCTION SHEET REMARKS / SHIFT LOG):
          </div>
          <div style="color: #0f172a; line-height: 1.4; white-space: pre-wrap; font-size: 11px;">${remarksText}</div>
        </div>
      `
      : '';

    const footerHtml = `
      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 9.5px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 5px; margin-top: 6px;">
        <div>VASTRON — Software by Shree Brahmanikrupa Textile</div>
        <div>પેજ ${plan.pageNumber} / ${plan.totalPages}</div>
      </div>
    `;

    return `
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap');
        #__sbkt_gujarati_pdf_container * {
          font-family: 'Noto Sans Gujarati', 'Nirmala UI', sans-serif !important;
          letter-spacing: normal !important;
          font-stretch: normal !important;
          box-sizing: border-box;
        }
      </style>
      ${pageHeaderHtml}
      ${tableHtml}
      ${summaryHtml}
      ${remarksHtml}
      ${footerHtml}
    `;
  };

  document.body.appendChild(container);

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    // Apply VASTRON background watermark to every page
    applyWatermarkToPdf(pdf);

    const pageWidth = pdf.internal.pageSize.getWidth(); // 297mm
    const marginX = 14; // 14mm side margins (matching English autoTable)
    const marginY = 12; // 12mm top/bottom margins
    const printWidth = pageWidth - (marginX * 2); // 269mm

    for (let i = 0; i < pagePlans.length; i++) {
      const plan = pagePlans[i];
      container.innerHTML = renderPageHtml(plan);

      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      if (i > 0) {
        pdf.addPage();
      }

      // Exact 1:1 true aspect ratio - NO vertical squashing or stretching!
      const printHeight = (canvas.height * printWidth) / canvas.width;
      pdf.addImage(imgData, 'JPEG', marginX, marginY, printWidth, printHeight);
    }

    const filename = `Production_GU_${sheet.shift}_${sheet.productionDate}.pdf`;
    pdf.save(filename);
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}
