import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FileText,
  Truck,
  PackageCheck,
  Disc,
  FileSpreadsheet,
} from 'lucide-react';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

export const SizingLayout: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const navItems = [
    { name: t('nav.sizingTabs.dashboard'), to: '/sizing/dashboard', icon: LayoutDashboard, end: true },
    { name: t('nav.sizingTabs.parties'), to: '/sizing/parties', icon: Users },
    { name: t('nav.sizingTabs.orders'), to: '/sizing/orders', icon: FileText },
    { name: t('nav.sizingTabs.pickups'), to: '/sizing/pickups', icon: Truck },
    { name: t('nav.sizingTabs.deliveries'), to: '/sizing/deliveries', icon: PackageCheck },
    { name: t('nav.sizingTabs.pipeLedger'), to: '/sizing/pipe-ledger', icon: Disc },
    { name: t('nav.sizingTabs.reports'), to: '/sizing/reports', icon: FileSpreadsheet },
  ];

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* Sub Navigation Tabs */}
      <div className={`border-b ${isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/70'}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 overflow-x-auto scrollbar-none">
          <nav className="flex items-center justify-between gap-2 py-2.5 w-full" aria-label="Sizing Tabs">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? isLight
                          ? 'sidebar-active border border-[#49372B] bg-[#49372B] text-white font-semibold shadow-xs'
                          : 'border border-indigo-400/40 bg-indigo-500/15 text-indigo-300 font-semibold shadow-sm'
                        : isLight
                          ? 'text-[#6B5B52] hover:bg-[#F2EFEB] hover:text-[#30251F]'
                          : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                    } ${FOCUS}`
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span style={{ color: 'inherit' }}>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <ErrorBoundary fallbackTitle="Sizing Beam Management Error">
          <Outlet />
        </ErrorBoundary>
      </main>

      <GlobalFooter className="mt-auto" />
    </div>
  );
};

export default SizingLayout;

