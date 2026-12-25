import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import type { ProductionSheet } from '../types/production.types';
import { getShiftTimingText } from './production-calc';

function toDDMMYYHyphen(dateInput: Date | string): string {
  if (typeof dateInput === 'string') {
    const isoPart = dateInput.trim().split('T')[0];
    const parts = isoPart.split('-');
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0].slice(-2)}`;
    }
  }
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return String(dateInput);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}-${mm}-${yy}`;
}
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

  const dateFormatted = toDDMMYYHyphen(sheet.productionDate);
  const shiftText = `${sheet.shift} SHIFT (${getShiftTimingText(sheet.shift).replace('–', '-')})`;
  const statusText = `STATUS: ${sheet.status}`;
  const nowDate = new Date();
  const exportedText = `Exported: ${toDDMMYYHyphen(nowDate)}, ${nowDate.toLocaleTimeString('en-IN')}`;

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
  const filename = `Production_${sheet.shift}_${toDDMMYYHyphen(sheet.productionDate)}.pdf`;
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
  const shiftTiming = getShiftTimingText(sheet.shift).replace('–', '-');
  const shiftText = isNight ? `રાત્રિ શિફ્ટ (${shiftTiming})` : `દિવસ શિફ્ટ (${shiftTiming})`;
  const statusText = sheet.status === 'COMPLETED' ? 'સ્થિતિ: પૂર્ણ' : 'સ્થિતિ: ડ્રાફ્ટ';
  const friendlyDate = toDDMMYYHyphen(sheet.productionDate);
  const hasNotes = Boolean(sheet.notes && sheet.notes.trim());
  const remarksText = hasNotes ? sheet.notes!.trim() : '';

  // Build portrait A4 pagination plan matching English autoTable density
  const totalEntries = sheet.entries.length;
  const pagePlans: GujaratiPdfPagePlan[] = [];
  const MAX_ROWS_WITH_SUMMARY = hasNotes ? 16 : 18;
  const MAX_ROWS_FULL_PAGE = 22;

  if (totalEntries <= MAX_ROWS_WITH_SUMMARY) {
    pagePlans.push({
      pageNumber: 1,
      totalPages: 1,
      isFirstPage: true,
      isLastPage: true,
      entries: sheet.entries,
      includeSummary: true,
      includeRemarks: hasNotes,
    });
  } else {
    let cursor = 0;
    while (cursor < totalEntries) {
      const isFirst = cursor === 0;
      const remaining = totalEntries - cursor;

      if (remaining <= MAX_ROWS_WITH_SUMMARY) {
        pagePlans.push({
          pageNumber: pagePlans.length + 1,
          totalPages: 0,
          isFirstPage: isFirst,
          isLastPage: true,
          entries: sheet.entries.slice(cursor, totalEntries),
          includeSummary: true,
          includeRemarks: hasNotes,
        });
        cursor = totalEntries;
      } else {
        const take = Math.min(MAX_ROWS_FULL_PAGE, remaining);
        pagePlans.push({
          pageNumber: pagePlans.length + 1,
          totalPages: 0,
          isFirstPage: isFirst,
          isLastPage: false,
          entries: sheet.entries.slice(cursor, cursor + take),
          includeSummary: false,
          includeRemarks: false,
        });
        cursor += take;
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
        includeRemarks: hasNotes,
      });
    }

    const totalPagesCount = pagePlans.length;
    pagePlans.forEach((plan) => {
      plan.totalPages = totalPagesCount;
    });
  }

  // Exact A4 Portrait canvas: 210mm x 297mm -> 794px x 1123px (1mm = 3.78px)
  const container = document.createElement('div');
  container.id = '__sbkt_gujarati_pdf_container';
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.zIndex = '-9999';
  container.style.width = '794px';
  container.style.height = '1123px';
  container.style.backgroundColor = '#ffffff';
  container.style.backgroundImage = `url("${VASTRON_WATERMARK_DATA_URL}")`;
  container.style.backgroundSize = '380px';
  container.style.backgroundPosition = 'center';
  container.style.backgroundRepeat = 'no-repeat';
  container.style.color = '#181412';
  container.style.fontFamily = "'Noto Sans Gujarati', 'Nirmala UI', 'Shruti', sans-serif";
  container.style.letterSpacing = 'normal';
  container.style.fontStretch = 'normal';
  container.style.boxSizing = 'border-box';
  container.style.display = 'flex';
  container.style.flexDirection = 'column';
  container.style.justifyContent = 'space-between';

  const logoHtml =
    factoryLogo && typeof factoryLogo === 'string' && factoryLogo.startsWith('data:image')
      ? `<img src="${factoryLogo}" style="width: 57px; height: 57px; object-fit: contain; border-radius: 6px;" />`
      : `<div style="width: 57px; height: 57px; border-radius: 50%; background: #7F1D1D; border: 2.5px solid #F7F5F0; box-shadow: 0 0 0 1px #7F1D1D; display: flex; align-items: center; justify-content: center; color: #ffffff; font-weight: 700; font-size: 22px;">V</div>`;

  const renderPageHtml = (plan: GujaratiPdfPagePlan): string => {
    const tableRowsHtml = plan.entries
      .map((e, index) => {
        const isRunning = e.machineStatusSnapshot === 'RUNNING';
        const isStopped = e.machineStatusSnapshot === 'STOPPED';
        const statusColor = isRunning ? '#16A34A' : isStopped ? '#DC2626' : '#D97706';
        const statusBg = isRunning ? '#ECFDF5' : isStopped ? '#FEF2F2' : '#FFFBEB';
        const statusLabel = isRunning ? '• RUNNING' : isStopped ? '• STOPPED' : '• MAINTENANCE';
        const bgColor = index % 2 === 1 ? '#FAF8F5' : '#FFFFFF';
        const qualityText = e.fabricCodeSnapshot
          ? `${e.fabricNameSnapshot} (${e.fabricCodeSnapshot})`
          : e.fabricNameSnapshot;

        return `
          <tr style="background-color: ${bgColor}; font-size: 12px; font-weight: 400; line-height: 1.35;">
            <td style="border: 1px solid #D0C6BA; background-color: ${bgColor}; padding: 7px 6px; font-weight: 700; color: #181412; text-align: left;">${e.machineNumberSnapshot}</td>
            <td style="border: 1px solid #D0C6BA; background-color: ${bgColor}; padding: 7px 6px; font-weight: 400; color: #181412; text-align: left;">${qualityText}</td>
            <td style="border: 1px solid #D0C6BA; padding: 7px 4px; text-align: center; background-color: ${statusBg}; color: ${statusColor}; font-weight: 700; font-size: 10px;">
              ${statusLabel}
            </td>
            <td style="border: 1px solid #D0C6BA; background-color: ${bgColor}; padding: 7px 5px; font-weight: 400; text-align: center; color: #181412;">${e.rpmSnapshot}</td>
            <td style="border: 1px solid #D0C6BA; background-color: ${bgColor}; padding: 7px 5px; font-weight: 400; text-align: center; color: #181412;">${e.ppiSnapshot}</td>
            <td style="border: 1px solid #D0C6BA; background-color: ${bgColor}; padding: 7px 5px; font-weight: 400; text-align: center; color: #181412;">${e.efficiencyMode === 'AUTO' ? 'ઓટો' : 'મેન્યુઅલ'}</td>
            <td style="border: 1px solid #D0C6BA; background-color: ${bgColor}; padding: 7px 6px; text-align: right; font-weight: 700; color: #181412;">
              ${e.efficiencyPercent !== null ? `${e.efficiencyPercent.toFixed(1)}%` : '—'}
            </td>
            <td style="border: 1px solid #D0C6BA; background-color: ${bgColor}; padding: 7px 6px; text-align: right; font-weight: 700; color: #181412;">
              ${e.actualProductionMeters.toFixed(1)}
            </td>
            <td style="border: 1px solid #D0C6BA; background-color: ${bgColor}; padding: 7px 6px; font-weight: 400; text-align: center; color: #181412;">${e.notes || '—'}</td>
          </tr>
        `;
      })
      .join('');

    const headerHtml = `
      <div style="position: relative; background: #FAF8F5; padding: 28px 45px 12px 45px; overflow: hidden;">
        <div style="position: absolute; right: -45px; top: -22px; width: 220px; height: 90px; border-radius: 50%; background: #EBE0D3;"></div>
        <div style="position: absolute; right: -30px; top: -28px; width: 170px; height: 70px; border-radius: 50%; background: #92714F;"></div>
        <div style="position: absolute; right: -18px; top: -32px; width: 120px; height: 55px; border-radius: 50%; background: #49372B;"></div>

        <div style="position: relative; z-index: 1; display: flex; align-items: center;">
          ${logoHtml}
          <div style="width: 2px; height: 58px; background: #B08D62; margin: 0 16px;"></div>
          <div>
            <div style="font-size: 24px; font-weight: 700; color: #30251F; line-height: 1.1;">VASTRON</div>
            <div style="font-size: 14px; font-weight: 700; color: #49372B; margin-top: 2px;">— ${factoryName.toUpperCase()}</div>
            <div style="font-size: 10.5px; color: #6B5B52; margin-top: 3px;">ટેક્સટાઇલ મેન્યુફેક્ચરિંગ મેનેજમેન્ટ  |  Software by DevoTech Solutions</div>
          </div>
        </div>

        <div style="position: relative; z-index: 1; margin-top: 12px;">
          <div style="display: inline-block; background: #49372B; color: #ffffff; font-size: 12px; font-weight: 700; padding: 6px 24px; border-radius: 999px;">
            શિફ્ટ ઉત્પાદન અને કાર્યક્ષમતા અહેવાલ
          </div>
        </div>
      </div>

      <div style="padding: 10px 45px 0 45px;">
        <div style="background: #F7F5F0; border: 1.2px solid #E6E0D8; border-radius: 8px; padding: 8px 14px; display: flex; align-items: center; justify-content: space-between; font-size: 10.5px; color: #30251F;">
          <div style="font-weight: 700; padding-right: 10px; border-right: 1px solid #D8CEC3;">તારીખ: ${friendlyDate}</div>
          <div style="padding: 0 10px; border-right: 1px solid #D8CEC3;">શિફ્ટ: ${shiftText}</div>
          <div style="font-weight: 700; padding: 0 10px; border-right: 1px solid #D8CEC3;">${statusText}</div>
          <div style="color: #6B5B52; padding-left: 10px;">નિકાસ: ${toDDMMYYHyphen(new Date())}, ${new Date().toLocaleTimeString('en-IN')}</div>
        </div>
      </div>
    `;

    const tableHtml =
      plan.entries.length > 0
        ? `
        <div style="padding: 14px 45px 0 45px;">
          <table style="width: 100%; border-collapse: collapse; table-layout: fixed;">
            <thead>
              <tr style="background: #49372B; color: #ffffff; font-size: 12px; font-weight: 700; text-align: center;">
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 8.6%;">મશીન</th>
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 22.6%;">ફેબ્રિક ગુણવત્તા</th>
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 12.9%;">સ્થિતિ</th>
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 7.0%;">RPM</th>
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 6.5%;">PPI</th>
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 8.1%;">મોડ</th>
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 10.2%;">કાર્યક્ષમતા</th>
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 10.2%;">મીટર</th>
                <th style="border: 1px solid #D0C6BA; padding: 9px 4px; width: 13.9%;">નોંધ</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
            </tbody>
          </table>
        </div>
      `
        : '';

    const kpiCards = [
      { label: 'કુલ મશીનો', value: String(sheet.entries.length), badge: 'M' },
      { label: 'ચાલુ મશીનો', value: String(sheet.runningMachineCount), badge: 'R' },
      {
        label: 'સરેરાશ કાર્યક્ષમતા',
        value: sheet.averageEfficiency !== null ? `${sheet.averageEfficiency.toFixed(1)}%` : '—',
        badge: '%',
      },
      {
        label: 'કુલ મીટર',
        value: sheet.totalProductionMeters.toLocaleString('en-IN', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
        badge: 'm',
      },
    ];

    const summaryHtml = plan.includeSummary
      ? `
        <div style="padding: 18px 45px 0 45px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px;">
          ${kpiCards
            .map(
              (c) => `
            <div style="background: #FAF8F5; border: 1.2px solid #E6E0D8; border-radius: 10px; padding: 12px 10px; display: flex; align-items: center; gap: 10px;">
              <div style="width: 34px; height: 34px; border-radius: 50%; background: #49372B; color: #ffffff; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; flex-shrink: 0;">
                ${c.badge}
              </div>
              <div style="min-width: 0;">
                <div style="font-size: 10px; color: #6B5B52;">${c.label}</div>
                <div style="font-size: 17px; font-weight: 700; color: #30251F; margin-top: 2px;">${c.value}</div>
              </div>
            </div>
          `,
            )
            .join('')}
        </div>
      `
      : '';

    const remarksHtml =
      plan.includeRemarks && hasNotes
        ? `
        <div style="padding: 14px 45px 0 45px;">
          <div style="background: #FAF8F5; border: 1.2px solid #E6E0D8; border-radius: 8px; padding: 10px 14px;">
            <div style="font-size: 10px; font-weight: 700; color: #92714F; margin-bottom: 4px;">શિફ્ટ નોંધ:</div>
            <div style="font-size: 11px; color: #30251F; white-space: pre-wrap; line-height: 1.4;">${remarksText}</div>
          </div>
        </div>
      `
        : '';

    const footerHtml = `
      <div style="background: #49372B; height: 45px; padding: 0 45px; display: flex; align-items: center; justify-content: space-between; color: #F7F5F0; font-size: 12px;">
        <div style="font-family: Georgia, 'Times New Roman', serif; font-style: italic;">Weaving Efficiency, Delivering Excellence...</div>
        <div>Software by DevoTech Solutions  |  પેજ ${plan.pageNumber} / ${plan.totalPages}</div>
      </div>
    `;

    return `
      <style>
        #__sbkt_gujarati_pdf_container * {
          font-family: 'Noto Sans Gujarati', 'Nirmala UI', 'Shruti', sans-serif !important;
          letter-spacing: normal !important;
          font-stretch: normal !important;
          box-sizing: border-box;
        }
      </style>
      <div>
        ${headerHtml}
        ${tableHtml}
        ${summaryHtml}
        ${remarksHtml}
      </div>
      ${footerHtml}
    `;
  };

  if (!document.getElementById('__noto_sans_gujarati_link')) {
    const link = document.createElement('link');
    link.id = '__noto_sans_gujarati_link';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }

  document.body.appendChild(container);

  try {
    if (document.fonts) {
      await Promise.all([
        document.fonts.load('400 12px "Noto Sans Gujarati"').catch(() => []),
        document.fonts.load('700 12px "Noto Sans Gujarati"').catch(() => []),
        document.fonts.ready,
      ]);
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
    const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm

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

      pdf.addImage(imgData, 'JPEG', 0, 0, pageWidth, pageHeight);
    }

    const datePart = toDDMMYYHyphen(sheet.productionDate);
    const shiftPart = isNight ? 'નાઈટપાળી' : 'દિવસપાળી';
    const filename = `${datePart}_${shiftPart}_production.pdf`;
    pdf.save(filename);
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}
