import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import type { DailyFabricDefectReport } from '../types/fabric-defect.types';
import { applyWatermarkToPdf, VASTRON_WATERMARK_DATA_URL } from '@/utils/pdfWatermark';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export interface ExportDefectPdfOptions {
  report: DailyFabricDefectReport;
  factoryName: string;
  language?: 'en' | 'gu' | 'hi';
}

const PDF_LABELS = {
  en: {
    title: 'VASTRON – FABRIC DEFECT INSPECTION REPORT',
    subtitle: 'MENDING / FOLDING',
    reportDate: 'Report Date',
    inspectorName: 'Inspector Name',
    totalPipes: 'Total Pipes',
    totalMeter: 'Total Pipe Meter',
    sr: '#',
    machineNo: 'Machine No.',
    pipeMeter: 'Pipe Meter (m)',
    akali: 'Akali (Nos.)',
    dhakli: 'Dhakli (Nos.)',
    cheera: 'Cheera (m)',
    bandpick: 'Bandpick (Nos.)',
    satpick: 'Satpick (Nos.)',
    niloCut: 'Nilo Cut (m)',
    remarks: 'Remarks',
    totalsRow: 'DAILY TOTAL',
    inspectorSign: 'Inspector Signature',
    supervisorSign: 'Supervisor Signature',
    generatedOn: 'Generated on',
    pageOf: (p: number, t: number) => `Page ${p} of ${t}`,
  },
  gu: {
    title: 'VASTRON – કાપડ ખામી તપાસ અહેવાલ',
    subtitle: 'મેન્ડિંગ / ફોલ્ડિંગ (MENDING / FOLDING)',
    reportDate: 'અહેવાલ તારીખ',
    inspectorName: 'તપાસનારનું નામ',
    totalPipes: 'કુલ પાઈપ',
    totalMeter: 'કુલ પાઈપ મીટર',
    sr: 'ક્રમ',
    machineNo: 'મશીન નં.',
    pipeMeter: 'પાઈપ મીટર (m)',
    akali: 'અકલી (નંગ)',
    dhakli: 'ઢકલી (નંગ)',
    cheera: 'ચીરા (મી.)',
    bandpick: 'બંધપીક (નંગ)',
    satpick: 'સાતપીક (નંગ)',
    niloCut: 'નીલો કટ (મી.)',
    remarks: 'નોંધ',
    totalsRow: 'દૈનિક કુલ',
    inspectorSign: 'તપાસનારની સહી',
    supervisorSign: 'સુપરવાઈઝરની સહી',
    generatedOn: 'તૈયાર કર્યા તારીખ',
    pageOf: (p: number, t: number) => `પાનું ${p} / ${t}`,
  },
  hi: {
    title: 'VASTRON – कपड़ा दोष निरीक्षण रिपोर्ट',
    subtitle: 'मेंडिंग / फोल्डिंग (MENDING / FOLDING)',
    reportDate: 'रिपोर्ट दिनांक',
    inspectorName: 'निरीक्षक का नाम',
    totalPipes: 'कुल पाइप',
    totalMeter: 'कुल पाइप मीटर',
    sr: 'क्र.',
    machineNo: 'मशीन नं.',
    pipeMeter: 'पाइप मीटर (m)',
    akali: 'अकली (नग)',
    dhakli: 'ढकली (नग)',
    cheera: 'चीरा (मी.)',
    bandpick: 'बंदपीक (नग)',
    satpick: 'सातपीक (नग)',
    niloCut: 'नीलो कट (मी.)',
    remarks: 'टिप्पणी',
    totalsRow: 'दैनिक कुल',
    inspectorSign: 'निरीक्षक के हस्ताक्षर',
    supervisorSign: 'सुपरवाइजर के हस्ताक्षर',
    generatedOn: 'तैयार दिनांक',
    pageOf: (p: number, t: number) => `पृष्ठ ${p} / ${t}`,
  },
};

export async function exportFabricDefectPdf({
  report,
  factoryName,
  language = 'en',
}: ExportDefectPdfOptions): Promise<void> {
  if (language === 'gu' || language === 'hi') {
    await exportUnicodePdf({ report, factoryName, language });
    return;
  }

  const L = PDF_LABELS.en;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const formattedDate = formatDateDDMMYY(report.reportDate);

  // Header Banner
  doc.setFillColor(73, 55, 43); // Espresso Brown #49372B
  doc.rect(14, 10, pageWidth - 28, 18, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(L.title, 18, 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(245, 235, 225);
  doc.text(`${L.subtitle}  |  ${factoryName}`, 18, 24.5);

  // Metadata Box
  doc.setDrawColor(216, 206, 195);
  doc.setFillColor(247, 245, 240);
  doc.rect(14, 31, pageWidth - 28, 12, 'FD');

  doc.setTextColor(24, 20, 18);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`${L.reportDate}:`, 18, 38.5);
  doc.setFont('helvetica', 'normal');
  doc.text(formattedDate, 42, 38.5);

  if (report.inspectorName) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${L.inspectorName}:`, 82, 38.5);
    doc.setFont('helvetica', 'normal');
    doc.text(report.inspectorName, 112, 38.5);
  }

  doc.setFont('helvetica', 'bold');
  doc.text(`${L.totalPipes}:`, 185, 38.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${report.totals.totalPipes}`, 208, 38.5);

  doc.setFont('helvetica', 'bold');
  doc.text(`${L.totalMeter}:`, 228, 38.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${report.totals.totalPipeMeter.toFixed(2)} m`, 260, 38.5);

  const head = [
    [
      L.sr,
      L.machineNo,
      L.pipeMeter,
      L.akali,
      L.dhakli,
      L.cheera,
      L.bandpick,
      L.satpick,
      L.niloCut,
      L.remarks,
    ],
  ];

  const body = report.entries.map((e, idx) => [
    String(idx + 1),
    e.machineNumber,
    e.pipeMeter.toFixed(2),
    String(e.akali),
    String(e.dhakli),
    e.cheera.toFixed(2),
    String(e.bandpick),
    String(e.satpick),
    e.niloCut.toFixed(2),
    e.remarks || '—',
  ]);

  const foot = [
    [
      '',
      `${L.totalsRow} (${report.totals.totalPipes})`,
      `${report.totals.totalPipeMeter.toFixed(2)} m`,
      `${report.totals.totalAkali}`,
      `${report.totals.totalDhakli}`,
      `${report.totals.totalCheera.toFixed(2)} m`,
      `${report.totals.totalBandpick}`,
      `${report.totals.totalSatpick}`,
      `${report.totals.totalNiloCut.toFixed(2)} m`,
      '',
    ],
  ];

  autoTable(doc, {
    startY: 46,
    head,
    body,
    foot,
    showHead: 'everyPage',
    showFoot: 'lastPage',
    theme: 'grid',
    styles: {
      fontSize: 9.5,
      cellPadding: 3,
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
      textColor: [24, 20, 18],
    },
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
      halign: 'center',
    },
    footStyles: {
      fillColor: [242, 239, 235],
      textColor: [24, 20, 18],
      fontStyle: 'bold',
      fontSize: 9.5,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 11 },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 26 },
      2: { halign: 'right', cellWidth: 26 },
      3: { halign: 'right', cellWidth: 22 },
      4: { halign: 'right', cellWidth: 22 },
      5: { halign: 'right', cellWidth: 24 },
      6: { halign: 'right', cellWidth: 26 },
      7: { halign: 'right', cellWidth: 24 },
      8: { halign: 'right', cellWidth: 24 },
      9: { halign: 'left' },
    },
    margin: { left: 14, right: 14, bottom: 26 },
  });

  const finalY = (doc as any).lastAutoTable?.finalY ?? 150;
  const pageHeight = doc.internal.pageSize.getHeight();
  let signY = finalY + 14;
  if (signY > pageHeight - 25) {
    doc.addPage();
    applyWatermarkToPdf(doc);
    signY = 30;
  }

  // Signature lines
  doc.setDrawColor(146, 113, 79);
  doc.setLineWidth(0.35);
  doc.line(20, signY, 85, signY);
  doc.line(pageWidth - 85, signY, pageWidth - 20, signY);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(73, 55, 43);
  doc.text(L.inspectorSign, 52.5, signY + 5, { align: 'center' });
  doc.text(L.supervisorSign, pageWidth - 52.5, signY + 5, { align: 'center' });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(146, 113, 79);
    doc.text(
      `VASTRON | ${factoryName} | ${L.generatedOn} ${formatDateDDMMYY(new Date().toISOString())}`,
      14,
      pageHeight - 6,
    );
    doc.text(L.pageOf(i, totalPages), pageWidth - 14, pageHeight - 6, { align: 'right' });
  }

  doc.save(`VASTRON_Fabric_Defect_${report.reportDate}.pdf`);
}

async function exportUnicodePdf({
  report,
  factoryName,
  language,
}: {
  report: DailyFabricDefectReport;
  factoryName: string;
  language: 'gu' | 'hi';
}): Promise<void> {
  const L = PDF_LABELS[language];
  const formattedDate = formatDateDDMMYY(report.reportDate);
  const ROWS_PER_PAGE = 14;
  const entries = report.entries;
  const totalPages = Math.max(1, Math.ceil(entries.length / ROWS_PER_PAGE));

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  for (let p = 0; p < totalPages; p++) {
    if (p > 0) doc.addPage();
    const slice = entries.slice(p * ROWS_PER_PAGE, (p + 1) * ROWS_PER_PAGE);
    const isLast = p === totalPages - 1;

    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '1122px';
    container.style.minHeight = '793px';
    container.style.background = '#ffffff';
    container.style.color = '#181412';
    container.style.fontFamily = "Arial, 'Noto Sans Gujarati', 'Noto Sans Devanagari', sans-serif";
    container.style.padding = '28px 32px';
    container.style.boxSizing = 'border-box';
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.justifyContent = 'space-between';
    container.style.backgroundImage = `url("${VASTRON_WATERMARK_DATA_URL}")`;
    container.style.backgroundRepeat = 'no-repeat';
    container.style.backgroundPosition = 'center';
    container.style.backgroundSize = '380px';

    const rowsHtml = slice
      .map(
        (e, i) => `
      <tr>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;text-align:center;">${p * ROWS_PER_PAGE + i + 1}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;font-weight:700;">${escapeHtml(e.machineNumber)}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;text-align:right;font-family:monospace;">${e.pipeMeter.toFixed(2)}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;text-align:right;font-family:monospace;">${e.akali}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;text-align:right;font-family:monospace;">${e.dhakli}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;text-align:right;font-family:monospace;">${e.cheera.toFixed(2)}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;text-align:right;font-family:monospace;">${e.bandpick}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;text-align:right;font-family:monospace;">${e.satpick}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;text-align:right;font-family:monospace;">${e.niloCut.toFixed(2)}</td>
        <td style="border:1px solid #C8BCB0;padding:8px 9px;">${escapeHtml(e.remarks || '—')}</td>
      </tr>`,
      )
      .join('');

    const totalsHtml = isLast
      ? `<tfoot>
          <tr style="background:#F2EFEB;font-weight:700;color:#30251F;">
            <td style="border:1px solid #D8CEC3;padding:7px 8px;"></td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;">${L.totalsRow} (${report.totals.totalPipes})</td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;text-align:right;font-family:monospace;">${report.totals.totalPipeMeter.toFixed(2)} m</td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;text-align:right;font-family:monospace;">${report.totals.totalAkali}</td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;text-align:right;font-family:monospace;">${report.totals.totalDhakli}</td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;text-align:right;font-family:monospace;">${report.totals.totalCheera.toFixed(2)} m</td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;text-align:right;font-family:monospace;">${report.totals.totalBandpick}</td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;text-align:right;font-family:monospace;">${report.totals.totalSatpick}</td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;text-align:right;font-family:monospace;">${report.totals.totalNiloCut.toFixed(2)} m</td>
            <td style="border:1px solid #D8CEC3;padding:7px 8px;"></td>
          </tr>
        </tfoot>`
      : '';

    const signHtml = isLast
      ? `<div style="display:flex;justify-content:space-between;margin-top:34px;padding:0 36px;">
          <div style="text-align:center;width:220px;">
            <div style="border-top:1.5px solid #92714F;padding-top:6px;font-size:12px;font-weight:700;color:#49372B;">${L.inspectorSign}</div>
          </div>
          <div style="text-align:center;width:220px;">
            <div style="border-top:1.5px solid #92714F;padding-top:6px;font-size:12px;font-weight:700;color:#49372B;">${L.supervisorSign}</div>
          </div>
        </div>`
      : '';

    container.innerHTML = `
      <div>
        <div style="background:#49372B;color:#ffffff;padding:12px 18px;border-radius:6px;margin-bottom:10px;">
          <div style="font-size:21px;font-weight:700;">${L.title}</div>
          <div style="font-size:13.5px;color:#F5EBE1;margin-top:3px;">${L.subtitle}  |  ${escapeHtml(factoryName)}</div>
        </div>
        <div style="background:#F7F5F0;border:1px solid #C8BCB0;padding:10px 14px;border-radius:4px;margin-bottom:12px;display:flex;gap:28px;font-size:13.5px;color:#181412;">
          <div><strong>${L.reportDate}:</strong> ${formattedDate}</div>
          ${report.inspectorName ? `<div><strong>${L.inspectorName}:</strong> ${escapeHtml(report.inspectorName)}</div>` : ''}
          <div><strong>${L.totalPipes}:</strong> ${report.totals.totalPipes}</div>
          <div><strong>${L.totalMeter}:</strong> ${report.totals.totalPipeMeter.toFixed(2)} m</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13.5px;color:#181412;">
          <thead>
            <tr style="background:#49372B;color:#ffffff;">
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:center;width:36px;">${L.sr}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:left;">${L.machineNo}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:right;">${L.pipeMeter}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:right;">${L.akali}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:right;">${L.dhakli}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:right;">${L.cheera}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:right;">${L.bandpick}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:right;">${L.satpick}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:right;">${L.niloCut}</th>
              <th style="border:1px solid #49372B;padding:9px 9px;text-align:left;">${L.remarks}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          ${totalsHtml}
        </table>
        ${signHtml}
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#30251F;border-top:1px solid #C8BCB0;padding-top:7px;font-weight:500;">
        <span>VASTRON | ${escapeHtml(factoryName)} | ${L.generatedOn} ${formatDateDDMMYY(new Date().toISOString())}</span>
        <span>${L.pageOf(p + 1, totalPages)}</span>
      </div>
    `;

    document.body.appendChild(container);
    try {
      const canvas = await html2canvas(container, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdfW = doc.internal.pageSize.getWidth();
      const pdfH = doc.internal.pageSize.getHeight();
      doc.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH);
    } finally {
      document.body.removeChild(container);
    }
  }

  doc.save(`VASTRON_Fabric_Defect_${report.reportDate}.pdf`);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
