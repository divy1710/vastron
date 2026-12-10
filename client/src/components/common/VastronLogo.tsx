import React from 'react';
import { BRAND } from '@/config/branding';
import { useTheme } from '@/context/ThemeContext';

interface VastronLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
  showCredit?: boolean;
}

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

export const VastronLogo: React.FC<VastronLogoProps> = ({
  className = '',
  size = 'md',
  showSubtitle = true,
  showCredit = false,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const iconSizes = {
    sm: 'h-7 w-7 text-xs',
    md: 'h-9 w-9 text-sm',
    lg: 'h-11 w-11 text-base',
  };

  const titleSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  return (
    <div className={`flex items-center gap-3 ${className}`} style={{ fontFamily: FONT_SANS }}>
      {/* Geometric Textile Loom V Mark */}
      <div
        className={`grid ${iconSizes[size]} shrink-0 place-items-center rounded-md font-bold shadow-xs transition-colors ${
          isLight
            ? 'bg-[#49372B] text-white border border-[#92714F]/40'
            : 'bg-emerald-400 text-slate-950'
        }`}
        style={{ fontFamily: FONT_MONO }}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M4 6l8 12 8-12" />
          <path d="M7 6h10M5 11h14M8 15h8" strokeWidth="1.5" opacity="0.6" />
        </svg>
      </div>

      <div className="min-w-0">
        <div className="flex items-baseline gap-1.5">
          <span
            className={`font-bold tracking-tight transition-colors ${
              isLight ? 'text-[#30251F]' : 'text-white'
            } ${titleSizes[size]}`}
            style={{ fontFamily: FONT_MONO }}
          >
            {BRAND.name}
          </span>
        </div>
        {showSubtitle && (
          <p
            className={`text-[10px] font-medium uppercase tracking-[0.16em] transition-colors ${
              isLight ? 'text-[#92714F]' : 'text-slate-400'
            }`}
            style={{ fontFamily: FONT_MONO }}
          >
            {BRAND.category}
          </p>
        )}
        {showCredit && (
          <p className={`text-[10px] transition-colors ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
            {BRAND.tagline}
          </p>
        )}
      </div>
    </div>
  );
};

