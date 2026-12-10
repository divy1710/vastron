import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Sparkles, Rotate3d, Compass } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

interface Yarn3DCanvasProps {
  className?: string;
}

export const Yarn3DCanvas: React.FC<Yarn3DCanvasProps> = ({ className = '' }) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Interaction state
  const isDraggingRef = useRef(false);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const rotRef = useRef({ x: 0.25, y: 0.4 }); // initial tilt and yaw
  const autoRotateRef = useRef(true);
  const [activePreset, setActivePreset] = useState<'emerald' | 'cyan' | 'gold'>('emerald');

  // Palette configs for different yarn types in Dark Mode
  const darkPalettes = {
    emerald: {
      core: '#064e3b',
      base: '#059669',
      highlight: '#34d399',
      accent: '#6ee7b7',
      label: 'Filament Polyester 150D/48F',
      denier: '150D',
      filament: '48F',
      type: 'Airjet Textured Yarn (ATY)',
      btnLabel: 'Airjet 150D',
    },
    cyan: {
      core: '#164e63',
      base: '#0891b2',
      highlight: '#22d3ee',
      accent: '#a5f3fc',
      label: 'Nylon Monofilament 70D/24F',
      denier: '70D',
      filament: '24F',
      type: 'Waterjet High-Tenacity Weft',
      btnLabel: 'Waterjet 70D',
    },
    gold: {
      core: '#78350f',
      base: '#d97706',
      highlight: '#fbbf24',
      accent: '#fde68a',
      label: 'Z-Twist TFO Spun Poly 80D',
      denier: '80D',
      filament: '36F',
      type: 'TFO Zero-Shrinkage Twist',
      btnLabel: 'TFO 80D',
    },
  };

  // Dedicated Brown & Light Skin Tone Palettes for Light Mode
  const lightPalettes = {
    emerald: {
      core: '#49372B', // Espresso Brown core
      base: '#92714F', // Muted Bronze base
      highlight: '#D8B896', // Light Skin Tone / Tan Silk
      accent: '#F5EBE1', // Soft Ivory & Light Skin Tint
      label: 'Filament Silk Blend 150D/48F',
      denier: '150D',
      filament: '48F',
      type: 'Airjet Textured Brown Yarn (ATY)',
      btnLabel: 'Brown Silk 150D',
    },
    cyan: {
      core: '#6E4D36', // Warm Walnut core
      base: '#B59A82', // Light Skin Tone Tan
      highlight: '#E8D5C4', // Soft Skin Tone
      accent: '#FAF4ED', // Pale Skin Tint
      label: 'Nylon Light Skin Microfiber 70D/24F',
      denier: '70D',
      filament: '24F',
      type: 'Waterjet Skin-Tone Weft',
      btnLabel: 'Skin Tone 70D',
    },
    gold: {
      core: '#4A3525', // Deep Mocha core
      base: '#B08D62', // Warm Gold base
      highlight: '#E2C29B', // Golden Light Skin Tone
      accent: '#FCF3E8', // Warm Light Tint
      label: 'Z-Twist TFO Bronze Poly 80D',
      denier: '80D',
      filament: '36F',
      type: 'TFO Zero-Shrinkage Twist',
      btnLabel: 'Warm Bronze 80D',
    },
  };

  const palettes = isLight ? lightPalettes : darkPalettes;
  const currentPalette = palettes[activePreset];

  // Drag handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = true;
    autoRotateRef.current = false;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastMousePosRef.current.x;
    const dy = e.clientY - lastMousePosRef.current.y;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };

    rotRef.current.y += dx * 0.008;
    rotRef.current.x += dy * 0.008;
    // Limit pitch tilt
    rotRef.current.x = Math.max(-0.6, Math.min(0.8, rotRef.current.x));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    isDraggingRef.current = false;
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  const resetRotation = useCallback(() => {
    rotRef.current = { x: 0.25, y: 0.4 };
    autoRotateRef.current = true;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let time = 0;

    // Precalculate cone geometry (layers of cross-wound yarn helices)
    const numLayers = 16;
    const strandsPerLayer = 18;

    // Helical curves around a tapered cone
    // Cone: height H = 160, top radius = 34, bottom radius = 54
    const H = 150;
    const rTop = 32;
    const rBottom = 58;
    const coreTop = 18;
    const coreBottom = 26;

    interface Point3D {
      x: number;
      y: number;
      z: number;
    }

    interface Strand3D {
      points: Point3D[];
      color: string;
      width: number;
      avgZ: number;
    }

    const render = () => {
      time += 0.015;
      if (autoRotateRef.current && !isDraggingRef.current) {
        rotRef.current.y += 0.006;
      }

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const width = rect.width;
      const height = rect.height;

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2 + 10;
      const fov = 380;

      const pitch = rotRef.current.x;
      const yaw = rotRef.current.y;

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      // 3D projection helper
      const project = (p: Point3D): { x: number; y: number; z: number; scale: number } => {
        // Yaw rotation around Y axis
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.x * sinY + p.z * cosY;

        // Pitch rotation around X axis
        const y2 = p.y * cosP - z1 * sinP;
        const z2 = p.y * sinP + z1 * cosP;

        const distance = fov + z2;
        const scale = fov / Math.max(10, distance);
        return {
          x: cx + x1 * scale,
          y: cy + y2 * scale,
          z: z2,
          scale,
        };
      };

      // 1. Draw glowing background grid / platform ring
      ctx.beginPath();
      ctx.ellipse(cx, cy + 90, 85, 22, 0, 0, Math.PI * 2);
      ctx.fillStyle = isLight ? 'rgba(176, 141, 98, 0.12)' : 'rgba(6, 78, 59, 0.08)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = isLight ? 'rgba(146, 113, 79, 0.28)' : 'rgba(52, 211, 153, 0.15)';
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 2. Draw Center Bobbin / Spool Core (perforated tube inside)
      const coreSteps = 16;
      const coreTopPoints: Point3D[] = [];
      const coreBottomPoints: Point3D[] = [];
      const coreExtTop = -H / 2 - 14;
      const coreExtBottom = H / 2 + 14;

      for (let i = 0; i <= coreSteps; i++) {
        const theta = (i / coreSteps) * Math.PI * 2;
        coreTopPoints.push({
          x: Math.cos(theta) * coreTop,
          y: coreExtTop,
          z: Math.sin(theta) * coreTop,
        });
        coreBottomPoints.push({
          x: Math.cos(theta) * coreBottom,
          y: coreExtBottom,
          z: Math.sin(theta) * coreBottom,
        });
      }

      // Draw core tube base
      ctx.beginPath();
      const projBottom = coreBottomPoints.map(project);
      ctx.moveTo(projBottom[0].x, projBottom[0].y);
      for (let i = 1; i < projBottom.length; i++) {
        ctx.lineTo(projBottom[i].x, projBottom[i].y);
      }
      ctx.fillStyle = isLight ? 'rgba(73, 55, 43, 0.9)' : 'rgba(30, 41, 59, 0.9)';
      ctx.fill();
      ctx.strokeStyle = isLight ? 'rgba(176, 141, 98, 0.45)' : 'rgba(148, 163, 184, 0.3)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 3. Generate cross-wound yarn strands
      const strands: Strand3D[] = [];

      for (let l = 0; l < numLayers; l++) {
        const layerRatio = l / numLayers;
        const layerRTop = coreTop + (rTop - coreTop) * (0.3 + 0.7 * layerRatio);
        const layerRBottom = coreBottom + (rBottom - coreBottom) * (0.3 + 0.7 * layerRatio);

        // Cross helices: positive and negative traverse angle
        for (let s = 0; s < strandsPerLayer; s++) {
          const baseAngle = (s / strandsPerLayer) * Math.PI * 2;
          const direction = l % 2 === 0 ? 1 : -1;
          const windTurns = 2.4; // 2.4 helical wraps per traverse

          const pts: Point3D[] = [];
          const numSamples = 14;
          let sumZ = 0;

          for (let k = 0; k <= numSamples; k++) {
            const t = k / numSamples;
            const y = -H / 2 + H * t;
            const r = layerRTop + (layerRBottom - layerRTop) * t;
            const angle = baseAngle + direction * t * Math.PI * 2 * windTurns;

            const px = Math.cos(angle) * r;
            const pz = Math.sin(angle) * r;
            pts.push({ x: px, y, z: pz });

            const pproj = project({ x: px, y, z: pz });
            sumZ += pproj.z;
          }

          // Shading based on layer and palette
          const isOuter = l >= numLayers - 3;
          let strandColor = currentPalette.base;
          if (isOuter) {
            strandColor = s % 3 === 0 ? currentPalette.highlight : currentPalette.base;
            if (s % 7 === 0) strandColor = currentPalette.accent;
          } else {
            strandColor = l % 2 === 0 ? currentPalette.base : currentPalette.core;
          }

          strands.push({
            points: pts,
            color: strandColor,
            width: isOuter ? 1.5 : 1.0,
            avgZ: sumZ / (numSamples + 1),
          });
        }
      }

      // Sort strands by average depth (Painter's algorithm: draw furthest first)
      strands.sort((a, b) => b.avgZ - a.avgZ);

      // Render sorted yarn strands
      for (const strand of strands) {
        ctx.beginPath();
        const firstProj = project(strand.points[0]);
        ctx.moveTo(firstProj.x, firstProj.y);

        for (let i = 1; i < strand.points.length; i++) {
          const ptProj = project(strand.points[i]);
          ctx.lineTo(ptProj.x, ptProj.y);
        }

        // Lighting calculation based on average orientation
        const depthNorm = Math.min(1, Math.max(0.2, (strand.avgZ + fov * 0.4) / (fov * 0.8)));
        ctx.globalAlpha = 0.4 + 0.6 * depthNorm;
        ctx.strokeStyle = strand.color;
        ctx.lineWidth = strand.width * (0.8 + 0.4 * depthNorm);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      ctx.globalAlpha = 1.0;

      // 4. Draw Core Spool Top Cap with metallic rim
      ctx.beginPath();
      const projTop = coreTopPoints.map(project);
      ctx.moveTo(projTop[0].x, projTop[0].y);
      for (let i = 1; i < projTop.length; i++) {
        ctx.lineTo(projTop[i].x, projTop[i].y);
      }
      ctx.fillStyle = isLight ? 'rgba(73, 55, 43, 0.95)' : 'rgba(15, 23, 42, 0.95)';
      ctx.fill();
      ctx.strokeStyle = currentPalette.highlight;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Inner bobbin hole
      ctx.beginPath();
      ctx.ellipse(projTop[0].x, projTop[0].y + 1, coreTop * 0.4, coreTop * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = isLight ? '#30251F' : '#020617';
      ctx.fill();

      // 5. Dynamic Loose Yarn Strand flowing outward towards the loom
      const flowT = (time * 1.2) % (Math.PI * 2);
      const startConePt: Point3D = {
        x: Math.cos(flowT) * rTop * 1.05,
        y: -H / 2 + 12,
        z: Math.sin(flowT) * rTop * 1.05,
      };

      const startProj = project(startConePt);
      const endPt = {
        x: cx + 110 + Math.sin(time * 2) * 10,
        y: cy - 70 + Math.cos(time * 2) * 8,
      };
      const controlPt = {
        x: cx + 60 + Math.cos(time) * 15,
        y: cy - 90,
      };

      // Glowing loose yarn filament
      ctx.beginPath();
      ctx.moveTo(startProj.x, startProj.y);
      ctx.quadraticCurveTo(controlPt.x, controlPt.y, endPt.x, endPt.y);
      ctx.strokeStyle = currentPalette.highlight;
      ctx.lineWidth = 2.0;
      ctx.shadowColor = currentPalette.highlight;
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Small glowing eyelet beacon where yarn leaves
      ctx.beginPath();
      ctx.arc(endPt.x, endPt.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = currentPalette.highlight;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [currentPalette]);

  return (
    <div
      ref={containerRef}
      className={`relative rounded-xl border p-4 backdrop-blur-sm transition-colors ${
        isLight
          ? 'border-[#E6E0D8] bg-white shadow-md shadow-[#49372B]/5'
          : 'border-slate-800 bg-slate-900/60'
      } ${className}`}
    >
      {/* Top Header Strip */}
      <div className={`flex items-center justify-between pb-3 border-b ${
        isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
      }`}>
        <div className="flex items-center gap-2">
          <span className={`grid h-6 w-6 place-items-center rounded border ${
            isLight
              ? 'bg-[#F5EBE1] text-[#49372B] border-[#D8C4B6]'
              : 'bg-emerald-400/10 text-emerald-400 border border-emerald-400/20'
          }`}>
            <Sparkles size={13} />
          </span>
          <div className="min-w-0">
            <p className={`text-xs font-mono font-bold tracking-wider flex items-center gap-1.5 ${
              isLight ? 'text-[#30251F]' : 'text-white'
            }`}>
              <span>3D YARN PACKAGE SIMULATION</span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono border ${
                isLight
                  ? 'bg-[#F5EBE1] text-[#49372B] border-[#D8C4B6]'
                  : 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30'
              }`}>
                LIVE
              </span>
            </p>
          </div>
        </div>

        <button
          onClick={resetRotation}
          title="Reset 3D Rotation"
          className={`p-1.5 rounded-md transition-colors ${
            isLight
              ? 'text-[#8A786E] hover:text-[#49372B] hover:bg-[#FAF8F5]'
              : 'text-slate-400 hover:text-emerald-400 hover:bg-slate-800'
          }`}
        >
          <Rotate3d size={15} />
        </button>
      </div>

      {/* 3D Canvas Area */}
      <div className="relative h-[290px] w-full flex items-center justify-center cursor-grab active:cursor-grabbing select-none">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full touch-none"
        />

        {/* Overlay Telemetry HUD Tags */}
        <div className="absolute top-2 left-2 pointer-events-none">
          <div className={`rounded border px-2 py-1 text-[10px] font-mono ${
            isLight
              ? 'border-[#E6E0D8] bg-[#FAF8F5]/90 text-[#30251F]'
              : 'border-slate-800/80 bg-slate-950/80 text-slate-300'
          }`}>
            <span className={isLight ? 'text-[#8A786E]' : 'text-slate-500'}>DENIER:</span>{' '}
            <span className={`font-bold ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>{currentPalette.denier}</span>
          </div>
        </div>

        <div className="absolute top-2 right-2 pointer-events-none">
          <div className={`rounded border px-2 py-1 text-[10px] font-mono ${
            isLight
              ? 'border-[#E6E0D8] bg-[#FAF8F5]/90 text-[#30251F]'
              : 'border-slate-800/80 bg-slate-950/80 text-slate-300'
          }`}>
            <span className={isLight ? 'text-[#8A786E]' : 'text-slate-500'}>FILAMENT:</span>{' '}
            <span className={`font-bold ${isLight ? 'text-[#92714F]' : 'text-cyan-400'}`}>{currentPalette.filament}</span>
          </div>
        </div>

        <div className="absolute bottom-2 left-2 pointer-events-none">
          <div className={`rounded border px-2 py-1 text-[10px] font-mono flex items-center gap-1 ${
            isLight
              ? 'border-[#E6E0D8] bg-[#FAF8F5]/90 text-[#8A786E]'
              : 'border-slate-800/80 bg-slate-950/80 text-slate-400'
          }`}>
            <Compass size={11} className={isLight ? 'text-[#B08D62]' : 'text-emerald-400'} />
            <span>DRAG TO ORBIT 3D CONE</span>
          </div>
        </div>
      </div>

      {/* Yarn Specification Selector */}
      <div className={`mt-3 pt-3 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 ${
        isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
      }`}>
        <div className="min-w-0">
          <p className={`text-[11px] font-mono font-semibold truncate ${
            isLight ? 'text-[#30251F]' : 'text-slate-300'
          }`}>
            {currentPalette.type}
          </p>
          <p className={`text-[10px] truncate ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>{currentPalette.label}</p>
        </div>

        <div className="flex items-center gap-1 self-end sm:self-auto shrink-0">
          <button
            onClick={() => setActivePreset('emerald')}
            className={`px-2 py-1 rounded text-[10px] font-mono font-medium transition-all ${
              activePreset === 'emerald'
                ? isLight
                  ? 'bg-[#49372B] text-white border border-[#49372B]'
                  : 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40'
                : isLight
                  ? 'bg-[#FAF8F5] text-[#6B5B52] hover:text-[#30251F] border border-[#E6E0D8]'
                  : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {currentPalette.btnLabel || 'Airjet 150D'}
          </button>
          <button
            onClick={() => setActivePreset('cyan')}
            className={`px-2 py-1 rounded text-[10px] font-mono font-medium transition-all ${
              activePreset === 'cyan'
                ? isLight
                  ? 'bg-[#92714F] text-white border border-[#92714F]'
                  : 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/40'
                : isLight
                  ? 'bg-[#FAF8F5] text-[#6B5B52] hover:text-[#30251F] border border-[#E6E0D8]'
                  : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {isLight ? 'Skin Tone 70D' : 'Waterjet 70D'}
          </button>
          <button
            onClick={() => setActivePreset('gold')}
            className={`px-2 py-1 rounded text-[10px] font-mono font-medium transition-all ${
              activePreset === 'gold'
                ? isLight
                  ? 'bg-[#B08D62] text-white border border-[#B08D62]'
                  : 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                : isLight
                  ? 'bg-[#FAF8F5] text-[#6B5B52] hover:text-[#30251F] border border-[#E6E0D8]'
                  : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            {isLight ? 'Warm Bronze 80D' : 'TFO 80D'}
          </button>
        </div>
      </div>
    </div>
  );
};
