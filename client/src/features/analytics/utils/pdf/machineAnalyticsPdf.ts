import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { MachineAnalyticsData } from '../../types/analytics.types';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import {
  drawCompanyLogo,
  drawMetricCards,
  drawSectionHeading,
  embedChartImage,
  applyPdfPageNumbersAndFooters,
  formatFriendlyDate,
  formatReportTimestamp,
  formatShiftLabel,
  type MetricCardItem,
} from './pdfHelpers';

export interface MachineAnalyticsPdfOptions {
  data: MachineAnalyticsData;
  chartImage?: string | null;
  startDate: string;
  endDate: string;
  shift: string;
  factoryName?: string;
  factoryLogo?: string | null;
  factoryTimezone?: string;
}

export function exportMachineAnalyticsPdf({
  data,
  chartImage,
  startDate,
  endDate,
  shift,
  factoryName,
  factoryLogo,
  factoryTimezone,
}: MachineAnalyticsPdfOptions): void {
  const cfg = data.currentConfig;
  const factory = (factoryName || 'VASTRON').toUpperCase();
  const tz = factoryTimezone || 'Asia/Kolkata';

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm

  // ── 1. Executive Header Banner (Warm Ivory & Espresso Brown) ────────────────
  doc.setFillColor(250, 248, 245); // #FAF8F5
  doc.rect(0, 0, pageWidth, 38, 'F');

  const logoSize = 14;
  drawCompanyLogo(doc, margin, 8, logoSize, factoryLogo);

  const dividerX = margin + logoSize + 4;
  doc.setDrawColor(176, 141, 98); // #B08D62 Warm Gold
  doc.setLineWidth(0.5);
  doc.line(dividerX, 7.5, dividerX, 22.5);

  const textX = dividerX + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(24, 20, 18);
  doc.text(`VASTRON  —  ${factory}`, textX, 13.5, { maxWidth: pageWidth - textX - margin });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(61, 49, 42);
  doc.text('Textile Manufacturing Management  |  Software by DevoTech Solutions', textX, 18.5);

  // Espresso Brown Report Pill
  const pillY = 25;
  const pillH = 7.5;
  const pillText = `MACHINE ${cfg.machineNumber.toUpperCase()} — PRODUCTION & EFFICIENCY REPORT`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const pillW = Math.min(contentWidth, Math.max(115, doc.getTextWidth(pillText) + 14));
  doc.setFillColor(73, 55, 43); // #49372B
  doc.roundedRect(margin, pillY, pillW, pillH, 3.5, 3.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(pillText, margin + pillW / 2, pillY + 5.1, { align: 'center' });

  // ── 2. Machine Config & Period Metadata Strip ───────────────────────────────
  const metaY = 40;
  const metaH = 18;
  doc.setFillColor(247, 245, 240); // #F7F5F0
  doc.setDrawColor(216, 206, 195); // #D8CEC3
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, metaY, contentWidth, metaH, 2, 2, 'FD');

  const drawMeta = (x: number, y: number, label: string, val: string, maxW: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(73, 55, 43);
    const lbl = `${label}: `;
    doc.text(lbl, x, y);
    const lw = doc.getTextWidth(lbl);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(24, 20, 18);
    doc.text(val, x + lw, y, { maxWidth: Math.max(10, maxW - lw) });
  };

  drawMeta(margin + 4, metaY + 6.5, 'Period', `${formatFriendlyDate(startDate)} – ${formatFriendlyDate(endDate)}`, 68);
  drawMeta(margin + 74, metaY + 6.5, 'Shift', formatShiftLabel(shift), 62);
  drawMeta(margin + 138, metaY + 6.5, 'Status', cfg.status, 40);

  drawMeta(margin + 4, metaY + 13.5, 'Loom', `${cfg.machineNumber} (${cfg.name || 'Loom'})`, 54);
  drawMeta(margin + 60, metaY + 13.5, 'Fabric', cfg.fabricName || 'Unassigned', 62);
  drawMeta(margin + 124, metaY + 13.5, 'RPM / PPI', `${cfg.rpm} / ${cfg.ppi}`, 54);

  let curY = metaY + metaH + 5;

  // ── 3. Performance Summary KPI Cards ────────────────────────────────────────
  curY = drawSectionHeading(doc, 'Performance Summary', curY);

  const cards: MetricCardItem[] = [
    {
      label: 'Total Production',
      value: `${data.totalProductionMeters.toLocaleString('en-IN')} m`,
      subtext: `Across ${data.distinctDaysCount} active days`,
    },
    {
      label: 'Avg Daily Output',
      value: `${data.avgDailyProduction.toLocaleString('en-IN')} m`,
      subtext: 'Mean across recorded days',
    },
    {
      label: 'Combined Daily Avg',
      value: `${data.avgCombinedDailyProduction.toLocaleString('en-IN')} m`,
      subtext: 'Day + Night grouped',
    },
    {
      label: 'Day-Shift Avg',
      value: `${data.avgDayShiftProduction.toLocaleString('en-IN')} m`,
      subtext: 'Day shift average',
    },
    {
      label: 'Night-Shift Avg',
      value: `${data.avgNightShiftProduction.toLocaleString('en-IN')} m`,
      subtext: 'Night shift average',
    },
    {
      label: 'Best Production Day',
      value: data.bestDay ? `${data.bestDay.meters.toLocaleString('en-IN')} m` : '—',
      subtext: data.bestDay ? formatFriendlyDate(data.bestDay.date) : 'No data',
    },
    {
      label: 'Lowest Production Day',
      value: data.lowestDay ? `${data.lowestDay.meters.toLocaleString('en-IN')} m` : '—',
      subtext: data.lowestDay ? formatFriendlyDate(data.lowestDay.date) : 'No data',
    },
    {
      label: 'Recorded Shifts',
      value: `${data.recordCount} shifts`,
      subtext: `Generated ${formatReportTimestamp(tz)}`,
    },
  ];

  curY = drawMetricCards(doc, curY, cards, pageWidth, 4);

  // ── 4. Embedded Machine Trend Chart ─────────────────────────────────────────
  if (chartImage) {
    curY = embedChartImage(
      doc,
      curY + 2,
      chartImage,
      `Loom ${cfg.machineNumber} Daily Production Trend`,
      pageWidth,
      pageHeight,
    );
  }

  // ── 5. Detailed Historical Records Table (Exact 182mm Fit + Totals Row) ─────
  if (data.trend && data.trend.length > 0) {
    if (curY + 34 > pageHeight - 20) {
      doc.addPage();
      curY = 16;
    }

    curY = drawSectionHeading(doc, 'Historical Daily Shift Production Breakdown', curY + 1);

    const totalDay = data.trend.reduce((acc, r) => acc + (r.dayMeters || 0), 0);
    const totalNight = data.trend.reduce((acc, r) => acc + (r.nightMeters || 0), 0);
    const totalCombined = data.trend.reduce((acc, r) => acc + (r.totalMeters || 0), 0);
    const effValues = data.trend
      .map((r) => r.efficiencyPercent)
      .filter((v): v is number => typeof v === 'number' && isFinite(v));
    const avgEff =
      effValues.length > 0
        ? effValues.reduce((a, b) => a + b, 0) / effValues.length
        : null;

    const tableRows = data.trend.map((r) => [
      formatFriendlyDate(r.date),
      r.fabricName || '—',
      r.dayMeters > 0 ? `${r.dayMeters.toFixed(1)}` : '—',
      r.nightMeters > 0 ? `${r.nightMeters.toFixed(1)}` : '—',
      `${r.totalMeters.toFixed(1)}`,
      r.efficiencyPercent !== null ? `${r.efficiencyPercent.toFixed(1)}%` : '—',
      r.rpm ? `${r.rpm} / ${r.ppi}` : '—',
    ]);

    autoTable(doc, {
      startY: curY,
      margin: { left: margin, right: margin, bottom: 18 },
      head: [
        [
          'Date',
          'Fabric Quality',
          'Day (m)',
          'Night (m)',
          'Total (m)',
          'Eff. (%)',
          'RPM / PPI',
        ],
      ],
      body: tableRows,
      foot: [
        [
          `TOTAL (${data.trend.length}d)`,
          '—',
          `${totalDay.toFixed(1)}`,
          `${totalNight.toFixed(1)}`,
          `${totalCombined.toFixed(1)}`,
          avgEff !== null ? `${avgEff.toFixed(1)}%` : '—',
          '—',
        ],
      ],
      showHead: 'everyPage',
      showFoot: 'lastPage',
      theme: 'grid',
      headStyles: {
        fillColor: [73, 55, 43], // #49372B Espresso Brown
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9.5,
        cellPadding: 3,
        halign: 'center',
      },
      styles: {
        fontSize: 9.2,
        cellPadding: 2.8,
        textColor: [24, 20, 18],
        lineColor: [208, 198, 186],
        lineWidth: 0.25,
        halign: 'center',
        valign: 'middle',
      },
      footStyles: {
        fillColor: [242, 239, 235],
        textColor: [24, 20, 18],
        fontStyle: 'bold',
        fontSize: 9.5,
        halign: 'center',
        cellPadding: 3,
      },
      columnStyles: {
        0: { cellWidth: 23, fontStyle: 'bold', halign: 'center' },
        1: { cellWidth: 55, halign: 'center' },
        2: { cellWidth: 22, halign: 'center' },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
        6: { cellWidth: 20, halign: 'center' },
      },
      alternateRowStyles: {
        fillColor: [250, 248, 245],
      },
      didParseCell: (cellData) => {
        if (cellData.section === 'body' && cellData.column.index === 5) {
          const raw = String(cellData.cell.raw || '').replace('%', '');
          const num = parseFloat(raw);
          if (!isNaN(num)) {
            if (num >= 85) cellData.cell.styles.textColor = [22, 163, 74];
            else if (num >= 70) cellData.cell.styles.textColor = [180, 83, 9];
            else cellData.cell.styles.textColor = [220, 38, 38];
          }
        }
      },
    });
  }

  // ── 6. Page Numbers & Footers ───────────────────────────────────────────────
  applyPdfPageNumbersAndFooters(doc);

  const filename = `Machine_${cfg.machineNumber}_Analysis_${startDate}_to_${endDate}.pdf`;
  doc.save(filename);
}
