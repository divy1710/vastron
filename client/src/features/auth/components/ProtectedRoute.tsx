import { Navigate, useLocation, Link } from 'react-router-dom';
import { Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import type { UserRole } from '../types/auth.types';
import type { ModuleKey } from '@/types/modules';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
  requiredModule?: ModuleKey;
}

/**
 * ProtectedRoute — redirects to /login if unauthenticated,
 * renders an Unauthorized page if the role is insufficient,
 * renders a Module Disabled page if the factory module is disabled,
 * and shows a loading spinner while auth state is initializing.
 */
export default function ProtectedRoute({
  children,
  allowedRoles,
  requiredModule,
}: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center" style={{ backgroundColor: 'var(--color-surface-950)' }}>
        <Loader2 size={32} className="text-blue-400 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role as UserRole)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // Enforce factory module access
  if (requiredModule && user.role !== ('SUPER_ADMIN' as any)) {
    const isModuleAllowed = user.modules ? user.modules[requiredModule] === true : true;
    if (!isModuleAllowed) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-4 bg-slate-950 text-slate-100"
        >
          <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 text-center shadow-2xl">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Module Access Restricted</h2>
            <p className="text-sm text-slate-400 mb-6 leading-relaxed">
              The <span className="font-semibold text-rose-300 capitalize">{requiredModule}</span> module is currently disabled for your factory or your account. Please contact your Super Administrator to enable module access.
            </p>
            <Link
              to={user.role === ('FABRIC_INSPECTOR' as any) ? '/fabric-defect/new' : '/home'}
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-sm transition-colors shadow-lg shadow-indigo-600/30"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}
