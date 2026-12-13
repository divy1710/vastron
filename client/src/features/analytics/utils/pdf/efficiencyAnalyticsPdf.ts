import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import type {
  EfficiencySummaryData,
  EfficiencyRankingItem,
  MachineEfficiencyDetailRow,
} from '../../types/analytics.types';
import {
  createBasePdfReport,
  drawCompanyLogo,
  drawMetricCards,
  embedChartImage,
  applyPdfPageNumbersAndFooters,
  formatFriendlyDate,
  formatShiftLabel,
  type MetricCardItem,
} from './pdfHelpers';

export interface EfficiencySummaryPdfOptions {
  summary: EfficiencySummaryData;
  ranking: EfficiencyRankingItem[];
  belowThreshold: EfficiencyRankingItem[];
  minThreshold: number;
  selectedMachineNumber?: string;
  chartImage?: string | null;
  startDate: string;
  endDate: string;
  shift: string;
  factoryName?: string;
  factoryLogo?: string | null;
  factoryTimezone?: string;
}

export function exportEfficiencySummaryPdf({
  summary,
  ranking,
  belowThreshold,
  minThreshold,
  selectedMachineNumber,
  chartImage,
  startDate,
  endDate,
  shift,
  factoryName,
  factoryLogo,
  factoryTimezone,
}: EfficiencySummaryPdfOptions): void {
  const extraFilters = [
    { label: 'Selected Loom', value: selectedMachineNumber ? `Loom ${selectedMachineNumber}` : 'All Looms' },
    { label: 'Benchmark Target', value: `>= ${minThreshold}%` },
    { label: 'Averaging Method', value: 'Arithmetic mean of valid recorded entries' },
  ];

  const { doc, pageWidth, pageHeight, startContentY } = createBasePdfReport({
    title: 'Machine Efficiency Analysis Report',
    factoryName,
    factoryLogo,
    factoryTimezone,
    startDate,
    endDate,
    shift,
    orientation: 'landscape',
    extraFilters,
  });

  let curY = startContentY;

  // 1. Summary Cards
  const cards: MetricCardItem[] = [
    {
      label: 'Overall Avg Efficiency',
      value: summary.overallAvgEfficiency !== null ? `${summary.overallAvgEfficiency.toFixed(2)}%` : '—',
      subtext: `Across ${summary.overallEntriesCount} valid records`,
    },
    {
      label: 'Day-Shift Avg Efficiency',
      value: summary.dayAvgEfficiency !== null ? `${summary.dayAvgEfficiency.toFixed(2)}%` : '—',
      subtext: `Across ${summary.dayEntriesCount} day records`,
    },
    {
      label: 'Night-Shift Avg Efficiency',
      value: summary.nightAvgEfficiency !== null ? `${summary.nightAvgEfficiency.toFixed(2)}%` : '—',
      subtext: `Across ${summary.nightEntriesCount} night records`,
    },
    {
      label: 'Below Benchmark Target',
      value: `${belowThreshold.length} Looms`,
      subtext: `< ${minThreshold}% minimum efficiency`,
    },
  ];

  curY = drawMetricCards(doc, curY, cards, pageWidth, 4);

  // 2. Embedded Trend Chart (if machine selected)
  if (chartImage) {
    curY = embedChartImage(
      doc,
      curY + 3,
      chartImage,
      selectedMachineNumber
        ? `Loom ${selectedMachineNumber} Efficiency Trend (% Over Time)`
        : 'Machine Efficiency Trend',
      pageWidth,
      pageHeight,
    );
  }

  // 3. Efficiency Ranking Table
  curY = drawRankingTable(doc, curY, pageHeight, ranking, minThreshold);

  // 4. Below Benchmark Threshold Looms
  drawBelowThresholdTable(doc, curY, pageHeight, belowThreshold, minThreshold);

  // 5. Page Numbers & Footers
  applyPdfPageNumbersAndFooters(doc);

  // 6. Save PDF
  const filename = `Efficiency_Analytics_Report_${startDate}_to_${endDate}_${shift}.pdf`;
  doc.save(filename);
}

function drawRankingTable(
  doc: ReturnType<typeof createBasePdfReport>['doc'],
  startY: number,
  pageHeight: number,
  ranking: EfficiencyRankingItem[],
  minThreshold: number,
): number {
  let curY = startY;
  if (ranking.length === 0) return curY;

  if (curY + 25 > pageHeight - 25) {
    doc.addPage();
    curY = 15;
  }

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('MACHINE EFFICIENCY RANKINGS (ARITHMETIC MEAN)', 14, curY);

  const rankingRows = ranking.map((r) => [
    `#${r.rank}`,
    `Loom ${r.machineNumber}`,
    r.avgEfficiency !== null ? `${r.avgEfficiency.toFixed(2)}%` : '—',
    r.dayAvgEfficiency !== null ? `${r.dayAvgEfficiency.toFixed(2)}%` : '—',
    r.nightAvgEfficiency !== null ? `${r.nightAvgEfficiency.toFixed(2)}%` : '—',
    r.validEntriesCount.toString(),
    r.avgEfficiency !== null && r.avgEfficiency >= minThreshold ? 'COMPLIANT' : 'BELOW TARGET',
  ]);

  autoTable(doc, {
    startY: curY + 3,
    head: [
      [
        'Rank',
        'Machine Number',
        'Average Efficiency (%)',
        'Day Avg (%)',
        'Night Avg (%)',
        'Valid Shifts',
        'Status vs Target',
      ],
    ],
    body: rankingRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
      halign: 'center',
      cellPadding: 3,
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 2.8,
      halign: 'center',
      valign: 'middle',
      textColor: [24, 20, 18],
    },
    columnStyles: {
      0: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 36, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 26, halign: 'center' },
      4: { cellWidth: 26, halign: 'center' },
      5: { cellWidth: 26, halign: 'center' },
      6: { cellWidth: 'auto', halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  return (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 6 : curY + 30;
}

function drawBelowThresholdTable(
  doc: ReturnType<typeof createBasePdfReport>['doc'],
  startY: number,
  pageHeight: number,
  belowThreshold: EfficiencyRankingItem[],
  minThreshold: number,
): void {
  let curY = startY;
  if (belowThreshold.length === 0) return;

  if (curY + 25 > pageHeight - 25) {
    doc.addPage();
    curY = 15;
  }

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(185, 28, 28);
  doc.text(`LOOMS BELOW MINIMUM EFFICIENCY BENCHMARK (< ${minThreshold}%)`, 14, curY);

  const belowRows = belowThreshold.map((r) => [
    `Loom ${r.machineNumber}`,
    r.avgEfficiency !== null ? `${r.avgEfficiency.toFixed(2)}%` : '—',
    r.dayAvgEfficiency !== null ? `${r.dayAvgEfficiency.toFixed(2)}%` : '—',
    r.nightAvgEfficiency !== null ? `${r.nightAvgEfficiency.toFixed(2)}%` : '—',
    r.avgEfficiency !== null ? `-${(minThreshold - r.avgEfficiency).toFixed(2)}%` : '—',
    r.validEntriesCount.toString(),
  ]);

  autoTable(doc, {
    startY: curY + 3,
    head: [
      [
        'Machine Number',
        'Recorded Efficiency (%)',
        'Day Avg (%)',
        'Night Avg (%)',
        'Gap to Benchmark',
        'Valid Shifts',
      ],
    ],
    body: belowRows,
    theme: 'grid',
    headStyles: {
      fillColor: [185, 28, 28],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
      halign: 'center',
      cellPadding: 3,
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 2.8,
      halign: 'center',
      valign: 'middle',
      textColor: [24, 20, 18],
    },
    columnStyles: {
      0: { cellWidth: 44, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 32, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 30, halign: 'center' },
      3: { cellWidth: 30, halign: 'center' },
      4: { cellWidth: 38, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 'auto', halign: 'center' },
    },
    alternateRowStyles: {
      fillColor: [254, 242, 242],
    },
  });
}

export interface EfficiencyRankingPdfOptions {
  ranking: EfficiencyRankingItem[];
  belowThreshold: EfficiencyRankingItem[];
  minThreshold: number;
  startDate: string;
  endDate: string;
  shift: string;
  factoryName?: string;
  factoryLogo?: string | null;
  factoryTimezone?: string;
}

export function exportEfficiencyRankingPdf({
  ranking,
  belowThreshold,
  minThreshold,
  startDate,
  endDate,
  shift,
  factoryName,
  factoryLogo,
}: EfficiencyRankingPdfOptions): void {
  const compliantCount = ranking.filter(
    (r) => r.avgEfficiency !== null && r.avgEfficiency >= minThreshold,
  ).length;
  const factory = (factoryName || 'VASTRON').toUpperCase();

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const contentWidth = pageWidth - margin * 2; // 186mm

  // ── 1. Executive Header Banner (Warm Ivory & Espresso Brown) ────────────────
  doc.setFillColor(250, 248, 245); // #FAF8F5
  doc.rect(0, 0, pageWidth, 38, 'F');

  // Clean curved accent in top-right corner only
  doc.setFillColor(235, 224, 211);
  doc.ellipse(pageWidth - 8, 2, 42, 14, 'F');
  doc.setFillColor(146, 113, 79); // #92714F
  doc.ellipse(pageWidth - 4, -2, 30, 10, 'F');
  doc.setFillColor(73, 55, 43); // #49372B
  doc.ellipse(pageWidth, -4, 18, 7, 'F');

  const logoSize = 15;
  drawCompanyLogo(doc, margin, 8, logoSize, factoryLogo);

  const dividerX = margin + logoSize + 4;
  doc.setDrawColor(176, 141, 98); // #B08D62 Warm Gold
  doc.setLineWidth(0.5);
  doc.line(dividerX, 7.5, dividerX, 23);

  const textX = dividerX + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(24, 20, 18);
  doc.text('VASTRON', textX, 13.5);

  doc.setFontSize(10.5);
  doc.setTextColor(73, 55, 43);
  doc.text(`— ${factory}`, textX, 18.8, { maxWidth: pageWidth - textX - 45 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(61, 49, 42);
  doc.text('Textile Manufacturing Management  |  Software by DevoTech Solutions', textX, 23.2);

  // Espresso Brown Report Pill Badge
  const pillY = 26.5;
  const pillText = `EFFICIENCY BENCHMARK AUDIT (< ${minThreshold}%)`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  const pillW = Math.min(contentWidth, Math.max(96, doc.getTextWidth(pillText) + 14));
  const pillH = 7.5;
  doc.setFillColor(73, 55, 43); // #49372B
  doc.roundedRect(margin, pillY, pillW, pillH, 3.75, 3.75, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(pillText, margin + pillW / 2, pillY + 5.1, { align: 'center' });

  // ── 2. Metadata Strip (Warm Ivory Bar - Portrait 186mm) ─────────────────────
  const metaY = 39;
  const metaH = 9.5;
  doc.setFillColor(247, 245, 240); // #F7F5F0
  doc.setDrawColor(216, 206, 195); // #D8CEC3
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, metaY, contentWidth, metaH, 2, 2, 'FD');

  doc.setFontSize(7.8);
  doc.setTextColor(24, 20, 18);
  doc.setFont('helvetica', 'bold');
  doc.text(`Period: ${formatFriendlyDate(startDate)} – ${formatFriendlyDate(endDate)}`, margin + 3, metaY + 6.1);

  doc.setDrawColor(216, 206, 195);
  doc.line(margin + 52, metaY + 2.2, margin + 52, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`Shift: ${formatShiftLabel(shift)}`, margin + 55, metaY + 6.1, { maxWidth: 66 });

  doc.line(margin + 123, metaY + 2.2, margin + 123, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'bold');
  doc.text(`Target: >= ${minThreshold}%`, margin + 126, metaY + 6.1);

  doc.line(margin + 150, metaY + 2.2, margin + 150, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`${belowThreshold.length}/${ranking.length} below`, pageWidth - margin - 3, metaY + 6.1, {
    align: 'right',
  });

  let curY = metaY + metaH + 5;

  // ── 3. 4 Executive Summary KPI Cards (Portrait 186mm) ───────────────────────
  const cardGap = 3.5;
  const cardW = (contentWidth - cardGap * 3) / 4; // 43.875mm
  const cardH = 18;

  const kpiCards = [
    { label: 'Ranked Looms', value: String(ranking.length), badge: 'M' },
    { label: 'Benchmark', value: `>= ${minThreshold}%`, badge: '%' },
    { label: 'Compliant', value: String(compliantCount), badge: 'C' },
    { label: 'Below Target', value: String(belowThreshold.length), badge: '!' },
  ];

  kpiCards.forEach((card, idx) => {
    const x = margin + idx * (cardW + cardGap);
    doc.setFillColor(250, 248, 245);
    doc.setDrawColor(216, 206, 195);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, curY, cardW, cardH, 2.2, 2.2, 'FD');

    const cx = x + 6;
    const cy = curY + cardH / 2;
    doc.setFillColor(73, 55, 43);
    doc.circle(cx, cy, 3.8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(card.badge, cx, cy + 1, { align: 'center' });

    doc.setTextColor(61, 49, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(card.label, x + 12, curY + 6.5, { maxWidth: cardW - 14 });

    doc.setTextColor(24, 20, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(card.value, x + 12, curY + 13.5, { maxWidth: cardW - 14 });
  });

  curY += cardH + 6;

  // ── 4. Single Table: LOOMS BELOW MINIMUM EFFICIENCY BENCHMARK (Portrait 186mm)
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(185, 28, 28);
  doc.text(`LOOMS BELOW MINIMUM EFFICIENCY BENCHMARK (< ${minThreshold}%)`, margin, curY);
  curY += 4;

  if (belowThreshold.length === 0) {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(margin, curY, contentWidth, 16, 2, 2, 'FD');
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 101, 52);
    doc.text(
      `All ${ranking.length} ranked looms are performing at or above the ${minThreshold}% efficiency benchmark.`,
      margin + 5,
      curY + 10,
    );
  } else {
    const belowRows = belowThreshold.map((r) => [
      `Loom ${r.machineNumber}`,
      r.avgEfficiency !== null ? `${r.avgEfficiency.toFixed(2)}%` : '—',
      r.dayAvgEfficiency !== null ? `${r.dayAvgEfficiency.toFixed(2)}%` : '—',
      r.nightAvgEfficiency !== null ? `${r.nightAvgEfficiency.toFixed(2)}%` : '—',
      r.avgEfficiency !== null ? `-${(minThreshold - r.avgEfficiency).toFixed(2)}%` : '—',
      r.validEntriesCount.toString(),
    ]);

    autoTable(doc, {
      startY: curY,
      margin: { left: margin, right: margin, bottom: 18 },
      head: [
        [
          'Machine No.',
          'Recorded Eff. (%)',
          'Day Avg (%)',
          'Night Avg (%)',
          'Gap to Target',
          'Shifts',
        ],
      ],
      body: belowRows,
      showHead: 'everyPage',
      theme: 'grid',
      headStyles: {
        fillColor: [73, 55, 43], // #49372B Espresso Brown
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9.2,
        halign: 'center',
        cellPadding: { top: 3, bottom: 3, left: 2, right: 2 },
      },
      styles: {
        fontSize: 9.2,
        cellPadding: { top: 2.6, bottom: 2.6, left: 2.5, right: 2.5 },
        textColor: [24, 20, 18],
        lineColor: [208, 198, 186],
        lineWidth: 0.25,
        halign: 'center',
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 38, fontStyle: 'bold', halign: 'center' },
        1: { cellWidth: 30, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 28, halign: 'center' },
        3: { cellWidth: 28, halign: 'center' },
        4: { cellWidth: 38, halign: 'center', fontStyle: 'bold', textColor: [185, 28, 28] },
        5: { cellWidth: 24, halign: 'center' },
      },
      alternateRowStyles: {
        fillColor: [250, 248, 245],
      },
    });
  }

  // ── 5. Espresso Brown Footer Banner on All Pages ────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFillColor(73, 55, 43); // #49372B Espresso Brown
    doc.rect(0, pageHeight - 12, pageWidth, 12, 'F');

    doc.setFontSize(9.5);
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

  const filename = `Efficiency_Ranking_Benchmark_${startDate}_to_${endDate}_${shift}.pdf`;
  doc.save(filename);
}

export interface DetailedEfficiencyPdfOptions {
  records: MachineEfficiencyDetailRow[];
  machineNumber?: string;
  startDate: string;
  endDate: string;
  shift: string;
  factoryName?: string;
  factoryLogo?: string | null;
  factoryTimezone?: string;
}

export function exportDetailedEfficiencyPdf({
  records,
  machineNumber,
  startDate,
  endDate,
  shift,
  factoryName,
  factoryLogo,
}: DetailedEfficiencyPdfOptions): void {
  const loomText = machineNumber ? `Loom ${machineNumber}` : 'All Machines';
  const factory = (factoryName || 'VASTRON').toUpperCase();

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 269mm

  // ── 1. Executive Header Banner (Warm Ivory & Espresso Brown) ────────────────
  doc.setFillColor(250, 248, 245); // #FAF8F5
  doc.rect(0, 0, pageWidth, 38, 'F');

  doc.setFillColor(235, 224, 211);
  doc.ellipse(pageWidth - 18, 4, 62, 18, 'F');
  doc.setFillColor(146, 113, 79); // #92714F
  doc.ellipse(pageWidth - 10, -2, 44, 12, 'F');
  doc.setFillColor(73, 55, 43); // #49372B
  doc.ellipse(pageWidth - 2, -4, 28, 9, 'F');

  doc.setFillColor(250, 248, 245);
  doc.rect(0, 12, pageWidth - 42, 26, 'F');

  const logoSize = 15;
  drawCompanyLogo(doc, margin, 8, logoSize, factoryLogo);

  const dividerX = margin + logoSize + 4;
  doc.setDrawColor(176, 141, 98); // #B08D62 Warm Gold
  doc.setLineWidth(0.5);
  doc.line(dividerX, 7.5, dividerX, 23);

  const textX = dividerX + 4.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(24, 20, 18);
  doc.text('VASTRON', textX, 13.5);

  doc.setFontSize(11);
  doc.setTextColor(73, 55, 43);
  doc.text(`— ${factory}`, textX, 18.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(61, 49, 42);
  doc.text('Textile Manufacturing Management  |  Software by DevoTech Solutions', textX, 23.2);

  // Espresso Brown Report Pill Badge
  const pillY = 26.5;
  const pillText = `DETAILED OEE & EFFICIENCY LOG — ${loomText.toUpperCase()}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const pillW = Math.min(contentWidth, Math.max(115, doc.getTextWidth(pillText) + 16));
  const pillH = 7.5;
  doc.setFillColor(73, 55, 43); // #49372B
  doc.roundedRect(margin, pillY, pillW, pillH, 3.75, 3.75, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(pillText, margin + pillW / 2, pillY + 5.1, { align: 'center' });

  // ── 2. Metadata Strip (Warm Ivory Bar) ──────────────────────────────────────
  const metaY = 39;
  const metaH = 9.5;
  doc.setFillColor(247, 245, 240); // #F7F5F0
  doc.setDrawColor(216, 206, 195); // #D8CEC3
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, metaY, contentWidth, metaH, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setTextColor(24, 20, 18);
  doc.setFont('helvetica', 'bold');
  doc.text(`Period: ${formatFriendlyDate(startDate)} – ${formatFriendlyDate(endDate)}`, margin + 4, metaY + 6.1);

  doc.setDrawColor(216, 206, 195);
  doc.line(margin + 66, metaY + 2.2, margin + 66, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`Shift: ${formatShiftLabel(shift)}`, margin + 69, metaY + 6.1);

  doc.line(margin + 158, metaY + 2.2, margin + 158, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'bold');
  doc.text(`Scope: ${loomText}`, margin + 161, metaY + 6.1);

  doc.line(margin + 214, metaY + 2.2, margin + 214, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'normal');
  doc.text(`Records: ${records.length} shifts`, pageWidth - margin - 4, metaY + 6.1, {
    align: 'right',
  });

  const totalActual = records.reduce((acc, r) => acc + (r.actualProductionMeters || 0), 0);
  const totalTheoretical = records.reduce(
    (acc, r) => acc + (r.theoreticalProductionMeters || 0),
    0,
  );
  const validEffs = records
    .map((r) => r.efficiencyPercent)
    .filter((v): v is number => typeof v === 'number' && isFinite(v));
  const avgEff =
    validEffs.length > 0 ? validEffs.reduce((a, b) => a + b, 0) / validEffs.length : null;

  // ── 3. Detailed Table ───────────────────────────────────────────────────────
  const tableRows = records.map((r) => [
    formatFriendlyDate(r.productionDate),
    r.shift,
    machineNumber ? `Loom ${machineNumber}` : '—',
    r.fabricQuality || '—',
    `${r.actualProductionMeters.toFixed(1)} m`,
    r.efficiencyPercent !== null ? `${r.efficiencyPercent.toFixed(1)}%` : '—',
    r.efficiencyMode || 'AUTO',
    r.rpmSnapshot ? String(r.rpmSnapshot) : '—',
    r.ppiSnapshot ? String(r.ppiSnapshot) : '—',
    r.theoreticalProductionMeters !== null ? `${r.theoreticalProductionMeters.toFixed(1)} m` : '—',
  ]);

  autoTable(doc, {
    startY: metaY + metaH + 4,
    margin: { left: margin, right: margin, bottom: 20 },
    head: [
      [
        'Date',
        'Shift',
        'Machine',
        'Fabric Quality (Snapshot)',
        'Actual (m)',
        'Efficiency',
        'Mode',
        'RPM',
        'PPI',
        'Theoretical (m)',
      ],
    ],
    body: tableRows,
    foot: [
      [
        `TOTAL (${records.length})`,
        '—',
        loomText,
        '—',
        `${totalActual.toFixed(1)} m`,
        avgEff !== null ? `${avgEff.toFixed(1)}%` : '—',
        '—',
        '—',
        '—',
        `${totalTheoretical.toFixed(1)} m`,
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
      0: { cellWidth: 24, fontStyle: 'bold', halign: 'center' },
      1: { cellWidth: 18, halign: 'center' },
      2: { cellWidth: 24, fontStyle: 'bold', halign: 'center' },
      3: { cellWidth: 74, halign: 'center' },
      4: { cellWidth: 27, halign: 'center', fontStyle: 'bold' },
      5: { cellWidth: 22, halign: 'center', fontStyle: 'bold' },
      6: { cellWidth: 20, halign: 'center' },
      7: { cellWidth: 16, halign: 'center' },
      8: { cellWidth: 16, halign: 'center' },
      9: { cellWidth: 28, halign: 'center' },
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

  // ── 4. 4 Bottom Summary KPI Cards ───────────────────────────────────────────
  const finalY = (doc as any).lastAutoTable?.finalY || 160;
  let summaryY = finalY + 6;
  if (summaryY + 24 > pageHeight - 16) {
    doc.addPage();
    summaryY = 16;
  }

  const cardGap = 4;
  const cardW = (contentWidth - cardGap * 3) / 4;
  const cardH = 19;

  const kpiCards = [
    { label: 'Total Shift Records', value: String(records.length), badge: 'R' },
    {
      label: 'Avg. Efficiency',
      value: avgEff !== null ? `${avgEff.toFixed(1)}%` : '—',
      badge: '%',
    },
    {
      label: 'Total Actual Output',
      value: `${totalActual.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`,
      badge: 'A',
    },
    {
      label: 'Total Theoretical',
      value: `${totalTheoretical.toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m`,
      badge: 'T',
    },
  ];

  kpiCards.forEach((card, idx) => {
    const x = margin + idx * (cardW + cardGap);
    doc.setFillColor(250, 248, 245); // #FAF8F5
    doc.setDrawColor(216, 206, 195); // #D8CEC3
    doc.setLineWidth(0.35);
    doc.roundedRect(x, summaryY, cardW, cardH, 2.5, 2.5, 'FD');

    const cx = x + 7.5;
    const cy = summaryY + cardH / 2;
    doc.setFillColor(73, 55, 43); // #49372B
    doc.circle(cx, cy, 4.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(card.badge, cx, cy + 1.1, { align: 'center' });

    doc.setTextColor(61, 49, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(card.label, x + 14.5, summaryY + 7);

    doc.setTextColor(24, 20, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.text(card.value, x + 14.5, summaryY + 14.5, { maxWidth: cardW - 18 });
  });

  // ── 5. Espresso Brown Footer Banner on All Pages ────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFillColor(73, 55, 43); // #49372B Espresso Brown
    doc.rect(0, pageHeight - 12, pageWidth, 12, 'F');

    doc.setFontSize(9.5);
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

  const filename = `Detailed_Efficiency_Log_${machineNumber ? `Loom_${machineNumber}` : 'All'}_${startDate}_to_${endDate}.pdf`;
  doc.save(filename);
}
