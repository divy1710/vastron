import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import type {
  TFODelivery,
  TFOPartyBalanceSummary,
  TFOReceipt,
  TFOStockBalances,
} from '../types/tfo.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export function exportSingleDeliveryPDF(
  delivery: TFODelivery | any,
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('portrait');
  applyWatermarkToPdf(doc);

  const partyName =
    delivery.partyId?.name ||
    (typeof delivery.partyId === 'string' ? delivery.partyId : 'TFO Party');
  const partyPhone = delivery.partyId?.phone || '—';
  const partyContact = delivery.partyId?.contactPerson || '—';
  const partyGst = delivery.partyId?.gstNumber || '—';
  const partyAddress = delivery.partyId?.address || '—';

  const deliveryNumber = delivery.deliveryNumber || 'DELIVERY';
  const deliveryDate = delivery.deliveryDate
    ? formatDateDDMMYY(delivery.deliveryDate)
    : '—';
  const challanNumber = delivery.challanNumber || '—';
  const vehicleNumber = delivery.vehicleNumber || '—';
  const status = delivery.status || 'ISSUED';
  const emptyRollsGiven = Number(delivery.emptyRollsGiven || 0);
  const totalWeightKg = Number(delivery.totalWeightKg || 0);
  const receivedWeightKg = Number(delivery.receivedWeightKg || 0);
  const shortagePercentage = Number(
    delivery.shortagePercentage ?? delivery.partyId?.shortagePercentage ?? 0,
  );
  const allowableShortageKg = Number(
    delivery.allowableShortageKg ?? (totalWeightKg * shortagePercentage) / 100,
  );
  const pendingWithoutShortage = Number(
    delivery.pendingWithoutShortageKg ?? Math.max(0, totalWeightKg - receivedWeightKg),
  );
  const pendingWithShortage = Number(
    delivery.pendingWithShortageKg ??
      Math.max(0, totalWeightKg - allowableShortageKg - receivedWeightKg),
  );

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const contentWidth = pageWidth - margin * 2; // 186mm

  // ── 1. Espresso Brown Header Banner (#49372B) with Gold Pill ────────────────
  doc.setFillColor(73, 55, 43); // #49372B
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Subtle curved bronze/tan corner accent top-right
  doc.setFillColor(146, 113, 79);
  doc.ellipse(pageWidth - 4, -2, 24, 9, 'F');
  doc.setFillColor(196, 157, 107);
  doc.ellipse(pageWidth + 2, -4, 16, 7, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON — ${(factoryName || 'TEXTILE MANAGEMENT').toUpperCase()}`, margin, 10, {
    maxWidth: 118,
  });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(245, 235, 225);
  doc.text('Software by DevoTech Solutions', margin, 15);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('TFO JOB WORK — RAW YARN OUTWARD DELIVERY CHALLAN', margin, 22.5);

  // Warm Gold Delivery Number Pill (#C49D6B)
  const pillW = 62;
  const pillH = 11.5;
  const pillX = pageWidth - margin - pillW;
  const pillY = 9;
  doc.setFillColor(196, 157, 107);
  doc.roundedRect(pillX, pillY, pillW, pillH, 2.5, 2.5, 'F');
  doc.setTextColor(24, 20, 18);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(deliveryNumber, pillX + pillW / 2, pillY + 7.4, { align: 'center' });

  // ── 2. Two-Column Info Cards with Espresso Brown Headers ────────────────────
  const startY = 33;
  const cardW = (contentWidth - 6) / 2; // 90mm each
  const headerH = 8;
  const boxH = 44;

  // Left Card: CHALLAN & DISPATCH DETAILS
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(190, 180, 168);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, startY, cardW, boxH, 2, 2, 'FD');

  doc.setFillColor(73, 55, 43);
  doc.roundedRect(margin, startY, cardW, headerH, 2, 2, 'F');
  doc.rect(margin, startY + headerH - 2, cardW, 2, 'F');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('CHALLAN & DISPATCH DETAILS', margin + 4, startY + 5.5);

  const drawLeftRow = (label: string, value: string, yPos: number, boldVal = false) => {
    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(61, 49, 42);
    doc.text(label, margin + 4, yPos);
    doc.setFont('helvetica', boldVal ? 'bold' : 'normal');
    doc.setTextColor(24, 20, 18);
    doc.text(value, margin + 35, yPos, { maxWidth: cardW - 38 });
  };

  drawLeftRow('Delivery No:', deliveryNumber, startY + 14, true);
  drawLeftRow('Delivery Date:', deliveryDate, startY + 20.5, true);
  drawLeftRow('Challan / Ref No:', challanNumber, startY + 27);
  drawLeftRow('Vehicle No:', vehicleNumber, startY + 33.5);

  doc.setFontSize(8.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(61, 49, 42);
  doc.text('Status:', margin + 4, startY + 40);

  // Colored Status Pill Badge
  const statusPillColor: [number, number, number] =
    status === 'CLOSED'
      ? [22, 128, 61]
      : status === 'PARTIALLY_RECEIVED'
      ? [8, 145, 178]
      : [180, 83, 9];
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  const statusW = Math.max(18, doc.getTextWidth(status) + 6);
  doc.setFillColor(...statusPillColor);
  doc.roundedRect(margin + 35, startY + 35.8, statusW, 5.5, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(status, margin + 35 + statusW / 2, startY + 39.8, { align: 'center' });

  // Right Card: TFO JOB WORKER / RECIPIENT
  const rightX = margin + cardW + 6;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(190, 180, 168);
  doc.roundedRect(rightX, startY, cardW, boxH, 2, 2, 'FD');

  doc.setFillColor(73, 55, 43);
  doc.roundedRect(rightX, startY, cardW, headerH, 2, 2, 'F');
  doc.rect(rightX, startY + headerH - 2, cardW, 2, 'F');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('TFO JOB WORKER / RECIPIENT', rightX + 4, startY + 5.5);

  const drawRightRow = (label: string, value: string, yPos: number, boldVal = false) => {
    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(61, 49, 42);
    doc.text(label, rightX + 4, yPos);
    doc.setFont('helvetica', boldVal ? 'bold' : 'normal');
    doc.setTextColor(24, 20, 18);
    doc.text(value, rightX + 32, yPos, { maxWidth: cardW - 35 });
  };

  drawRightRow('Party Name:', partyName.length > 26 ? `${partyName.substring(0, 26)}...` : partyName, startY + 14, true);
  drawRightRow('Contact Person:', partyContact, startY + 20.5, true);
  drawRightRow('Mobile No:', partyPhone, startY + 27);
  drawRightRow('GSTIN:', partyGst, startY + 33.5);
  drawRightRow('Address:', partyAddress.length > 28 ? `${partyAddress.substring(0, 28)}...` : partyAddress, startY + 40);

  // ── 3. Items Table (Espresso Brown Header) ──────────────────────────────────
  const tableHead = [
    [
      'Sr',
      'Raw Yarn Quality & Specification',
      'Denier',
      'Required TPM',
      'Delivered Weight (KG)',
    ],
  ];

  const items = delivery.items || [];
  const tableBody = items.map((it: any, idx: number) => [
    idx + 1,
    it.yarnQuality || 'Raw Yarn',
    `${it.denier || '—'} D`,
    `${Number(it.requiredTpm || 0).toLocaleString('en-IN')} TPM`,
    Number(it.weightKg || 0).toFixed(3),
  ]);

  tableBody.push([
    '',
    'TOTAL RAW YARN DELIVERED',
    '',
    '',
    `${totalWeightKg.toFixed(3)} KG`,
  ]);

  autoTable(doc, {
    head: tableHead,
    body: tableBody,
    startY: startY + boxH + 5,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43], // #49372B
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.5,
      halign: 'center',
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 74, halign: 'left' },
      2: { cellWidth: 26, halign: 'center' },
      3: { cellWidth: 34, halign: 'center' },
      4: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
    },
    styles: {
      fontSize: 9.5,
      cellPadding: 3,
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
      valign: 'middle',
    },
    didParseCell: (data) => {
      if (data.row.index === tableBody.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [247, 245, 240];
        data.cell.styles.textColor = [24, 20, 18];
      }
    },
  });

  let currentY = ((doc as any).lastAutoTable?.finalY || 135) + 5;

  // ── 4. Two-Row Centered Summary Box ─────────────────────────────────────────
  const sumH = 30;
  doc.setFillColor(247, 245, 240); // #F7F5F0
  doc.setDrawColor(200, 188, 176);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, currentY, contentWidth, sumH, 2, 2, 'FD');

  // Horizontal divider
  doc.line(margin + 4, currentY + 15, margin + contentWidth - 4, currentY + 15);
  // Top row vertical dividers (3 cols)
  const col3W = contentWidth / 3;
  doc.line(margin + col3W, currentY + 2.5, margin + col3W, currentY + 13);
  doc.line(margin + col3W * 2, currentY + 2.5, margin + col3W * 2, currentY + 13);
  // Bottom row vertical divider (2 cols)
  const col2W = contentWidth / 2;
  doc.line(margin + col2W, currentY + 17, margin + col2W, currentY + sumH - 2.5);

  const drawSumCell = (
    cx: number,
    yTop: number,
    label: string,
    val: string,
    color: [number, number, number] = [24, 20, 18],
  ) => {
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(61, 49, 42);
    doc.text(label, cx, yTop, { align: 'center' });
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...color);
    doc.text(val, cx, yTop + 5.5, { align: 'center' });
  };

  drawSumCell(margin + col3W * 0.5, currentY + 5.5, 'Delivered', `${totalWeightKg.toFixed(2)} KG`);
  drawSumCell(
    margin + col3W * 1.5,
    currentY + 5.5,
    'Allowed Shortage',
    `${shortagePercentage}% (${allowableShortageKg.toFixed(2)} KG)`,
    [73, 55, 43],
  );
  drawSumCell(
    margin + col3W * 2.5,
    currentY + 5.5,
    'Received So Far',
    `${receivedWeightKg.toFixed(2)} KG`,
    [22, 128, 61],
  );

  drawSumCell(
    margin + col2W * 0.5,
    currentY + 20.5,
    'Pending (Without Shortage)',
    `${pendingWithoutShortage.toFixed(2)} KG`,
  );
  drawSumCell(
    margin + col2W * 1.5,
    currentY + 20.5,
    'Pending (With Shortage)',
    `${pendingWithShortage.toFixed(2)} KG`,
  );

  currentY += sumH + 5;

  // ── 5. Packaging & Remarks Box ──────────────────────────────────────────────
  doc.setFillColor(250, 248, 245);
  doc.setDrawColor(200, 188, 176);
  doc.roundedRect(margin, currentY, contentWidth, 21, 2, 2, 'FD');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(61, 49, 42);
  doc.text('Empty Rolls Given / Supplied to TFO:', margin + 5, currentY + 7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(24, 20, 18);
  doc.text(`${emptyRollsGiven.toLocaleString('en-IN')} Rolls`, margin + 74, currentY + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(61, 49, 42);
  doc.text('Processing Notes / Remarks:', margin + 5, currentY + 15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(24, 20, 18);
  doc.text(
    delivery.remarks || 'Process raw yarn strictly as per specified TPM and return with challan.',
    margin + 60,
    currentY + 15,
    { maxWidth: contentWidth - 65 },
  );

  currentY += 26;

  // ── 6. JOB WORK TERMS & CONDITIONS (Espresso Brown Header Card) ─────────────
  const termsH = 30;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(190, 180, 168);
  doc.roundedRect(margin, currentY, contentWidth, termsH, 2, 2, 'FD');

  doc.setFillColor(73, 55, 43);
  doc.roundedRect(margin, currentY, contentWidth, 8, 2, 2, 'F');
  doc.rect(margin, currentY + 6, contentWidth, 2, 'F');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('JOB WORK TERMS & CONDITIONS', margin + 4, currentY + 5.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(24, 20, 18);
  doc.text(
    '1.  Material dispatched strictly on job-work basis for TPM twisting. Ownership remains with the factory.',
    margin + 4,
    currentY + 14,
  );
  doc.text(
    '2.  Twist per meter (TPM) must strictly match the specifications above. Deviation will be rejected.',
    margin + 4,
    currentY + 20,
  );
  doc.text(
    '3.  Please inspect material weight upon receipt. Any discrepancy must be reported within 24 hours.',
    margin + 4,
    currentY + 26,
  );

  currentY += termsH + 18;

  // ── 7. Signatures Section ───────────────────────────────────────────────────
  const sigY = Math.min(currentY, 265);
  doc.setDrawColor(150, 138, 126);
  doc.setLineWidth(0.35);

  const sigW = 52;
  const sigGap = (contentWidth - sigW * 3) / 2;
  const sig1X = margin;
  const sig2X = margin + sigW + sigGap;
  const sig3X = margin + (sigW + sigGap) * 2;

  doc.line(sig1X, sigY, sig1X + sigW, sigY);
  doc.line(sig2X, sigY, sig2X + sigW, sigY);
  doc.line(sig3X, sigY, sig3X + sigW, sigY);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(48, 37, 31);

  doc.text('Store Incharge / Despatched By', sig1X + sigW / 2, sigY + 5, { align: 'center' });
  doc.text('Driver / Transport Incharge', sig2X + sigW / 2, sigY + 5, { align: 'center' });
  doc.text('Received By (TFO Representative)', sig3X + sigW / 2, sigY + 5, { align: 'center' });

  // ── 8. Centered Footer & Bottom Accent Bar ──────────────────────────────────
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(48, 37, 31);
  doc.text(
    `Printed on: ${new Date().toLocaleString()} | VASTRON | Software by DevoTech Solutions`,
    pageWidth / 2,
    pageHeight - 11,
    { align: 'center' },
  );

  doc.setFillColor(146, 113, 79);
  doc.rect(0, pageHeight - 6, pageWidth, 2, 'F');
  doc.setFillColor(73, 55, 43);
  doc.rect(0, pageHeight - 4, pageWidth, 4, 'F');

  const cleanFileName = `TFO_Delivery_${delivery.deliveryNumber || 'Challan'}.pdf`;
  doc.save(cleanFileName);
}

export function exportSingleReceiptPDF(
  receipt: TFOReceipt | any,
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('portrait');
  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 12;
  const contentWidth = pageWidth - margin * 2; // 186mm

  const partyName =
    receipt.partyId?.name ||
    (typeof receipt.partyId === 'string' ? receipt.partyId : 'TFO Party');
  const partyPhone = receipt.partyId?.phone || '—';
  const partyContact = receipt.partyId?.contactPerson || '—';
  const partyGst = receipt.partyId?.gstNumber || '—';
  const partyAddress = receipt.partyId?.address || '—';

  const deliveryNumber =
    receipt.deliveryId?.deliveryNumber ||
    (typeof receipt.deliveryId === 'string' ? receipt.deliveryId : '—');
  const deliveryDate = receipt.deliveryId?.deliveryDate
    ? formatDateDDMMYY(receipt.deliveryId.deliveryDate)
    : '—';

  // ── 1. Espresso Brown Header Banner (#49372B) with Gold Pill ────────────────
  doc.setFillColor(73, 55, 43); // #49372B
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setFillColor(146, 113, 79);
  doc.ellipse(pageWidth - 4, -2, 24, 9, 'F');
  doc.setFillColor(196, 157, 107);
  doc.ellipse(pageWidth + 2, -4, 16, 7, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON — ${(factoryName || 'TEXTILE MANAGEMENT').toUpperCase()}`, margin, 10, {
    maxWidth: 118,
  });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(245, 235, 225);
  doc.text('Software by DevoTech Solutions', margin, 15);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text('TFO JOB WORK — FINISHED MATERIAL, INWARD RECEIPT', margin, 22.5);

  // Warm Gold Receipt Number Pill (#C49D6B)
  const pillW = 62;
  const pillH = 11.5;
  const pillX = pageWidth - margin - pillW;
  const pillY = 9;
  doc.setFillColor(196, 157, 107);
  doc.roundedRect(pillX, pillY, pillW, pillH, 2.5, 2.5, 'F');
  doc.setTextColor(24, 20, 18);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(receipt.receiptNumber || 'RECEIPT', pillX + pillW / 2, pillY + 7.4, { align: 'center' });

  // ── 2. Two-Column Warm Ivory Info Cards ─────────────────────────────────────
  const startY = 33;
  const cardW = (contentWidth - 6) / 2; // 90mm each
  const boxH = 44;

  // Left Card: RECEIPT & DELIVERY DETAILS
  doc.setFillColor(250, 248, 245); // #FAF8F5
  doc.setDrawColor(190, 180, 168);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, startY, cardW, boxH, 2.5, 2.5, 'FD');

  doc.setFillColor(73, 55, 43);
  doc.circle(margin + 7.5, startY + 6.8, 3.8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('R', margin + 7.5, startY + 7.8, { align: 'center' });

  doc.setFontSize(9.5);
  doc.setTextColor(73, 55, 43);
  doc.text('RECEIPT & DELIVERY DETAILS', margin + 13.5, startY + 8);

  const drawLeftRow = (label: string, value: string, yPos: number) => {
    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(61, 49, 42);
    doc.text(label, margin + 4, yPos);
    doc.text(':', margin + 29, yPos);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(24, 20, 18);
    doc.text(value, margin + 32, yPos, { maxWidth: cardW - 35 });
  };

  drawLeftRow('Receipt No.', receipt.receiptNumber || '—', startY + 16);
  drawLeftRow(
    'Receipt Date',
    receipt.receiptDate ? formatDateDDMMYY(receipt.receiptDate) : '—',
    startY + 23,
  );
  drawLeftRow('Delivery No.', deliveryNumber, startY + 30);
  drawLeftRow('Delivery Date', deliveryDate, startY + 37);

  // Right Card: TFO JOB WORKER / PARTY
  const rightX = margin + cardW + 6;
  doc.setFillColor(250, 248, 245);
  doc.setDrawColor(190, 180, 168);
  doc.roundedRect(rightX, startY, cardW, boxH, 2.5, 2.5, 'FD');

  doc.setFillColor(73, 55, 43);
  doc.circle(rightX + 7.5, startY + 6.8, 3.8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('P', rightX + 7.5, startY + 7.8, { align: 'center' });

  doc.setFontSize(9.5);
  doc.setTextColor(73, 55, 43);
  doc.text('TFO JOB WORKER / PARTY', rightX + 13.5, startY + 8);

  const drawRightRow = (label: string, value: string, yPos: number, boldVal = false) => {
    doc.setFontSize(8.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(61, 49, 42);
    doc.text(label, rightX + 4, yPos);
    doc.setFont('helvetica', boldVal ? 'bold' : 'normal');
    doc.setTextColor(24, 20, 18);
    doc.text(value, rightX + 31, yPos, { maxWidth: cardW - 34 });
  };

  drawRightRow(
    'Party Name',
    partyName.length > 28 ? `${partyName.substring(0, 28)}...` : partyName,
    startY + 15.5,
    true,
  );
  drawRightRow('Contact Person', partyContact, startY + 21.8, true);
  drawRightRow('Mobile No.', partyPhone, startY + 28.1);
  drawRightRow('GSTIN', partyGst, startY + 34.4);
  drawRightRow(
    'Address',
    partyAddress.length > 30 ? `${partyAddress.substring(0, 30)}...` : partyAddress,
    startY + 40.7,
  );

  // ── 3. Items Table (Espresso Brown Header, exact 186mm) ─────────────────────
  const tableHead = [
    [
      'Sr',
      'Yarn Quality & Specification',
      'Denier',
      'Req. TPM',
      'Act. TPM',
      'Finished Rolls',
      'Received Weight (KG)',
    ],
  ];

  const items = receipt.items || [];
  const tableBody = items.map((it: any, idx: number) => [
    idx + 1,
    it.yarnQuality || 'Yarn',
    `${it.denier || '—'} D`,
    `${it.requiredTpm || '—'}`,
    `${it.actualTpm || it.requiredTpm || '—'}`,
    Number(it.finishedRolls || 0).toLocaleString('en-IN'),
    Number(it.weightKg || 0).toFixed(3),
  ]);

  tableBody.push([
    '',
    'TOTAL INWARD MATERIAL',
    '',
    '',
    '',
    Number(receipt.finishedRolls || 0).toLocaleString('en-IN'),
    `${Number(receipt.totalWeightKg || 0).toFixed(3)} KG`,
  ]);

  autoTable(doc, {
    head: tableHead,
    body: tableBody,
    startY: startY + boxH + 5,
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43], // #49372B
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.2,
      halign: 'center',
      cellPadding: 3,
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      1: { cellWidth: 55, halign: 'left' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 21, halign: 'center' },
      4: { cellWidth: 21, halign: 'center' },
      5: { cellWidth: 24, halign: 'center', fontStyle: 'bold' },
      6: { cellWidth: 34, halign: 'center', fontStyle: 'bold' },
    },
    styles: {
      fontSize: 9.2,
      cellPadding: 3,
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
      valign: 'middle',
    },
    didParseCell: (data) => {
      if (data.row.index === tableBody.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [247, 245, 240];
        data.cell.styles.textColor = [24, 20, 18];
      }
    },
  });

  const finalY = ((doc as any).lastAutoTable?.finalY || 130) + 6;

  // ── 4. Empty Rolls Returned & Remarks Card ──────────────────────────────────
  const remarksText = receipt.remarks || 'No remarks recorded';
  const wrappedRemarks = doc.splitTextToSize(remarksText, contentWidth - 10) as string[];
  const boxRemarksH = Math.max(28, 22 + wrappedRemarks.length * 4.5 + (receipt.overrideOverDelivery ? 6 : 0));

  doc.setFillColor(250, 248, 245);
  doc.setDrawColor(190, 180, 168);
  doc.roundedRect(margin, finalY, contentWidth, boxRemarksH, 2.5, 2.5, 'FD');

  doc.setFillColor(73, 55, 43);
  doc.circle(margin + 7.5, finalY + 6.8, 3.2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('E', margin + 7.5, finalY + 7.7, { align: 'center' });

  doc.setFontSize(9.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(48, 37, 31);
  doc.text('Empty Rolls Returned to TFO on this Receipt:', margin + 13.5, finalY + 8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(146, 113, 79);
  doc.text(
    `${(receipt.emptyRollsReturned || 0).toLocaleString('en-IN')} Rolls`,
    margin + 90,
    finalY + 8,
  );

  doc.setDrawColor(216, 206, 195);
  doc.line(margin + 4, finalY + 12.5, margin + contentWidth - 4, finalY + 12.5);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(24, 20, 18);
  doc.text('Remarks / Challan Notes:', margin + 5, finalY + 18);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(48, 37, 31);
  doc.text(wrappedRemarks, margin + 5, finalY + 23.5);

  if (receipt.overrideOverDelivery) {
    doc.setTextColor(185, 28, 28);
    doc.setFont('helvetica', 'bold');
    doc.text(
      '* NOTE: Authorized Over-Delivery Inward Override Approved',
      margin + 5,
      finalY + boxRemarksH - 3.5,
    );
  }

  // ── 5. 3-Column Signature Card ──────────────────────────────────────────────
  const sigBoxY = finalY + boxRemarksH + 6;
  const sigBoxH = 22;
  doc.setFillColor(250, 248, 245);
  doc.setDrawColor(190, 180, 168);
  doc.roundedRect(margin, sigBoxY, contentWidth, sigBoxH, 2.5, 2.5, 'FD');

  const sigColW = contentWidth / 3;
  doc.line(margin + sigColW, sigBoxY + 3, margin + sigColW, sigBoxY + sigBoxH - 3);
  doc.line(margin + sigColW * 2, sigBoxY + 3, margin + sigColW * 2, sigBoxY + sigBoxH - 3);

  const drawSigCol = (cx: number, label: string) => {
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(48, 37, 31);
    doc.text(label, cx, sigBoxY + 8, { align: 'center' });
    doc.setDrawColor(150, 138, 126);
    doc.line(cx - 18, sigBoxY + 17, cx + 18, sigBoxY + 17);
  };

  drawSigCol(margin + sigColW * 0.5, 'Store Incharge / Receiver');
  drawSigCol(margin + sigColW * 1.5, 'Quality Checked By');
  drawSigCol(margin + sigColW * 2.5, 'Delivered By / TFO Driver');

  // ── 6. Footer & Bottom Accent Bar ───────────────────────────────────────────
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(48, 37, 31);
  doc.text(
    `Printed on: ${new Date().toLocaleString()} | VASTRON | Software by DevoTech Solutions`,
    pageWidth / 2,
    pageHeight - 11,
    { align: 'center' },
  );

  doc.setFillColor(146, 113, 79);
  doc.rect(0, pageHeight - 6, pageWidth, 2, 'F');
  doc.setFillColor(73, 55, 43);
  doc.rect(0, pageHeight - 4, pageWidth, 4, 'F');

  const cleanFileName = `TFO_Receipt_${receipt.receiptNumber || 'Slip'}.pdf`;
  doc.save(cleanFileName);
}

export function exportTfoReceiptsExcel(
  receipts: TFOReceipt[],
  _factoryName: string,
  fileName = 'TFO_Receipts_Register.xlsx',
) {
  const rows = receipts.map((r, idx) => ({
    'Sr No': idx + 1,
    'Receipt No': r.receiptNumber,
    Date: formatDateDDMMYY(r.receiptDate),
    'TFO Party': r.partyId?.name || 'Party',
    'Delivery Ref': r.deliveryId?.deliveryNumber || '—',
    Specification: r.items
      ?.map(
        (i) =>
          `${i.yarnQuality} ${i.denier}D @ ${i.actualTpm || i.requiredTpm} TPM (${i.weightKg} KG, ${i.finishedRolls} Rolls)`,
      )
      .join('; ') || '—',
    'Finished Rolls': r.finishedRolls,
    'Received Weight (KG)': r.totalWeightKg,
    'Empty Rolls Returned': r.emptyRollsReturned,
    Remarks: r.remarks || '—',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Receipts');
  XLSX.writeFile(workbook, fileName);
}

function drawTfoLandscapeHeader(
  doc: jsPDF,
  factoryName: string,
  subtitle: string,
  pillText: string,
) {
  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const margin = 14;

  doc.setFillColor(73, 55, 43); // #49372B
  doc.rect(0, 0, pageWidth, 26, 'F');

  doc.setFillColor(146, 113, 79);
  doc.ellipse(pageWidth - 4, -2, 26, 9, 'F');
  doc.setFillColor(196, 157, 107);
  doc.ellipse(pageWidth + 2, -4, 18, 7, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON — ${(factoryName || 'TEXTILE MANAGEMENT').toUpperCase()}`, margin, 9.5, {
    maxWidth: 195,
  });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(245, 235, 225);
  doc.text('Software by DevoTech Solutions', margin, 14.5);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(subtitle.toUpperCase(), margin, 21.5);

  const pillW = Math.max(58, doc.getTextWidth(pillText) + 12);
  const pillX = pageWidth - margin - pillW;
  doc.setFillColor(196, 157, 107);
  doc.roundedRect(pillX, 7.5, pillW, 11, 2.5, 2.5, 'F');
  doc.setTextColor(24, 20, 18);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(pillText, pillX + pillW / 2, 14.5, { align: 'center' });
}

function applyTfoLandscapeFooters(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const totalPages = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(48, 37, 31);
    doc.text(
      `Printed on: ${new Date().toLocaleString()} | VASTRON | Software by DevoTech Solutions`,
      14,
      pageHeight - 9,
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 9, { align: 'right' });

    doc.setFillColor(146, 113, 79);
    doc.rect(0, pageHeight - 5, pageWidth, 1.5, 'F');
    doc.setFillColor(73, 55, 43);
    doc.rect(0, pageHeight - 3.5, pageWidth, 3.5, 'F');
  }
}

export function exportTfoReceiptsPDF(
  receipts: TFOReceipt[],
  factoryName: string,
  fileName = 'TFO_Receipts_Register.pdf',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);
  drawTfoLandscapeHeader(
    doc,
    factoryName,
    'TFO JOB WORK — FINISHED MATERIAL RECEIPTS REGISTER',
    `${receipts.length} RECEIPTS`,
  );

  const head = [
    [
      'Receipt No',
      'Date',
      'TFO Party',
      'Delivery Ref',
      'Items Specification',
      'Rolls',
      'Weight (KG)',
      'Empty Rolls Ret',
    ],
  ];

  const body = receipts.map((r) => [
    r.receiptNumber,
    formatDateDDMMYY(r.receiptDate),
    r.partyId?.name || 'Party',
    r.deliveryId?.deliveryNumber || '—',
    r.items
      ?.map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.actualTpm || i.requiredTpm} TPM`)
      .join(', ') || '—',
    Number(r.finishedRolls || 0).toLocaleString('en-IN'),
    Number(r.totalWeightKg || 0).toFixed(3),
    Number(r.emptyRollsReturned || 0).toLocaleString('en-IN'),
  ]);

  autoTable(doc, {
    head,
    body,
    startY: 31,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.2,
      halign: 'center',
      cellPadding: 3,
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
    alternateRowStyles: { fillColor: [250, 248, 245] },
  });

  applyTfoLandscapeFooters(doc);
  doc.save(fileName);
}

export function exportTfoPartySummaryExcel(
  balances: TFOPartyBalanceSummary[],
  _factoryName: string,
  fileName = 'TFO_Party_Summary.xlsx',
) {
  const rows = balances.map((b, idx) => ({
    'Sr No': idx + 1,
    'TFO Party': b.partyName,
    Phone: b.phone || '—',
    'Delivered Yarn (KG)': b.deliveredWeightKg,
    'Received Yarn (KG)': b.receivedWeightKg,
    'Allowed Shortage (%)': b.shortagePercentage ?? 0,
    'Pending Without Shortage (KG)': b.pendingWithoutShortageKg ?? b.pendingWeightKg,
    'Pending With Shortage (KG)': b.pendingWithShortageKg ?? b.pendingWeightKg,
    'Filled in Factory': b.filledRollsRemaining ?? 0,
    'Consumed on Looms': b.filledRollsConsumed ?? 0,
    'Empty Returned': b.emptyRollsReturned ?? b.rollsReturned,
    'Empty Pending Return': b.emptyRollsPendingReturn ?? b.pendingRolls,
    'Open Deliveries': b.openDeliveries,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Party Balances');
  XLSX.writeFile(workbook, fileName);
}

export function exportTfoPartySummaryPDF(
  balances: TFOPartyBalanceSummary[],
  factoryName: string,
  fileName = 'TFO_Party_Summary.pdf',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);
  drawTfoLandscapeHeader(
    doc,
    factoryName,
    'TFO JOB WORK — PARTY OUTSTANDING BALANCES SUMMARY',
    `${balances.length} PARTIES`,
  );

  const head = [
    [
      'Sr',
      'Party Name',
      'Phone',
      'Delivered (KG)',
      'Received (KG)',
      'Shortage %',
      'Without Shortage (KG)',
      'With Shortage (KG)',
      'Rolls Recd',
      'Rolls Retd',
      'Pending Rolls',
      'Status',
    ],
  ];

  const body = balances.map((b, idx) => [
    idx + 1,
    b.partyName,
    b.phone || '—',
    Number(b.deliveredWeightKg || 0).toLocaleString('en-IN'),
    Number(b.receivedWeightKg || 0).toLocaleString('en-IN'),
    b.shortagePercentage !== undefined ? `${b.shortagePercentage}%` : '0%',
    Number(b.pendingWithoutShortageKg ?? b.pendingWeightKg ?? 0).toLocaleString('en-IN'),
    Number(b.pendingWithShortageKg ?? b.pendingWeightKg ?? 0).toLocaleString('en-IN'),
    (b.filledRollsReceived ?? b.finishedRolls ?? 0).toLocaleString('en-IN'),
    (b.emptyRollsReturned ?? b.rollsReturned ?? 0).toLocaleString('en-IN'),
    (b.emptyRollsPendingReturn ?? b.pendingRolls ?? 0).toLocaleString('en-IN'),
    b.openDeliveries > 0 ? `${b.openDeliveries} Open` : 'Settled',
  ]);

  autoTable(doc, {
    head,
    body,
    startY: 31,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.8,
      halign: 'center',
      cellPadding: 2.8,
    },
    styles: {
      fontSize: 9,
      cellPadding: 2.6,
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
      halign: 'center',
      valign: 'middle',
    },
    alternateRowStyles: { fillColor: [250, 248, 245] },
  });

  applyTfoLandscapeFooters(doc);
  doc.save(fileName);
}

export function exportTfoDeliveriesExcel(
  deliveries: TFODelivery[],
  _factoryName: string,
  fileName = 'TFO_Deliveries_Register.xlsx',
) {
  const rows = deliveries.map((d, idx) => ({
    'Sr No': idx + 1,
    'Delivery No': d.deliveryNumber,
    Date: formatDateDDMMYY(d.deliveryDate),
    'TFO Party': d.partyId?.name || 'Party',
    Specification: d.items
      .map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.requiredTpm} TPM (${i.weightKg} KG)`)
      .join('; '),
    'Total Delivered (KG)': d.totalWeightKg,
    'Shortage (%)': d.shortagePercentage ?? 0,
    'Received (KG)': d.receivedWeightKg || 0,
    'Pending Without Shortage (KG)':
      d.pendingWithoutShortageKg ?? Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0)),
    'Pending With Shortage (KG)':
      d.pendingWithShortageKg ?? Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0)),
    'Empty Rolls Given': d.emptyRollsGiven,
    'Challan No': d.challanNumber || '—',
    'Vehicle No': d.vehicleNumber || '—',
    Status: d.status,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Deliveries');
  XLSX.writeFile(workbook, fileName);
}

export function exportTfoDeliveriesPDF(
  deliveries: TFODelivery[],
  factoryName: string,
  fileName = 'TFO_Deliveries_Register.pdf',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);
  drawTfoLandscapeHeader(
    doc,
    factoryName,
    'TFO JOB WORK — DELIVERY REGISTER',
    `${deliveries.length} DELIVERIES`,
  );

  const head = [
    [
      'Delivery No',
      'Date',
      'Party',
      'Items',
      'Delivered (KG)',
      'Shortage %',
      'Received (KG)',
      'Without Shortage',
      'With Shortage',
      'Rolls Given',
      'Status',
    ],
  ];

  const body = deliveries.map((d) => [
    d.deliveryNumber,
    formatDateDDMMYY(d.deliveryDate),
    d.partyId?.name || 'Party',
    d.items.map((i) => `${i.yarnQuality} ${i.denier}D`).join(', '),
    Number(d.totalWeightKg || 0).toLocaleString('en-IN'),
    d.shortagePercentage !== undefined ? `${d.shortagePercentage}%` : '0%',
    Number(d.receivedWeightKg || 0).toLocaleString('en-IN'),
    Number(
      d.pendingWithoutShortageKg ??
      Math.max(0, (d.totalWeightKg || 0) - (d.receivedWeightKg || 0))
    ).toLocaleString('en-IN'),
    Number(
      d.pendingWithShortageKg ??
      Math.max(0, (d.totalWeightKg || 0) - (d.receivedWeightKg || 0))
    ).toLocaleString('en-IN'),
    Number(d.emptyRollsGiven || 0).toLocaleString('en-IN'),
    d.status,
  ]);

  autoTable(doc, {
    head,
    body,
    startY: 31,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.8,
      halign: 'center',
      cellPadding: 2.8,
    },
    styles: {
      fontSize: 9,
      cellPadding: 2.6,
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
      halign: 'center',
      valign: 'middle',
    },
    alternateRowStyles: { fillColor: [250, 248, 245] },
  });

  applyTfoLandscapeFooters(doc);
  doc.save(fileName);
}

export interface StockColumnDef {
  key: string;
  label: string;
  pdfLabel: string;
  shortLabel: string;
  category: 'core' | 'specs' | 'weights' | 'rolls' | 'status';
  defaultVisible: boolean;
  align: 'left' | 'center' | 'right';
  width: number;
}

export const DELIVERY_STOCK_COLUMNS: StockColumnDef[] = [
  { key: 'sr', label: 'Sr No', pdfLabel: 'Sr', shortLabel: 'Sr', category: 'core', defaultVisible: true, align: 'center', width: 8 },
  { key: 'deliveryNumber', label: 'Delivery Number', pdfLabel: 'Delivery No', shortLabel: 'Del No', category: 'core', defaultVisible: true, align: 'left', width: 28 },
  { key: 'deliveryDate', label: 'Delivery Date', pdfLabel: 'Date', shortLabel: 'Date', category: 'core', defaultVisible: true, align: 'center', width: 20 },
  { key: 'partyName', label: 'TFO Job Worker / Party', pdfLabel: 'TFO Party', shortLabel: 'Party', category: 'core', defaultVisible: true, align: 'left', width: 38 },
  { key: 'specs', label: 'Specifications (Quality/Denier/TPM)', pdfLabel: 'Specification (Quality / Denier / TPM)', shortLabel: 'Specs', category: 'specs', defaultVisible: true, align: 'left', width: 44 },
  { key: 'totalWeightKg', label: 'Delivered Weight (KG)', pdfLabel: 'Delivered (KG)', shortLabel: 'Delivered', category: 'weights', defaultVisible: true, align: 'right', width: 24 },
  { key: 'shortagePercentage', label: 'Shortage % Allowed', pdfLabel: 'Shortage %', shortLabel: 'Shortage %', category: 'weights', defaultVisible: true, align: 'center', width: 18 },
  { key: 'allowableLossKg', label: 'Allowable Shortage Loss (KG)', pdfLabel: 'Allowed Loss (KG)', shortLabel: 'Loss KG', category: 'weights', defaultVisible: false, align: 'right', width: 24 },
  { key: 'receivedWeightKg', label: 'Received Finished (KG)', pdfLabel: 'Received (KG)', shortLabel: 'Received', category: 'weights', defaultVisible: true, align: 'right', width: 24 },
  { key: 'pendingWithoutShortage', label: 'Pending Without Shortage (KG)', pdfLabel: 'Pending (No Shortage)', shortLabel: 'Without Shortage', category: 'weights', defaultVisible: true, align: 'right', width: 26 },
  { key: 'pendingWithShortage', label: 'Pending With Shortage (KG)', pdfLabel: 'Pending (With Shortage)', shortLabel: 'With Shortage', category: 'weights', defaultVisible: true, align: 'right', width: 26 },
  { key: 'receivedRolls', label: 'Finished Rolls Received', pdfLabel: 'Rolls Recd', shortLabel: 'Rolls', category: 'rolls', defaultVisible: true, align: 'right', width: 17 },
  { key: 'emptyRollsGiven', label: 'Empty Rolls Supplied / Note', pdfLabel: 'Rolls Given', shortLabel: 'Rolls Given', category: 'rolls', defaultVisible: false, align: 'right', width: 18 },
  { key: 'status', label: 'Delivery Status', pdfLabel: 'Status', shortLabel: 'Status', category: 'status', defaultVisible: true, align: 'center', width: 18 },
];

export const QUALITY_STOCK_COLUMNS: StockColumnDef[] = [
  { key: 'sr', label: 'Sr No', pdfLabel: 'Sr', shortLabel: 'Sr', category: 'core', defaultVisible: true, align: 'center', width: 10 },
  { key: 'yarnQuality', label: 'Yarn Quality', pdfLabel: 'Yarn Quality', shortLabel: 'Quality', category: 'specs', defaultVisible: true, align: 'left', width: 52 },
  { key: 'denier', label: 'Denier', pdfLabel: 'Denier', shortLabel: 'Denier', category: 'specs', defaultVisible: true, align: 'center', width: 22 },
  { key: 'requiredTpm', label: 'Required TPM', pdfLabel: 'Required TPM', shortLabel: 'TPM', category: 'specs', defaultVisible: true, align: 'center', width: 26 },
  { key: 'deliveredWeightKg', label: 'Total Sent (KG)', pdfLabel: 'Total Sent (KG)', shortLabel: 'Sent KG', category: 'weights', defaultVisible: true, align: 'right', width: 32 },
  { key: 'allowableLossKg', label: 'Allowable Loss (KG)', pdfLabel: 'Loss (KG)', shortLabel: 'Loss KG', category: 'weights', defaultVisible: false, align: 'right', width: 26 },
  { key: 'receivedWeightKg', label: 'Total Received (KG)', pdfLabel: 'Total Received (KG)', shortLabel: 'Received KG', category: 'weights', defaultVisible: true, align: 'right', width: 32 },
  { key: 'pendingWithoutShortage', label: 'Pending Without Shortage (KG)', pdfLabel: 'Without Shortage', shortLabel: 'Without Shortage', category: 'weights', defaultVisible: true, align: 'right', width: 35 },
  { key: 'pendingWithShortage', label: 'Pending With Shortage (KG)', pdfLabel: 'With Shortage', shortLabel: 'With Shortage', category: 'weights', defaultVisible: true, align: 'right', width: 35 },
  { key: 'finishedRolls', label: 'Finished Rolls Received', pdfLabel: 'Rolls Recd', shortLabel: 'Rolls Recd', category: 'rolls', defaultVisible: true, align: 'right', width: 25 },
];

function deriveTpmSummaryFromQuality(qualityList: any[], totalRec: number) {
  const map: Record<
    number,
    { tpm: number; receivedWeightKg: number; finishedRolls: number; qualities: any[] }
  > = {};
  for (const q of qualityList) {
    const tpm = Number(q.requiredTpm || 0);
    if (!map[tpm]) {
      map[tpm] = { tpm, receivedWeightKg: 0, finishedRolls: 0, qualities: [] };
    }
    const w = Number(q.receivedWeightKg) || 0;
    const rolls = Number(q.finishedRolls) || 0;
    map[tpm].receivedWeightKg += w;
    map[tpm].finishedRolls += rolls;
    map[tpm].qualities.push({
      yarnQuality: q.yarnQuality,
      denier: q.denier,
      weightKg: w,
      rolls,
    });
  }
  return Object.values(map)
    .filter((t) => t.receivedWeightKg > 0 || t.finishedRolls > 0)
    .map((t) => ({
      tpm: t.tpm,
      receivedWeightKg: Math.round(t.receivedWeightKg * 1000) / 1000,
      finishedRolls: t.finishedRolls,
      percentage: totalRec > 0 ? Number(((t.receivedWeightKg / totalRec) * 100).toFixed(1)) : 0,
      qualities: t.qualities,
    }))
    .sort((a, b) => b.receivedWeightKg - a.receivedWeightKg);
}

export function exportTfoStockBalancesPDF(
  balances: TFOStockBalances,
  factoryName: string = 'Textile Management Unit',
  partyFilterName?: string,
  selectedDeliveryCols?: Record<string, boolean>,
  selectedQualityCols?: Record<string, boolean>,
  fileName = 'TFO_Outstanding_Stock_Balance.pdf',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);
  const deliveryList = balances.deliveryWise || [];
  const qualityList = balances.qualityWise || [];

  // Totals
  const totalDelivered = deliveryList.reduce(
    (sum, d) => sum + (Number(d.totalWeightKg) || 0),
    0,
  );
  const totalReceived = deliveryList.reduce(
    (sum, d) => sum + (Number(d.receivedWeightKg) || 0),
    0,
  );
  const totalAllowableLoss = deliveryList.reduce(
    (sum, d) =>
      sum +
      (Number(
        d.allowableShortageKg ??
          ((Number(d.totalWeightKg || 0) * Number(d.shortagePercentage || 0)) / 100),
      ) || 0),
    0,
  );
  const totalPendingWithout = deliveryList.reduce(
    (sum, d) => sum + (Number(d.pendingWithoutShortageKg ?? d.pendingWeightKg) || 0),
    0,
  );
  const totalPendingWith = deliveryList.reduce(
    (sum, d) => sum + (Number(d.pendingWithShortageKg ?? d.pendingWeightKg) || 0),
    0,
  );
  const totalRollsRecd = deliveryList.reduce(
    (sum, d) => sum + (Number(d.receivedRolls) || 0),
    0,
  );
  const totalEmptyRollsGiven = deliveryList.reduce(
    (sum, d) => sum + (Number(d.emptyRollsGiven) || 0),
    0,
  );

  // Top header banner (Espresso Brown #49372B)
  drawTfoLandscapeHeader(
    doc,
    factoryName,
    'TFO JOB WORK — OUTSTANDING YARN STOCK BALANCE STATEMENT',
    `DATE: ${formatDateDDMMYY(new Date())}`,
  );

  // Filter & Meta info strip
  const startY = 28;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, startY, 269, 10, 1.5, 1.5, 'FD');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('TFO Party:', 18, startY + 6.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(partyFilterName || 'All TFO Parties', 36, startY + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Active Deliveries:', 140, startY + 6.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${deliveryList.length} Lots`, 170, startY + 6.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Report Time:', 215, startY + 6.5);
  doc.setFont('helvetica', 'bold');
  doc.text(new Date().toLocaleTimeString(), 238, startY + 6.5);

  // 4 Summary KPI Cards
  const kpiY = 41;
  const cardW = 64;

  // 1. Total Sent
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, kpiY, cardW, 16, 1.5, 1.5, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL RAW YARN SENT', 18, kpiY + 5.5);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${totalDelivered.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KG`,
    18,
    kpiY + 12,
  );

  // 2. Total Received
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(82, kpiY, cardW, 16, 1.5, 1.5, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(22, 101, 52);
  doc.text('TOTAL FINISHED RECEIVED', 86, kpiY + 5.5);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(21, 128, 61);
  doc.text(
    `${totalReceived.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KG`,
    86,
    kpiY + 12,
  );

  // 3. Pending Without Shortage
  doc.setFillColor(236, 254, 255);
  doc.setDrawColor(165, 243, 252);
  doc.roundedRect(150, kpiY, cardW, 16, 1.5, 1.5, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(14, 116, 144);
  doc.text('PENDING (WITHOUT SHORTAGE)', 154, kpiY + 5.5);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(8, 145, 178);
  doc.text(
    `${totalPendingWithout.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KG`,
    154,
    kpiY + 12,
  );

  // 4. Pending With Shortage
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(253, 230, 138);
  doc.roundedRect(218, kpiY, 65, 16, 1.5, 1.5, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(180, 83, 9);
  doc.text('PENDING (WITH SHORTAGE)', 222, kpiY + 5.5);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(180, 83, 9);
  doc.text(
    `${totalPendingWith.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} KG`,
    222,
    kpiY + 12,
  );

  // Section 1: Delivery-Wise Table
  const tableY = 62;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('1. DELIVERY-WISE OUTSTANDING BREAKDOWN', 14, tableY - 2);

  // Filter active delivery columns based on customization
  const activeDeliveryCols = DELIVERY_STOCK_COLUMNS.filter((c) =>
    selectedDeliveryCols ? selectedDeliveryCols[c.key] : c.defaultVisible,
  );
  const totalAssignedDelW = activeDeliveryCols.reduce((sum, c) => sum + c.width, 0);
  const delScaleFactor = totalAssignedDelW > 0 ? 269 / totalAssignedDelW : 1;

  const deliveryHead = [activeDeliveryCols.map((c) => c.pdfLabel)];
  const deliveryColStyles: Record<number, any> = {};
  activeDeliveryCols.forEach((c, idx) => {
    deliveryColStyles[idx] = {
      cellWidth: Math.round(c.width * delScaleFactor * 10) / 10,
      halign: c.align,
      fontStyle:
        c.key === 'pendingWithShortage' || c.key === 'deliveryNumber' ? 'bold' : 'normal',
    };
  });

  const getDeliveryCellValue = (d: any, key: string, idx: number) => {
    switch (key) {
      case 'sr':
        return idx + 1;
      case 'deliveryNumber':
        return d.deliveryNumber;
      case 'deliveryDate':
        return d.deliveryDate ? formatDateDDMMYY(d.deliveryDate) : '—';
      case 'partyName':
        return d.partyName || 'Party';
      case 'specs':
        return (
          d.items
            ?.map((i: any) => `${i.yarnQuality} ${i.denier}D @ ${i.requiredTpm} TPM`)
            .join(', ') || '—'
        );
      case 'totalWeightKg':
        return Number(d.totalWeightKg || 0).toFixed(2);
      case 'shortagePercentage':
        return d.shortagePercentage !== undefined ? `${d.shortagePercentage}%` : '0%';
      case 'allowableLossKg':
        return (
          d.allowableShortageKg ??
          ((Number(d.totalWeightKg || 0) * Number(d.shortagePercentage || 0)) / 100)
        ).toFixed(2);
      case 'receivedWeightKg':
        return Number(d.receivedWeightKg || 0).toFixed(2);
      case 'pendingWithoutShortage':
        return (
          d.pendingWithoutShortageKg ??
          d.pendingWeightKg ??
          Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0))
        ).toFixed(2);
      case 'pendingWithShortage':
        return (
          d.pendingWithShortageKg ??
          d.pendingWeightKg ??
          Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0))
        ).toFixed(2);
      case 'receivedRolls':
        return Number(d.receivedRolls || 0).toLocaleString('en-IN');
      case 'emptyRollsGiven':
        return Number(d.emptyRollsGiven || 0).toLocaleString('en-IN');
      case 'status':
        return d.status;
      default:
        return '—';
    }
  };

  const getDeliveryTotalCellValue = (key: string) => {
    switch (key) {
      case 'sr':
        return '';
      case 'deliveryNumber':
        return 'TOTAL';
      case 'totalWeightKg':
        return totalDelivered.toFixed(2);
      case 'allowableLossKg':
        return totalAllowableLoss.toFixed(2);
      case 'receivedWeightKg':
        return totalReceived.toFixed(2);
      case 'pendingWithoutShortage':
        return totalPendingWithout.toFixed(2);
      case 'pendingWithShortage':
        return totalPendingWith.toFixed(2);
      case 'receivedRolls':
        return totalRollsRecd.toLocaleString('en-IN');
      case 'emptyRollsGiven':
        return totalEmptyRollsGiven.toLocaleString('en-IN');
      default:
        return '';
    }
  };

  const deliveryBody: any[] = deliveryList.map((d, idx) =>
    activeDeliveryCols.map((c) => getDeliveryCellValue(d, c.key, idx)),
  );

  // Total summary row for delivery table
  deliveryBody.push(activeDeliveryCols.map((c) => getDeliveryTotalCellValue(c.key)));

  autoTable(doc, {
    head: deliveryHead,
    body: deliveryBody,
    startY: tableY,
    theme: 'grid',
    headStyles: {
      fillColor: [73, 55, 43], // #49372B Espresso Brown
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.2,
    },
    columnStyles: deliveryColStyles,
    styles: {
      fontSize: 9,
      cellPadding: 2.6,
      textColor: [24, 20, 18],
    },
    didParseCell: (data) => {
      if (data.row.index === deliveryBody.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
        data.cell.styles.textColor = [15, 23, 42];
      }
    },
  });

  // Section 2: Quality & TPM Breakdown
  let finalY = (doc as any).lastAutoTable?.finalY || 140;

  if (qualityList.length > 0) {
    if (finalY > 155) {
      doc.addPage('landscape');
      finalY = 16;
    } else {
      finalY += 8;
    }

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('2. QUALITY & TPM SPECIFICATION BREAKDOWN', 14, finalY);

    const activeQualityCols = QUALITY_STOCK_COLUMNS.filter((c) =>
      selectedQualityCols ? selectedQualityCols[c.key] : c.defaultVisible,
    );
    const totalAssignedQualW = activeQualityCols.reduce((sum, c) => sum + c.width, 0);
    const qualScaleFactor = totalAssignedQualW > 0 ? 269 / totalAssignedQualW : 1;

    const qualityHead = [activeQualityCols.map((c) => c.pdfLabel)];
    const qualityColStyles: Record<number, any> = {};
    activeQualityCols.forEach((c, idx) => {
      qualityColStyles[idx] = {
        cellWidth: Math.round(c.width * qualScaleFactor * 10) / 10,
        halign: c.align,
        fontStyle:
          c.key === 'pendingWithShortage' || c.key === 'yarnQuality' ? 'bold' : 'normal',
      };
    });

    const getQualityCellValue = (q: any, key: string, idx: number) => {
      switch (key) {
        case 'sr':
          return idx + 1;
        case 'yarnQuality':
          return q.yarnQuality;
        case 'denier':
          return `${q.denier}D`;
        case 'requiredTpm':
          return `${q.requiredTpm} TPM`;
        case 'deliveredWeightKg':
          return Number(q.deliveredWeightKg || 0).toFixed(2);
        case 'allowableLossKg':
          return (Number(q.allowableShortageKg) || 0).toFixed(2);
        case 'receivedWeightKg':
          return Number(q.receivedWeightKg || 0).toFixed(2);
        case 'pendingWithoutShortage':
          return (
            q.pendingWithoutShortageKg ??
            q.pendingWeightKg ??
            Math.max(0, q.deliveredWeightKg - q.receivedWeightKg)
          ).toFixed(2);
        case 'pendingWithShortage':
          return (
            q.pendingWithShortageKg ??
            q.pendingWeightKg ??
            Math.max(0, q.deliveredWeightKg - q.receivedWeightKg)
          ).toFixed(2);
        case 'finishedRolls':
          return Number(q.finishedRolls || 0).toLocaleString('en-IN');
        default:
          return '—';
      }
    };

    const getQualityTotalCellValue = (key: string) => {
      switch (key) {
        case 'sr':
          return '';
        case 'yarnQuality':
          return 'TOTAL';
        case 'deliveredWeightKg':
          return totalDelivered.toFixed(2);
        case 'allowableLossKg':
          return totalAllowableLoss.toFixed(2);
        case 'receivedWeightKg':
          return totalReceived.toFixed(2);
        case 'pendingWithoutShortage':
          return totalPendingWithout.toFixed(2);
        case 'pendingWithShortage':
          return totalPendingWith.toFixed(2);
        case 'finishedRolls':
          return totalRollsRecd.toLocaleString('en-IN');
        default:
          return '';
      }
    };

    const qualityBody: any[] = qualityList.map((q, idx) =>
      activeQualityCols.map((c) => getQualityCellValue(q, c.key, idx)),
    );

    // Total row
    qualityBody.push(activeQualityCols.map((c) => getQualityTotalCellValue(c.key)));

    autoTable(doc, {
      head: qualityHead,
      body: qualityBody,
      startY: finalY + 3,
      theme: 'grid',
      headStyles: {
        fillColor: [146, 113, 79], // #92714F Muted Bronze
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9.2,
      },
      columnStyles: qualityColStyles,
      styles: {
        fontSize: 9,
        cellPadding: 2.6,
        textColor: [24, 20, 18],
      },
      didParseCell: (data) => {
        if (data.row.index === qualityBody.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
          data.cell.styles.textColor = [15, 23, 42];
        }
      },
    });
  }

  // Section 3: Processed Yarn Received by TPM Summary
  const tpmList =
    balances.tpmWiseReceived && balances.tpmWiseReceived.length > 0
      ? balances.tpmWiseReceived
      : deriveTpmSummaryFromQuality(qualityList, totalReceived);

  if (tpmList.length > 0) {
    let tpmY = (doc as any).lastAutoTable?.finalY || finalY;
    if (tpmY > 155) {
      doc.addPage('landscape');
      tpmY = 16;
    } else {
      tpmY += 8;
    }

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('3. PROCESSED YARN RECEIVED BY TPM SUMMARY', 14, tpmY);

    const tpmHead = [
      [
        'Sr',
        'Twist (TPM)',
        'Received Processed (KG)',
        'Finished Rolls Recd',
        'Avg Roll Wt (KG)',
        'Share %',
        'Quality & Denier Details',
      ],
    ];

    const tpmBody: any[] = tpmList.map((t, idx) => [
      idx + 1,
      `${t.tpm} TPM`,
      Number(t.receivedWeightKg).toFixed(2),
      Number(t.finishedRolls).toLocaleString('en-IN'),
      t.finishedRolls > 0 ? (t.receivedWeightKg / t.finishedRolls).toFixed(3) : '—',
      `${t.percentage}%`,
      t.qualities
        ?.map((q: any) => `${q.yarnQuality} (${q.denier}D)`)
        .join(', ') || '—',
    ]);

    // Total row
    tpmBody.push([
      '',
      'TOTAL',
      totalReceived.toFixed(2),
      totalRollsRecd.toLocaleString('en-IN'),
      totalRollsRecd > 0 ? (totalReceived / totalRollsRecd).toFixed(3) : '—',
      '100%',
      'All Received Finished Yarn',
    ]);

    autoTable(doc, {
      head: tpmHead,
      body: tpmBody,
      startY: tpmY + 3,
      theme: 'grid',
      headStyles: {
        fillColor: [73, 55, 43], // #49372B Espresso Brown
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9.2,
      },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        1: { cellWidth: 32, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 42, halign: 'right', fontStyle: 'bold' },
        3: { cellWidth: 32, halign: 'right' },
        4: { cellWidth: 30, halign: 'right' },
        5: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
        6: { cellWidth: 95, halign: 'left' },
      },
      styles: {
        fontSize: 9,
        cellPadding: 2.6,
        textColor: [24, 20, 18],
      },
      didParseCell: (data) => {
        if (data.row.index === tpmBody.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [240, 253, 244];
          data.cell.styles.textColor = [22, 101, 52];
        }
      },
    });
  }

  // Footer on all pages
  applyTfoLandscapeFooters(doc);

  doc.save(fileName);
}

export function exportTfoStockBalancesExcel(
  balances: TFOStockBalances,
  _factoryName: string,
  _partyFilterName?: string,
  selectedDeliveryCols?: Record<string, boolean>,
  selectedQualityCols?: Record<string, boolean>,
  fileName = 'TFO_Outstanding_Stock_Balance.xlsx',
) {
  const deliveryList = balances.deliveryWise || [];
  const qualityList = balances.qualityWise || [];

  const activeDelCols = DELIVERY_STOCK_COLUMNS.filter((c) =>
    selectedDeliveryCols ? selectedDeliveryCols[c.key] : c.defaultVisible,
  );

  const deliveryRows = deliveryList.map((d, idx) => {
    const rowObj: Record<string, any> = {};
    activeDelCols.forEach((col) => {
      switch (col.key) {
        case 'sr':
          rowObj['Sr No'] = idx + 1;
          break;
        case 'deliveryNumber':
          rowObj['Delivery No'] = d.deliveryNumber;
          break;
        case 'deliveryDate':
          rowObj['Date'] = d.deliveryDate ? formatDateDDMMYY(d.deliveryDate) : '—';
          break;
        case 'partyName':
          rowObj['TFO Party'] = d.partyName || 'Party';
          break;
        case 'specs':
          rowObj['Specification'] =
            d.items?.map((i) => `${i.yarnQuality} ${i.denier}D @ ${i.requiredTpm} TPM`).join('; ') || '—';
          break;
        case 'totalWeightKg':
          rowObj['Total Delivered (KG)'] = d.totalWeightKg;
          break;
        case 'shortagePercentage':
          rowObj['Shortage (%)'] = d.shortagePercentage ?? 0;
          break;
        case 'allowableLossKg':
          rowObj['Allowed Loss (KG)'] =
            d.allowableShortageKg ??
            ((Number(d.totalWeightKg || 0) * Number(d.shortagePercentage || 0)) / 100);
          break;
        case 'receivedWeightKg':
          rowObj['Received (KG)'] = d.receivedWeightKg || 0;
          break;
        case 'pendingWithoutShortage':
          rowObj['Pending Without Shortage (KG)'] =
            d.pendingWithoutShortageKg ??
            d.pendingWeightKg ??
            Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0));
          break;
        case 'pendingWithShortage':
          rowObj['Pending With Shortage (KG)'] =
            d.pendingWithShortageKg ??
            d.pendingWeightKg ??
            Math.max(0, d.totalWeightKg - (d.receivedWeightKg || 0));
          break;
        case 'receivedRolls':
          rowObj['Finished Rolls Received'] = d.receivedRolls || 0;
          break;
        case 'emptyRollsGiven':
          rowObj['Empty Rolls Note'] = d.emptyRollsGiven || 0;
          break;
        case 'status':
          rowObj['Status'] = d.status;
          break;
      }
    });
    return rowObj;
  });

  const activeQualCols = QUALITY_STOCK_COLUMNS.filter((c) =>
    selectedQualityCols ? selectedQualityCols[c.key] : c.defaultVisible,
  );

  const qualityRows = qualityList.map((q, idx) => {
    const rowObj: Record<string, any> = {};
    activeQualCols.forEach((col) => {
      switch (col.key) {
        case 'sr':
          rowObj['Sr No'] = idx + 1;
          break;
        case 'yarnQuality':
          rowObj['Yarn Quality'] = q.yarnQuality;
          break;
        case 'denier':
          rowObj['Denier'] = q.denier;
          break;
        case 'requiredTpm':
          rowObj['Required TPM'] = q.requiredTpm;
          break;
        case 'deliveredWeightKg':
          rowObj['Total Delivered (KG)'] = q.deliveredWeightKg;
          break;
        case 'allowableLossKg':
          rowObj['Allowed Loss (KG)'] = q.allowableShortageKg ?? 0;
          break;
        case 'receivedWeightKg':
          rowObj['Total Received (KG)'] = q.receivedWeightKg;
          break;
        case 'pendingWithoutShortage':
          rowObj['Pending Without Shortage (KG)'] =
            q.pendingWithoutShortageKg ??
            q.pendingWeightKg ??
            Math.max(0, q.deliveredWeightKg - q.receivedWeightKg);
          break;
        case 'pendingWithShortage':
          rowObj['Pending With Shortage (KG)'] =
            q.pendingWithShortageKg ??
            q.pendingWeightKg ??
            Math.max(0, q.deliveredWeightKg - q.receivedWeightKg);
          break;
        case 'finishedRolls':
          rowObj['Finished Rolls Received'] = q.finishedRolls || 0;
          break;
      }
    });
    return rowObj;
  });

  const totalReceived = deliveryList.reduce(
    (sum, d) => sum + (Number(d.receivedWeightKg) || 0),
    0,
  );

  const tpmList =
    balances.tpmWiseReceived && balances.tpmWiseReceived.length > 0
      ? balances.tpmWiseReceived
      : deriveTpmSummaryFromQuality(qualityList, totalReceived);

  const tpmRows = tpmList.map((t, idx) => ({
    'Sr No': idx + 1,
    'Twist Specification': `${t.tpm} TPM`,
    'Received Processed (KG)': t.receivedWeightKg,
    'Finished Rolls Recd': t.finishedRolls,
    'Avg Roll Wt (KG)':
      t.finishedRolls > 0 ? Number((t.receivedWeightKg / t.finishedRolls).toFixed(3)) : 0,
    'Share of Total (%)': `${t.percentage}%`,
    'Qualities & Deniers':
      t.qualities
        ?.map((q: any) => `${q.yarnQuality} (${q.denier}D: ${q.weightKg} KG)`)
        .join('; ') || '—',
  }));

  const workbook = XLSX.utils.book_new();
  const deliverySheet = XLSX.utils.json_to_sheet(deliveryRows);
  const qualitySheet = XLSX.utils.json_to_sheet(qualityRows);
  const tpmSheet = XLSX.utils.json_to_sheet(tpmRows);

  XLSX.utils.book_append_sheet(workbook, deliverySheet, 'Delivery-Wise Stock');
  XLSX.utils.book_append_sheet(workbook, qualitySheet, 'Quality Breakdown');
  XLSX.utils.book_append_sheet(workbook, tpmSheet, 'TPM Received Summary');
  XLSX.writeFile(workbook, fileName);
}
