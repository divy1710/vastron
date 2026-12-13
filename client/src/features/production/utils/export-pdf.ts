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

  // ── English PDF via jsPDF + autoTable (Executive Brown & Ivory Theme) ────────
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Apply VASTRON background watermark to every page
  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;

  // ── Top Warm Ivory Header Backdrop + Subtle Curved Accent (No Yarn) ─────────
  doc.setFillColor(250, 248, 245); // #FAF8F5
  doc.rect(0, 0, pageWidth, 40, 'F');

  // Subtle decorative warm bronze & espresso curved ribbons at top-right
  doc.setFillColor(235, 224, 211); // soft warm tan
  doc.ellipse(pageWidth - 15, 4, 52, 18, 'F');
  doc.setFillColor(146, 113, 79); // #92714F Muted Bronze
  doc.ellipse(pageWidth - 8, -2, 38, 12, 'F');
  doc.setFillColor(73, 55, 43); // #49372B Espresso Brown
  doc.ellipse(pageWidth - 2, -4, 24, 9, 'F');

  // Re-draw subtle ivory base strip under header text so text is always crisp
  doc.setFillColor(250, 248, 245);
  doc.rect(0, 12, pageWidth - 36, 28, 'F');

  // Company Logo Badge
  const logoX = margin;
  const logoY = 8;
  const logoSize = 15;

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
    // Circular crimson-brown emblem matching VASTRON branding
    doc.setFillColor(127, 29, 29);
    doc.circle(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 'F');
    doc.setDrawColor(247, 245, 240);
    doc.setLineWidth(0.6);
    doc.circle(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2 - 1.2, 'S');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('V', logoX + logoSize / 2, logoY + logoSize / 2 + 3.5, { align: 'center' });
  }

  // Vertical divider beside logo
  const dividerX = logoX + logoSize + 4;
  doc.setDrawColor(176, 141, 98); // #B08D62 Warm Gold
  doc.setLineWidth(0.5);
  doc.line(dividerX, 7.5, dividerX, 23.5);

  const textX = dividerX + 4.5;

  // Brand + Factory Name
  doc.setFontSize(18);
  doc.setTextColor(48, 37, 31); // #30251F
  doc.setFont('helvetica', 'bold');
  doc.text('VASTRON', textX, 13.5);

  doc.setFontSize(10.5);
  doc.setTextColor(73, 55, 43); // #49372B
  doc.setFont('helvetica', 'bold');
  doc.text(`— ${factoryName.toUpperCase()}`, textX, 18.8);

  doc.setFontSize(7.8);
  doc.setTextColor(107, 91, 82); // #6B5B52
  doc.setFont('helvetica', 'normal');
  doc.text('Textile Manufacturing Management  |  Software by DevoTech Solutions', textX, 23.2);

  // Espresso Brown Pill Badge for Report Title
  const pillY = 27;
  const pillW = 108;
  const pillH = 7.5;
  doc.setFillColor(73, 55, 43); // #49372B
  doc.roundedRect(margin, pillY, pillW, pillH, 3.75, 3.75, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('SHIFT PRODUCTION & EFFICIENCY REPORT', margin + pillW / 2, pillY + 5.1, {
    align: 'center',
  });

  // ── Metadata Strip (Warm Ivory Bar) ─────────────────────────────────────────
  const metaY = 39;
  const metaH = 9.5;
  doc.setFillColor(247, 245, 240); // #F7F5F0
  doc.setDrawColor(230, 224, 216); // #E6E0D8
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, metaY, contentWidth, metaH, 2, 2, 'FD');

  const dateFormatted = formatFriendlyDate(sheet.productionDate);
  const shiftText = `${sheet.shift} SHIFT (${getShiftTimingText(sheet.shift).replace('–', '-')})`;
  const statusText = `STATUS: ${sheet.status}`;
  const exportedText = `Exported: ${new Date().toLocaleString('en-IN')}`;

  doc.setFontSize(7.6);
  doc.setTextColor(48, 37, 31);
  doc.setFont('helvetica', 'bold');
  doc.text(`Date: ${dateFormatted}`, margin + 4, metaY + 6.1);

  doc.setDrawColor(216, 206, 195);
  doc.line(margin + 32, metaY + 2.2, margin + 32, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`Shift: ${shiftText}`, margin + 35, metaY + 6.1);

  doc.line(margin + 107, metaY + 2.2, margin + 107, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'bold');
  doc.text(statusText, margin + 110, metaY + 6.1);

  doc.line(margin + 141, metaY + 2.2, margin + 141, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(107, 91, 82);
  doc.text(exportedText, pageWidth - margin - 4, metaY + 6.1, { align: 'right' });

  // ── Production Table ────────────────────────────────────────────────────────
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
    startY: metaY + metaH + 4,
    margin: { left: margin, right: margin, bottom: 20 },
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
      fillColor: [73, 55, 43], // #49372B Espresso Brown
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
      halign: 'center',
      cellPadding: { top: 3.4, bottom: 3.4, left: 2, right: 2 },
    },
    styles: {
      fontSize: 9.2,
      cellPadding: { top: 2.9, bottom: 2.9, left: 2, right: 2 },
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.3,
      valign: 'middle',
    },
    columnStyles: {
      0: { cellWidth: 16, fontStyle: 'bold', halign: 'left' },
      1: { cellWidth: 42, halign: 'left' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 13, halign: 'center' },
      4: { cellWidth: 12, halign: 'center' },
      5: { cellWidth: 15, halign: 'center' },
      6: { cellWidth: 19, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 19, halign: 'right', fontStyle: 'bold' },
      8: { cellWidth: 'auto', halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [250, 248, 245], // #FAF8F5
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 2) {
        const val = String(data.cell.raw || '').toUpperCase();
        data.cell.text = [`• ${val}`];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fontSize = 7;
        if (val.includes('RUNNING')) {
          data.cell.styles.textColor = [22, 163, 74];
          data.cell.styles.fillColor = [236, 253, 245];
        } else if (val.includes('STOPPED')) {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fillColor = [254, 242, 242];
        } else if (val.includes('MAINTENANCE')) {
          data.cell.styles.textColor = [217, 119, 6];
          data.cell.styles.fillColor = [255, 251, 235];
        }
      }
    },
  });

  // ── 4 Bottom Summary KPI Cards ──────────────────────────────────────────────
  const finalY = (doc as any).lastAutoTable?.finalY || 180;
  let summaryY = finalY + 6;
  const hasNotes = Boolean(sheet.notes && sheet.notes.trim());
  const neededHeight = hasNotes ? 44 : 26;

  if (summaryY + neededHeight > pageHeight - 16) {
    doc.addPage();
    summaryY = 16;
  }

  const cardGap = 4;
  const cardW = (contentWidth - cardGap * 3) / 4;
  const cardH = 19;

  const kpiCards = [
    { label: 'Total Machines', value: String(sheet.entries.length), badge: 'M' },
    { label: 'Running Machines', value: String(sheet.runningMachineCount), badge: 'R' },
    {
      label: 'Avg. Efficiency',
      value: sheet.averageEfficiency !== null ? `${sheet.averageEfficiency.toFixed(1)}%` : '—',
      badge: '%',
    },
    {
      label: 'Total Meters',
      value: sheet.totalProductionMeters.toLocaleString('en-IN', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
      badge: 'm',
    },
  ];

  kpiCards.forEach((card, idx) => {
    const x = margin + idx * (cardW + cardGap);
    doc.setFillColor(250, 248, 245); // #FAF8F5
    doc.setDrawColor(230, 224, 216); // #E6E0D8
    doc.setLineWidth(0.35);
    doc.roundedRect(x, summaryY, cardW, cardH, 2.5, 2.5, 'FD');

    // Circular Espresso Brown icon badge
    const cx = x + 7.5;
    const cy = summaryY + cardH / 2;
    doc.setFillColor(73, 55, 43); // #49372B
    doc.circle(cx, cy, 4.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(card.badge, cx, cy + 1.1, { align: 'center' });

    // Label & Value
    doc.setTextColor(107, 91, 82);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(card.label, x + 14.5, summaryY + 7);

    doc.setTextColor(48, 37, 31);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(card.value, x + 14.5, summaryY + 14.5);
  });

  // ── Optional Shift Remarks ──────────────────────────────────────────────────
  if (hasNotes) {
    const remarksY = summaryY + cardH + 4;
    const remarksText = sheet.notes!.trim();
    const splitRemarks = doc.splitTextToSize(remarksText, contentWidth - 8);
    const remarksHeight = Math.max(13, 6.5 + splitRemarks.length * 4);

    doc.setFillColor(250, 248, 245);
    doc.setDrawColor(230, 224, 216);
    doc.roundedRect(margin, remarksY, contentWidth, remarksHeight, 2, 2, 'FD');

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(146, 113, 79);
    doc.text('SHIFT REMARKS:', margin + 4, remarksY + 4.8);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(48, 37, 31);
    doc.text(splitRemarks, margin + 4, remarksY + 9.2);
  }

  // ── Apply Espresso Brown Footer Banner to All Pages ─────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFillColor(73, 55, 43); // #49372B Espresso Brown
    doc.rect(0, pageHeight - 12, pageWidth, 12, 'F');

    doc.setFontSize(9);
    doc.setFont('times', 'italic');
    doc.setTextColor(247, 245, 240);
    doc.text('Weaving Efficiency, Delivering Excellence...', margin, pageHeight - 4.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(247, 245, 240);
    doc.text(
      `Software by DevoTech Solutions  |  Page ${i} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 4.8,
      { align: 'right' },
    );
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
  container.style.color = '#181412';
  container.style.fontFamily = "Arial, 'Noto Sans Gujarati', sans-serif";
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
          <tr style="background-color: ${bgColor}; border-bottom: 1px solid #cbd5e1; font-size: 13.5px; line-height: 1.5;">
            <td style="padding: 9px 10px; font-weight: 700; color: #181412;">${e.machineNumberSnapshot}</td>
            <td style="padding: 9px 10px;">
              <div style="font-weight: 600; color: #181412;">${e.fabricNameSnapshot}</div>
              ${e.fabricCodeSnapshot ? `<div style="font-size: 11.5px; color: #0f766e; font-family: monospace;">${e.fabricCodeSnapshot}</div>` : ''}
            </td>
            <td style="padding: 9px 10px; text-align: center; color: ${statusColor}; font-weight: 700;">
              ${statusLabel}
            </td>
            <td style="padding: 9px 10px; text-align: right; font-family: monospace; font-size: 13.5px; color: #181412;">${e.rpmSnapshot}</td>
            <td style="padding: 9px 10px; text-align: right; font-family: monospace; font-size: 13.5px; color: #181412;">${e.ppiSnapshot}</td>
            <td style="padding: 9px 10px; text-align: center; font-size: 13px; color: #181412;">${e.efficiencyMode === 'AUTO' ? 'ઓટો' : 'મેન્યુઅલ'}</td>
            <td style="padding: 9px 10px; text-align: right; font-weight: 700; font-family: monospace; font-size: 13.5px; color: #1d4ed8;">
              ${e.efficiencyPercent !== null ? `${e.efficiencyPercent.toFixed(1)}%` : '—'}
            </td>
            <td style="padding: 9px 10px; text-align: right; font-weight: 700; font-family: monospace; font-size: 13.5px; color: #181412;">
              ${e.actualProductionMeters.toFixed(1)} m
            </td>
            <td style="padding: 9px 10px; font-size: 12.5px; color: #30251f; line-height: 1.4;">${e.notes || '—'}</td>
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
              <h1 style="margin: 0; font-size: 21px; font-weight: 700; color: #181412; line-height: 1.2;">${factoryName.toUpperCase()}</h1>
              <div style="font-size: 15px; font-weight: 700; color: #30251f; margin-top: 3px;">શિફ્ટ ઉત્પાદન અને કાર્યક્ષમતા અહેવાલ (SHIFT PRODUCTION & EFFICIENCY REPORT)</div>
            </div>
          </div>
          <div style="text-align: right; font-size: 13px; color: #30251f; line-height: 1.45;">
            <div><strong>તારીખ:</strong> ${friendlyDate}</div>
            <div><strong>શિફ્ટ:</strong> ${shiftText}</div>
            <div><strong>સ્થિતિ:</strong> <span style="font-weight: 700; color: #1d4ed8;">${statusText}</span></div>
            <div style="font-size: 11.5px; color: #49372b; margin-top: 2px;">બનાવ્યા સમય: ${new Date().toLocaleString('gu-IN')}</div>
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
            <tr style="background: #49372b; color: #ffffff; font-size: 13.5px; text-align: left; line-height: 1.4;">
              <th style="padding: 9px 10px; width: 75px;">મશીન</th>
              <th style="padding: 9px 10px; width: 225px;">ફેબ્રિક ગુણવત્તા</th>
              <th style="padding: 9px 10px; width: 135px; text-align: center;">સ્થિતિ</th>
              <th style="padding: 9px 10px; width: 65px; text-align: right;">RPM</th>
              <th style="padding: 9px 10px; width: 65px; text-align: right;">PPI</th>
              <th style="padding: 9px 10px; width: 75px; text-align: center;">મોડ</th>
              <th style="padding: 9px 10px; width: 95px; text-align: right;">કાર્યક્ષમતા</th>
              <th style="padding: 9px 10px; width: 110px; text-align: right;">ઉત્પાદન</th>
              <th style="padding: 9px 10px;">નોંધ</th>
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
      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #30251f; border-top: 1.5px solid #cbd5e1; padding-top: 7px; margin-top: 8px; font-weight: 500;">
        <div>VASTRON — Software by DevoTech Solutions</div>
        <div>પેજ ${plan.pageNumber} / ${plan.totalPages}</div>
      </div>
    `;

    return `
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap');
        #__sbkt_gujarati_pdf_container * {
          font-family: Arial, 'Noto Sans Gujarati', 'Nirmala UI', sans-serif !important;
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
