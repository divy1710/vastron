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
    inspectorName: 'Inspector',
    totalPipes: 'Total Pipes',
    totalMeter: 'Total Pipe Meter',
    sr: 'Sr.',
    machineNo: 'Machine No.',
    pipeMeter: 'Pipe Meter (m)',
    akali: 'Akali (Nos.)',
    dhakli: 'Dhakli (Nos.)',
    cheera: 'Cheera (m)',
    bandpick: 'Bandpick (Nos.)',
    satpick: 'Satpick (Nos.)',
    niloCut: 'Nilo Cut (m)',
    remarks: 'Remarks',
    totalsRow: 'Daily Total',
    inspectorSign: 'Inspector Signature',
    supervisorSign: 'Supervisor Signature',
    generatedOn: 'Generated on',
    pageOf: (p: number, t: number) => `Page ${p} / ${t}`,
  },
  gu: {
    title: 'VASTRON – કાપડ ખામી તપાસ અહેવાલ',
    subtitle: 'મેન્ડિંગ / ફોલ્ડિંગ (MENDING / FOLDING)',
    reportDate: 'રિપોર્ટ તારીખ',
    inspectorName: 'તપાસનાર',
    totalPipes: 'કુલ પાઈપ',
    totalMeter: 'કુલ પાઈપ મીટર',
    sr: 'ક્રમ.',
    machineNo: 'મશીન નં.',
    pipeMeter: 'પાઈપ મીટર (m)',
    akali: 'અકલી (નંગ)',
    dhakli: 'ઢકલી (નંગ)',
    cheera: 'ચીરા (મી.)',
    bandpick: 'બંધપીક (નંગ)',
    satpick: 'સાતપીક (નંગ)',
    niloCut: 'નીલો કટ (મી.)',
    remarks: 'ટિપ્પણી',
    totalsRow: 'દૈનિક કુલ',
    inspectorSign: 'તપાસનારની સહી',
    supervisorSign: 'સુપરવાઈઝરની સહી',
    generatedOn: 'તૈયાર તારીખ',
    pageOf: (p: number, t: number) => `પૃષ્ઠ ${p} / ${t}`,
  },
  hi: {
    title: 'VASTRON – कपड़ा दोष निरीक्षण रिपोर्ट',
    subtitle: 'मेंडिंग / फोल्डिंग (MENDING / FOLDING)',
    reportDate: 'रिपोर्ट दिनांक',
    inspectorName: 'निरीक्षक',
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

function drawPortraitHeaderAndFooter(
  doc: jsPDF,
  opts: {
    title: string;
    subtitle: string;
    factoryName: string;
    reportDateText: string;
    inspectorName?: string;
    totalPipes: number;
    totalMeter: number;
    labels: (typeof PDF_LABELS)['en'];
    pageNum: number;
    totalPages: number;
  },
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;
  const L = opts.labels;

  // Rounded Espresso Brown Header Banner
  doc.setFillColor(73, 55, 43); // #49372B
  doc.roundedRect(margin, 8, contentWidth, 21, 3.5, 3.5, 'F');

  // Decorative warm gold accent curve on top-right of banner
  doc.setFillColor(176, 141, 98); // #B08D62
  doc.triangle(pageWidth - margin - 34, 8, pageWidth - margin, 8, pageWidth - margin, 22, 'F');
  doc.setFillColor(146, 113, 79); // #92714F
  doc.triangle(pageWidth - margin - 20, 8, pageWidth - margin, 8, pageWidth - margin, 29, 'F');
  // Re-clip rounded right edge feel with text on left
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.text(opts.title, margin + 5, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(245, 235, 225);
  doc.text(`${opts.subtitle}  |  ${opts.factoryName.toUpperCase()}`, margin + 5, 23.5);

  // Warm Cream Summary Strip
  const metaY = 32;
  const metaH = 14;
  doc.setDrawColor(224, 213, 200);
  doc.setFillColor(250, 245, 238);
  doc.roundedRect(margin, metaY, contentWidth, metaH, 2.5, 2.5, 'FD');

  // Vertical dividers inside summary strip
  const col1X = margin + 4;
  const col2X = margin + contentWidth * 0.36;
  const col3X = margin + contentWidth * 0.68;
  doc.setDrawColor(216, 206, 195);
  doc.setLineWidth(0.3);
  doc.line(col2X - 4, metaY + 2.5, col2X - 4, metaY + metaH - 2.5);
  doc.line(col3X - 4, metaY + 2.5, col3X - 4, metaY + metaH - 2.5);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(110, 90, 75);
  doc.text(`${L.reportDate}:`, col1X, metaY + 5.2);
  doc.setFontSize(10);
  doc.setTextColor(48, 37, 31);
  doc.text(opts.reportDateText, col1X, metaY + 10.5);
  if (opts.inspectorName) {
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(110, 90, 75);
    doc.text(`${L.inspectorName}: ${opts.inspectorName}`, col1X + 26, metaY + 10.5);
  }

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(110, 90, 75);
  doc.text(`${L.totalPipes}:`, col2X, metaY + 5.2);
  doc.setFontSize(10.5);
  doc.setTextColor(48, 37, 31);
  doc.text(`${opts.totalPipes}`, col2X, metaY + 10.5);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(110, 90, 75);
  doc.text(`${L.totalMeter}:`, col3X, metaY + 5.2);
  doc.setFontSize(10.5);
  doc.setTextColor(48, 37, 31);
  doc.text(`${opts.totalMeter.toFixed(2)} m`, col3X, metaY + 10.5);

  // Bottom Metadata + Wave Footer
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(48, 37, 31);
  doc.text(
    `VASTRON | ${opts.factoryName.toUpperCase()}  |  ${L.generatedOn} : ${formatDateDDMMYY(new Date().toISOString())}`,
    margin,
    pageHeight - 13.5,
  );
  doc.text(L.pageOf(opts.pageNum, opts.totalPages), pageWidth - margin, pageHeight - 13.5, {
    align: 'right',
  });

  // Curved Bottom Gold + Espresso Brown Wave
  doc.setFillColor(176, 141, 98); // #B08D62
  doc.rect(0, pageHeight - 10, pageWidth, 10, 'F');
  doc.setFillColor(73, 55, 43); // #49372B
  doc.triangle(0, pageHeight - 9, pageWidth * 0.65, pageHeight, 0, pageHeight, 'F');
  doc.rect(0, pageHeight - 6, pageWidth, 6, 'F');
}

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
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 10;
  const formattedDate = formatDateDDMMYY(report.reportDate);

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
    startY: 49,
    head,
    body,
    foot,
    showHead: 'everyPage',
    showFoot: 'lastPage',
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: { top: 2.6, right: 1.5, bottom: 2.6, left: 1.5 },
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
      fontSize: 8,
      halign: 'center',
      cellPadding: { top: 3, right: 1.5, bottom: 3, left: 1.5 },
    },
    footStyles: {
      fillColor: [245, 239, 232],
      textColor: [48, 37, 31],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 9 },
      1: { cellWidth: 20, fontStyle: 'bold' },
      2: { cellWidth: 21 },
      3: { cellWidth: 18 },
      4: { cellWidth: 18 },
      5: { cellWidth: 18 },
      6: { cellWidth: 20 },
      7: { cellWidth: 19 },
      8: { cellWidth: 19 },
      9: { cellWidth: 28, halign: 'center' },
    },
    didParseCell: (data) => {
      const colIdx = data.column.index;
      if (colIdx >= 3 && colIdx <= 8) {
        const numVal = parseFloat(String(data.cell.raw ?? '0'));
        if (!Number.isNaN(numVal) && numVal > 0) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [185, 28, 28]; // High-contrast deep red #B91C1C
          if (data.section === 'body') {
            data.cell.styles.fillColor = [254, 242, 242]; // Soft rose tint #FEF2F2
            data.cell.styles.fontSize = 9.5;
          }
        } else if (data.section === 'body') {
          data.cell.styles.textColor = [110, 90, 75];
        }
      }
    },
    margin: { top: 49, left: margin, right: margin, bottom: 34 },
  });

  const finalY = (doc as any).lastAutoTable?.finalY ?? 150;
  let signY = finalY + 12;
  if (signY > pageHeight - 32) {
    doc.addPage();
    applyWatermarkToPdf(doc);
    signY = 58;
  }

  // Pill-shaped Signature Badges matching reference
  const pillW = 62;
  const pillH = 8.5;
  doc.setFillColor(239, 228, 214); // #EFE4D6
  doc.roundedRect(margin + 12, signY, pillW, pillH, 4, 4, 'F');
  doc.roundedRect(pageWidth - margin - 12 - pillW, signY, pillW, pillH, 4, 4, 'F');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(73, 55, 43);
  doc.text(L.inspectorSign, margin + 12 + pillW / 2, signY + 5.6, { align: 'center' });
  doc.text(L.supervisorSign, pageWidth - margin - 12 - pillW / 2, signY + 5.6, { align: 'center' });

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawPortraitHeaderAndFooter(doc, {
      title: L.title,
      subtitle: L.subtitle,
      factoryName,
      reportDateText: formattedDate,
      inspectorName: report.inspectorName || undefined,
      totalPipes: report.totals.totalPipes,
      totalMeter: report.totals.totalPipeMeter,
      labels: L,
      pageNum: i,
      totalPages,
    });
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
  const ROWS_PER_PAGE = 20;
  const entries = report.entries;
  const totalPages = Math.max(1, Math.ceil(entries.length / ROWS_PER_PAGE));

  const doc = new jsPDF({
    orientation: 'portrait',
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
    container.style.width = '794px';
    container.style.minHeight = '1123px';
    container.style.background = '#ffffff';
    container.style.color = '#181412';
    container.style.fontFamily = "Arial, 'Noto Sans Gujarati', 'Noto Sans Devanagari', sans-serif";
    container.style.padding = '22px 26px 0 26px';
    container.style.boxSizing = 'border-box';
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.justifyContent = 'space-between';
    container.style.backgroundImage = `url("${VASTRON_WATERMARK_DATA_URL}")`;
    container.style.backgroundRepeat = 'no-repeat';
    container.style.backgroundPosition = 'center';
    container.style.backgroundSize = '340px';

    const defectCellStyle = (val: number) =>
      val > 0
        ? 'border:1px solid #E0D6CA;padding:7px 6px;text-align:center;font-weight:700;color:#B91C1C;background:#FEF2F2;font-size:13.5px;'
        : 'border:1px solid #E0D6CA;padding:7px 6px;text-align:center;color:#6E5A4B;';

    const defectTotalStyle = (val: number) =>
      val > 0
        ? 'border:1px solid #D8CEC3;padding:9px 6px;text-align:center;font-weight:700;color:#B91C1C;'
        : 'border:1px solid #D8CEC3;padding:9px 6px;text-align:center;';

    const rowsHtml = slice
      .map(
        (e, i) => `
      <tr style="background:${i % 2 === 1 ? '#FDFBF8' : '#FFFFFF'};">
        <td style="border:1px solid #E0D6CA;padding:7px 6px;text-align:center;">${p * ROWS_PER_PAGE + i + 1}</td>
        <td style="border:1px solid #E0D6CA;padding:7px 6px;text-align:center;font-weight:700;">${escapeHtml(e.machineNumber)}</td>
        <td style="border:1px solid #E0D6CA;padding:7px 6px;text-align:center;font-weight:600;">${e.pipeMeter.toFixed(2)}</td>
        <td style="${defectCellStyle(e.akali)}">${e.akali}</td>
        <td style="${defectCellStyle(e.dhakli)}">${e.dhakli}</td>
        <td style="${defectCellStyle(e.cheera)}">${e.cheera.toFixed(2)}</td>
        <td style="${defectCellStyle(e.bandpick)}">${e.bandpick}</td>
        <td style="${defectCellStyle(e.satpick)}">${e.satpick}</td>
        <td style="${defectCellStyle(e.niloCut)}">${e.niloCut.toFixed(2)}</td>
        <td style="border:1px solid #E0D6CA;padding:7px 6px;text-align:center;">${escapeHtml(e.remarks || '—')}</td>
      </tr>`,
      )
      .join('');

    const totalsHtml = isLast
      ? `<tfoot>
          <tr style="background:#F5EFE8;font-weight:700;color:#30251F;">
            <td colspan="2" style="border:1px solid #D8CEC3;padding:9px 8px;text-align:center;">${L.totalsRow} (${report.totals.totalPipes})</td>
            <td style="border:1px solid #D8CEC3;padding:9px 6px;text-align:center;">${report.totals.totalPipeMeter.toFixed(2)} m</td>
            <td style="${defectTotalStyle(report.totals.totalAkali)}">${report.totals.totalAkali}</td>
            <td style="${defectTotalStyle(report.totals.totalDhakli)}">${report.totals.totalDhakli}</td>
            <td style="${defectTotalStyle(report.totals.totalCheera)}">${report.totals.totalCheera.toFixed(2)} m</td>
            <td style="${defectTotalStyle(report.totals.totalBandpick)}">${report.totals.totalBandpick}</td>
            <td style="${defectTotalStyle(report.totals.totalSatpick)}">${report.totals.totalSatpick}</td>
            <td style="${defectTotalStyle(report.totals.totalNiloCut)}">${report.totals.totalNiloCut.toFixed(2)} m</td>
            <td style="border:1px solid #D8CEC3;padding:9px 6px;"></td>
          </tr>
        </tfoot>`
      : '';

    const signHtml = isLast
      ? `<div style="display:flex;justify-content:space-between;padding:0 48px;margin-top:26px;">
          <div style="background:#EFE4D6;color:#49372B;padding:7px 26px;border-radius:999px;font-size:13px;font-weight:700;">
            ${L.inspectorSign}${report.inspectorName ? ` (${escapeHtml(report.inspectorName)})` : ''}
          </div>
          <div style="background:#EFE4D6;color:#49372B;padding:7px 26px;border-radius:999px;font-size:13px;font-weight:700;">
            ${L.supervisorSign}
          </div>
        </div>`
      : '';

    container.innerHTML = `
      <div>
        <div style="position:relative;overflow:hidden;background:#49372B;color:#ffffff;padding:16px 22px;border-radius:14px;margin-bottom:14px;">
          <div style="position:absolute;right:-30px;top:-20px;width:190px;height:120px;background:linear-gradient(135deg,#B08D62 0%,#785A40 100%);border-radius:60% 0 0 60%;opacity:0.85;"></div>
          <div style="position:relative;z-index:1;">
            <div style="font-size:21px;font-weight:700;letter-spacing:0.2px;">${L.title}</div>
            <div style="font-size:12.5px;color:#F5EBE1;margin-top:4px;">${L.subtitle} | ${escapeHtml(factoryName.toUpperCase())}</div>
          </div>
        </div>

        <div style="background:#FAF5EE;border:1.5px solid #E0D5C8;border-radius:12px;padding:12px 18px;margin-bottom:14px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;align-items:center;">
          <div style="border-right:1px solid #DDD0C2;padding-right:10px;">
            <div style="font-size:12px;font-weight:700;color:#6E5A4B;">${L.reportDate}:</div>
            <div style="font-size:15px;font-weight:700;color:#30251F;margin-top:2px;">${formattedDate}</div>
          </div>
          <div style="border-right:1px solid #DDD0C2;padding-right:10px;">
            <div style="font-size:12px;font-weight:700;color:#6E5A4B;">${L.totalPipes}:</div>
            <div style="font-size:15px;font-weight:700;color:#30251F;margin-top:2px;">${report.totals.totalPipes}</div>
          </div>
          <div>
            <div style="font-size:12px;font-weight:700;color:#6E5A4B;">${L.totalMeter}:</div>
            <div style="font-size:15px;font-weight:700;color:#30251F;margin-top:2px;">${report.totals.totalPipeMeter.toFixed(2)} m</div>
          </div>
        </div>

        <div style="border:1.5px solid #D8CEC3;border-radius:12px;overflow:hidden;">
          <table style="width:100%;border-collapse:collapse;font-size:12.5px;color:#181412;">
            <thead>
              <tr style="background:#49372B;color:#ffffff;">
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;width:36px;">${L.sr}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;width:72px;">${L.machineNo}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;">${L.pipeMeter}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;">${L.akali}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;">${L.dhakli}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;">${L.cheera}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;">${L.bandpick}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;">${L.satpick}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;">${L.niloCut}</th>
                <th style="border:1px solid #5E483A;padding:10px 6px;text-align:center;">${L.remarks}</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
            ${totalsHtml}
          </table>
        </div>
        ${signHtml}
      </div>

      <div style="margin:0 -26px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;padding:0 26px 8px 26px;font-size:12px;color:#30251F;font-weight:600;">
          <div>
            <div>VASTRON | ${escapeHtml(factoryName.toUpperCase())}</div>
            <div style="font-size:11px;color:#6E5A4B;margin-top:2px;">${L.generatedOn} : ${formatDateDDMMYY(new Date().toISOString())}</div>
          </div>
          <div>${L.pageOf(p + 1, totalPages)}</div>
        </div>
        <div style="height:34px;background:linear-gradient(172deg,#49372B 58%,#B08D62 59%,#B08D62 72%,#49372B 73%);"></div>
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
