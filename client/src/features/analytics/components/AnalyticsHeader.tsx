import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Cpu,
  Layers,
  TrendingUp,
  Percent,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D62] focus-visible:ring-offset-2';

export const AnalyticsHeader: React.FC = () => {
  const location = useLocation();
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const tabs = [
    {
      path: '/analytics/production',
      label: t('analytics.title'),
      icon: TrendingUp,
      description: 'Volume, trends & smart insights',
    },
    {
      path: '/analytics/machines',
      label: t('analytics.tabMachine'),
      icon: Cpu,
      description: 'Single-loom metrics & shift records',
    },
    {
      path: '/analytics/fabric-quality',
      label: t('analytics.tabFabric'),
      icon: Layers,
      description: 'Distribution & share of production',
    },
    {
      path: '/analytics/performance',
      label: t('analytics.tabPerformance'),
      icon: BarChart3,
      description: 'Top/bottom rankings & output threshold',
    },
    {
      path: '/analytics/efficiency',
      label: t('analytics.tabEfficiency'),
      icon: Percent,
      description: 'OEE, shift rates & machine rankings',
    },
  ];

  return (
    <div
      className={`border-b transition-colors ${
        isLight ? 'border-[#E6E0D8] bg-white shadow-xs' : 'border-slate-800 bg-slate-950/70'
      }`}
      style={{ fontFamily: FONT_SANS }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 overflow-x-auto scrollbar-none">
        <nav className="flex items-center justify-between gap-2 py-2.5 w-full" aria-label="Analytics Tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = location.pathname.startsWith(tab.path);

            return (
              <Link
                key={tab.path}
                to={tab.path}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  isActive
                    ? isLight
                      ? 'bg-[#49372B] text-white shadow-xs'
                      : 'border border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                    : isLight
                      ? 'text-[#6B5B52] hover:bg-[#FAF8F5] hover:text-[#30251F]'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                } ${FOCUS}`}
              >
                <Icon
                  className={`w-3.5 h-3.5 ${
                    isActive
                      ? isLight
                        ? 'text-white'
                        : 'text-emerald-400'
                      : isLight
                        ? 'text-[#8A786E]'
                        : 'text-slate-500'
                  }`}
                />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
export default AnalyticsHeader;
