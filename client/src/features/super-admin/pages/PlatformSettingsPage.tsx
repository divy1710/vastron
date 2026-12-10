import React from 'react';
import { ShieldCheck, Server } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export const PlatformSettingsPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  return (
    <div className="space-y-8">
      <div>
        <h1 className={`text-2xl font-bold tracking-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
          Platform Configuration
        </h1>
        <p className={`text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
          Super Admin global settings governing multi-factory boundaries, authentication policies, and backup safeguards.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className={`p-6 rounded-2xl border space-y-4 shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
        }`}>
          <div className="flex items-center space-x-3">
            <ShieldCheck className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`} />
            <h2 className={`text-lg font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              Security & Multi-Tenancy
            </h2>
          </div>
          <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Strict isolation guarantees that each Factory Admin and Factory User can only query, modify, or export documents belonging to their assigned facility.
          </p>
          <div className="space-y-3 pt-2 text-xs">
            <div className={`flex items-center justify-between p-3 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}>
              <span className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Inactive Factory Blocking
              </span>
              <span className={`font-semibold px-2.5 py-0.5 rounded-[6px] text-xs border ${
                isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              }`}>
                ACTIVE (403 Forbidden)
              </span>
            </div>
            <div className={`flex items-center justify-between p-3 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}>
              <span className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Session Cookie Security
              </span>
              <span className={`font-semibold px-2.5 py-0.5 rounded-[6px] text-xs border ${
                isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              }`}>
                HttpOnly + SameSite
              </span>
            </div>
            <div className={`flex items-center justify-between p-3 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}>
              <span className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Cross-Factory Reassignment
              </span>
              <span className={`font-semibold px-2.5 py-0.5 rounded-[6px] text-xs border ${
                isLight ? 'bg-[#F2EFEB] text-[#49372B] border-[#D8CEC3]' : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
              }`}>
                Super Admin Only
              </span>
            </div>
          </div>
        </div>

        <div className={`p-6 rounded-2xl border space-y-4 shadow-xs ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
        }`}>
          <div className="flex items-center space-x-3">
            <Server className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <h2 className={`text-lg font-bold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
              Database & Migration Safeguards
            </h2>
          </div>
          <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            Dedicated multi-factory migration script with zero-destruction dry-run mode and preservation of historical Shree Brahmanikrupa Textile production records.
          </p>
          <div className="space-y-3 pt-2 text-xs">
            <div className={`flex items-center justify-between p-3 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}>
              <span className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Migration Tool
              </span>
              <span className={`font-mono px-2 py-0.5 rounded text-xs border ${
                isLight ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3] font-semibold' : 'bg-slate-950/60 text-indigo-300 border-slate-800'
              }`}>
                migrate-multi-factory.ts
              </span>
            </div>
            <div className={`flex items-center justify-between p-3 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}>
              <span className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Historical IDs Preserved
              </span>
              <span className={`font-semibold px-2.5 py-0.5 rounded-[6px] text-xs border ${
                isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              }`}>
                YES (100% Retained)
              </span>
            </div>
            <div className={`flex items-center justify-between p-3 rounded-xl border ${
              isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
            }`}>
              <span className={`font-medium ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                Production Formulas
              </span>
              <span className={`font-semibold px-2.5 py-0.5 rounded-[6px] text-xs border ${
                isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              }`}>
                Unchanged (10080 min/week)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
