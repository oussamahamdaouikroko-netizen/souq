import { Link } from 'react-router-dom';
import clsx from 'clsx';

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <Link to="/" aria-label="SOUQ.COM — accueil" className={clsx('group inline-flex items-center gap-2.5', className)}>
      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-cream shadow-soft transition-transform duration-300 group-hover:-rotate-3">
        <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden="true">
          <path d="M16 48V31c0-8.8 7.2-16 16-16s16 7.2 16 16v17" fill="none" stroke="#c19650" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M25 48V32a7 7 0 0 1 14 0v16" fill="none" stroke="#f6f1e7" strokeWidth="4" strokeLinecap="round" />
          <path d="M16 48h32" stroke="#b1502c" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="32" cy="23" r="2.4" fill="#b1502c" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[1.35rem] font-semibold tracking-tight text-ink">
            souq<span className="text-clay">.</span>com
          </span>
          <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.24em] text-muted">seconde main · algérie</span>
        </span>
      )}
    </Link>
  );
}
