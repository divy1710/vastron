import type jsPDF from 'jspdf';

/**
 * Generates an inline SVG watermark data URL with VASTRON and Software by DevoTech Solutions.
 */
function buildWatermarkSvgDataUrl(width: number, height: number): string {
  const cx = Math.round(width / 2);
  const cy = Math.round(height / 2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <g transform="translate(${cx}, ${cy}) rotate(-30)" text-anchor="middle" font-family="Inter, Arial, sans-serif">
    <text x="0" y="-12" font-size="68" font-weight="800" letter-spacing="10" fill="#49372B" fill-opacity="0.06">VASTRON</text>
    <text x="0" y="24" font-size="18" font-weight="600" letter-spacing="2" fill="#92714F" fill-opacity="0.08">Software by DevoTech Solutions</text>
  </g>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Embedded SVG watermark data URLs (portrait & landscape) for HTML/CSS PDF backgrounds.
 * Zero-latency, offline-capable, and branded as Software by DevoTech Solutions.
 */
export const VASTRON_WATERMARK_PORTRAIT_DATA_URL = buildWatermarkSvgDataUrl(794, 1123);
export const VASTRON_WATERMARK_LANDSCAPE_DATA_URL = buildWatermarkSvgDataUrl(1123, 794);

/**
 * Legacy alias for backwards compatibility
 */
export const VASTRON_WATERMARK_DATA_URL = VASTRON_WATERMARK_LANDSCAPE_DATA_URL;

/**
 * Draws the orientation-aware, crisp vector VASTRON + Software by DevoTech Solutions
 * watermark across the current page of a jsPDF document.
 */
export function drawWatermarkOnCurrentPage(doc: jsPDF): void {
  try {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const centerX = pageWidth / 2;
    const centerY = pageHeight / 2;

    doc.saveGraphicsState();
    const GStateCtor = (doc as any).GState;
    if (typeof GStateCtor === 'function') {
      doc.setGState(new GStateCtor({ opacity: 0.08 }));
    }

    doc.setTextColor(73, 55, 43); // #49372B Espresso Brown
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(46);
    doc.text('VASTRON', centerX, centerY - 4, { align: 'center', angle: 30 });

    doc.setTextColor(146, 113, 79); // #92714F Muted Bronze
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    doc.text('Software by DevoTech Solutions', centerX + 5, centerY + 9, {
      align: 'center',
      angle: 30,
    });

    doc.restoreGraphicsState();
  } catch (err) {
    console.warn('Failed to draw PDF background watermark:', err);
  }
}

/**
 * Applies the orientation-aware VASTRON watermark background to the initial page of a jsPDF document
 * and wraps doc.addPage so every subsequent page automatically gets the
 * background watermark drawn first before content or table cells are rendered.
 */
export function applyWatermarkToPdf(doc: jsPDF): void {
  // 1. Draw watermark immediately on page 1
  drawWatermarkOnCurrentPage(doc);

  // 2. Intercept addPage so any page added subsequently (manually or via autoTable)
  // gets the background watermark drawn first before any text or cells
  const origAddPage = doc.addPage.bind(doc);
  doc.addPage = function (...args: any[]) {
    const res = origAddPage(...args);
    drawWatermarkOnCurrentPage(doc);
    return res;
  };
}
