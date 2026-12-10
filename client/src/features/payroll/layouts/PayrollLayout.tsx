import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Users,
  CalendarCheck,
  History,
  FileText,
  IndianRupee,
  Receipt,
  Settings,
} from 'lucide-react';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

export const PayrollLayout: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const navItems = [
    { name: t('nav.payrollTabs.employees'), to: '/payroll/employees', icon: Users, end: true },
    { name: t('nav.payrollTabs.daily'), to: '/payroll/daily', icon: CalendarCheck },
    { name: t('nav.payrollTabs.history'), to: '/payroll/history', icon: History },
    { name: t('nav.payrollTabs.individualReport'), to: '/payroll/individual-report', icon: FileText },
    { name: t('nav.payrollTabs.advances'), to: '/payroll/advances', icon: IndianRupee },
    { name: t('nav.payrollTabs.salary'), to: '/payroll/salary', icon: Receipt },
    { name: t('nav.payrollTabs.settings'), to: '/payroll/settings', icon: Settings },
  ];

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* Sub Navigation Tabs */}
      <div className={`border-b ${isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/70'}`}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 overflow-x-auto scrollbar-none">
          <nav className="flex items-center justify-between gap-2 py-2.5 w-full" aria-label="Payroll Tabs">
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
export default PayrollLayout;
