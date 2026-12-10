import React from 'react';
import { BRAND } from '@/config/branding';
import { useTheme } from '@/context/ThemeContext';

interface GlobalFooterProps {
  className?: string;
  compact?: boolean;
}

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

export const GlobalFooter: React.FC<GlobalFooterProps> = ({
  className = '',
  compact = false,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  return (
    <footer
      className={`border-t transition-colors ${
        isLight
          ? 'border-[#E6E0D8] bg-[#FAF8F5]/80 text-[#8A786E]'
          : 'border-slate-800/80 bg-slate-950/40 text-slate-400'
      } ${compact ? 'py-3' : 'py-6'} text-center text-xs ${className}`}
      style={{ fontFamily: FONT_SANS }}
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-1 px-4">
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
          <span
            className={`font-bold tracking-wider ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}
            style={{ fontFamily: FONT_MONO }}
          >
            {BRAND.name}
          </span>
          <span className={isLight ? 'text-[#D8CEC3]' : 'text-slate-600'}>·</span>
          <span className={`font-medium ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            {BRAND.footer.secondary}
          </span>
        </div>
        <p className={`text-[11px] mt-0.5 font-medium ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
          {BRAND.tagline}
        </p>
      </div>
    </footer>
  );
};
