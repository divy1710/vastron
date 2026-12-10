import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Building2, ChevronDown, Search, Check, Plus } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import type { GreyPartyOption } from '../types/grey-delivery.types';

interface SearchablePartySelectProps {
  parties: GreyPartyOption[];
  value: string;
  onChange: (party: GreyPartyOption | null) => void;
  onCreateParty?: (initialName: string) => void;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
}

export const SearchablePartySelect: React.FC<SearchablePartySelectProps> = ({
  parties,
  value,
  onChange,
  onCreateParty,
  placeholder,
  error,
  disabled = false,
}) => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedParty = useMemo(
    () => parties.find((p) => p._id === value) || null,
    [parties, value],
  );

  const filteredParties = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return parties;
    return parties.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.gstin && p.gstin.toLowerCase().includes(q)) ||
        (p.city && p.city.toLowerCase().includes(q)),
    );
  }, [parties, query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleTriggerCreate = () => {
    const initial = query.trim();
    setOpen(false);
    onCreateParty?.(initial);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setOpen((prev) => !prev);
            setQuery('');
          }
        }}
        className={`w-full flex items-center justify-between gap-2 pl-9 pr-3 py-2.5 text-xs rounded-lg border text-left transition-colors ${
          error
            ? 'border-rose-500 bg-rose-50/20'
            : isLight
              ? 'border-[#D8CEC3] bg-[#FAF8F5] hover:bg-white focus:border-[#49372B] text-[#30251F]'
              : 'border-slate-700 bg-slate-900 hover:bg-slate-800/80 focus:border-[#B08D62] text-slate-100'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <Building2
          size={14}
          className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
            isLight ? 'text-[#92714F]' : 'text-slate-400'
          }`}
        />
        <span className={`truncate ${!selectedParty ? (isLight ? 'text-[#8A786E]' : 'text-slate-400') : 'font-semibold'}`}>
          {selectedParty
            ? `${selectedParty.name}${selectedParty.gstin ? ` (${selectedParty.gstin})` : ''}`
            : placeholder || t('greyDelivery.selectParty')}
        </span>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${
            isLight ? 'text-[#6B5B52]' : 'text-slate-400'
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute z-50 mt-1.5 w-full rounded-xl border shadow-xl overflow-hidden ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-700'
          }`}
        >
          <div className={`p-2 border-b ${isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'}`}>
            <div className="relative">
              <Search
                size={13}
                className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${
                  isLight ? 'text-[#8A786E]' : 'text-slate-400'
                }`}
              />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('common.search')}
                className={`w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border focus:outline-none ${
                  isLight
                    ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                    : 'bg-slate-900 border-slate-700 text-slate-100 focus:border-[#B08D62]'
                }`}
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-transparent">
            {filteredParties.length === 0 ? (
              <div className={`px-3 py-4 text-center space-y-2.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                <div className="text-xs">{t('greyDelivery.noPartyMatch')}</div>
                {onCreateParty && (
                  <button
                    type="button"
                    onClick={handleTriggerCreate}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isLight
                        ? 'bg-[#49372B] hover:bg-[#3a2b22] text-white'
                        : 'bg-[#B08D62] hover:bg-[#9c7a52] text-slate-950 font-bold'
                    }`}
                  >
                    <Plus size={13} />
                    <span>
                      {query.trim()
                        ? t('greyDelivery.createPartyNamed', { name: query.trim() })
                        : t('greyDelivery.createNewParty')}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              filteredParties.map((p) => {
                const isSelected = p._id === value;
                return (
                  <button
                    key={p._id}
                    type="button"
                    onClick={() => {
                      onChange(p);
                      setOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? isLight
                          ? 'keep-white bg-[#49372B] text-white'
                          : 'bg-[#B08D62]/20 text-[#B08D62]'
                        : isLight
                          ? 'hover:bg-[#FAF8F5] text-[#30251F]'
                          : 'hover:bg-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{p.name}</div>
                      <div
                        className={`text-[10px] font-mono truncate ${
                          isSelected
                            ? isLight
                              ? 'text-white/80'
                              : 'text-[#B08D62]/90'
                            : isLight
                              ? 'text-[#6B5B52]'
                              : 'text-slate-400'
                        }`}
                      >
                        {p.gstin ? `GST: ${p.gstin}` : 'No GST'}
                        {p.city ? ` • ${p.city}` : ''}
                      </div>
                    </div>
                    {isSelected && <Check size={14} className="shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {onCreateParty && filteredParties.length > 0 && (
            <div className={`p-1.5 border-t ${isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800 bg-slate-950/60'}`}>
              <button
                type="button"
                onClick={handleTriggerCreate}
                className={`w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isLight
                    ? 'text-[#49372B] hover:bg-[#F2EFEB]'
                    : 'text-[#B08D62] hover:bg-slate-800'
                }`}
              >
                <Plus size={13} />
                <span>
                  {query.trim()
                    ? t('greyDelivery.createPartyNamed', { name: query.trim() })
                    : t('greyDelivery.createNewParty')}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
