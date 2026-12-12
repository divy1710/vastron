import { useState, useEffect, useCallback } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Factory,
  Cpu,
  Layers,
  Shirt,
  Disc,
  ClipboardList,
  BarChart3,
  Users,
  RotateCw,
  Combine,
  Settings,
  ShieldCheck,
  LogOut,
  Loader2,
  Shield,
  X,
  ChevronRight,
  ArrowUpRight,
  Receipt,
  FileText,
  ClipboardCheck,
  FilePlus2,
  Calculator,
  Sun,
  Moon,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import { ROLE_LABELS, UserRole } from '@/features/auth/types/auth.types';
import { BRAND } from '@/config/branding';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

interface NavModule {
  key?: string;
  path: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  badge?: string;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavModule[];
}

export const AppLayout = () => {
  const { user, logout } = useAuth();
  const { actualTheme, setTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';
  const toggleTheme = () => setTheme(isLight ? 'dark' : 'light');
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const isFabricInspector = user?.role === UserRole.FABRIC_INSPECTOR;

  const moduleGroups: NavGroup[] = isFabricInspector
    ? [
        {
          id: 'fabric_defect_worker',
          title: t('fabricDefect.title'),
          items: [
            {
              key: 'fabric_defect',
              path: '/fabric-defect/new',
              label: t('fabricDefect.createReportBtn'),
              desc: t('fabricDefect.createTitle'),
              icon: FilePlus2,
            },
          ],
        },
      ]
    : [
    {
      id: 'floor',
      title: t('nav.groups.floor'),
      items: [
        { key: 'machines', path: '/home', label: t('nav.home'), desc: t('nav.homeDesc'), icon: Cpu },
      ],
    },
    {
      id: 'master',
      title: t('nav.groups.master'),
      items: [
        { key: 'yarn', path: '/yarn', label: t('nav.yarnMaster'), desc: t('nav.yarnMasterDesc'), icon: Layers },
        { key: 'fabric', path: '/fabrics', label: t('nav.fabricMaster'), desc: t('nav.fabricMasterDesc'), icon: Shirt },
        { key: 'fabric', path: '/fabric-costing', label: 'Fabric Costing', desc: 'Warp & weft yarn costing calculator', icon: Calculator },
        { key: 'beams', path: '/beams', label: t('nav.beamMaster'), desc: t('nav.beamMasterDesc'), icon: Disc },
        { key: 'machines', path: '/machines', label: t('nav.machineFleet'), desc: t('nav.machineFleetDesc'), icon: Cpu },
      ],
    },
    {
      id: 'production',
      title: t('nav.groups.production'),
      items: [
        { key: 'production', path: '/production-sheets', label: t('nav.productionSheets'), desc: t('nav.productionSheetsDesc'), icon: ClipboardList },
        { key: 'analytics', path: '/analytics/production', label: t('nav.productionAnalytics'), desc: t('nav.productionAnalyticsDesc'), icon: BarChart3 },
        {
          key: 'fabric_defect',
          path: '/fabric-defect',
          label: t('fabricDefect.title'),
          desc: t('fabricDefect.subtitle'),
          icon: ClipboardCheck,
        },
      ],
    },
    {
      id: 'operations',
      title: t('nav.groups.operations'),
      items: [
        { key: 'payroll', path: '/payroll', label: t('nav.workerPayroll'), desc: t('nav.workerPayrollDesc'), icon: Users },
        { key: 'tfo', path: '/tfo', label: t('nav.tfoJobWork'), desc: t('nav.tfoJobWorkDesc'), icon: RotateCw },
        { key: 'sizing', path: '/sizing', label: t('nav.sizingOrders'), desc: t('nav.sizingOrdersDesc'), icon: Combine },
        {
          key: 'sales_purchase',
          path: '/sales-purchase',
          label: t('nav.salesPurchase', { defaultValue: 'Sales & Purchase' }),
          desc: t('nav.salesPurchaseDesc', { defaultValue: 'Purchase & sales bills with Google Drive storage' }),
          icon: Receipt,
        },
        {
          key: 'grey_delivery',
          path: '/grey-delivery',
          label: t('nav.greyDelivery', { defaultValue: 'Grey Delivery (Soda)' }),
          desc: t('nav.greyDeliveryDesc', { defaultValue: 'Grey fabric Soda orders & WhatsApp records' }),
          icon: FileText,
        },
      ],
    },
    {
      id: 'system',
      title: t('nav.groups.system'),
      items: [
        { path: '/settings', label: t('nav.platformSettings'), desc: t('nav.platformSettingsDesc'), icon: Settings },
      ],
    },
  ];

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.success('Signed out successfully.');
      navigate('/login', { replace: true });
    } catch {
      toast.error('Sign out failed.');
    } finally {
      setLoggingOut(false);
    }
  };

  const isModuleVisible = useCallback(
    (modKey?: string) => {
      if (!modKey) return true;
      if (!user) return false;
      if (user.role === UserRole.SUPER_ADMIN) return true;
      return user.modules ? user.modules[modKey] === true : true;
    },
    [user],
  );

  // Check if a navigation item is active
  const isItemActive = (itemPath: string) => {
    if (itemPath === '/home') {
      return location.pathname === '/home';
    }
    if (itemPath === '/fabric-defect/new') {
      return location.pathname === '/fabric-defect/new';
    }
    if (itemPath === '/fabric-defect') {
      return location.pathname === '/fabric-defect' || (location.pathname.startsWith('/fabric-defect/') && location.pathname !== '/fabric-defect/new');
    }
    if (itemPath.startsWith('/analytics')) {
      return location.pathname.startsWith('/analytics');
    }
    if (itemPath.startsWith('/payroll')) {
      return location.pathname.startsWith('/payroll');
    }
    if (itemPath.startsWith('/tfo')) {
      return location.pathname.startsWith('/tfo');
    }
    if (itemPath.startsWith('/sizing')) {
      return location.pathname.startsWith('/sizing');
    }
    if (itemPath.startsWith('/super-admin')) {
      return location.pathname.startsWith('/super-admin');
    }
    return location.pathname.startsWith(itemPath);
  };

  if (!user) return null;
  const roleLabel = t(`roles.${user.role}`) || ROLE_LABELS[user.role] || user.role;
  const isSuperAdmin = user.role === UserRole.SUPER_ADMIN;

  const renderSidebarContent = (isMobile = false) => (
    <>
      <div className="p-4 space-y-6">
        {/* Mobile Header with Theme Toggle + Close button */}
        {isMobile && (
          <div className={`flex items-center justify-between pb-3 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
            <div className="flex items-center gap-2">
              <span className={`grid h-7 w-7 place-items-center rounded font-bold ${
                isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-400 text-slate-950'
              }`}>
                <Factory size={15} />
              </span>
              <span className={`text-xs font-bold font-mono tracking-wide ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
                {BRAND.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleTheme}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  isLight
                    ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                    : 'border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
                aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
                title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              >
                {isLight ? <Moon size={14} /> : <Sun size={14} className="text-amber-400" />}
                <span>{isLight ? 'Dark' : 'Light'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className={`p-1.5 rounded-lg transition-colors ${
                  isLight
                    ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB]'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                aria-label="Close menu"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Navigation Groups */}
        <div className="space-y-5">
          {moduleGroups.map((group) => {
            const visibleItems = group.items.filter((item) => isModuleVisible(item.key));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.id} className="space-y-1.5">
                <p className={`px-2.5 text-[10px] font-mono font-semibold uppercase tracking-wider ${
                  isLight ? 'text-[#8A786E]' : 'text-slate-400'
                }`}>
                  {group.title}
                </p>
                <nav className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActive(item.path);

                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        data-sidebar-active={active ? 'true' : 'false'}
                        className={`group flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium transition-all ${
                          active
                            ? isLight
                              ? 'sidebar-active bg-[#49372B] !text-white border border-[#49372B] shadow-xs font-semibold'
                              : 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/30 shadow-xs shadow-emerald-500/10 font-semibold'
                            : isLight
                              ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB] border border-transparent'
                              : 'text-slate-400 hover:text-white hover:bg-slate-900/60 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`grid h-6 w-6 place-items-center rounded transition-colors shrink-0 ${
                              active
                                ? isLight
                                  ? 'bg-[#B08D62] text-white font-bold'
                                  : 'bg-emerald-400 text-slate-950 font-bold'
                                : isLight
                                  ? 'bg-[#F2EFEB] text-[#6B5B52] group-hover:text-[#49372B] group-hover:bg-[#E6E0D8]'
                                  : 'bg-slate-900 text-slate-400 group-hover:text-emerald-400 group-hover:bg-slate-800'
                            }`}
                          >
                            <Icon size={14} className={active && isLight ? 'text-white' : undefined} />
                          </span>
                          <div className="min-w-0">
                            <span
                              className={`truncate block ${
                                active
                                  ? isLight
                                    ? '!text-white text-white font-semibold'
                                    : 'text-emerald-200'
                                  : isLight
                                    ? 'text-[#30251F] group-hover:text-[#49372B]'
                                    : 'text-slate-200 group-hover:text-white'
                              }`}
                              style={active && isLight ? { color: '#FFFFFF' } : undefined}
                            >
                              {item.label}
                            </span>
                          </div>
                        </div>

                        {item.badge ? (
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.2 rounded border ${
                              active
                                ? isLight
                                  ? 'bg-[#B08D62] text-white font-bold border-[#B08D62]'
                                  : 'bg-emerald-400 text-slate-950 font-bold border-emerald-300'
                                : isLight
                                  ? 'bg-[#B08D62]/10 text-[#49372B] border-[#B08D62]/20'
                                  : 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20'
                            }`}
                          >
                            {item.badge}
                          </span>
                        ) : (
                          <ChevronRight
                            size={13}
                            className={`transition-all ${
                              active
                                ? isLight
                                  ? 'text-white opacity-100'
                                  : 'text-emerald-400 opacity-100'
                                : isLight
                                  ? 'text-[#8A786E] opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5'
                                  : 'text-slate-600 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5'
                            }`}
                            style={active && isLight ? { color: '#FFFFFF' } : undefined}
                          />
                        )}
                      </Link>
                    );
                  })}
                </nav>
              </div>
            );
          })}

          {/* Super Admin Portal link */}
          {isSuperAdmin && (
            <div className={`pt-2 border-t ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'}`}>
              <Link
                to="/super-admin"
                data-sidebar-active={isItemActive('/super-admin') ? 'true' : 'false'}
                className={`flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-mono font-semibold transition-colors ${
                  isItemActive('/super-admin')
                    ? isLight
                      ? 'sidebar-active bg-[#49372B] text-white border border-[#49372B]'
                      : 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/40'
                    : isLight
                      ? 'bg-[#F2EFEB] text-[#49372B] border border-[#B08D62]/40 hover:bg-[#E6E0D8]'
                      : 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-400/20'
                }`}
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck
                    size={14}
                    className={
                      isLight
                        ? isItemActive('/super-admin')
                          ? 'text-white'
                          : 'text-[#49372B]'
                        : 'text-emerald-400'
                    }
                  />
                  <span
                    className={
                      isItemActive('/super-admin') && isLight
                        ? '!text-white text-white font-semibold'
                        : ''
                    }
                    style={
                      isItemActive('/super-admin') && isLight
                        ? { color: '#FFFFFF' }
                        : undefined
                    }
                  >
                    {t('nav.superAdminPortal')}
                  </span>
                </div>
                <ArrowUpRight
                  size={13}
                  className={isItemActive('/super-admin') && isLight ? 'text-white' : ''}
                />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Sidebar Footer User Info */}
      <div className={`p-3 border-t ${isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800/80 bg-slate-950/90'}`}>
        <div className="flex items-center justify-between px-2 py-1">
          <div className="min-w-0">
            <p className={`text-xs font-semibold truncate ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{user.name}</p>
            <p className={`text-[10px] font-mono truncate ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>{user.email}</p>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div
      data-sidebar-collapsed={!desktopSidebarOpen ? 'true' : 'false'}
      className={`min-h-dvh flex flex-col ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}
      style={{ backgroundColor: 'var(--color-surface-950, #060d1f)', fontFamily: FONT_SANS }}
    >
      {/* ── TOP NAVBAR: VASTRON, Factory Name, and Logout ── */}
      <header className={`sticky top-0 z-30 h-16 shrink-0 border-b backdrop-blur ${
        isLight ? 'border-[#E6E0D8] bg-white/95' : 'border-slate-800 bg-slate-950/95'
      }`}>
        <div className="flex h-16 w-full items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Left: Sidebar Toggle + VASTRON + Factory Name */}
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 768) {
                  setDesktopSidebarOpen((prev) => !prev);
                } else {
                  setMobileMenuOpen((prev) => !prev);
                }
              }}
              className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                isLight
                  ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
              } ${FOCUS}`}
              aria-label="Toggle navigation panel"
              title="Toggle navigation panel"
            >
              {mobileMenuOpen && <X size={18} className="md:hidden" />}
              <span
                aria-hidden="true"
                className={`flex-col items-center justify-center gap-[4.5px] ${
                  mobileMenuOpen ? 'hidden md:flex' : 'flex'
                }`}
              >
                <span className="block h-[2px] w-[18px] rounded-full bg-current" />
                <span className="block h-[2px] w-[18px] rounded-full bg-current" />
                <span className="block h-[2px] w-[18px] rounded-full bg-current" />
              </span>
            </button>

            <Link to="/home" className="flex min-w-0 items-center gap-3 group">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md transition-transform group-hover:scale-105 motion-reduce:transition-none ${
                isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-400 text-slate-950'
              }`}>
                <Factory size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`text-sm font-bold tracking-wide ${isLight ? 'text-[#30251F]' : 'text-white'}`} style={{ fontFamily: FONT_MONO }}>
                    {BRAND.name}
                  </span>
                  <span className={isLight ? 'text-[#DCD5CB]' : 'text-slate-600'}>·</span>
                  <p className={`truncate text-xs font-semibold ${isLight ? 'text-[#B08D62]' : 'text-emerald-400'}`}>
                    {user.factoryName || 'Textile Plant'}
                  </p>
                </div>
                <p className={`hidden sm:block text-[11px] leading-none mt-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                  {BRAND.description}
                </p>
              </div>
            </Link>
          </div>

          {/* Right: Desktop Theme Toggle + User Role Badge + Sign Out Option */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className={`hidden md:inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold transition-colors ${
                isLight
                  ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                  : 'border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:text-white'
              } ${FOCUS}`}
              aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
              title={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {isLight ? <Moon size={14} /> : <Sun size={14} className="text-amber-400" />}
              <span>{isLight ? 'Dark' : 'Light'}</span>
            </button>

            <span className={`hidden sm:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium border ${
              isLight
                ? 'border-[#B08D62]/40 bg-[#B08D62]/10 text-[#49372B]'
                : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
            }`}>
              <Shield size={12} aria-hidden="true" />
              {roleLabel}
            </span>

            <button
              id="btn-logout"
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${
                isLight
                  ? 'border-[#E6E0D8] bg-white text-[#49372B] hover:bg-[#F2EFEB] hover:text-[#30251F]'
                  : 'border-slate-700 bg-slate-900/60 text-slate-200 hover:bg-slate-800 hover:text-white'
              } ${FOCUS}`}
            >
              {loggingOut ? (
                <Loader2 size={14} aria-hidden="true" className={`animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
              ) : (
                <LogOut size={14} aria-hidden="true" className="text-rose-400" />
              )}
              <span className="hidden sm:inline">{loggingOut ? t('common.signingOut') : t('common.signOut')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── WORKSPACE BODY: Persistent Left Menubar + Center Content Outlet ── */}
      <div className="flex flex-1 w-full min-h-[calc(100dvh-4rem)]">
        {/* ── DESKTOP SIDEBAR: in-flow flex sibling, takes real 256px when open, hidden when collapsed ── */}
        {desktopSidebarOpen && (
          <aside className={`hidden md:flex md:w-64 md:shrink-0 md:flex-col md:justify-between border-r sticky top-16 h-[calc(100dvh-4rem)] overflow-y-auto z-20 ${
            isLight ? 'border-[#E6E0D8] bg-white' : 'border-slate-800 bg-slate-950/80'
          }`}>
            {renderSidebarContent(false)}
          </aside>
        )}

        {/* ── MOBILE DRAWER: overlay only when mobileMenuOpen is true ── */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            <div
              className={`fixed inset-0 backdrop-blur-xs transition-opacity ${isLight ? 'bg-[#30251F]/40' : 'bg-black/70'}`}
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className={`relative z-50 w-72 max-w-[85vw] h-full border-r flex flex-col justify-between overflow-y-auto ${
              isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950 border-slate-800'
            }`}>
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* ── CENTER / MAIN OUTLET: starts strictly AFTER the 256px sidebar on desktop ── */}
        <main className="flex-1 min-w-0 flex flex-col overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
