import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { MachinePerformanceData } from '../../types/analytics.types';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import {
  drawCompanyLogo,
  drawSectionHeading,
  embedChartImage,
  formatFriendlyDate,
  formatShiftLabel,
} from './pdfHelpers';

export interface MachinePerformancePdfOptions {
  data: MachinePerformanceData;
  threshold: number;
  chartImage?: string | null;
  startDate: string;
  endDate: string;
  shift: string;
  factoryName?: string;
  factoryLogo?: string | null;
  factoryTimezone?: string;
}

export function exportMachinePerformancePdf({
  data,
  threshold,
  chartImage,
  startDate,
  endDate,
  shift,
  factoryName,
  factoryLogo,
}: MachinePerformancePdfOptions): void {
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

  // Subtle decorative warm bronze & espresso curved ribbons at top-right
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
  const pillW = 104;
  const pillH = 7.5;
  doc.setFillColor(73, 55, 43); // #49372B
  doc.roundedRect(margin, pillY, pillW, pillH, 3.75, 3.75, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('FLEET PERFORMANCE & RANKING REPORT', margin + pillW / 2, pillY + 5.1, {
    align: 'center',
  });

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
  doc.text(`Threshold: ${threshold} m / shift`, margin + 161, metaY + 6.1);

  doc.line(margin + 214, metaY + 2.2, margin + 214, metaY + metaH - 2.2);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Logged: ${data.totalActiveMachines - data.unrecordedMachinesCount} of ${data.totalActiveMachines} looms`,
    pageWidth - margin - 4,
    metaY + 6.1,
    { align: 'right' },
  );

  let curY = metaY + metaH + 5;

  // ── 3. 4 Executive Summary KPI Cards ────────────────────────────────────────
  const cardGap = 4;
  const cardW = (contentWidth - cardGap * 3) / 4;
  const cardH = 21;

  const kpiCards = [
    {
      label: 'TOP PRODUCER',
      value: data.top5.length > 0 ? `Loom ${data.top5[0]!.machineNumber}` : '—',
      subtext:
        data.top5.length > 0
          ? `${data.top5[0]!.totalProductionMeters.toLocaleString('en-IN')} m`
          : 'No data',
      badge: 'T',
    },
    {
      label: 'LOWEST RECORDED LOOM',
      value: data.bottom5.length > 0 ? `Loom ${data.bottom5[0]!.machineNumber}` : '—',
      subtext:
        data.bottom5.length > 0
          ? `${data.bottom5[0]!.totalProductionMeters.toLocaleString('en-IN')} m`
          : 'No data',
      badge: 'L',
    },
    {
      label: 'BELOW-THRESHOLD LOOMS',
      value: `${data.belowThreshold.length} Looms`,
      subtext: `< ${threshold} m / shift avg`,
      badge: '!',
    },
    {
      label: 'UNRECORDED LOOMS',
      value: `${data.unrecordedMachinesCount} Looms`,
      subtext: 'Excluded from rankings',
      badge: '—',
    },
  ];

  kpiCards.forEach((card, idx) => {
    const x = margin + idx * (cardW + cardGap);
    doc.setFillColor(250, 248, 245); // #FAF8F5
    doc.setDrawColor(216, 206, 195); // #D8CEC3
    doc.setLineWidth(0.35);
    doc.roundedRect(x, curY, cardW, cardH, 2.5, 2.5, 'FD');

    const cx = x + 8;
    const cy = curY + cardH / 2;
    doc.setFillColor(73, 55, 43); // #49372B
    doc.circle(cx, cy, 5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(card.badge, cx, cy + 1.2, { align: 'center' });

    const innerW = cardW - 18;
    doc.setTextColor(73, 55, 43);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(card.label, x + 15.5, curY + 6, { maxWidth: innerW });

    doc.setTextColor(24, 20, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(card.value, x + 15.5, curY + 13, { maxWidth: innerW });

    doc.setTextColor(61, 49, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(card.subtext, x + 15.5, curY + 18, { maxWidth: innerW });
  });

  curY += cardH + 6;

  // ── 4. Embedded Comparison Chart ────────────────────────────────────────────
  if (chartImage) {
    curY = embedChartImage(
      doc,
      curY,
      chartImage,
      'Machine Production Output Comparison',
      pageWidth,
      pageHeight,
    );
  }

  // ── 5. Top 5 Machines Table ─────────────────────────────────────────────────
  if (data.top5.length > 0) {
    if (curY + 32 > pageHeight - 20) {
      doc.addPage();
      curY = 16;
    }

    curY = drawSectionHeading(doc, 'Top 5 Performing Machines (By Production Volume)', curY);

    const topRows = data.top5.map((m) => [
      `#${m.rank}`,
      `Loom ${m.machineNumber}`,
      m.fabricName || '—',
      `${m.totalProductionMeters.toLocaleString('en-IN')} m`,
      `${m.avgProductionPerShift.toFixed(1)} m`,
      m.entriesCount.toString(),
    ]);

    autoTable(doc, {
      startY: curY,
      margin: { left: margin, right: margin, bottom: 18 },
      head: [
        [
          'Rank',
          'Machine Number',
          'Fabric Quality (Current / Snapshot)',
          'Total Production (m)',
          'Avg / Shift (m)',
          'Recorded Shifts',
        ],
      ],
      body: topRows,
      theme: 'grid',
      headStyles: {
        fillColor: [73, 55, 43], // #49372B Espresso Brown
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9.5,
        halign: 'center',
        cellPadding: 3,
      },
      styles: {
        fontSize: 9.5,
        cellPadding: 2.8,
        textColor: [24, 20, 18],
        lineColor: [208, 198, 186],
        lineWidth: 0.25,
        halign: 'center',
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 38, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 103, halign: 'center' },
        3: { cellWidth: 40, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 38, halign: 'center' },
        5: { cellWidth: 30, halign: 'center' },
      },
      alternateRowStyles: {
        fillColor: [250, 248, 245],
      },
    });

    curY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 7 : curY + 32;
  }

  // ── 6. Bottom 5 Machines Table ──────────────────────────────────────────────
  if (data.bottom5.length > 0) {
    if (curY + 32 > pageHeight - 20) {
      doc.addPage();
      curY = 16;
    }

    curY = drawSectionHeading(doc, 'Bottom 5 Machines (Production-Based Ranking)', curY);

    const bottomRows = data.bottom5.map((m) => [
      `#${m.rank}`,
      `Loom ${m.machineNumber}`,
      m.fabricName || '—',
      `${m.totalProductionMeters.toLocaleString('en-IN')} m`,
      `${m.avgProductionPerShift.toFixed(1)} m`,
      m.entriesCount.toString(),
    ]);

    autoTable(doc, {
      startY: curY,
      margin: { left: margin, right: margin, bottom: 18 },
      head: [
        [
          'Rank',
          'Machine Number',
          'Fabric Quality',
          'Total Production (m)',
          'Avg / Shift (m)',
          'Recorded Shifts',
        ],
      ],
      body: bottomRows,
      theme: 'grid',
      headStyles: {
        fillColor: [146, 113, 79], // #92714F Muted Bronze
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9.5,
        halign: 'center',
        cellPadding: 3,
      },
      styles: {
        fontSize: 9.5,
        cellPadding: 2.8,
        textColor: [24, 20, 18],
        lineColor: [208, 198, 186],
        lineWidth: 0.25,
        halign: 'center',
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 38, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 103, halign: 'center' },
        3: { cellWidth: 40, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 38, halign: 'center' },
        5: { cellWidth: 30, halign: 'center' },
      },
      alternateRowStyles: {
        fillColor: [250, 248, 245],
      },
    });

    curY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 7 : curY + 32;
  }

  // ── 7. Below-Threshold Machines Audit Table ─────────────────────────────────
  if (data.belowThreshold.length > 0) {
    if (curY + 32 > pageHeight - 20) {
      doc.addPage();
      curY = 16;
    }

    doc.setFontSize(12.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(185, 28, 28); // red-700
    doc.text(`MACHINES PRODUCING BELOW THRESHOLD (< ${threshold} M / RECORDED SHIFT)`, margin, curY);
    curY += 5.5;

    const thresholdRows = data.belowThreshold.map((m) => [
      `Loom ${m.machineNumber}`,
      m.fabricName || '—',
      `${m.totalProductionMeters.toLocaleString('en-IN')} m`,
      `${m.avgProductionPerShift.toFixed(1)} m`,
      `${threshold} m`,
      `Deficit: ${(threshold - m.avgProductionPerShift).toFixed(1)} m`,
      m.entriesCount.toString(),
    ]);

    autoTable(doc, {
      startY: curY,
      margin: { left: margin, right: margin, bottom: 18 },
      head: [
        [
          'Machine Number',
          'Fabric Quality',
          'Total Output (m)',
          'Avg / Shift Output',
          'Threshold Target',
          'Variance / Gap',
          'Shifts',
        ],
      ],
      body: thresholdRows,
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
        textColor: [24, 20, 18],
        lineColor: [230, 200, 200],
        lineWidth: 0.25,
        halign: 'center',
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 36, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 80, halign: 'center' },
        2: { cellWidth: 36, halign: 'center' },
        3: { cellWidth: 36, halign: 'center', fontStyle: 'bold' },
        4: { cellWidth: 28, halign: 'center' },
        5: { cellWidth: 35, halign: 'center' },
        6: { cellWidth: 18, halign: 'center' },
      },
      alternateRowStyles: {
        fillColor: [254, 242, 242],
      },
    });
  }

  // ── 8. Espresso Brown Footer Banner on All Pages ────────────────────────────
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

  const filename = `Machine_Performance_Report_${startDate}_to_${endDate}_${shift}.pdf`;
  doc.save(filename);
}
