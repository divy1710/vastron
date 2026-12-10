import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useLocation, Link, Navigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  AlertCircle,
  ArrowLeft,
  Shield,
  ArrowRight,
  Sun,
  Moon,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/hooks/useAuth';
import type { LoginFormData } from '@/features/auth/types/auth.types';
import { BRAND } from '@/config/branding';
import { VastronLogo } from '@/components/common/VastronLogo';
import { GlobalFooter } from '@/components/common/GlobalFooter';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

/*
 * Design system: Swiss Style & Industrial Minimalism
 * Matches AuthenticatedHomePage.tsx:
 *  - Flat surfaces, hairline borders (border-slate-800)
 *  - Emerald accent (#34d399) instead of gradient blue
 *  - Fira Sans for UI copy, Fira Code for labels and technical data
 */
const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

// ─── Validation schema ────────────────────────────────────────────────────────
const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login, isAuthenticated, isLoading: authLoading } = useAuth();
  const { actualTheme, setTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';

  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname ?? '/home';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  // Redirect already-authenticated users away from login
  if (!authLoading && isAuthenticated) {
    return <Navigate to="/home" replace />;
  }

  const onSubmit = async (data: LoginFormData) => {
    setAuthError(null);
    try {
      await login(data);
      toast.success('Welcome back!');
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Invalid email or password';
      setAuthError(msg);
    }
  };

  return (
    <div
      className={`flex min-h-dvh flex-col transition-colors duration-200 ${
        isLight ? 'bg-[#F7F5F0] text-[#30251F]' : 'bg-slate-950 text-slate-100'
      }`}
      style={{
        backgroundColor: isLight ? '#F7F5F0' : 'var(--color-surface-950, #060d1f)',
        fontFamily: FONT_SANS,
      }}
    >
      {/* ── Top Header Bar ── */}
      <header
        className={`sticky top-0 z-50 border-b backdrop-blur transition-colors ${
          isLight ? 'border-[#E6E0D8] bg-white/95' : 'border-slate-800 bg-slate-950/90'
        }`}
      >
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3 group">
            <VastronLogo size="sm" showSubtitle={true} />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={() => setTheme(isLight ? 'dark' : 'light')}
              aria-label={isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors ${
                isLight
                  ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB]'
                  : 'border-slate-800 bg-slate-900 text-amber-400 hover:bg-slate-800 hover:text-amber-300'
              } ${FOCUS}`}
            >
              {isLight ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            {/* Back to Overview */}
            <Link
              to="/"
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
                isLight
                  ? 'border-[#E6E0D8] bg-[#FAF8F5] text-[#49372B] hover:bg-[#F2EFEB] hover:text-[#30251F]'
                  : 'border-slate-700 bg-slate-900/50 text-slate-300 hover:bg-slate-800 hover:text-white'
              } ${FOCUS}`}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span className="hidden sm:inline">
                {t('auth.backHome', { defaultValue: 'Back to Overview' })}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Main Content Area ── */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md animate-fade-in">
          {/* Section Eyebrow & Headline */}
          <div className="mb-6">
            <div className="mb-2 flex items-center justify-between">
              <p
                className={`text-xs font-semibold uppercase tracking-[0.18em] ${
                  isLight ? 'text-[#92714F]' : 'text-emerald-400'
                }`}
                style={{ fontFamily: FONT_MONO }}
              >
                Access Control
              </p>
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  isLight
                    ? 'border-[#B08D62]/40 bg-[#FAF8F5] text-[#49372B]'
                    : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                }`}
              >
                <Shield size={12} aria-hidden="true" />
                Single Sign-On
              </span>
            </div>
            <h1
              className={`text-2xl sm:text-3xl font-semibold tracking-tight ${
                isLight ? 'text-[#30251F]' : 'text-slate-50'
              }`}
            >
              {t('auth.signIn', { defaultValue: `Sign in to ${BRAND.name}` })}
            </h1>
            <p
              className={`mt-1 text-sm leading-relaxed ${
                isLight ? 'text-[#6B5B52]' : 'text-slate-300'
              }`}
            >
              {t('auth.tagline', {
                defaultValue: 'Manage your textile manufacturing operations with one connected platform.',
              })}
            </p>
            <p
              className={`mt-1 text-xs ${
                isLight ? 'text-[#8A786E]' : 'text-slate-400'
              }`}
            >
              Designed for Airjet and Waterjet textile weaving industries.
            </p>
          </div>

          {/* Form Card */}
          <div
            className={`rounded-lg border p-6 sm:p-8 backdrop-blur shadow-md transition-colors ${
              isLight
                ? 'border-[#E6E0D8] bg-white shadow-[#49372B]/5'
                : 'border-slate-800 bg-slate-900/60 shadow-xl'
            }`}
          >
            {/* Auth error banner */}
            {authError && (
              <div
                id="login-error-banner"
                role="alert"
                className={`mb-5 flex items-start gap-3 rounded-md border p-3.5 text-xs animate-fade-in ${
                  isLight
                    ? 'border-rose-300 bg-rose-50 text-rose-800'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                }`}
              >
                <AlertCircle
                  size={16}
                  className={`mt-0.5 shrink-0 ${isLight ? 'text-rose-600' : 'text-rose-400'}`}
                />
                <p className="leading-relaxed font-medium">{authError}</p>
              </div>
            )}

            <form id="login-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              {/* Email */}
              <div>
                <label
                  htmlFor="login-email"
                  className={`mb-1.5 block text-xs font-semibold uppercase tracking-wider ${
                    isLight ? 'text-[#49372B]' : 'text-slate-300'
                  }`}
                  style={{ fontFamily: FONT_MONO }}
                >
                  {t('auth.email', { defaultValue: 'Email Address' })}
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-500'
                    }`}
                  />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder={t('auth.emailPlaceholder', { defaultValue: 'user@factory.com' })}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? 'login-email-error' : undefined}
                    {...register('email')}
                    className={`w-full rounded-md border py-2.5 pl-9 pr-3 text-sm transition-colors focus:outline-none focus:ring-1 ${
                      isLight
                        ? errors.email
                          ? 'border-rose-500 bg-white text-[#30251F] focus:border-rose-500 focus:ring-rose-500'
                          : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] placeholder:text-[#92714F]/60 focus:border-[#49372B] focus:bg-white focus:ring-[#B08D62]'
                        : errors.email
                          ? 'border-rose-500/70 bg-slate-950/80 text-slate-100 focus:border-rose-400 focus:ring-rose-400'
                          : 'border-slate-800 bg-slate-950/80 text-slate-100 placeholder-slate-600 hover:border-slate-700 focus:border-emerald-400 focus:ring-emerald-400'
                    }`}
                  />
                </div>
                {errors.email && (
                  <p id="login-email-error" className={`mt-1.5 text-xs ${isLight ? 'text-rose-600 font-medium' : 'text-rose-400'}`}>
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className={`block text-xs font-semibold uppercase tracking-wider ${
                      isLight ? 'text-[#49372B]' : 'text-slate-300'
                    }`}
                    style={{ fontFamily: FONT_MONO }}
                  >
                    {t('auth.password', { defaultValue: 'Password' })}
                  </label>
                </div>
                <div className="relative">
                  <Lock
                    size={16}
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
                      isLight ? 'text-[#8A786E]' : 'text-slate-500'
                    }`}
                  />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={t('auth.passwordPlaceholder', { defaultValue: '••••••••••••' })}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'login-password-error' : undefined}
                    {...register('password')}
                    className={`w-full rounded-md border py-2.5 pl-9 pr-10 text-sm transition-colors focus:outline-none focus:ring-1 ${
                      isLight
                        ? errors.password
                          ? 'border-rose-500 bg-white text-[#30251F] focus:border-rose-500 focus:ring-rose-500'
                          : 'border-[#D8CEC3] bg-[#FAF8F5] text-[#30251F] placeholder:text-[#92714F]/60 focus:border-[#49372B] focus:bg-white focus:ring-[#B08D62]'
                        : errors.password
                          ? 'border-rose-500/70 bg-slate-950/80 text-slate-100 focus:border-rose-400 focus:ring-rose-400'
                          : 'border-slate-800 bg-slate-950/80 text-slate-100 placeholder-slate-600 hover:border-slate-700 focus:border-emerald-400 focus:ring-emerald-400'
                    }`}
                  />
                  <button
                    id="btn-toggle-password"
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 transition-colors focus:outline-none ${
                      isLight
                        ? 'text-[#8A786E] hover:text-[#30251F]'
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {errors.password && (
                  <p id="login-password-error" className={`mt-1.5 text-xs ${isLight ? 'text-rose-600 font-medium' : 'text-rose-400'}`}>
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  id="btn-login-submit"
                  type="submit"
                  disabled={isSubmitting}
                  className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm border border-[#49372B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B08D62] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7F5F0]'
                      : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2
                        size={16}
                        aria-hidden="true"
                        className={`animate-spin ${isLight ? 'text-white' : 'text-slate-950'}`}
                      />
                      <span>{t('auth.loggingIn', { defaultValue: 'Authenticating…' })}</span>
                    </>
                  ) : (
                    <>
                      <span>{t('auth.loginButton', { defaultValue: 'Sign in to Dashboard' })}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Note inside card */}
            <div
              className={`mt-6 border-t pt-4 text-center ${
                isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'
              }`}
            >
              <p className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>
                Multi-tenant role-based isolation (RBAC) active.
              </p>
            </div>
          </div>

          {/* Footer note */}
          <div
            className={`mt-6 flex flex-col items-center gap-2 text-center text-xs ${
              isLight ? 'text-[#8A786E]' : 'text-slate-400'
            }`}
          >
            <p>Account provisioning is managed by your Factory Administrator.</p>
            <Link
              to="/"
              className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                isLight
                  ? 'text-[#49372B] hover:text-[#30251F] underline'
                  : 'text-emerald-400 hover:text-emerald-300'
              }`}
            >
              <span>← Return to public overview</span>
            </Link>
          </div>
        </div>
      </main>

      {/* ── Footer ── */}
      <GlobalFooter />
    </div>
  );
}
