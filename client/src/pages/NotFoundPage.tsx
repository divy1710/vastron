import { Link } from 'react-router-dom';
import { SearchX, ArrowLeft } from 'lucide-react';
import { GlobalFooter } from '@/components/common/GlobalFooter';

const FONT_SANS = "'Fira Sans', var(--font-body, ui-sans-serif), system-ui, sans-serif";
const FONT_MONO = "'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace";

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

export default function NotFoundPage() {
  return (
    <div
      className="min-h-dvh flex flex-col justify-between text-slate-100"
      style={{ backgroundColor: 'var(--color-surface-950, #060d1f)', fontFamily: FONT_SANS }}
    >
      <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
        <div className="mb-6 grid h-16 w-16 place-items-center rounded-lg border border-slate-800 bg-slate-900/50 text-slate-400">
          <SearchX size={32} aria-hidden="true" />
        </div>
        <p className="text-5xl font-bold tracking-tight text-slate-700 mb-2" style={{ fontFamily: FONT_MONO }}>
          404
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-50 mb-2">
          Page Not Found
        </h1>
        <p className="max-w-sm text-sm leading-relaxed text-slate-400 mb-6">
          The requested textile management resource or page does not exist or has been relocated.
        </p>
        <Link
          id="btn-404-home"
          to="/home"
          className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-emerald-400 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-300 ${FOCUS}`}
        >
          <ArrowLeft size={16} />
          Back to Home
        </Link>
      </div>
      <GlobalFooter />
    </div>
  );
}
