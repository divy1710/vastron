import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import * as XLSX from 'xlsx';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import type {
  SizingOrder,
  SizingPipePickup,
  SizingDelivery,
  PipeMovementLedgerEntry,
} from '../types/sizing.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

function drawSizingHeader(
  doc: jsPDF,
  factoryName: string,
  subtitle: string,
  pillText: string,
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;

  doc.setFillColor(73, 55, 43); // #49372B
  doc.rect(0, 0, pageWidth, 27, 'F');

  doc.setFillColor(146, 113, 79);
  doc.ellipse(pageWidth - 4, -2, 24, 9, 'F');
  doc.setFillColor(196, 157, 107);
  doc.ellipse(pageWidth + 2, -4, 16, 7, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON — ${(factoryName || 'TEXTILE MANAGEMENT').toUpperCase()}`, margin, 10, {
    maxWidth: pageWidth - 90,
  });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(245, 235, 225);
  doc.text('Software by DevoTech Solutions', margin, 15);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(subtitle.toUpperCase(), margin, 22);

  const pillW = Math.max(54, doc.getTextWidth(pillText) + 12);
  const pillX = pageWidth - margin - pillW;
  doc.setFillColor(196, 157, 107);
  doc.roundedRect(pillX, 8, pillW, 11, 2.5, 2.5, 'F');
  doc.setTextColor(24, 20, 18);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(pillText, pillX + pillW / 2, 15, { align: 'center' });
}

function applySizingFooters(doc: jsPDF) {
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
      12,
      pageHeight - 9,
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 12, pageHeight - 9, { align: 'right' });

    doc.setFillColor(146, 113, 79);
    doc.rect(0, pageHeight - 5, pageWidth, 1.5, 'F');
    doc.setFillColor(73, 55, 43);
    doc.rect(0, pageHeight - 3.5, pageWidth, 3.5, 'F');
  }
}

export async function exportSingleOrderPDF(
  order: SizingOrder & any,
  pickups: SizingPipePickup[] = [],
  deliveries: SizingDelivery[] = [],
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('portrait');
  applyWatermarkToPdf(doc);

  const margin = 12;
  const contentWidth = doc.internal.pageSize.getWidth() - margin * 2; // 186mm

  const partyName =
    order.partyId?.name ||
    order.partyName ||
    order.partyNameSnapshot ||
    'Sizing Party';
  const partyPhone = order.partyId?.mobileNumber || '—';
  const partyContact = order.partyId?.contactPerson || '—';
  const partyGst = order.gstNumber || order.partyId?.gstNumber || '—';
  const partyAddress = order.partyId?.address || '—';

  const orderNumber = order.orderNumber || 'SIZING ORDER';
  const orderDate = order.orderDate ? formatDateDDMMYY(order.orderDate) : '—';
  const status = order.status || 'PENDING_PICKUP';

  const numberOfBeams = Number(order.numberOfBeams || 0);
  const totalPipesIssued = Number(order.totalEmptyPipesIssued || 0);
  const pendingPickup = Math.max(0, numberOfBeams - totalPipesIssued);
  const totalBeamsDelivered = Number(order.totalBeamsDelivered || 0);
  const pendingDelivery = Math.max(0, numberOfBeams - totalBeamsDelivered);
  const totalPipesReturned = Number(order.totalPipesReturned || 0);
  const pipesWithParty = Math.max(0, totalPipesIssued - totalPipesReturned);

  drawSizingHeader(
    doc,
    factoryName,
    'SIZING ORDER (SODA) & PIPE TRACKING CHALLAN',
    orderNumber,
  );

  // Order & Date/Status Metadata Strip
  const metaY = 31;
  doc.setFillColor(247, 245, 240);
  doc.setDrawColor(200, 188, 176);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, metaY, contentWidth, 9.5, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(24, 20, 18);
  doc.text(`Order No: ${orderNumber}`, margin + 4, metaY + 6.2);
  doc.line(margin + 60, metaY + 2, margin + 60, metaY + 7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Order Date: ${orderDate}`, margin + 64, metaY + 6.2);
  doc.line(margin + 120, metaY + 2, margin + 120, metaY + 7.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`Status: ${status}`, doc.internal.pageSize.getWidth() - margin - 4, metaY + 6.2, {
    align: 'right',
  });

  // Party & Spec Details
  autoTable(doc, {
    startY: 44,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      fontSize: 9.2,
      cellPadding: 3,
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
      valign: 'middle',
    },
    body: [
      [
        { content: 'Sizing Party:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        partyName,
        { content: 'GST Number:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        partyGst,
      ],
      [
        { content: 'Contact Person:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        `${partyContact} (${partyPhone})`,
        { content: 'Address:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        partyAddress,
      ],
      [
        { content: 'Item Name:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        order.itemName || '—',
        { content: 'Pipe Size:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        order.pipeSize || '—',
      ],
      [
        { content: 'Ends:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        String(order.ends || '—'),
        { content: 'Width:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        order.width || '—',
      ],
      [
        { content: 'Beams / Pipes Req.:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        `${numberOfBeams} Beams`,
        { content: 'Length (Meters):', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        `${(order.lengthMeters || 0).toLocaleString()} m`,
      ],
      [
        { content: 'Rate (Rs.):', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        `Rs. ${order.rate || 0}`,
        { content: 'Remarks:', styles: { fontStyle: 'bold', fillColor: [250, 248, 245] } },
        order.remarks || '—',
      ],
    ],
  });

  // Balance Metrics Summary Table
  let currentY = (doc as any).lastAutoTable.finalY + 6;
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(73, 55, 43);
  doc.text('LIVE PIPE & BEAM BALANCES', margin, currentY);

  autoTable(doc, {
    startY: currentY + 3,
    margin: { left: margin, right: margin },
    theme: 'grid',
    styles: {
      fontSize: 9.2,
      cellPadding: 3,
      halign: 'center',
      valign: 'middle',
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
      fontStyle: 'bold',
    },
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.8,
      halign: 'center',
    },
    head: [['Pipes Req.', 'Pipes Given', 'Pending Pickup', 'Beams Deliv.', 'Pending Deliv.', 'Pipes Ret.', 'With Party']],
    body: [
      [
        `${numberOfBeams}`,
        `${totalPipesIssued}`,
        `${pendingPickup}`,
        `${totalBeamsDelivered}`,
        `${pendingDelivery}`,
        `${totalPipesReturned}`,
        `${pipesWithParty}`,
      ],
    ],
  });

  // Empty Pipe Pickups Section
  currentY = (doc as any).lastAutoTable.finalY + 6;
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(73, 55, 43);
  doc.text(`EMPTY PIPE PICKUPS (${pickups.length})`, margin, currentY);

  if (pickups.length > 0) {
    autoTable(doc, {
      startY: currentY + 3,
      margin: { left: margin, right: margin, bottom: 18 },
      theme: 'grid',
      styles: {
        fontSize: 9.2,
        cellPadding: 2.8,
        halign: 'center',
        valign: 'middle',
        textColor: [24, 20, 18],
        lineColor: [208, 198, 186],
        lineWidth: 0.25,
      },
      headStyles: {
        fillColor: [73, 55, 43],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      alternateRowStyles: { fillColor: [250, 248, 245] },
      head: [['Date', 'Challan #', 'Tempo #', 'Qty', 'Pipe Numbers', 'Remarks']],
      body: pickups.map((p) => [
        p.pickupDate ? formatDateDDMMYY(p.pickupDate) : '—',
        p.challanNumber || '—',
        p.tempoNumber || '—',
        String(p.numberOfPipes || p.pipeNumbers?.length || 0),
        p.pipeNumbers?.join(', ') || '—',
        p.remarks || '—',
      ]),
    });
    currentY = (doc as any).lastAutoTable.finalY + 6;
  } else {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(61, 49, 42);
    doc.text('No empty pipe pickups recorded yet.', margin, currentY + 5.5);
    currentY += 11;
  }

  // Sized Beam Deliveries Section
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(73, 55, 43);
  doc.text(`SIZED BEAM DELIVERIES (${deliveries.length})`, margin, currentY);

  if (deliveries.length > 0) {
    autoTable(doc, {
      startY: currentY + 3,
      margin: { left: margin, right: margin, bottom: 18 },
      theme: 'grid',
      styles: {
        fontSize: 9.2,
        cellPadding: 2.8,
        halign: 'center',
        valign: 'middle',
        textColor: [24, 20, 18],
        lineColor: [208, 198, 186],
        lineWidth: 0.25,
      },
      headStyles: {
        fillColor: [73, 55, 43],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      alternateRowStyles: { fillColor: [250, 248, 245] },
      head: [['Date', 'Challan #', 'Tempo #', 'Beams', 'Length (m)', 'Returned Pipes', 'Remarks']],
      body: deliveries.map((d) => [
        d.deliveryDate ? formatDateDDMMYY(d.deliveryDate) : '—',
        d.deliveryChallanNumber || '—',
        d.tempoNumber || '—',
        String(d.numberOfBeamsDelivered || 0),
        `${(d.lengthReceivedMeters || 0).toLocaleString()} m`,
        d.pipeNumbersReturned?.join(', ') || '—',
        d.remarks || '—',
      ]),
    });
    currentY = (doc as any).lastAutoTable.finalY + 6;
  } else {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(61, 49, 42);
    doc.text('No sized beam deliveries received yet.', margin, currentY + 5.5);
    currentY += 11;
  }

  // Section C: Original WhatsApp Message
  // Section C: Original WhatsApp Message (rendered via html2canvas so emojis, ₹, and Unicode render verbatim)
  if (order.originalMessage && order.originalMessage.length > 0) {
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '760px';
    container.style.padding = '16px 20px';
    container.style.backgroundColor = '#FAF8F5';
    container.style.border = '1.5px solid #D0C6BA';
    container.style.borderRadius = '10px';
    container.style.boxSizing = 'border-box';
    container.style.fontFamily =
      "Arial, 'Noto Sans Gujarati', 'Noto Sans Devanagari', 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";

    const heading = document.createElement('div');
    heading.textContent = 'ORIGINAL SIZING ORDER MESSAGE (WHATSAPP RECORD):';
    heading.style.fontSize = '14px';
    heading.style.fontWeight = '700';
    heading.style.color = '#49372B';
    heading.style.marginBottom = '10px';

    const bodyPre = document.createElement('pre');
    bodyPre.textContent = order.originalMessage;
    bodyPre.style.margin = '0';
    bodyPre.style.whiteSpace = 'pre-wrap';
    bodyPre.style.wordBreak = 'break-word';
    bodyPre.style.fontFamily =
      "Arial, 'Noto Sans Gujarati', 'Noto Sans Devanagari', 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
    bodyPre.style.fontSize = '13.5px';
    bodyPre.style.lineHeight = '1.55';
    bodyPre.style.color = '#181412';

    container.appendChild(heading);
    container.appendChild(bodyPre);
    document.body.appendChild(container);

    try {
      const canvas = await html2canvas(container, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#FAF8F5',
      });
      const imgData = canvas.toDataURL('image/png');
      const imgH = (canvas.height / canvas.width) * contentWidth;
      const pageHeight = doc.internal.pageSize.getHeight();
      if (currentY + imgH > pageHeight - 16) {
        doc.addPage();
        currentY = 16;
      }
      doc.addImage(imgData, 'PNG', margin, currentY, contentWidth, imgH);
    } finally {
      document.body.removeChild(container);
    }
  }

  applySizingFooters(doc);
  doc.save(`${orderNumber}_Challan.pdf`);
}

export function exportPipeLedgerPDF(
  movements: PipeMovementLedgerEntry[],
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);

  drawSizingHeader(
    doc,
    factoryName,
    'SIZING — PIPE MOVEMENT AUDIT LEDGER',
    `${movements.length} MOVEMENTS`,
  );

  autoTable(doc, {
    startY: 31,
    margin: { left: 12, right: 12, bottom: 18 },
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 2.8,
      halign: 'center',
      valign: 'middle',
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9.2,
      halign: 'center',
      cellPadding: 3,
    },
    alternateRowStyles: { fillColor: [250, 248, 245] },
    head: [['Date', 'Pipe #', 'Type', 'Sizing Party', 'Order #', 'Ref Type', 'Tempo #', 'Challan #', 'Remarks']],
    body: movements.map((m) => {
      const partyName =
        typeof m.partyId === 'object' && m.partyId !== null
          ? (m.partyId as any).name
          : (m as any).partyName || '—';
      const orderNum =
        typeof m.orderId === 'object' && m.orderId !== null
          ? (m.orderId as any).orderNumber
          : (m as any).orderNumber || '—';
      return [
        m.movementDate ? formatDateDDMMYY(m.movementDate) : '—',
        m.pipeNumber,
        m.movementType,
        partyName,
        orderNum,
        m.referenceType,
        m.tempoNumber || '—',
        m.challanNumber || '—',
        m.remarks || '—',
      ];
    }),
  });

  applySizingFooters(doc);
  doc.save(`Pipe_Movement_Ledger_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportOrdersReportPDF(
  orders: SizingOrder[],
  title: string = 'SIZING ORDERS REPORT',
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);

  drawSizingHeader(doc, factoryName, title.toUpperCase(), `${orders.length} ORDERS`);

  autoTable(doc, {
    startY: 31,
    margin: { left: 12, right: 12, bottom: 18 },
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.6,
      halign: 'center',
      valign: 'middle',
      textColor: [24, 20, 18],
      lineColor: [208, 198, 186],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: [73, 55, 43],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
      cellPadding: 2.8,
    },
    alternateRowStyles: { fillColor: [250, 248, 245] },
    head: [
      [
        'Order #',
        'Date',
        'Company',
        'Item',
        'Pipe Size',
        'Ends',
        'Beams',
        'Pipes Given',
        'Pending Pickup',
        'Beams Rcvd',
        'Pending Beams',
        'Pipes Returned',
        'With Party',
        'Status',
      ],
    ],
    body: orders.map((o) => {
      const partyName =
        typeof o.partyId === 'object' && o.partyId !== null
          ? (o.partyId as any).name
          : (o as any).partyName || (o as any).partyNameSnapshot || '—';
      const beamsReq = Number(o.numberOfBeams || 0);
      const pipesGiven = Number(o.totalEmptyPipesIssued || 0);
      const pendingPickup = Math.max(0, beamsReq - pipesGiven);
      const beamsDelivered = Number(o.totalBeamsDelivered || 0);
      const pendingDelivery = Math.max(0, beamsReq - beamsDelivered);
      const pipesReturned = Number(o.totalPipesReturned || 0);
      const pipesWithParty = Math.max(0, pipesGiven - pipesReturned);

      return [
        o.orderNumber,
        o.orderDate ? formatDateDDMMYY(o.orderDate) : '—',
        partyName,
        o.itemName,
        o.pipeSize,
        String(o.ends || 0),
        String(beamsReq),
        String(pipesGiven),
        String(pendingPickup),
        String(beamsDelivered),
        String(pendingDelivery),
        String(pipesReturned),
        String(pipesWithParty),
        o.status,
      ];
    }),
  });

  applySizingFooters(doc);
  doc.save(`${title.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportSizingOrdersExcel(orders: SizingOrder[], fileName: string = 'Sizing_Orders') {
  const rows = orders.map((o) => {
    const partyName =
      typeof o.partyId === 'object' && o.partyId !== null
        ? (o.partyId as any).name
        : (o as any).partyName || (o as any).partyNameSnapshot || '—';
    const beamsReq = Number(o.numberOfBeams || 0);
    const pipesGiven = Number(o.totalEmptyPipesIssued || 0);
    const pendingPickup = Math.max(0, beamsReq - pipesGiven);
    const beamsDelivered = Number(o.totalBeamsDelivered || 0);
    const pendingDelivery = Math.max(0, beamsReq - beamsDelivered);
    const pipesReturned = Number(o.totalPipesReturned || 0);
    const pipesWithParty = Math.max(0, pipesGiven - pipesReturned);

    return {
      'Order Number': o.orderNumber,
      'Order Date': o.orderDate ? formatDateDDMMYY(o.orderDate) : '',
      'Company Name': partyName,
      'GST Number': o.gstNumber || '',
      'Item Name': o.itemName,
      'Pipe Size': o.pipeSize,
      'Ends': o.ends,
      'Width': o.width,
      'Number of Beams': beamsReq,
      'Length (Meters)': o.lengthMeters,
      'Rate (₹)': o.rate,
      'Empty Pipes Given': pipesGiven,
      'Pending Pickup': pendingPickup,
      'Beams Delivered': beamsDelivered,
      'Pending Delivery': pendingDelivery,
      'Pipes Returned': pipesReturned,
      'Pipes With Party': pipesWithParty,
      'Status': o.status,
      'Remarks': o.remarks || '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sizing Orders');
  XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportPipeLedgerExcel(movements: PipeMovementLedgerEntry[], fileName: string = 'Pipe_Ledger') {
  const rows = movements.map((m) => {
    const partyName =
      typeof m.partyId === 'object' && m.partyId !== null
        ? (m.partyId as any).name
        : (m as any).partyName || '—';
    const orderNum =
      typeof m.orderId === 'object' && m.orderId !== null
        ? (m.orderId as any).orderNumber
        : (m as any).orderNumber || '—';

    return {
      'Date': m.movementDate ? formatDateDDMMYY(m.movementDate) : '',
      'Pipe Number': m.pipeNumber,
      'Movement Type': m.movementType,
      'Sizing Company': partyName,
      'Order Number': orderNum,
      'Reference Type': m.referenceType,
      'Tempo Number': m.tempoNumber || '',
      'Challan Number': m.challanNumber || '',
      'Remarks': m.remarks || '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Pipe Ledger');
  XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
