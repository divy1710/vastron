import jsPDF from 'jspdf';

/**
 * Detects document/cheque borders against corner background color and crops excess margin.
 * Falls back safely to the original canvas if no clear border is detected.
 */
function autoCropCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  if (w < 40 || h < 40) return source;

  const ctx = source.getContext('2d');
  if (!ctx) return source;

  const { data } = ctx.getImageData(0, 0, w, h);

  // Sample 4 corners to estimate background color
  const samplePoints = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const [sx, sy] of samplePoints) {
    const idx = (sy * w + sx) * 4;
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  const threshold = 32; // Color distance threshold from corner background
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  // Step by 2px for fast processing on mobile devices
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const idx = (y * w + x) * 4;
      const diff =
        Math.abs(data[idx] - bgR) +
        Math.abs(data[idx + 1] - bgG) +
        Math.abs(data[idx + 2] - bgB);
      if (diff > threshold * 2.2) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const cropW = maxX - minX;
  const cropH = maxY - minY;
  // Safety check: only apply crop if it covers a reasonable portion (25% - 96%)
  const areaRatio = (cropW * cropH) / (w * h);
  if (cropW <= 40 || cropH <= 40 || areaRatio < 0.25 || areaRatio > 0.96) {
    return source;
  }

  // Add 2% padding around detected document bounds
  const padX = Math.round(cropW * 0.02);
  const padY = Math.round(cropH * 0.02);
  const sx = Math.max(0, minX - padX);
  const sy = Math.max(0, minY - padY);
  const sw = Math.min(w - sx, cropW + padX * 2);
  const sh = Math.min(h - sy, cropH + padY * 2);

  const cropped = document.createElement('canvas');
  cropped.width = sw;
  cropped.height = sh;
  const cctx = cropped.getContext('2d');
  if (!cctx) return source;
  cctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
  return cropped;
}

async function loadImageToCanvas(file: File, maxDimension = 1600): Promise<HTMLCanvasElement> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to decode image'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return canvas;
}

/**
 * Compresses (and optionally auto-crops) a bill photo and converts it into a compact PDF.
 * Prevents HTTP 413 Payload Too Large errors from high-res phone camera photos.
 */
export async function processBillImageToPdf(
  file: File,
  options: { autoCrop?: boolean } = { autoCrop: true },
): Promise<File> {
  let canvas = await loadImageToCanvas(file, 1600);
  if (options.autoCrop) {
    canvas = autoCropCanvas(canvas);
  }

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.82);
  const isLandscape = canvas.width > canvas.height;

  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 16;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;
  const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
  const drawW = canvas.width * ratio;
  const drawH = canvas.height * ratio;
  const x = (pageW - drawW) / 2;
  const y = (pageH - drawH) / 2;

  doc.addImage(jpegDataUrl, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');

  const pdfBlob = doc.output('blob');
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'bill';
  return new File([pdfBlob], `${baseName}.pdf`, { type: 'application/pdf' });
}

/**
 * Compresses (and optionally auto-crops) a cheque photo to keep uploads fast and under proxy limits.
 */
export async function processChequeImageFile(
  file: File,
  options: { autoCrop?: boolean } = { autoCrop: true },
): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  let canvas = await loadImageToCanvas(file, 1600);
  if (options.autoCrop) {
    canvas = autoCropCanvas(canvas);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode compressed image'))),
      'image/jpeg',
      0.85,
    );
  });

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'cheque';
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
}
