import React, { useState, useRef, useEffect, useMemo } from 'react';
import { UserCheck, ChevronDown, Search, Check, Plus, X } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

interface SearchableBrokerSelectProps {
  brokers: string[];
  value: string;
  onChange: (brokerName: string) => void;
  onAddNewBroker?: (newBrokerName: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export const SearchableBrokerSelect: React.FC<SearchableBrokerSelectProps> = ({
  brokers,
  value,
  onChange,
  onAddNewBroker,
  placeholder,
  disabled = false,
}) => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filteredBrokers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return brokers;
    return brokers.filter((b) => b.toLowerCase().includes(q));
  }, [brokers, query]);

  const exactMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return brokers.some((b) => b.toLowerCase() === q);
  }, [brokers, query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const handleSelectNew = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    onAddNewBroker?.(trimmed);
    onChange(trimmed);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (!disabled) {
              setOpen((prev) => !prev);
              setQuery('');
            }
          }}
          className={`w-full flex items-center justify-between gap-2 pl-9 ${
            value && !disabled ? 'pr-14' : 'pr-3'
          } py-2.5 text-xs rounded-lg border text-left transition-colors ${
            isLight
              ? 'border-[#D8CEC3] bg-[#FAF8F5] hover:bg-white focus:border-[#49372B] text-[#30251F]'
              : 'border-slate-700 bg-slate-900 hover:bg-slate-800/80 focus:border-[#B08D62] text-slate-100'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <UserCheck
            size={14}
            className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
              isLight ? 'text-[#92714F]' : 'text-slate-400'
            }`}
          />
          <span className={`truncate ${!value ? (isLight ? 'text-[#8A786E]' : 'text-slate-400') : 'font-semibold'}`}>
            {value || placeholder || t('greyDelivery.brokerPlaceholder')}
          </span>
          <ChevronDown
            size={14}
            className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${
              isLight ? 'text-[#6B5B52]' : 'text-slate-400'
            }`}
          />
        </button>

        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            title="Clear broker"
            className={`absolute right-8 top-1/2 -translate-y-1/2 p-1 rounded transition-colors ${
              isLight
                ? 'text-[#8A786E] hover:text-[#49372B] hover:bg-[#EFECE6]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <X size={12} />
          </button>
        )}
      </div>

      {open && (
        <div
          className={`absolute z-50 mt-1.5 w-full rounded-xl border shadow-xl overflow-hidden ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-700'
          }`}
        >
          <div className={`p-2 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
            <div className="relative">
              <Search
                size={13}
                className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${
                  isLight ? 'text-[#92714F]' : 'text-slate-400'
                }`}
              />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!exactMatch && query.trim()) {
                      handleSelectNew();
                    } else if (filteredBrokers.length === 1) {
                      onChange(filteredBrokers[0]!);
                      setOpen(false);
                      setQuery('');
                    }
                  }
                }}
                placeholder={t('greyDelivery.searchOrAddBroker')}
                className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-md border focus:outline-none ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                    : 'bg-slate-950 border-slate-700 text-slate-100 focus:border-[#B08D62]'
                }`}
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-transparent">
            {filteredBrokers.length > 0 ? (
              filteredBrokers.map((b) => {
                const isSelected = b.toLowerCase() === value.trim().toLowerCase();
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => {
                      onChange(b);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? isLight
                          ? 'bg-[#49372B]/10 text-[#49372B] font-semibold'
                          : 'bg-[#B08D62]/20 text-[#B08D62] font-semibold'
                        : isLight
                          ? 'hover:bg-[#FAF8F5] text-[#30251F]'
                          : 'hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <span className="truncate">{b}</span>
                    {isSelected && <Check size={14} className="shrink-0" />}
                  </button>
                );
              })
            ) : (
              <div className={`px-3 py-2.5 text-xs text-center ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                {t('greyDelivery.noBrokerMatch')}
              </div>
            )}

            {!exactMatch && query.trim() && (
              <button
                type="button"
                onClick={handleSelectNew}
                className={`w-full flex items-center gap-2 px-3 py-2.5 text-xs font-semibold border-t transition-colors ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                    : 'border-slate-800 bg-slate-950/60 text-[#B08D62] hover:bg-slate-800'
                }`}
              >
                <Plus size={14} />
                <span>{t('greyDelivery.addBrokerNamed', { name: query.trim() })}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
