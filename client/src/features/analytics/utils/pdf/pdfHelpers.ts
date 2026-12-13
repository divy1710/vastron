import jsPDF from 'jspdf';
import type { SmartInsight } from '../../types/analytics.types';
import { applyWatermarkToPdf } from '@/utils/pdfWatermark';
import { formatDateDDMMYY } from '@/utils/dateFormat';

export interface BaseReportOptions {
  title: string;
  factoryName?: string;
  factoryLogo?: string | null;
  factoryTimezone?: string;
  startDate: string;
  endDate: string;
  shift: string;
  orientation?: 'portrait' | 'landscape';
  extraFilters?: Array<{ label: string; value: string }>;
}

export interface MetricCardItem {
  label: string;
  value: string;
  subtext?: string;
}

/**
 * Draws the company logo emblem (or image data url) at specified (x, y) coordinates.
 * Returns the width of the drawn logo in mm.
 */
export function drawCompanyLogo(
  doc: jsPDF,
  x: number,
  y: number,
  size = 12,
  logoDataUrl?: string | null,
): number {
  let drawnImage = false;
  if (logoDataUrl && typeof logoDataUrl === 'string' && logoDataUrl.startsWith('data:image')) {
    try {
      const format =
        logoDataUrl.includes('image/jpeg') || logoDataUrl.includes('image/jpg') ? 'JPEG' : 'PNG';
      doc.addImage(logoDataUrl, format, x, y, size, size);
      drawnImage = true;
    } catch {
      drawnImage = false;
    }
  }

  if (!drawnImage) {
    // High-resolution vector emblem matching SBKT loom weave
    doc.setFillColor(29, 78, 216); // #1d4ed8
    doc.roundedRect(x, y, size, size, 2.5, 2.5, 'F');
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.55);

    // Weave grid
    const s = size;
    // Horizontal weft lines
    doc.line(x + s * 0.25, y + s * 0.38, x + s * 0.75, y + s * 0.38);
    doc.line(x + s * 0.25, y + s * 0.50, x + s * 0.75, y + s * 0.50);
    doc.line(x + s * 0.25, y + s * 0.62, x + s * 0.75, y + s * 0.62);
    // Vertical warp lines
    doc.line(x + s * 0.38, y + s * 0.26, x + s * 0.38, y + s * 0.74);
    doc.line(x + s * 0.62, y + s * 0.26, x + s * 0.62, y + s * 0.74);
  }

  return size;
}

/**
 * Captures an SVG-based Recharts chart container as a high-resolution PNG Data URL.
 * Gracefully returns null if container or SVG is unavailable or errored.
 */
export async function captureChartImage(elementId: string): Promise<string | null> {
  const container = document.getElementById(elementId);
  if (!container) return null;

  const svg = container.querySelector('svg');
  if (!svg) return null;

  return new Promise((resolve) => {
    try {
      const rect = svg.getBoundingClientRect();
      const width = rect.width || 800;
      const height = rect.height || 350;

      const clonedSvg = svg.cloneNode(true) as SVGElement;
      clonedSvg.setAttribute('width', String(width));
      clonedSvg.setAttribute('height', String(height));
      clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

      const xml = new XMLSerializer().serializeToString(clonedSvg);
      const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      const img = new Image();
      img.onload = () => {
        try {
          const scale = 2; // High-res for sharp PDF display
          const canvas = document.createElement('canvas');
          canvas.width = width * scale;
          canvas.height = height * scale;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }

          // Solid white background
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0);

          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };

      img.src = url;
    } catch {
      resolve(null);
    }
  });
}

/**
 * Formats a date string 'YYYY-MM-DD' into human friendly format e.g. '21 Oct 2026'
 */
export function formatFriendlyDate(dateStr: string): string {
  return formatDateDDMMYY(dateStr, dateStr);
}

/**
 * Format timestamp in factory-local timezone
 */
export function formatReportTimestamp(timezone = 'Asia/Kolkata'): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
  } catch {
    return new Date().toLocaleString('en-IN');
  }
}

/**
 * Human-friendly shift label
 */
export function formatShiftLabel(shift: string): string {
  if (shift === 'ALL') return 'Combined (Day & Night)';
  if (shift === 'DAY') return 'Day Shift (11 hrs: 08:00 AM - 07:00 PM)';
  if (shift === 'NIGHT') return 'Night Shift (13 hrs: 07:00 PM - 08:00 AM)';
  return shift;
}

/**
 * Initializes a structured jsPDF document with standardized headers, metadata block, and rules.
 */
export function createBasePdfReport(options: BaseReportOptions): {
  doc: jsPDF;
  pageWidth: number;
  pageHeight: number;
  startContentY: number;
} {
  const orientation = options.orientation || 'portrait';
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  });

  // Apply VASTRON background watermark to every page
  applyWatermarkToPdf(doc);

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  const factory = (options.factoryName || 'Shree Brahmanikrupa Textile').toUpperCase();
  const tz = options.factoryTimezone || 'Asia/Kolkata';

  // 0. Company Logo (rendered directly before company name)
  const logoX = 14;
  const logoY = 9.5;
  const logoSize = 12; // 12mm x 12mm
  drawCompanyLogo(doc, logoX, logoY, logoSize, options.factoryLogo);

  const textX = logoX + logoSize + 3.5;

  // 1. Factory Title & Brand Header (20-22px eq -> 16pt bold, high-contrast dark text)
  doc.setFontSize(16);
  doc.setTextColor(24, 20, 18); // high-contrast dark ink
  doc.setFont('helvetica', 'bold');
  doc.text(`VASTRON  —  ${factory}`, textX, 14);

  // 1b. Official Branding Line
  doc.setFontSize(9);
  doc.setTextColor(61, 49, 42); // high-contrast dark bronze-charcoal
  doc.setFont('helvetica', 'normal');
  doc.text('Textile Manufacturing Management  |  Software by DevoTech Solutions', textX, 19);

  // 2. Report Subheading (16-18px eq -> 12.5pt bold)
  doc.setFontSize(12.5);
  doc.setTextColor(48, 37, 31);
  doc.setFont('helvetica', 'bold');
  doc.text(options.title.toUpperCase(), textX, 24.5);

  // 3. Metadata row
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(48, 37, 31);

  const dateRangeText = `Period: ${formatFriendlyDate(options.startDate)} – ${formatFriendlyDate(options.endDate)}`;
  const shiftText = `Shift: ${formatShiftLabel(options.shift)}`;
  const generatedText = `Generated: ${formatReportTimestamp(tz)} (${tz})`;

  let curY = 32;

  if (orientation === 'landscape') {
    doc.text(dateRangeText, 14, 28);
    doc.text(shiftText, 105, 28);
    doc.text(generatedText, pageWidth - 14, 28, { align: 'right' });
    curY = 33;
  } else {
    // In Portrait, stack cleanly into 2 lines so long dates, shifts, and timestamps never collide
    doc.text(dateRangeText, 14, 28);
    doc.text(generatedText, pageWidth - 14, 28, { align: 'right' });
    doc.text(shiftText, 14, 33);
    curY = 37.5;
  }

  // 4. Extra filters if any (e.g. Machine, Threshold)
  if (options.extraFilters && options.extraFilters.length > 0) {
    const extraText = options.extraFilters.map((f) => `${f.label}: ${f.value}`).join('   |   ');
    const extraLines = doc.splitTextToSize(extraText, pageWidth - 28) as string[];
    doc.text(extraLines, 14, curY);
    curY += extraLines.length * 4.2 + 1;
  }

  // 5. Divider
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.4);
  doc.line(14, curY, pageWidth - 14, curY);

  return {
    doc,
    pageWidth,
    pageHeight,
    startContentY: curY + 5,
  };
}

/**
 * Draws a clean row/grid of metric cards with labels, bold values, and optional subtexts.
 */
export function drawMetricCards(
  doc: jsPDF,
  startY: number,
  cards: MetricCardItem[],
  pageWidth: number,
  maxColumns = 4,
): number {
  if (cards.length === 0) return startY;

  const count = cards.length;
  const cols = Math.min(count, maxColumns);
  const rows = Math.ceil(count / cols);

  const marginX = 14;
  const availableWidth = pageWidth - marginX * 2;
  const gap = 3;
  const cardWidth = (availableWidth - gap * (cols - 1)) / cols;
  const cardHeight = 23;

  let currentY = startY;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const index = r * cols + c;
      if (index >= count) break;
      const card = cards[index]!;
      const cardX = marginX + c * (cardWidth + gap);
      const cardY = currentY + r * (cardHeight + gap);
      const innerWidth = cardWidth - 6;

      // Card Background & Border
      doc.setFillColor(248, 250, 252); // slate-50
      doc.roundedRect(cardX, cardY, cardWidth, cardHeight, 1.5, 1.5, 'F');
      doc.setDrawColor(190, 198, 208);
      doc.roundedRect(cardX, cardY, cardWidth, cardHeight, 1.5, 1.5, 'S');

      // Label (wrapped cleanly inside card width)
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(61, 49, 42);
      const labelLines = doc.splitTextToSize(card.label.toUpperCase(), innerWidth) as string[];
      doc.text(labelLines.slice(0, 2), cardX + 3, cardY + 4.8);

      const valueY = labelLines.length > 1 ? cardY + 14.2 : cardY + 13;

      // Value (16-18px eq -> 12.5pt bold)
      doc.setFontSize(12.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(24, 20, 18);
      doc.text(card.value, cardX + 3, valueY, { maxWidth: innerWidth });

      // Subtext
      if (card.subtext) {
        doc.setFontSize(7.8);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(48, 37, 31);
        doc.text(card.subtext, cardX + 3, cardY + 19.5, { maxWidth: innerWidth });
      }
    }
  }

  return currentY + rows * (cardHeight + gap) + 4;
}

/**
 * Draws a section heading
 */
export function drawSectionHeading(doc: jsPDF, title: string, y: number): number {
  doc.setFontSize(12.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(24, 20, 18);
  doc.text(title.toUpperCase(), 14, y);
  return y + 5.5;
}

/**
 * Draws Smart Insights in a structured box
 */
export function drawSmartInsightsBox(
  doc: jsPDF,
  startY: number,
  insights: SmartInsight[],
  pageWidth: number,
): number {
  if (!insights || insights.length === 0) return startY;

  let y = drawSectionHeading(doc, 'Smart Operational Insights', startY);

  const marginX = 14;
  const boxWidth = pageWidth - marginX * 2;

  for (const ins of insights) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    const wrappedDesc = doc.splitTextToSize(ins.description, boxWidth - 8) as string[];
    const boxHeight = Math.max(15, 10 + wrappedDesc.length * 4.2 + 2);

    // Check page overflow
    if (y + boxHeight > doc.internal.pageSize.getHeight() - 18) {
      doc.addPage();
      y = 15;
    }

    doc.setFillColor(240, 249, 255); // sky-50
    doc.setDrawColor(186, 230, 253); // sky-200
    doc.roundedRect(marginX, y, boxWidth, boxHeight, 1.5, 1.5, 'FD');

    // Title & Metric
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(12, 74, 110); // high-contrast dark sky
    const titleMaxWidth = ins.metric ? boxWidth - 45 : boxWidth - 8;
    doc.text(`* ${ins.title}`, marginX + 3.5, y + 5.5, { maxWidth: titleMaxWidth });

    if (ins.metric) {
      doc.setFontSize(9.5);
      doc.text(`[${ins.metric}]`, marginX + boxWidth - 3.5, y + 5.5, { align: 'right' });
    }

    // Description
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(24, 20, 18);
    doc.text(wrappedDesc, marginX + 3.5, y + 10.5);

    y += boxHeight + 2.5;
  }

  return y + 2;
}

/**
 * Embeds chart image onto PDF
 */
export function embedChartImage(
  doc: jsPDF,
  startY: number,
  chartDataUrl: string | null,
  chartTitle: string,
  pageWidth: number,
  pageHeight: number,
): number {
  if (!chartDataUrl) return startY;

  let y = drawSectionHeading(doc, chartTitle, startY);

  const marginX = 14;
  const availableWidth = pageWidth - marginX * 2;
  const maxChartHeight = 76; // mm

  let drawW = availableWidth;
  let drawH = 65;
  try {
    const props = doc.getImageProperties(chartDataUrl);
    if (props?.width && props?.height) {
      const aspect = props.width / props.height;
      drawW = availableWidth;
      drawH = drawW / aspect;
      if (drawH > maxChartHeight) {
        drawH = maxChartHeight;
        drawW = drawH * aspect;
      }
    }
  } catch {
    drawW = availableWidth;
    drawH = 65;
  }

  if (y + drawH > pageHeight - 20) {
    doc.addPage();
    y = 15;
    y = drawSectionHeading(doc, chartTitle, y);
  }

  try {
    const drawX = marginX + (availableWidth - drawW) / 2;
    doc.addImage(chartDataUrl, 'PNG', drawX, y, drawW, drawH);
    return y + drawH + 6;
  } catch (err) {
    console.warn('Failed to embed chart image:', err);
    return y;
  }
}

/**
 * Applies professional page numbering ("Page X of Y") and confidentiality footer to all pages.
 */
export function applyPdfPageNumbersAndFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(48, 37, 31); // high-contrast dark footer

    // Footer divider
    doc.setDrawColor(190, 180, 168);
    doc.setLineWidth(0.35);
    doc.line(14, pageHeight - 11, pageWidth - 14, pageHeight - 11);

    // Left note (Brand & Mandatory Credit)
    doc.text('VASTRON  |  Software by DevoTech Solutions', 14, pageHeight - 6);

    // Right page number
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
  }
}
