import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { IndividualAttendanceReport, SalaryReportResponse, SalaryReportItem } from '../types/payroll.types';
import { ROLE_DISPLAY_NAMES, SALARY_TYPE_DISPLAY_NAMES, EmployeeRole } from '../types/payroll.types';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';

// ─────────────────────────────────────────────────────────────────────────────
// IMAGE LOADING & SCALING HELPERS
// ─────────────────────────────────────────────────────────────────────────────

async function loadImageDataUrl(url: string): Promise<{ dataUrl: string; width: number; height: number } | null> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth || img.width || 100;
          canvas.height = img.naturalHeight || img.height || 100;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
          resolve({ dataUrl, width: canvas.width, height: canvas.height });
        } catch (e) {
          console.warn('Canvas export error:', e);
          resolve(null);
        }
      };
      img.onerror = () => {
        resolve(null);
      };
      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

function fitImageDimensions(
  imgW: number,
  imgH: number,
  maxW: number,
  maxH: number,
): { width: number; height: number } {
  if (!imgW || !imgH) return { width: maxW, height: maxH };
  const aspect = imgW / imgH;
  let targetW = maxW;
  let targetH = maxW / aspect;
  if (targetH > maxH) {
    targetH = maxH;
    targetW = maxH * aspect;
  }
  return { width: targetW, height: targetH };
}

async function drawHeaderCompanyLogo(
  doc: jsPDF,
  logoSrc: string | null | undefined,
  x: number,
  y: number,
  size: number = 16,
): Promise<void> {
  let drawn = false;
  if (logoSrc && typeof logoSrc === 'string') {
    if (logoSrc.startsWith('data:image')) {
      try {
        const format = logoSrc.includes('image/png') ? 'PNG' : 'JPEG';
        doc.addImage(logoSrc, format, x, y, size, size);
        drawn = true;
      } catch {
        drawn = false;
      }
    } else {
      try {
        const imgObj = await loadImageDataUrl(logoSrc);
        if (imgObj) {
          const dims = fitImageDimensions(imgObj.width, imgObj.height, size, size);
          const posX = x + (size - dims.width) / 2;
          const posY = y + (size - dims.height) / 2;
          doc.addImage(imgObj.dataUrl, 'PNG', posX, posY, dims.width, dims.height);
          drawn = true;
        }
      } catch {
        drawn = false;
      }
    }
  }

  if (!drawn) {
    // Elegant SBKT textile loom weave logo
    doc.setFillColor(37, 99, 235); // royal blue #2563eb
    doc.roundedRect(x, y, size, size, 2.5, 2.5, 'F');
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.55);

    const s = size;
    // Weft lines (horizontal)
    doc.line(x + s * 0.22, y + s * 0.36, x + s * 0.78, y + s * 0.36);
    doc.line(x + s * 0.22, y + s * 0.5, x + s * 0.78, y + s * 0.5);
    doc.line(x + s * 0.22, y + s * 0.64, x + s * 0.78, y + s * 0.64);
    // Warp lines (vertical)
    doc.line(x + s * 0.36, y + s * 0.22, x + s * 0.36, y + s * 0.78);
    doc.line(x + s * 0.64, y + s * 0.22, x + s * 0.64, y + s * 0.78);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// INDIVIDUAL ATTENDANCE REPORT EXPORT
// ─────────────────────────────────────────────────────────────────────────────

function applyPayrollPdfFooter(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 8, pageWidth - 14, pageHeight - 8);
    doc.text('VASTRON  |  Software by Shree Brahmanikrupa Textile', 14, pageHeight - 4.5);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 4.5, { align: 'right' });
  }
}

export async function exportIndividualAttendancePDF(
  report: IndividualAttendanceReport,
  factoryName: string,
  startDate: string,
  endDate: string,
  options?: { includePhoto?: boolean; factoryLogo?: string | null },
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Apply VASTRON background watermark to every page
  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Company Logo in Header
  const logoX = 14;
  const logoY = 6;
  const logoSize = 16;
  await drawHeaderCompanyLogo(doc, options?.factoryLogo, logoX, logoY, logoSize);

  const textX = logoX + logoSize + 4; // 34mm

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON — ${(factoryName || 'TEXTILE MANAGEMENT').toUpperCase()}`, textX, 12);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text('Software by Shree Brahmanikrupa Textile', textX, 16);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Individual Attendance & Upad Report (${startDate} to ${endDate})`, textX, 21.5);

  // Employee Information Card
  const cardX = 14;
  const cardY = 33;
  const cardW = pageWidth - 28;
  const cardH = 36;
  doc.setFillColor(248, 250, 252); // slate-50
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.35);
  doc.roundedRect(cardX, cardY, cardW, cardH, 2, 2, 'FD');

  // Framed Employee Photo Box on Right
  const photoBoxW = 24;
  const photoBoxH = 29;
  const photoBoxX = pageWidth - 14 - photoBoxW - 3.5;
  const photoBoxY = 36.5;

  // Vertical divider between text and photo
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(164, 35.5, 164, 66.5);

  // Photo Frame
  doc.setFillColor(241, 245, 249); // slate-100
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.35);
  doc.roundedRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH, 1.5, 1.5, 'FD');

  let photoDrawn = false;
  if (options?.includePhoto && (report.employee.photoUrl || report.employee.photo)) {
    const photoSrc = report.employee.photoUrl || report.employee.photo || '';
    const imgObj = await loadImageDataUrl(photoSrc);
    if (imgObj) {
      const dims = fitImageDimensions(imgObj.width, imgObj.height, photoBoxW - 1, photoBoxH - 1);
      const posX = photoBoxX + (photoBoxW - dims.width) / 2;
      const posY = photoBoxY + (photoBoxH - dims.height) / 2;
      doc.addImage(imgObj.dataUrl, 'JPEG', posX, posY, dims.width, dims.height);
      photoDrawn = true;
    }
  }

  if (!photoDrawn) {
    // Professional initial avatar placeholder
    doc.setFillColor(226, 232, 240); // slate-200
    doc.circle(photoBoxX + photoBoxW / 2, photoBoxY + photoBoxH / 2 - 2, 8, 'F');
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    const initials = (report.employee.name || 'E')
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    doc.text(initials, photoBoxX + photoBoxW / 2, photoBoxY + photoBoxH / 2 + 1.2, { align: 'center' });
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text('Profile Photo', photoBoxX + photoBoxW / 2, photoBoxY + photoBoxH - 2.5, { align: 'center' });
  }

  // Employee Details (Constrained to left area <= 162mm to completely avoid overlap)
  doc.setTextColor(15, 23, 42); // slate-900
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`${report.employee.name} (${report.employee.employeeId})`, 18, 41);

  // Column 1 at x = 18; Column 2 at x = 86
  doc.setFontSize(8.5);

  // Row 1 (y = 48)
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Role:', 18, 48);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(ROLE_DISPLAY_NAMES[report.employee.role] || report.employee.role, 30, 48);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Mobile:', 86, 48);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(report.employee.mobileNumber || 'N/A', 100, 48);

  // Row 2 (y = 54.5)
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Joining Date:', 18, 54.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(report.employee.joiningDate || 'N/A', 40, 54.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Salary Scheme:', 86, 54.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(
    SALARY_TYPE_DISPLAY_NAMES[report.employee.salaryConfig.salaryType] || 'Standard Scheme',
    110,
    54.5,
  );

  // Row 3 (y = 61)
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Status:', 18, 61);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(16, 185, 129); // green-600
  doc.text(report.employee.employmentStatus || 'ACTIVE', 32, 61);

  const rateText =
    report.employee.salaryConfig.salaryType === 'KARIGAR_MACHINE_BASED'
      ? `Rs. ${report.employee.salaryConfig.perMachineRate || 0} / machine`
      : `Rs. ${report.employee.salaryConfig.dailyRate || 0} / day`;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Scheme Rate:', 86, 61);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(rateText, 108, 61);

  // Summary KPI Cards (Horizontal layout)
  const startY = 74;
  const colW = (pageWidth - 28 - 12) / 4;

  const kpis = [
    { label: 'Present Days', val: `${report.summary.totalPresentDays} d`, color: [16, 185, 129] },
    { label: 'Absent Days', val: `${report.summary.absent} d`, color: [244, 63, 94] },
    { label: 'Gross Salary', val: `Rs. ${report.summary.totalGrossSalary.toLocaleString('en-IN')}`, color: [59, 130, 246] },
    { label: 'Upad Taken', val: `Rs. ${report.summary.totalUpad.toLocaleString('en-IN')}`, color: [245, 158, 11] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * (colW + 4);
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, startY, colW, 15, 1.5, 1.5, 'FD');

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 4, startY + 5);

    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.val, x + 4, startY + 11.5);
  });

  // Table of Records
  const cleanPdfText = (text: string | null | undefined): string => {
    if (!text) return '-';
    const sanitized = String(text)
      .replace(/₹/g, 'Rs. ')
      .replace(/[^\x00-\x7F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!sanitized) return '-';
    return sanitized.replace(/(\S{25})(?=\S)/g, '$1 ');
  };

  const tableData = report.dateRecords.map((r, i) => [
    i + 1,
    r.date,
    r.shift || '-',
    r.status || '-',
    r.machineCount !== undefined ? r.machineCount : '-',
    `Rs. ${(r.grossSalary || 0).toFixed(2)}`,
    r.upad > 0 ? `Rs. ${r.upad.toLocaleString('en-IN')}` : '-',
    cleanPdfText(r.notes),
  ]);

  autoTable(doc, {
    startY: 94,
    margin: { left: 14, right: 14 },
    tableWidth: 182,
    head: [['#', 'Date', 'Shift', 'Status', 'Machines', 'Gross', 'Upad', 'Notes / Reason']],
    body: tableData,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontStyle: 'normal',
      fontSize: 7.5,
      cellPadding: 2,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 8,
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 22, halign: 'center' },
      2: { cellWidth: 15, halign: 'center' },
      3: { cellWidth: 16, halign: 'center' },
      4: { cellWidth: 16, halign: 'center' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 22, halign: 'right' },
      7: { cellWidth: 61, overflow: 'linebreak' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  applyPayrollPdfFooter(doc);
  doc.save(`Attendance_${report.employee.employeeId}_${startDate}_to_${endDate}.pdf`);
}

export function exportIndividualAttendanceExcel(
  report: IndividualAttendanceReport,
  factoryName: string,
  startDate: string,
  endDate: string,
): void {
  const wsData = [
    [`VASTRON — ${factoryName || 'Textile Management'}`],
    ['Software by Shree Brahmanikrupa Textile'],
    [`Individual Attendance & Upad Report: ${report.employee.name} (${report.employee.employeeId})`],
    [`Period: ${startDate} to ${endDate}`],
    [`Role: ${ROLE_DISPLAY_NAMES[report.employee.role] || report.employee.role}`, `Mobile: ${report.employee.mobileNumber || 'N/A'}`],
    [],
    ['SUMMARY'],
    ['Present Days Equivalent', report.summary.totalPresentDays],
    ['Absent Days', report.summary.absent],
    ['Total Karigar Machines', report.summary.totalMachineCount ?? 'N/A'],
    ['Gross Salary (Rs.)', report.summary.totalGrossSalary],
    ['Total Upad (Rs.)', report.summary.totalUpad],
    [],
    ['Date', 'Shift', 'Status', 'Machines', 'Gross Salary (Rs.)', 'Upad (Rs.)', 'Notes / Reason'],
    ...report.dateRecords.map((r) => [
      r.date,
      r.shift || '-',
      r.status || '-',
      r.machineCount !== undefined ? r.machineCount : '',
      r.grossSalary || 0,
      r.upad || 0,
      r.notes || '',
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Attendance_Report');
  XLSX.writeFile(wb, `Attendance_${report.employee.employeeId}_${startDate}_${endDate}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// INDIVIDUAL SALARY SLIP EXPORT (PDF & EXCEL)
// ─────────────────────────────────────────────────────────────────────────────

export async function exportIndividualSalarySlipPDF(
  item: SalaryReportItem,
  period: string,
  factoryName: string,
  options?: { includePhoto?: boolean; factoryLogo?: string | null },
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  // Apply VASTRON background watermark to every page
  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Title Banner
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Company Logo in Header
  const logoX = 14;
  const logoY = 6;
  const logoSize = 16;
  await drawHeaderCompanyLogo(doc, options?.factoryLogo, logoX, logoY, logoSize);

  const textX = logoX + logoSize + 4; // 34mm

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON — ${(factoryName || 'TEXTILE MANAGEMENT').toUpperCase()}`, textX, 12);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text('Software by Shree Brahmanikrupa Textile', textX, 16);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`MONTHLY SALARY SLIP — Period: ${period}`, textX, 21.5);

  // Employee Information Card
  const cardX = 14;
  const cardY = 33;
  const cardW = pageWidth - 28;
  const cardH = 36;
  doc.setFillColor(248, 250, 252); // slate-50
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.35);
  doc.roundedRect(cardX, cardY, cardW, cardH, 2, 2, 'FD');

  // Framed Employee Photo Box on Right
  const photoBoxW = 24;
  const photoBoxH = 29;
  const photoBoxX = pageWidth - 14 - photoBoxW - 3.5;
  const photoBoxY = 36.5;

  // Vertical divider between text and photo
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(164, 35.5, 164, 66.5);

  // Photo Frame
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH, 1.5, 1.5, 'FD');

  let photoDrawn = false;
  if (options?.includePhoto && (item.photoUrl || item.photo)) {
    const photoSrc = item.photoUrl || item.photo || '';
    const imgObj = await loadImageDataUrl(photoSrc);
    if (imgObj) {
      const dims = fitImageDimensions(imgObj.width, imgObj.height, photoBoxW - 1, photoBoxH - 1);
      const posX = photoBoxX + (photoBoxW - dims.width) / 2;
      const posY = photoBoxY + (photoBoxH - dims.height) / 2;
      doc.addImage(imgObj.dataUrl, 'JPEG', posX, posY, dims.width, dims.height);
      photoDrawn = true;
    }
  }

  if (!photoDrawn) {
    // Professional initial avatar placeholder
    doc.setFillColor(226, 232, 240); // slate-200
    doc.circle(photoBoxX + photoBoxW / 2, photoBoxY + photoBoxH / 2 - 2, 8, 'F');
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    const initials = (item.name || 'E')
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    doc.text(initials, photoBoxX + photoBoxW / 2, photoBoxY + photoBoxH / 2 + 1.2, { align: 'center' });
    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text('Profile Photo', photoBoxX + photoBoxW / 2, photoBoxY + photoBoxH - 2.5, { align: 'center' });
  }

  // Employee Details (Constrained left area)
  doc.setTextColor(15, 23, 42); // slate-900
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`${item.name} (${item.employeeCode})`, 18, 41);

  doc.setFontSize(8.5);

  // Row 1 (y = 48)
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Role:', 18, 48);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(ROLE_DISPLAY_NAMES[item.role] || item.role, 30, 48);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Employment:', 86, 48);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(16, 185, 129);
  doc.text(item.employmentStatus || 'ACTIVE', 108, 48);

  // Row 2 (y = 54.5)
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Salary Scheme:', 18, 54.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(SALARY_TYPE_DISPLAY_NAMES[item.salaryConfig.salaryType] || 'Standard', 42, 54.5);

  const rateText =
    item.salaryConfig.salaryType === 'KARIGAR_MACHINE_BASED'
      ? `Rs. ${item.salaryConfig.perMachineRate || 0} / machine`
      : `Rs. ${item.salaryConfig.dailyRate || 0} / day`;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Scheme Rate:', 86, 54.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(rateText, 108, 54.5);

  // Row 3 (y = 61)
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Gross Mode:', 18, 61);
  doc.setFont('helvetica', 'bold');
  if (item.salary.isGrossOverridden) {
    doc.setTextColor(217, 119, 6); // amber-600
    doc.text(`Manual Override (${item.salary.grossEarnedOverrideBy || 'Admin'})`, 38, 61);
  } else {
    doc.setTextColor(37, 99, 235); // blue-600
    doc.text('System Calculated', 38, 61);
  }

  // Attendance Metrics Cards
  const startY = 74;
  const colW = (pageWidth - 28 - 12) / 4;

  const cards = [
    {
      label: 'Full Days (D/N)',
      val: `${item.attendance.dayPresent + item.attendance.nightPresent} d`,
      color: [16, 185, 129],
    },
    {
      label: 'Half Days (DH/NH)',
      val: `${item.attendance.dayHalf + item.attendance.nightHalf} d`,
      color: [245, 158, 11],
    },
    { label: 'Absent Days', val: `${item.attendance.absent} d`, color: [244, 63, 94] },
    {
      label: item.role === EmployeeRole.KARIGAR ? 'Total Looms' : 'Present Equivalent',
      val:
        item.role === EmployeeRole.KARIGAR && item.attendance.totalMachineCount !== undefined
          ? `${item.attendance.totalMachineCount} looms`
          : `${item.attendance.totalPresentEquivalent.toFixed(1)} d`,
      color: [6, 182, 212],
    },
  ];

  cards.forEach((card, idx) => {
    const x = 14 + idx * (colW + 4);
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, startY, colW, 15, 1.5, 1.5, 'FD');

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 4, startY + 5);

    doc.setFontSize(10.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(card.color[0], card.color[1], card.color[2]);
    doc.text(card.val, x + 4, startY + 11.5);
  });

  // Financial Breakdown Table
  const breakdownRows: Array<[string, string, string]> = [
    [
      'Auto-Calculated Gross Earned',
      `Rs. ${item.salary.calculatedGrossSalary.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      '-',
    ],
  ];

  if (item.salary.isGrossOverridden) {
    const diff = item.salary.grossSalary - item.salary.calculatedGrossSalary;
    breakdownRows.push([
      `Manual Gross Override (${diff >= 0 ? '+' : ''}Rs. ${diff.toFixed(2)}) [Overridden by ${
        item.salary.grossEarnedOverrideBy || 'Admin'
      }]`,
      `Rs. ${item.salary.grossSalary.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      '-',
    ]);
  }

  breakdownRows.push([
    'Total Gross Salary Earned',
    `Rs. ${item.salary.grossSalary.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    '-',
  ]);

  if (item.salary.advanceDeductions && item.salary.advanceDeductions.length > 0) {
    item.salary.advanceDeductions.forEach((adv) => {
      const d = new Date(adv.advanceDate);
      const dateStr = !isNaN(d.getTime())
        ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
        : '';
      const label = dateStr
        ? `Advance Deduction (${dateStr}${adv.notes ? ` - ${adv.notes}` : ''})`
        : 'Advance Deduction';
      breakdownRows.push([
        label,
        '-',
        `Rs. ${adv.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      ]);
    });

    if (item.salary.advanceDeductions.length > 1) {
      breakdownRows.push([
        'Total Advance Deductions',
        '-',
        `Rs. ${item.salary.advanceDeduction.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
      ]);
    }
  } else {
    breakdownRows.push([
      'Advance Deduction (Allocated Upad Repayment)',
      '-',
      item.salary.advanceDeduction > 0
        ? `Rs. ${item.salary.advanceDeduction.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
        : 'Rs. 0.00',
    ]);
  }

  if (item.salary.otherDeductions > 0) {
    breakdownRows.push([
      'Other Deductions',
      '-',
      `Rs. ${item.salary.otherDeductions.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    ]);
  }

  breakdownRows.push([
    'NET SALARY PAYABLE',
    '-',
    `Rs. ${item.salary.netPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
  ]);

  autoTable(doc, {
    startY: 94,
    margin: { left: 14, right: 14 },
    tableWidth: 182,
    head: [['Salary Head / Description', 'Earnings (Rs.)', 'Deductions (Rs.)']],
    body: breakdownRows,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      overflow: 'linebreak',
    },
    columnStyles: {
      0: { cellWidth: 110, overflow: 'linebreak' },
      1: { cellWidth: 36, halign: 'right' },
      2: { cellWidth: 36, halign: 'right' },
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  let curY = (doc as any).lastAutoTable?.finalY || 160;

  // Payment Reconciliation Section
  const totalPaid = item.salary.totalPaid || 0;
  const remainingBalance = item.salary.remainingBalance !== undefined
    ? item.salary.remainingBalance
    : Math.max(0, item.salary.netPayable - totalPaid);
  const paymentStatus = item.salary.paymentStatus || (totalPaid >= item.salary.netPayable - 0.01 && totalPaid > 0 ? 'PAID' : totalPaid > 0 ? 'PARTIALLY PAID' : 'UNPAID');

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, curY + 6, pageWidth - 28, 14, 1.5, 1.5, 'FD');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Payment Status:', 18, curY + 12);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  if (paymentStatus === 'PAID') {
    doc.setTextColor(16, 185, 129); // green
  } else if (paymentStatus === 'PARTIALLY PAID') {
    doc.setTextColor(217, 119, 6); // amber
  } else {
    doc.setTextColor(225, 29, 72); // rose
  }
  doc.text(paymentStatus, 46, curY + 12);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Total Paid:', 90, curY + 12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(`Rs. ${totalPaid.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 108, curY + 12);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Balance Due:', 148, curY + 12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(remainingBalance > 0 ? 225 : 16, remainingBalance > 0 ? 29 : 185, remainingBalance > 0 ? 72 : 129);
  doc.text(`Rs. ${remainingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 170, curY + 12);

  curY += 24;

  // Payment Transactions Subtable if any exist
  if (item.salary.payments && item.salary.payments.length > 0) {
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text('Payment Transactions', 14, curY);

    const paymentRows = item.salary.payments.map((p) => [
      p.paymentDate,
      p.paymentMethod,
      p.transactionReference || p.chequeNumber || '—',
      p.recordedByName || 'Authorized Staff',
      `Rs. ${p.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
    ]);

    autoTable(doc, {
      startY: curY + 3,
      head: [['Payment Date', 'Method', 'Reference / Cheque', 'Recorded By', 'Amount (Rs.)']],
      body: paymentRows,
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        cellPadding: 2,
      },
      headStyles: {
        fillColor: [51, 65, 85], // slate-700
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    curY = (doc as any).lastAutoTable?.finalY || curY + 30;
  }

  // Note on Upad
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(100, 116, 139);
  doc.text(
    `* Total Upad taken during month: Rs. ${item.salary.upadPaidInPeriod.toLocaleString(
      'en-IN',
    )}. Advances are deducted only as scheduled.`,
    14,
    curY + 7,
  );

  // Signatures
  const sigY = curY + 26;
  doc.setDrawColor(148, 163, 184);
  doc.line(20, sigY, 70, sigY);
  doc.line(pageWidth - 70, sigY, pageWidth - 20, sigY);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Employee Signature', 26, sigY + 5);
  doc.text('Authorized Signatory', pageWidth - 64, sigY + 5);

  const cleanCode = item.employeeCode.replace(/[^a-zA-Z0-9_-]/g, '');
  applyPayrollPdfFooter(doc);
  doc.save(`Salary_Slip_${cleanCode}_${period}.pdf`);
}

export function exportIndividualSalarySlipExcel(
  item: SalaryReportItem,
  period: string,
  factoryName: string,
): void {
  const wsData = [
    [`VASTRON — ${factoryName || 'Textile Management'}`],
    ['Software by Shree Brahmanikrupa Textile'],
    [`Salary Slip / Payment Advice — Period: ${period}`],
    [],
    ['Employee Details'],
    ['Employee ID', item.employeeCode],
    ['Name', item.name],
    ['Role', ROLE_DISPLAY_NAMES[item.role] || item.role],
    ['Salary Scheme', SALARY_TYPE_DISPLAY_NAMES[item.salaryConfig.salaryType]],
    ['Status', item.employmentStatus],
    [],
    ['Attendance Summary'],
    ['Full Days (D/N)', item.attendance.dayPresent + item.attendance.nightPresent],
    ['Half Days (DH/NH)', item.attendance.dayHalf + item.attendance.nightHalf],
    ['Absent Days', item.attendance.absent],
    ['Present Days Equivalent', item.attendance.totalPresentEquivalent],
    ['Karigar Looms', item.attendance.totalMachineCount ?? 'N/A'],
    [],
    ['Salary Computation'],
    ['Calculated Gross Salary (Rs.)', item.salary.calculatedGrossSalary],
    ['Gross Overridden?', item.salary.isGrossOverridden ? 'YES' : 'NO'],
    ['Effective Gross Salary (Rs.)', item.salary.grossSalary],
    ['Total Allocated Advance Deduction (Rs.)', item.salary.advanceDeduction],
    ...(item.salary.advanceDeductions && item.salary.advanceDeductions.length > 0
      ? item.salary.advanceDeductions.map((adv) => {
          const d = new Date(adv.advanceDate);
          const dateStr = !isNaN(d.getTime())
            ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
            : '';
          return [`  - Advance Deduction (${dateStr}${adv.notes ? `: ${adv.notes}` : ''}) (Rs.)`, adv.amount];
        })
      : []),
    ['Other Deductions (Rs.)', item.salary.otherDeductions],
    ['NET SALARY PAYABLE (Rs.)', item.salary.netPayable],
    ['Total Upad Paid in Period (Rs.)', item.salary.upadPaidInPeriod],
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Salary_Slip');
  XLSX.writeFile(wb, `SalarySlip_${item.employeeCode}_${period}.xlsx`);
}

// ─────────────────────────────────────────────────────────────────────────────
// MONTHLY SALARY REPORT EXPORT
// ─────────────────────────────────────────────────────────────────────────────

export async function exportSalaryReportPDF(
  report: SalaryReportResponse,
  factoryName: string,
  options?: { factoryLogo?: string | null },
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Apply VASTRON background watermark to every page
  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Title
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, 26, 'F');

  // Company Logo in Header
  const logoX = 14;
  const logoY = 5;
  const logoSize = 16;
  await drawHeaderCompanyLogo(doc, options?.factoryLogo, logoX, logoY, logoSize);

  const textX = logoX + logoSize + 4; // 34mm

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON — ${(factoryName || 'TEXTILE MANAGEMENT').toUpperCase()}`, textX, 11);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text('Software by Shree Brahmanikrupa Textile', textX, 15);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`Monthly Salary Statement & Payroll Report — Period: ${report.period}`, textX, 20.5);

  // Summary Cards
  const startY = 32;
  const colW = (pageWidth - 28 - 16) / 5;

  const kpis = [
    { label: 'Total Employees', val: `${report.summary.totalEmployees}`, color: [100, 116, 139] },
    { label: 'Total Gross Salary', val: `Rs. ${report.summary.totalGross.toLocaleString('en-IN')}`, color: [59, 130, 246] },
    { label: 'Allocated Advance Deduction', val: `Rs. ${report.summary.totalDeductions.toLocaleString('en-IN')}`, color: [239, 68, 68] },
    { label: 'Total Net Payable', val: `Rs. ${report.summary.totalNet.toLocaleString('en-IN')}`, color: [16, 185, 129] },
    { label: 'Upad Taken in Period', val: `Rs. ${report.summary.totalUpadPaidInPeriod.toLocaleString('en-IN')}`, color: [245, 158, 11] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * (colW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, startY, colW, 16, 1.5, 1.5, 'FD');

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label, x + 4, startY + 5);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.val, x + 4, startY + 12);
  });

  // Table
  const tableData = report.employees.map((e, idx) => [
    idx + 1,
    e.employeeCode,
    e.name,
    ROLE_DISPLAY_NAMES[e.role] || e.role,
    e.attendance.totalPresentEquivalent.toFixed(1),
    e.attendance.absent,
    e.attendance.totalMachineCount !== undefined ? e.attendance.totalMachineCount : '-',
    `${e.salary.grossSalary.toLocaleString('en-IN')}${e.salary.isGrossOverridden ? ' *' : ''}`,
    `Rs. ${e.salary.upadPaidInPeriod.toLocaleString('en-IN')}`,
    `Rs. ${e.salary.advanceDeduction.toLocaleString('en-IN')}`,
    `Rs. ${e.salary.netPayable.toLocaleString('en-IN')}`,
  ]);

  autoTable(doc, {
    startY: 53,
    head: [
      [
        '#',
        'Emp ID',
        'Name',
        'Role',
        'Present (d)',
        'Absent',
        'Machines',
        'Gross Salary (Rs.)',
        'Upad in Month',
        'Adv. Deduction',
        'Net Payable',
      ],
    ],
    body: tableData,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      7: { fontStyle: 'bold', textColor: [37, 99, 235] },
      9: { textColor: [220, 38, 38] },
      10: { fontStyle: 'bold', textColor: [16, 185, 129] },
    },
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 180;
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(148, 163, 184);
  doc.text('* Indicates Gross Earned was manually overridden by authorized supervisor.', 14, finalY + 6);

  applyPayrollPdfFooter(doc);
  doc.save(`Salary_Report_${report.period}.pdf`);
}

export function exportSalaryReportExcel(
  report: SalaryReportResponse,
  factoryName: string,
): void {
  const wsData = [
    [`VASTRON — ${factoryName || 'Textile Management'}`],
    ['Software by Shree Brahmanikrupa Textile'],
    [`Monthly Salary Statement — Period: ${report.period}`],
    [],
    ['SUMMARY'],
    ['Total Employees', report.summary.totalEmployees],
    ['Total Gross Salary (Rs.)', report.summary.totalGross],
    ['Allocated Advance Deduction (Rs.)', report.summary.totalDeductions],
    ['Total Net Payable (Rs.)', report.summary.totalNet],
    ['Total Upad Paid in Period (Rs.)', report.summary.totalUpadPaidInPeriod],
    [],
    [
      'Emp ID',
      'Name',
      'Role',
      'Salary Scheme',
      'Present Days',
      'Absent Days',
      'Karigar Machines',
      'Gross Salary (Rs.)',
      'Gross Overridden',
      'Upad in Month (Rs.)',
      'Advance Deduction (Rs.)',
      'Net Payable (Rs.)',
    ],
    ...report.employees.map((e) => [
      e.employeeCode,
      e.name,
      ROLE_DISPLAY_NAMES[e.role] || e.role,
      SALARY_TYPE_DISPLAY_NAMES[e.salaryConfig.salaryType] || e.salaryConfig.salaryType,
      e.attendance.totalPresentEquivalent,
      e.attendance.absent,
      e.attendance.totalMachineCount ?? '',
      e.salary.grossSalary,
      e.salary.isGrossOverridden ? 'YES (OVERRIDDEN)' : 'NO (CALCULATED)',
      e.salary.upadPaidInPeriod,
      e.salary.advanceDeduction,
      e.salary.netPayable,
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Salary_Statement');
  XLSX.writeFile(wb, `Salary_Report_${report.period}.xlsx`);
}
