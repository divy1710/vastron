import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import { formatDateDDMMYY } from '@/utils/dateFormat';
import type { FabricCostingRecord } from '../types/fabric-costing.types';

const formatRs = (val: number, decimals = 2) =>
  `Rs. ${val.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;

export function exportFabricCostingPdf(
  costing: FabricCostingRecord,
  factoryName?: string | null,
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const dateLabel = formatDateDDMMYY(costing.createdAt);

  // ── Header Banner (Espresso Brown #49372B) ──────────────────────────────────
  doc.setFillColor(73, 55, 43);
  doc.rect(margin, 12, contentWidth, 24, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('VASTRON - FABRIC COSTING REPORT', margin + 5, 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(247, 245, 240);
  doc.text('WARP & WEFT YARN CONSUMPTION & COST BREAKDOWN', margin + 5, 27.5);

  if (factoryName) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(factoryName, pageWidth - margin - 5, 21, { align: 'right' });
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Date: ${dateLabel}`, pageWidth - margin - 5, 27, { align: 'right' });

  // ── Fabric Specifications Card ──────────────────────────────────────────────
  let cursorY = 42;
  doc.setFillColor(247, 245, 240); // Warm Ivory #F7F5F0
  doc.setDrawColor(176, 141, 98); // Warm Gold #B08D62
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, cursorY, contentWidth, 26, 2, 2, 'FD');

  doc.setTextColor(24, 20, 18); // high-contrast dark
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Fabric Specifications', margin + 4, cursorY + 7);

  doc.setFontSize(9.5);
  const col1X = margin + 4;
  const col2X = margin + 68;
  const col3X = margin + 132;

  const drawSpec = (x: number, y: number, label: string, value: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(61, 49, 42);
    doc.text(`${label}:`, x, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 20, 18);
    doc.text(value, x + doc.getTextWidth(`${label}: `) + 1, y);
  };

  drawSpec(col1X, cursorY + 13.5, 'Quality', costing.fabricNameSnapshot);
  drawSpec(col2X, cursorY + 13.5, 'Code', costing.fabricCodeSnapshot || '—');
  drawSpec(col3X, cursorY + 13.5, 'Length', `${costing.calculationLength} m`);

  drawSpec(col1X, cursorY + 20.5, 'Ends', String(costing.ends));
  drawSpec(col2X, cursorY + 20.5, 'Panno', String(costing.panno));
  drawSpec(col3X, cursorY + 20.5, 'Pick', String(costing.pick));

  cursorY += 32;

  // ── Warp & Weft Breakdown Table ─────────────────────────────────────────────
  autoTable(doc, {
    startY: cursorY,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
      halign: 'left',
      cellPadding: 3.5,
    },
    bodyStyles: {
      textColor: [24, 20, 18],
      fontSize: 9.5,
      cellPadding: 3.5,
    },
    footStyles: {
      fillColor: [247, 245, 240],
      textColor: [24, 20, 18],
      fontStyle: 'bold',
      fontSize: 9.5,
      cellPadding: 3.5,
    },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 22 },
      2: { halign: 'right', cellWidth: 16 },
      4: { halign: 'right', cellWidth: 22 },
      5: { halign: 'right', cellWidth: 25 },
      6: { halign: 'right', cellWidth: 24 },
      7: { halign: 'right', fontStyle: 'bold', cellWidth: 27 },
    },
    head: [
      [
        'Component',
        'Yarn Name',
        'Denier',
        'Parameters',
        'Shortage / Wastage',
        'Weight (KG)',
        'Rate / KG',
        'Yarn Cost',
      ],
    ],
    body: [
      [
        'Warp',
        costing.warpYarnNameSnapshot,
        String(costing.warpDenier),
        `Ends: ${costing.ends}`,
        `${costing.warpShortagePercent}%`,
        `${costing.warpKg.toFixed(4)}`,
        formatRs(costing.warpRate),
        formatRs(costing.warpCost),
      ],
      [
        'Weft',
        costing.weftYarnNameSnapshot,
        String(costing.weftDenier),
        `Panno: ${costing.panno} | Pick: ${costing.pick}`,
        `${costing.weftWastagePercent}%`,
        `${costing.weftKg.toFixed(4)}`,
        formatRs(costing.weftRate),
        formatRs(costing.weftCost),
      ],
    ],
    foot: [
      [
        'TOTAL',
        '—',
        '—',
        `Length: ${costing.calculationLength} m`,
        '—',
        `${costing.totalYarnKg.toFixed(4)} kg`,
        '—',
        formatRs(costing.totalYarnCost),
      ],
    ],
  });

  const afterTableY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 42) + 8;

  // ── Costing Results Summary Box ─────────────────────────────────────────────
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(176, 141, 98);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, afterTableY, contentWidth, 34, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(73, 55, 43);
  doc.text('Costing Summary', margin + 4, afterTableY + 7);

  const boxWidth = (contentWidth - 16) / 3;
  const boxY = afterTableY + 11;

  // Box 1: Total Yarn Consumption
  doc.setFillColor(247, 245, 240);
  doc.roundedRect(margin + 4, boxY, boxWidth, 18, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(146, 113, 79);
  doc.text('TOTAL YARN CONSUMPTION', margin + 7, boxY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(48, 37, 31);
  doc.text(`${costing.totalYarnKg.toFixed(4)} kg`, margin + 7, boxY + 13.5);

  // Box 2: Total Yarn Cost
  doc.setFillColor(247, 245, 240);
  doc.roundedRect(margin + 8 + boxWidth, boxY, boxWidth, 18, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(146, 113, 79);
  doc.text(`TOTAL COST (${costing.calculationLength} M)`, margin + 11 + boxWidth, boxY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(48, 37, 31);
  doc.text(formatRs(costing.totalYarnCost), margin + 11 + boxWidth, boxY + 13.5);

  // Box 3: Cost per Meter (Highlighted Espresso Brown)
  doc.setFillColor(73, 55, 43);
  doc.roundedRect(margin + 12 + boxWidth * 2, boxY, boxWidth, 18, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(247, 245, 240);
  doc.text('ESTIMATED COST / METER', margin + 15 + boxWidth * 2, boxY + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(formatRs(costing.costPerMeter), margin + 15 + boxWidth * 2, boxY + 13.5);

  let bottomY = afterTableY + 42;

  // ── Optional Notes ──────────────────────────────────────────────────────────
  if (costing.notes && costing.notes.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(73, 55, 43);
    doc.text('Notes / Remarks:', margin, bottomY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(48, 37, 31);
    const wrapped = doc.splitTextToSize(costing.notes.trim(), contentWidth);
    doc.text(wrapped, margin, bottomY + 5);
    bottomY += 6 + wrapped.length * 4.5;
  }

  // ── Metadata ────────────────────────────────────────────────────────────────
  doc.setDrawColor(225, 217, 206);
  doc.setLineWidth(0.25);
  doc.line(margin, bottomY + 2, pageWidth - margin, bottomY + 2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 105, 92);
  doc.text(
    `Prepared by: ${costing.createdByName || '—'}   |   Saved on: ${dateLabel}`,
    margin,
    bottomY + 8,
  );

  // ── Page Footer ─────────────────────────────────────────────────────────────
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(9);
  doc.setTextColor(48, 37, 31);
  doc.text('VASTRON Textile ERP · Software by DevoTech Solutions', margin, pageHeight - 10);
  doc.text(`Generated ${formatDateDDMMYY(new Date())}`, pageWidth - margin, pageHeight - 10, {
    align: 'right',
  });

  const safeQuality = (costing.fabricNameSnapshot || 'Fabric')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const safeDate = dateLabel.replace(/\//g, '-');
  doc.save(`VASTRON_Fabric_Costing_${safeQuality}_${safeDate}.pdf`);
}
