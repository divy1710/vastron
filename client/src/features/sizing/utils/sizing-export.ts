import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import type {
  SizingOrder,
  SizingPipePickup,
  SizingDelivery,
  PipeMovementLedgerEntry,
} from '../types/sizing.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export function exportSingleOrderPDF(
  order: SizingOrder & any,
  pickups: SizingPipePickup[] = [],
  deliveries: SizingDelivery[] = [],
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('portrait');
  applyWatermarkToPdf(doc);

  const partyName =
    order.partyId?.name ||
    (typeof order.partyId === 'string' ? order.partyId : 'Sizing Party');
  const partyPhone = order.partyId?.mobileNumber || '—';
  const partyContact = order.partyId?.contactPerson || '—';
  const partyGst = order.gstNumber || order.partyId?.gstNumber || '—';
  const partyAddress = order.partyId?.address || '—';

  const orderNumber = order.orderNumber || 'SIZING ORDER';
  const orderDate = order.orderDate
    ? formatDateDDMMYY(order.orderDate)
    : '—';
  const status = order.status || 'PENDING_PICKUP';

  const numberOfBeams = Number(order.numberOfBeams || 0);
  const totalPipesIssued = Number(order.totalEmptyPipesIssued || 0);
  const pendingPickup = Math.max(0, numberOfBeams - totalPipesIssued);
  const totalBeamsDelivered = Number(order.totalBeamsDelivered || 0);
  const pendingDelivery = Math.max(0, numberOfBeams - totalBeamsDelivered);
  const totalPipesReturned = Number(order.totalPipesReturned || 0);
  const pipesWithParty = Math.max(0, totalPipesIssued - totalPipesReturned);

  // Header
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text(factoryName.toUpperCase(), 14, 20);

  doc.setFontSize(11);
  doc.setTextColor(71, 85, 105); // slate-600
  doc.text('SIZING ORDER (SODA) & PIPE TRACKING CHALLAN', 14, 27);

  // Status Badge
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Order No: ${orderNumber}`, 140, 20);
  doc.text(`Date: ${orderDate}`, 140, 25);
  doc.text(`Status: ${status}`, 140, 30);

  doc.setDrawColor(203, 213, 225);
  doc.line(14, 34, 196, 34);

  // Party & Spec Details
  autoTable(doc, {
    startY: 38,
    theme: 'grid',
    styles: { fontSize: 9.5, cellPadding: 3.2, textColor: [24, 20, 18] },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
    body: [
      [
        { content: 'Sizing Party:', fontStyle: 'bold' },
        partyName,
        { content: 'GST Number:', fontStyle: 'bold' },
        partyGst,
      ],
      [
        { content: 'Contact Person:', fontStyle: 'bold' },
        `${partyContact} (${partyPhone})`,
        { content: 'Address:', fontStyle: 'bold' },
        partyAddress,
      ],
      [
        { content: 'Item Name:', fontStyle: 'bold' },
        order.itemName || '—',
        { content: 'Pipe Size:', fontStyle: 'bold' },
        order.pipeSize || '—',
      ],
      [
        { content: 'Ends:', fontStyle: 'bold' },
        String(order.ends || '—'),
        { content: 'Width:', fontStyle: 'bold' },
        order.width || '—',
      ],
      [
        { content: 'Beams / Pipes Required:', fontStyle: 'bold' },
        `${numberOfBeams} Beams`,
        { content: 'Length (Meters):', fontStyle: 'bold' },
        `${(order.lengthMeters || 0).toLocaleString()} m`,
      ],
      [
        { content: 'Rate (₹):', fontStyle: 'bold' },
        `₹${order.rate || 0}`,
        { content: 'Remarks:', fontStyle: 'bold' },
        order.remarks || '—',
      ],
    ],
  });

  // Balance Metrics Summary Table
  let currentY = (doc as any).lastAutoTable.finalY + 6;
  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  doc.text('LIVE PIPE & BEAM BALANCES', 14, currentY);

  autoTable(doc, {
    startY: currentY + 3,
    theme: 'plain',
    styles: { fontSize: 9.5, cellPadding: 3, halign: 'center', textColor: [24, 20, 18] },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    head: [['Pipes Required', 'Pipes Given', 'Pending Pickup', 'Beams Delivered', 'Pending Delivery', 'Pipes Returned', 'Pipes With Party']],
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
  doc.setFontSize(12);
  doc.text(`EMPTY PIPE PICKUPS (${pickups.length})`, 14, currentY);

  if (pickups.length > 0) {
    autoTable(doc, {
      startY: currentY + 3,
      styles: { fontSize: 9.5, cellPadding: 2.8, textColor: [24, 20, 18] },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255] },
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
    doc.setFontSize(8);
    doc.setTextColor(48, 37, 31);
    doc.text('No empty pipe pickups recorded yet.', 14, currentY + 5);
    currentY += 10;
  }

  // Sized Beam Deliveries Section
  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  doc.text(`SIZED BEAM DELIVERIES (${deliveries.length})`, 14, currentY);

  if (deliveries.length > 0) {
    autoTable(doc, {
      startY: currentY + 3,
      styles: { fontSize: 9.5, cellPadding: 2.8, textColor: [24, 20, 18] },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255] },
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
    doc.setFontSize(8);
    doc.setTextColor(48, 37, 31);
    doc.text('No sized beam deliveries received yet.', 14, currentY + 5);
    currentY += 10;
  }

  // Section C: Original WhatsApp Message
  if (order.originalMessage && order.originalMessage.trim()) {
    if (currentY > 230) {
      doc.addPage();
      currentY = 20;
    }
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('ORIGINAL SIZING ORDER MESSAGE (WHATSAPP RECORD):', 14, currentY);

    const splitText = doc.splitTextToSize(order.originalMessage.trim(), 180);
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(splitText, 14, currentY + 5);
  }

  doc.save(`${orderNumber}_Challan.pdf`);
}

export function exportPipeLedgerPDF(
  movements: PipeMovementLedgerEntry[],
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(factoryName.toUpperCase(), 14, 18);

  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text('PIPE MOVEMENT AUDIT LEDGER', 14, 24);
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 200, 24);

  autoTable(doc, {
    startY: 28,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
    head: [['Date', 'Pipe #', 'Type', 'Sizing Party', 'Order #', 'Ref Type', 'Tempo #', 'Challan #', 'Remarks']],
    body: movements.map((m) => {
      const partyName =
        typeof m.partyId === 'object' && m.partyId !== null
          ? (m.partyId as any).name
          : String(m.partyId || '—');
      const orderNum =
        typeof m.orderId === 'object' && m.orderId !== null
          ? (m.orderId as any).orderNumber
          : String(m.orderId || '—');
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

  doc.save(`Pipe_Movement_Ledger_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportOrdersReportPDF(
  orders: SizingOrder[],
  title: string = 'SIZING ORDERS REPORT',
  factoryName: string = 'Textile Management',
) {
  const doc = new jsPDF('landscape');
  applyWatermarkToPdf(doc);

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(factoryName.toUpperCase(), 14, 18);

  doc.setFontSize(12);
  doc.setTextColor(71, 85, 105);
  doc.text(title.toUpperCase(), 14, 24);
  doc.text(`Total Orders: ${orders.length}`, 220, 24);

  autoTable(doc, {
    startY: 28,
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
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
          : String(o.partyId || '—');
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

  doc.save(`${title.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportSizingOrdersExcel(orders: SizingOrder[], fileName: string = 'Sizing_Orders') {
  const rows = orders.map((o) => {
    const partyName =
      typeof o.partyId === 'object' && o.partyId !== null
        ? (o.partyId as any).name
        : String(o.partyId || '—');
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
        : String(m.partyId || '—');
    const orderNum =
      typeof m.orderId === 'object' && m.orderId !== null
        ? (m.orderId as any).orderNumber
        : String(m.orderId || '—');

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
