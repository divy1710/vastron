import React from 'react';
import { Table2, LayoutGrid } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export type ViewMode = 'table' | 'card';

interface ViewModeToggleProps {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
  className?: string;
}

export const ViewModeToggle: React.FC<ViewModeToggleProps> = ({
  mode,
  onChange,
  className = '',
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  const containerCls = isLight
    ? 'border-[#E6E0D8] bg-white'
    : 'border-slate-700 bg-slate-900/70';

  const activeCls = isLight
    ? 'bg-[#49372B] text-white shadow-sm'
    : 'bg-emerald-400 text-slate-950';

  const inactiveCls = isLight
    ? 'text-[#6D5B51] hover:bg-[#FAF8F5] hover:text-[#30251F]'
    : 'text-slate-400 hover:bg-slate-800 hover:text-white';

  return (
    <div
      role="group"
      aria-label="View mode"
      className={`inline-flex shrink-0 items-center rounded-md border p-0.5 whitespace-nowrap ${containerCls} ${className}`}
    >
      <button
        type="button"
        onClick={() => onChange('table')}
        title="Table view"
        aria-pressed={mode === 'table'}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
          mode === 'table' ? activeCls : inactiveCls
        }`}
      >
        <Table2 size={14} />
        <span>Table</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('card')}
        title="Card view"
        aria-pressed={mode === 'card'}
        className={`inline-flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
          mode === 'card' ? activeCls : inactiveCls
        }`}
      >
        <LayoutGrid size={14} />
        <span>Cards</span>
      </button>
    </div>
  );
};
