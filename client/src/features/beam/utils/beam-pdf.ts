import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Beam } from '../types/beam.types';
import { BeamStatus, BEAM_STATUS_LABELS } from '../types/beam.types';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export type BeamPdfReportType =
  | 'ALL'
  | 'IN_GODOWN'
  | 'LOADED'
  | 'FINISHED'
  | 'LOW_METERS';

export const BEAM_REPORT_TYPE_LABELS: Record<BeamPdfReportType, string> = {
  ALL: 'All Beams Report',
  IN_GODOWN: 'In Godown Beams Report',
  LOADED: 'On Loom (Loaded) Beams Report',
  FINISHED: 'Completed (Finished) Beams Report',
  LOW_METERS: 'Low Remaining Meters Alert Report',
};

export interface ExportBeamPdfOptions {
  beams: Beam[];
  reportType: BeamPdfReportType;
  factoryName: string;
}

export function exportBeamMasterPdf({
  beams,
  reportType,
  factoryName,
}: ExportBeamPdfOptions): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;
  const reportTitle = BEAM_REPORT_TYPE_LABELS[reportType];
  const generatedDate = formatDateDDMMYY(new Date().toISOString());

  const totalOrig = beams.reduce((s, b) => s + Number(b.originalLengthMeters || 0), 0);
  const totalRem = beams.reduce((s, b) => s + Number(b.remainingLengthMeters || 0), 0);
  const inGodownCount = beams.filter((b) => b.status === BeamStatus.IN_GODOWN).length;
  const onLoomCount = beams.filter((b) => b.status === BeamStatus.LOADED).length;
  const finishedCount = beams.filter((b) => b.status === BeamStatus.FINISHED).length;

  const isFinishedReport = reportType === 'FINISHED';
  const totalShortagePct = totalOrig > 0 ? ((totalRem / totalOrig) * 100).toFixed(2) : '0.00';

  const head = [
    isFinishedReport
      ? [
          '#',
          'M/C No.',
          'Beam No.',
          'Pipe',
          'Fabric Quality',
          'Warp Yarn',
          'Orig. (m)',
          'Rem. (m)',
          'Shortage %',
          'Ends',
          'Status',
        ]
      : [
          '#',
          'M/C No.',
          'Beam No.',
          'Pipe',
          'Fabric Quality',
          'Warp Yarn',
          'Orig. (m)',
          'Rem. (m)',
          'Ends',
          'Status',
        ],
  ];

  const body = beams.map((b, idx) => {
    const orig = Number(b.originalLengthMeters || 0);
    const rem = Number(b.remainingLengthMeters || 0);
    const shortagePct = orig > 0 ? `${((rem / orig) * 100).toFixed(2)}%` : '0.00%';
    const statusLabel =
      b.status === BeamStatus.LOADED
        ? 'On Loom'
        : b.status === BeamStatus.FINISHED
          ? 'Completed'
          : BEAM_STATUS_LABELS[b.status] || b.status;

    const baseRow = [
      String(idx + 1),
      b.loadedMachineNumber || b.lastLoadedMachineNumber || '—',
      b.beamNumber,
      b.pipeNumber || '—',
      b.fabric?.name || '—',
      b.warpYarn?.name ? `${b.warpYarn.name} (${b.warpYarn.denier}D)` : '—',
      orig.toLocaleString('en-IN', { maximumFractionDigits: 2 }),
      rem.toLocaleString('en-IN', { maximumFractionDigits: 2 }),
    ];

    return isFinishedReport
      ? [...baseRow, shortagePct, String(b.ends || '—'), statusLabel]
      : [...baseRow, String(b.ends || '—'), statusLabel];
  });

  const foot = [
    isFinishedReport
      ? [
          '',
          `Total (${beams.length})`,
          '',
          '',
          '',
          '',
          `${totalOrig.toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`,
          `${totalRem.toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`,
          `${totalShortagePct}%`,
          '',
          '',
        ]
      : [
          '',
          `Total (${beams.length})`,
          '',
          '',
          '',
          '',
          `${totalOrig.toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`,
          `${totalRem.toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`,
          '',
          '',
        ],
  ];

  autoTable(doc, {
    startY: 50,
    head,
    body,
    foot,
    showHead: 'everyPage',
    showFoot: 'lastPage',
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: { top: 2.4, right: 1.4, bottom: 2.4, left: 1.4 },
      lineColor: [224, 214, 202],
      lineWidth: 0.25,
      textColor: [24, 20, 18],
      valign: 'middle',
      halign: 'center',
    },
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
      halign: 'center',
      cellPadding: { top: 2.8, right: 1.4, bottom: 2.8, left: 1.4 },
    },
    footStyles: {
      fillColor: [245, 239, 232],
      textColor: [48, 37, 31],
      fontStyle: 'bold',
      fontSize: 8.2,
      halign: 'center',
    },
    columnStyles: isFinishedReport
      ? {
          0: { cellWidth: 7 },
          1: { cellWidth: 15, fontStyle: 'bold' },
          2: { cellWidth: 18, fontStyle: 'bold' },
          3: { cellWidth: 12 },
          4: { cellWidth: 31, halign: 'left' },
          5: { cellWidth: 29, halign: 'left' },
          6: { cellWidth: 16 },
          7: { cellWidth: 16, fontStyle: 'bold' },
          8: { cellWidth: 16, fontStyle: 'bold' },
          9: { cellWidth: 12 },
          10: { cellWidth: 18 },
        }
      : {
          0: { cellWidth: 8 },
          1: { cellWidth: 16, fontStyle: 'bold' },
          2: { cellWidth: 19, fontStyle: 'bold' },
          3: { cellWidth: 13 },
          4: { cellWidth: 34, halign: 'left' },
          5: { cellWidth: 32, halign: 'left' },
          6: { cellWidth: 17 },
          7: { cellWidth: 17, fontStyle: 'bold' },
          8: { cellWidth: 13 },
          9: { cellWidth: 21 },
        },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 7) {
        const beam = beams[data.row.index];
        if (beam?.isLowMeters) {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fillColor = [254, 242, 242];
        }
      }
      const statusColIdx = isFinishedReport ? 10 : 9;
      if (data.section === 'body' && data.column.index === statusColIdx) {
        const beam = beams[data.row.index];
        if (beam?.status === BeamStatus.LOADED) {
          data.cell.styles.textColor = [4, 120, 87];
          data.cell.styles.fontStyle = 'bold';
        } else if (beam?.status === BeamStatus.IN_GODOWN) {
          data.cell.styles.textColor = [3, 105, 161];
          data.cell.styles.fontStyle = 'bold';
        } else if (beam?.status === BeamStatus.SHORTAGE) {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    margin: { top: 50, left: margin, right: margin, bottom: 26 },
  });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Rounded Espresso Brown Header Banner
    doc.setFillColor(73, 55, 43);
    doc.roundedRect(margin, 8, contentWidth, 21, 3.5, 3.5, 'F');

    doc.setFillColor(176, 141, 98);
    doc.triangle(pageWidth - margin - 34, 8, pageWidth - margin, 8, pageWidth - margin, 22, 'F');
    doc.setFillColor(146, 113, 79);
    doc.triangle(pageWidth - margin - 20, 8, pageWidth - margin, 8, pageWidth - margin, 29, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(`VASTRON – ${reportTitle.toUpperCase()}`, margin + 5, 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(245, 235, 225);
    doc.text(`BEAM MASTER INVENTORY  |  ${factoryName.toUpperCase()}`, margin + 5, 23.5);

    // Warm Cream Summary Strip
    const metaY = 32;
    const metaH = 14;
    doc.setDrawColor(224, 213, 200);
    doc.setFillColor(250, 245, 238);
    doc.roundedRect(margin, metaY, contentWidth, metaH, 2.5, 2.5, 'FD');

    const cols = [
      { label: 'Total Beams', value: String(beams.length) },
      { label: 'In Godown', value: String(inGodownCount) },
      { label: 'On Loom', value: String(onLoomCount) },
      { label: 'Completed', value: String(finishedCount) },
      { label: 'Remaining Length', value: `${totalRem.toLocaleString('en-IN', { maximumFractionDigits: 0 })} m` },
    ];
    const colW = contentWidth / cols.length;
    cols.forEach((c, idx) => {
      const cx = margin + idx * colW + 4;
      if (idx > 0) {
        doc.setDrawColor(216, 206, 195);
        doc.setLineWidth(0.3);
        doc.line(margin + idx * colW, metaY + 2.5, margin + idx * colW, metaY + metaH - 2.5);
      }
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(110, 90, 75);
      doc.text(c.label, cx, metaY + 5.2);
      doc.setFontSize(10);
      doc.setTextColor(48, 37, 31);
      doc.text(c.value, cx, metaY + 10.5);
    });

    // Footer + Wave
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(48, 37, 31);
    doc.text(
      `VASTRON | ${factoryName.toUpperCase()} | Software by DevoTech Solutions | Generated: ${generatedDate}`,
      margin,
      pageHeight - 13,
    );
    doc.text(`Page ${i} / ${totalPages}`, pageWidth - margin, pageHeight - 13, {
      align: 'right',
    });

    doc.setFillColor(176, 141, 98);
    doc.rect(0, pageHeight - 9.5, pageWidth, 9.5, 'F');
    doc.setFillColor(73, 55, 43);
    doc.triangle(0, pageHeight - 8.5, pageWidth * 0.65, pageHeight, 0, pageHeight, 'F');
    doc.rect(0, pageHeight - 5.5, pageWidth, 5.5, 'F');
  }

  doc.save(`VASTRON_Beam_Report_${reportType}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
