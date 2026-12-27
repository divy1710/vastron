import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  ShoppingBag,
  TrendingUp,
  CreditCard,
  FileSpreadsheet,
  FileText,
  Users,
} from 'lucide-react';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";

export const SalesPurchaseLayout: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const navItems = [
    { name: t('nav.spTabs.purchaseBills', { defaultValue: 'Purchase Bills' }), to: '/sales-purchase/purchase-bills', icon: ShoppingBag },
    { name: t('nav.spTabs.salesBills', { defaultValue: 'Sales Bills' }), to: '/sales-purchase/sales-bills', icon: TrendingUp },
    { name: t('nav.spTabs.notes', { defaultValue: 'Credit & Debit Notes' }), to: '/sales-purchase/notes', icon: FileText },
    { name: t('nav.spTabs.payments', { defaultValue: 'Payments' }), to: '/sales-purchase/payments', icon: CreditCard },
    { name: t('nav.spTabs.reports', { defaultValue: 'Reports' }), to: '/sales-purchase/reports', icon: FileSpreadsheet },
    { name: t('nav.spTabs.parties', { defaultValue: 'Party Master' }), to: '/sales-purchase/parties', icon: Users },
  ];

  return (
    <div
      className={`flex flex-1 flex-col min-w-0 ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* Sub Navigation Tabs */}
      <div className={`border-b ${isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/70'}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 overflow-x-auto scrollbar-none">
          <nav className="flex items-center justify-between gap-2 py-2.5 w-full" aria-label="Sales & Purchase Tabs">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? isLight
                          ? 'border border-[#49372B] bg-[#49372B] text-white font-semibold shadow-xs'
                          : 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 font-semibold shadow-sm'
                        : isLight
                          ? 'text-[#6B5B52] hover:bg-[#F2EFEB] hover:text-[#30251F]'
                          : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                    }`
                  }
                >
                  <Icon size={14} className="shrink-0" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Tab Content */}
      <main className={`flex-1 ${isLight ? 'bg-[#F7F5F0]' : 'bg-[#060d1f]'}`}>
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>

      <GlobalFooter />
    </div>
  );
};

