import React, { useEffect, useRef, useState } from 'react';
import { Crop, RotateCw, Check, X } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

interface ImageCropModalProps {
  isOpen: boolean;
  imageFile: File | null;
  title?: string;
  onCancel: () => void;
  onConfirm: (croppedFile: File) => void;
}

interface CropRect {
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  w: number; // percentage 5..100
  h: number; // percentage 5..100
}

type DragHandle = 'move' | 'nw' | 'ne' | 'sw' | 'se' | null;
type ScanFilter = 'original' | 'magic' | 'grayscale' | 'bw';

const SCAN_FILTERS: { id: ScanFilter; label: string }[] = [
  { id: 'original', label: 'Original' },
  { id: 'magic', label: 'Magic Color' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'bw', label: 'B&W' },
];

function computeLocalBackground(
  sourceCanvas: HTMLCanvasElement,
  width: number,
  height: number,
): Uint8ClampedArray | null {
  // Fast hardware-accelerated local illumination map via downsampled blur
  const smallW = Math.max(24, Math.round(width / 16));
  const smallH = Math.max(24, Math.round(height / 16));

  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = smallW;
  smallCanvas.height = smallH;
  const sctx = smallCanvas.getContext('2d');
  if (!sctx) return null;
  sctx.filter = 'blur(4px)';
  sctx.drawImage(sourceCanvas, 0, 0, smallW, smallH);

  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = width;
  bgCanvas.height = height;
  const bctx = bgCanvas.getContext('2d');
  if (!bctx) return null;
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(smallCanvas, 0, 0, width, height);

  return bctx.getImageData(0, 0, width, height).data;
}

function applyScanFilter(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  filter: ScanFilter,
): void {
  if (filter === 'original') return;

  const bgData =
    filter === 'magic' || filter === 'bw'
      ? computeLocalBackground(ctx.canvas, width, height)
      : null;

  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    if (filter === 'magic') {
      // CamScanner-style Magic Color:
      // 1. Divide by local background to remove shadows & uneven lighting
      const bgR = bgData ? Math.max(bgData[i], 30) : 230;
      const bgG = bgData ? Math.max(bgData[i + 1], 30) : 230;
      const bgB = bgData ? Math.max(bgData[i + 2], 30) : 230;

      let nr = Math.min(255, (r / bgR) * 250);
      let ng = Math.min(255, (g / bgG) * 250);
      let nb = Math.min(255, (b / bgB) * 250);

      // 2. Snap near-white paper pixels to pure white
      if (nr > 218 && ng > 218 && nb > 218) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        continue;
      }

      // 3. Contrast stretch & gentle saturation boost for crisp text + vivid stamps/ink
      const lum = 0.299 * nr + 0.587 * ng + 0.114 * nb;
      const contrast = 1.35;
      nr = Math.min(255, Math.max(0, (nr - 140) * contrast + 125));
      ng = Math.min(255, Math.max(0, (ng - 140) * contrast + 125));
      nb = Math.min(255, Math.max(0, (nb - 140) * contrast + 125));

      const sat = 1.28;
      d[i] = Math.min(255, Math.max(0, Math.round(lum + (nr - lum) * sat)));
      d[i + 1] = Math.min(255, Math.max(0, Math.round(lum + (ng - lum) * sat)));
      d[i + 2] = Math.min(255, Math.max(0, Math.round(lum + (nb - lum) * sat)));
    } else if (filter === 'grayscale') {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const stretched = Math.min(255, Math.max(0, (lum - 128) * 1.25 + 138));
      d[i] = stretched;
      d[i + 1] = stretched;
      d[i + 2] = stretched;
    } else if (filter === 'bw') {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const bgLum = bgData
        ? Math.max(30, 0.299 * bgData[i] + 0.587 * bgData[i + 1] + 0.114 * bgData[i + 2])
        : 220;
      const norm = (lum / bgLum) * 255;
      const val = norm > 205 ? 255 : norm < 155 ? 0 : Math.round(((norm - 155) / 50) * 255);
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  isOpen,
  imageFile,
  title = 'Crop Document Photo',
  onCancel,
  onConfirm,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [rotation, setRotation] = useState<number>(0);
  const [scanFilter, setScanFilter] = useState<ScanFilter>('original');
  const [crop, setCrop] = useState<CropRect>({ x: 5, y: 5, w: 90, h: 90 });
  const [processing, setProcessing] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    startCrop: CropRect;
  } | null>(null);

  // Build rotated preview URL whenever imageFile or rotation changes
  useEffect(() => {
    if (!isOpen || !imageFile) return;
    let active = true;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (!active) return;
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);

        const canvas = document.createElement('canvas');
        const isOddRot = rotation % 180 !== 0;
        canvas.width = isOddRot ? h : w;
        canvas.height = isOddRot ? w : h;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        applyScanFilter(ctx, canvas.width, canvas.height, scanFilter);

        setPreviewUrl(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(imageFile);

    return () => {
      active = false;
    };
  }, [isOpen, imageFile, rotation, scanFilter]);

  useEffect(() => {
    if (isOpen) {
      setRotation(0);
      setScanFilter('original');
      setCrop({ x: 5, y: 5, w: 90, h: 90 });
    }
  }, [isOpen, imageFile]);

  const handlePointerDown = (e: React.PointerEvent, handle: DragHandle) => {
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = ((e.clientX - dragRef.current.startX) / rect.width) * 100;
    const dy = ((e.clientY - dragRef.current.startY) / rect.height) * 100;
    const sc = dragRef.current.startCrop;
    const minSize = 12;

    let { x, y, w, h } = sc;

    switch (dragRef.current.handle) {
      case 'move':
        x = Math.max(0, Math.min(100 - w, sc.x + dx));
        y = Math.max(0, Math.min(100 - h, sc.y + dy));
        break;
      case 'nw': {
        const newX = Math.max(0, Math.min(sc.x + sc.w - minSize, sc.x + dx));
        const newY = Math.max(0, Math.min(sc.y + sc.h - minSize, sc.y + dy));
        w = sc.w + (sc.x - newX);
        h = sc.h + (sc.y - newY);
        x = newX;
        y = newY;
        break;
      }
      case 'ne': {
        const newY = Math.max(0, Math.min(sc.y + sc.h - minSize, sc.y + dy));
        w = Math.max(minSize, Math.min(100 - sc.x, sc.w + dx));
        h = sc.h + (sc.y - newY);
        y = newY;
        break;
      }
      case 'sw': {
        const newX = Math.max(0, Math.min(sc.x + sc.w - minSize, sc.x + dx));
        w = sc.w + (sc.x - newX);
        h = Math.max(minSize, Math.min(100 - sc.y, sc.h + dy));
        x = newX;
        break;
      }
      case 'se':
        w = Math.max(minSize, Math.min(100 - sc.x, sc.w + dx));
        h = Math.max(minSize, Math.min(100 - sc.y, sc.h + dy));
        break;
    }

    setCrop({ x, y, w, h });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleApplyCrop = async (useFull = false) => {
    if (!previewUrl || !imageFile) return;
    setProcessing(true);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error('Failed to load preview'));
        i.src = previewUrl;
      });

      const sx = useFull ? 0 : Math.round((crop.x / 100) * img.width);
      const sy = useFull ? 0 : Math.round((crop.y / 100) * img.height);
      const sw = useFull ? img.width : Math.max(10, Math.round((crop.w / 100) * img.width));
      const sh = useFull ? img.height : Math.max(10, Math.round((crop.h / 100) * img.height));

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sw, sh);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to export cropped image'))),
          'image/jpeg',
          0.85,
        );
      });

      const baseName = imageFile.name.replace(/\.[^.]+$/, '') || 'photo';
      const outFile = new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
      onConfirm(outFile);
    } finally {
      setProcessing(false);
    }
  };

  if (!isOpen || !imageFile) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-xs">
      <div
        className={`w-full max-w-2xl max-h-[94vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-[#181310] border-stone-800'
        }`}
      >
        <div
          className={`px-4 py-3 border-b flex items-center justify-between ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-[#251E19] border-stone-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <Crop size={16} className={isLight ? 'text-[#49372B]' : 'text-emerald-400'} />
            <span className="text-sm font-bold">{title}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                isLight ? 'border-[#D8CEC3] text-[#49372B]' : 'border-stone-700 text-stone-200'
              }`}
            >
              <RotateCw size={13} />
              <span>Rotate</span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Filter Bar (CamScanner-style) */}
        <div
          className={`px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-[#1f1915] border-stone-800'
          }`}
        >
          <span className="text-[11px] font-semibold text-slate-500 mr-1 shrink-0">Filter:</span>
          {SCAN_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setScanFilter(f.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                scanFilter === f.id
                  ? isLight
                    ? 'bg-[#49372B] text-white'
                    : 'bg-emerald-500 text-slate-950'
                  : isLight
                    ? 'bg-[#FAF8F5] text-[#49372B] border border-[#D8CEC3] hover:bg-[#F2EFEB]'
                    : 'bg-stone-900 text-stone-300 border border-stone-700 hover:bg-stone-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Crop Canvas Area */}
        <div className="flex-1 bg-black/95 flex items-center justify-center p-3 overflow-hidden select-none">
          {previewUrl && (
            <div
              ref={containerRef}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="relative inline-block max-w-full max-h-[62vh] touch-none"
            >
              <img
                src={previewUrl}
                alt="Crop preview"
                className="max-w-full max-h-[62vh] block pointer-events-none select-none"
                draggable={false}
              />

              {/* Crop Selection Box */}
              <div
                onPointerDown={(e) => handlePointerDown(e, 'move')}
                style={{
                  left: `${crop.x}%`,
                  top: `${crop.y}%`,
                  width: `${crop.w}%`,
                  height: `${crop.h}%`,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
                }}
                className="absolute border-2 border-emerald-400 cursor-move touch-none"
              >
                {/* Corner Handles (large touch targets) */}
                {(
                  [
                    { id: 'nw', cls: '-top-2.5 -left-2.5 cursor-nwse-resize' },
                    { id: 'ne', cls: '-top-2.5 -right-2.5 cursor-nesw-resize' },
                    { id: 'sw', cls: '-bottom-2.5 -left-2.5 cursor-nesw-resize' },
                    { id: 'se', cls: '-bottom-2.5 -right-2.5 cursor-nwse-resize' },
                  ] as const
                ).map((h) => (
                  <div
                    key={h.id}
                    onPointerDown={(e) => handlePointerDown(e, h.id)}
                    className={`absolute w-5 h-5 rounded-full bg-emerald-400 border-2 border-white shadow ${h.cls}`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          className={`px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-[#251E19] border-stone-800'
          }`}
        >
          <span className="text-[11px] text-slate-500">
            Drag corners to crop bill/cheque edges
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleApplyCrop(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                isLight ? 'border-[#D8CEC3] text-[#49372B]' : 'border-stone-700 text-stone-200'
              }`}
            >
              Use Full
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={() => void handleApplyCrop(false)}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold ${
                isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-500 text-slate-950'
              }`}
            >
              <Check size={14} />
              <span>{processing ? 'Cropping...' : 'Apply Crop'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
