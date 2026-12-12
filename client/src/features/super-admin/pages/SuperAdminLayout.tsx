import React from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import {
  Building2,
  Users,
  Shield,
  ShieldCheck,
  BarChart3,
  FileText,
  Settings,
  DatabaseBackup,
  LogOut,
  Home,
  ChevronRight,
} from 'lucide-react';
import { BRAND } from '@/config/branding';
import { GlobalFooter } from '@/components/common/GlobalFooter';

const FONT_SANS = "'Fira Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

export const SuperAdminLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';
  const navigate = useNavigate();

  const navItems = [
    { name: t('nav.superAdminTabs.overview'), to: '/super-admin', icon: Home, end: true },
    { name: t('nav.superAdminTabs.factories'), to: '/super-admin/factories', icon: Building2 },
    { name: t('nav.superAdminTabs.admins'), to: '/super-admin/admins', icon: ShieldCheck },
    { name: t('nav.superAdminTabs.users'), to: '/super-admin/users', icon: Users },
    { name: t('nav.superAdminTabs.roles'), to: '/super-admin/roles', icon: Shield },
    { name: t('nav.superAdminTabs.analytics'), to: '/super-admin/analytics', icon: BarChart3 },
    { name: 'Backup & Restore', to: '/super-admin/backup', icon: DatabaseBackup },
    { name: t('nav.superAdminTabs.auditLogs'), to: '/super-admin/audit-logs', icon: FileText },
    { name: t('nav.superAdminTabs.settings'), to: '/super-admin/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row ${isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'bg-slate-950 text-slate-100'}`}
      style={{ fontFamily: FONT_SANS }}
    >
      {/* Sidebar */}
      <aside className={`w-full md:w-64 border-r flex flex-col shrink-0 ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-950 border-slate-800/80'
      }`}>
        <div className={`p-5 border-b ${isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800/80 bg-slate-900/30'}`}>
          <div className="flex items-center space-x-3">
            <div className={`w-9 h-9 rounded-md border flex items-center justify-center font-bold ${
              isLight ? 'bg-[#49372B] text-white border-[#49372B]' : 'bg-emerald-400/10 border-emerald-400/30 text-emerald-400'
            }`}>
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-sm tracking-wide flex items-center gap-1.5">
                <span className={isLight ? 'text-[#30251F]' : 'text-white'}>{BRAND.name}</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded border ${
                  isLight ? 'bg-[#B08D62]/10 text-[#49372B] border-[#B08D62]/30' : 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20'
                }`}>
                  ROOT
                </span>
              </h1>
              <p className={`text-[11px] font-mono ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Super Admin Portal</p>
            </div>
          </div>
        </div>

        <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                data-sidebar-active={location.pathname === item.to ? 'true' : undefined}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-all ${
                    isActive
                      ? isLight
                        ? 'sidebar-active bg-[#49372B] text-white border border-[#49372B] font-semibold'
                        : 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/30'
                      : isLight
                        ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#F2EFEB] border border-transparent'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive && isLight ? 'text-white' : ''}`} />
                      <span
                        className="truncate"
                        style={isActive && isLight ? { color: '#FFFFFF' } : undefined}
                      >
                        {item.name}
                      </span>
                    </div>
                    <ChevronRight
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive && isLight
                          ? 'text-white opacity-100'
                          : isLight
                            ? 'text-[#8A786E]'
                            : 'opacity-40'
                      }`}
                      style={isActive && isLight ? { color: '#FFFFFF' } : undefined}
                    />
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className={`p-4 border-t ${isLight ? 'border-[#E6E0D8] bg-[#FAF8F5]' : 'border-slate-800/80 bg-slate-900/40'}`}>
          <div className="flex items-center justify-between">
            <div className="truncate min-w-0 pr-2">
              <p className={`text-xs font-semibold truncate ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>{user?.name || 'Super Admin'}</p>
              <p className={`text-[10px] font-mono truncate ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              title={t('common.signOut')}
              className={`p-1.5 rounded-md border border-transparent transition-colors shrink-0 ${
                isLight ? 'hover:bg-rose-50 text-[#8A786E] hover:text-rose-600' : 'hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 hover:border-rose-500/30'
              }`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3">
            <Link
              to="/home"
              className={`block text-center text-xs font-mono py-1.5 rounded-md border transition-colors ${
                isLight
                  ? 'text-[#49372B] hover:text-[#30251F] bg-[#F2EFEB] hover:bg-[#E6E0D8] border-[#E6E0D8]'
                  : 'text-emerald-400 hover:text-emerald-300 bg-emerald-400/5 hover:bg-emerald-400/10 border-emerald-400/20 hover:border-emerald-400/40'
              }`}
            >
              ← {t('common.back')} ({t('nav.groups.operations')})
            </Link>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={`flex-1 p-6 md:p-8 overflow-y-auto max-h-screen flex flex-col justify-between ${
        isLight ? 'bg-[#F7F5F0]' : 'bg-slate-950'
      }`}>
        <div>
          <Outlet />
        </div>
        <GlobalFooter className="mt-12" />
      </main>
    </div>
  );
};
