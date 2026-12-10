import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Send,
  Inbox,
  Disc,
  Scale,
  FileSpreadsheet,
} from 'lucide-react';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

export const TfoLayout: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const navItems = [
    { name: t('nav.tfoTabs.dashboard'), to: '/tfo/dashboard', icon: LayoutDashboard, end: true },
    { name: t('nav.tfoTabs.parties'), to: '/tfo/parties', icon: Users },
    { name: t('nav.tfoTabs.deliveries'), to: '/tfo/deliveries', icon: Send },
    { name: t('nav.tfoTabs.receipts'), to: '/tfo/receipts', icon: Inbox },
    { name: t('nav.tfoTabs.emptyRolls'), to: '/tfo/empty-rolls', icon: Disc },
    { name: t('nav.tfoTabs.balances'), to: '/tfo/balances', icon: Scale },
    { name: t('nav.tfoTabs.reports'), to: '/tfo/reports', icon: FileSpreadsheet },
  ];

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* Sub Navigation Tabs */}
      <div className={`border-b ${isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/70'}`}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 overflow-x-auto scrollbar-none">
          <nav className="flex items-center justify-between gap-2 py-2.5 w-full" aria-label="TFO Tabs">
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
                          : 'border border-emerald-400/30 bg-emerald-400/10 text-emerald-300 font-semibold'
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <GlobalFooter className="mt-auto" />
    </div>
  );
};
export default TfoLayout;
