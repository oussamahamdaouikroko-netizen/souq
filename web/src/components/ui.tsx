import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Loader2, Star, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { CONDITION_LABELS, type Condition } from '../../../shared/constants';

export function Spinner({ size = 20, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={clsx('animate-spin text-clay', className)} aria-hidden="true" />;
}

export function PageLoader({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 text-muted">
      <Spinner size={28} />
      <p className="text-sm">{label ?? t('common.loading')}</p>
    </div>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('mb-7 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h2 className="h-display text-2xl text-ink sm:text-3xl md:text-[2.1rem]">{title}</h2>
        {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stars({ value, count, size = 14, showValue = true }: { value: number; count?: number; size?: number; showValue?: boolean }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex items-center gap-0.5" aria-label={`${value.toFixed(1)} / 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            size={size}
            className={i <= rounded ? 'fill-gold text-gold' : 'text-line'}
            strokeWidth={1.6}
            aria-hidden="true"
          />
        ))}
      </span>
      {showValue && value > 0 && <span className="text-xs font-semibold text-ink-soft">{value.toFixed(1)}</span>}
      {typeof count === 'number' && <span className="text-xs text-muted">({count})</span>}
    </span>
  );
}

export function ConditionBadge({ condition, className }: { condition: string; className?: string }) {
  const { locale, t } = useI18n();
  const label = CONDITION_LABELS[condition as Condition]?.[locale as 'fr' | 'ar' | 'en'] ?? condition;
  const tone =
    condition === 'new' || condition === 'like_new'
      ? 'badge-olive'
      : condition === 'for_parts'
        ? 'badge-sand'
        : 'badge-clay';
  return (
    <span className={clsx('badge', tone, className)}>
      {label}
      {condition === 'new' && <span className="sr-only"> ({t('common.new')})</span>}
    </span>
  );
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
  if (src) {
    return <img src={src} alt={name} width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} loading="lazy" />;
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-sand font-display font-semibold text-ink-soft"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {initials || 'S'}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-cream/60 px-6 py-14 text-center">
      {icon && <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-sand text-clay">{icon}</div>}
      <h3 className="font-display text-lg text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const { t } = useI18n();
  if (totalPages <= 1) return null;
  const pages: (number | '…')[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label={t('pagination.prev')}
      >
        <ChevronLeft size={16} className="rtl:rotate-180" />
        <span className="hidden sm:inline">{t('common.previous')}</span>
      </button>
      {pages.map((p, idx) =>
        p === '…' ? (
          <span key={`gap-${idx}`} className="px-2 text-muted">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={clsx('h-9 min-w-9 rounded-full px-3 text-sm font-semibold transition', p === page ? 'bg-ink text-cream' : 'text-ink-soft hover:bg-sand')}
          >
            {p}
          </button>
        ),
      )}
      <button
        type="button"
        className="btn btn-outline btn-sm"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        aria-label={t('pagination.next')}
      >
        <span className="hidden sm:inline">{t('common.next')}</span>
        <ChevronRight size={16} className="rtl:rotate-180" />
      </button>
    </nav>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/45 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 h-full w-full cursor-default" aria-label="Fermer" onClick={onClose} tabIndex={-1} />
      <div
        className={clsx(
          'relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-cream shadow-lift sm:rounded-3xl',
          size === 'sm' ? 'sm:max-w-md' : size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-cream/95 px-5 py-4 backdrop-blur">
          <h3 className="font-display text-lg text-ink">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 text-muted hover:bg-sand hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
        {footer && <div className="sticky bottom-0 flex justify-end gap-2 border-t border-line bg-cream/95 px-5 py-4 backdrop-blur">{footer}</div>}
      </div>
    </div>
  );
}

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const tones = {
    info: 'border-line bg-sand/50 text-ink-soft',
    success: 'border-olive/25 bg-olive/8 text-olive',
    warning: 'border-gold/40 bg-gold/10 text-[#7a5a20]',
    danger: 'border-clay/30 bg-clay/8 text-clay-dark',
  };
  return (
    <div className={clsx('rounded-xl border px-4 py-3 text-sm leading-relaxed', tones[tone], className)} role={tone === 'danger' ? 'alert' : undefined}>
      {title && <p className="mb-1 font-semibold">{title}</p>}
      {children}
    </div>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-medium text-clay-dark">{message}</p>;
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Fil d’Ariane" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-muted">
      {items.map((item, i) => (
        <span key={`${item.label}-${i}`} className="flex items-center gap-1.5">
          {i > 0 && <span className="text-line">/</span>}
          {item.to ? (
            <Link to={item.to} className="hover:text-clay">
              {item.label}
            </Link>
          ) : (
            <span className="font-medium text-ink-soft">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: { key: string; label: string; count?: number }[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div className={clsx('no-scrollbar flex gap-1 overflow-x-auto rounded-full border border-line bg-cream p-1', className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          role="tab"
          aria-selected={active === tab.key}
          type="button"
          onClick={() => onChange(tab.key)}
          className={clsx(
            'flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
            active === tab.key ? 'bg-ink text-cream' : 'text-muted hover:text-ink',
          )}
        >
          {tab.label}
          {typeof tab.count === 'number' && (
            <span className={clsx('rounded-full px-1.5 py-0.5 text-[10px]', active === tab.key ? 'bg-cream/20' : 'bg-sand text-ink-soft')}>{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'cream',
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: 'cream' | 'ink' | 'clay';
}) {
  return (
    <div
      className={clsx(
        'rounded-2xl border p-4 sm:p-5',
        tone === 'ink'
          ? 'border-ink bg-ink text-cream'
          : tone === 'clay'
            ? 'border-clay/20 bg-clay/10'
            : 'border-line bg-cream',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={clsx('text-[11px] font-bold uppercase tracking-[0.12em]', tone === 'ink' ? 'text-cream/60' : 'text-muted')}>{label}</p>
        {icon && <span className={clsx(tone === 'ink' ? 'text-gold' : 'text-clay/70')}>{icon}</span>}
      </div>
      <p className={clsx('mt-2 font-display text-2xl font-semibold', tone === 'ink' ? 'text-cream' : 'text-ink')}>{value}</p>
      {hint && <p className={clsx('mt-1 text-xs', tone === 'ink' ? 'text-cream/60' : 'text-muted')}>{hint}</p>}
    </div>
  );
}

export function SkeletonCards({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="skeleton aspect-[4/3] rounded-none" />
          <div className="space-y-2 p-4">
            <div className="skeleton h-3 w-2/3" />
            <div className="skeleton h-3 w-1/2" />
            <div className="skeleton h-5 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
