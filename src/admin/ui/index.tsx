/**
 * =====================================================================
 * KJT CMS — SHARED ADMIN UI KIT
 * =====================================================================
 * Small, consistent building blocks used by every CMS screen:
 * buttons, badges, cards, page headers with breadcrumbs, form fields,
 * search, pagination, empty/loading/error states and a tag input.
 * Light, neutral surfaces with KJT navy/blue and a restrained cyan accent.
 * =====================================================================
 */
import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ChevronRight as Crumb, Loader2, Search, X, AlertTriangle } from 'lucide-react';

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

// ---------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
type Size = 'sm' | 'md';

const variantClass: Record<Variant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 border border-brand-600 shadow-sm',
  secondary: 'bg-white text-navy-900 border border-slate-300 hover:bg-slate-50 shadow-sm',
  ghost: 'bg-transparent text-ink-muted border border-transparent hover:bg-slate-100 hover:text-navy-900',
  danger: 'bg-red-600 text-white border border-red-600 hover:bg-red-700 shadow-sm',
  subtle: 'bg-brand-50 text-brand-700 border border-brand-100 hover:bg-brand-100',
};
const sizeClass: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
};

interface BtnProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: React.ReactNode;
  to?: string;
}

export const Btn: React.FC<BtnProps> = ({
  variant = 'secondary',
  size = 'md',
  loading,
  icon,
  to,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}) => {
  const cls = cx(
    'inline-flex items-center justify-center rounded-md font-medium whitespace-nowrap transition-colors',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
    'disabled:opacity-60 disabled:cursor-not-allowed min-h-[40px] sm:min-h-0',
    variantClass[variant],
    sizeClass[size],
    className
  );
  const content = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={cls}>
        {content}
      </Link>
    );
  }
  return (
    <button type={type} className={cls} disabled={disabled || loading} {...rest}>
      {content}
    </button>
  );
};

export const IconBtn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }> = ({
  label,
  className,
  children,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    aria-label={label}
    title={label}
    className={cx(
      'inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-muted hover:bg-slate-100 hover:text-navy-900',
      'focus-visible:outline-2 focus-visible:outline-brand-600 disabled:opacity-50',
      className
    )}
    {...rest}
  >
    {children}
  </button>
);

// ---------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------
export type Tone = 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'cyan' | 'navy';
const toneClass: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-brand-50 text-brand-700 ring-brand-100',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  cyan: 'bg-cyan-50 text-cyan-800 ring-cyan-200',
  navy: 'bg-navy-900 text-white ring-navy-900',
};
export const Badge: React.FC<{ tone?: Tone; children: React.ReactNode; className?: string }> = ({
  tone = 'neutral',
  children,
  className,
}) => (
  <span
    className={cx(
      'inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap',
      toneClass[tone],
      className
    )}
  >
    {children}
  </span>
);

// ---------------------------------------------------------------------
// Layout pieces
// ---------------------------------------------------------------------
export interface Crumb {
  label: string;
  to?: string;
}

export const PageHeader: React.FC<{
  title: string;
  description?: React.ReactNode;
  breadcrumbs?: Crumb[];
  actions?: React.ReactNode;
}> = ({ title, description, breadcrumbs, actions }) => (
  <div className="mb-6">
    {breadcrumbs && breadcrumbs.length > 0 && (
      <nav aria-label="Breadcrumb" className="mb-2">
        <ol className="flex flex-wrap items-center gap-1 text-[13px] text-ink-subtle">
          {breadcrumbs.map((b, i) => (
            <li key={`${b.label}-${i}`} className="flex items-center gap-1">
              {i > 0 && <Crumb className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
              {b.to ? (
                <Link to={b.to} className="hover:text-brand-700 hover:underline">
                  {b.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-ink-muted">
                  {b.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    )}
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[1.375rem] font-semibold leading-tight text-navy-900">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>}
    </div>
  </div>
);

export const Card: React.FC<{
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}> = ({ title, description, actions, children, className, bodyClassName, id }) => (
  <section id={id} className={cx('rounded-lg border border-line bg-white', className)}>
    {(title || actions) && (
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          {title && <h2 className="text-[15px] font-semibold text-navy-900">{title}</h2>}
          {description && <p className="mt-0.5 text-[13px] text-ink-subtle">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </header>
    )}
    <div className={cx('p-5', bodyClassName)}>{children}</div>
  </section>
);

export const Spinner: React.FC<{ label?: string; className?: string }> = ({ label = 'Loading…', className }) => (
  <div role="status" aria-live="polite" className={cx('flex items-center justify-center gap-3 py-12 text-sm text-ink-subtle', className)}>
    <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

export const SkeletonRows: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="divide-y divide-line" aria-hidden="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-4 px-4 py-3">
        <div className="h-10 w-14 animate-pulse rounded bg-slate-100" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
          <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
        </div>
      </div>
    ))}
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ icon, title, children, action }) => (
  <div className="flex flex-col items-center px-6 py-14 text-center">
    {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-600">{icon}</div>}
    <h3 className="text-base font-semibold text-navy-900">{title}</h3>
    {children && <div className="mt-1.5 max-w-md text-sm text-ink-muted">{children}</div>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const Alert: React.FC<{ tone?: 'red' | 'amber' | 'blue' | 'green'; title?: string; children: React.ReactNode; className?: string }> = ({
  tone = 'red',
  title,
  children,
  className,
}) => {
  const tones = {
    red: 'border-red-200 bg-red-50 text-red-800',
    amber: 'border-amber-200 bg-amber-50 text-amber-900',
    blue: 'border-brand-100 bg-brand-50 text-navy-900',
    green: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  };
  return (
    <div role={tone === 'red' ? 'alert' : 'status'} className={cx('flex gap-3 rounded-md border p-3 text-sm', tones[tone], className)}>
      <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5' : ''}>{children}</div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Form fields
// ---------------------------------------------------------------------
export const inputClass =
  'block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-ink placeholder:text-slate-400 ' +
  'shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100 ' +
  'disabled:bg-slate-50 disabled:text-slate-500 aria-[invalid=true]:border-red-500';

export const Field: React.FC<{
  label: string;
  htmlFor?: string;
  help?: React.ReactNode;
  error?: string;
  required?: boolean;
  optional?: boolean;
  counter?: { value: number; max: number };
  children: React.ReactNode;
  className?: string;
}> = ({ label, htmlFor, help, error, required, optional, counter, children, className }) => (
  <div className={className}>
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-sm font-medium text-navy-900">
        {label}
        {required && <span className="ml-0.5 text-red-600" aria-hidden="true">*</span>}
        {optional && <span className="ml-1.5 text-xs font-normal text-ink-subtle">Optional</span>}
      </label>
      {counter && (
        <span className={cx('text-xs tabular-nums', counter.value > counter.max ? 'text-red-600' : 'text-ink-subtle')}>
          {counter.value}/{counter.max}
        </span>
      )}
    </div>
    {children}
    {error ? (
      <p id={htmlFor ? `${htmlFor}-error` : undefined} className="mt-1.5 text-[13px] text-red-700">
        {error}
      </p>
    ) : (
      help && <p className="mt-1.5 text-[13px] leading-relaxed text-ink-subtle">{help}</p>
    )}
  </div>
);

export const Toggle: React.FC<{
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  id?: string;
}> = ({ checked, onChange, label, description, id }) => {
  const auto = useId();
  const tid = id || auto;
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={tid} className="text-sm font-medium text-navy-900">
          {label}
        </label>
        {description && <p className="mt-0.5 text-[13px] text-ink-subtle">{description}</p>}
      </div>
      <button
        id={tid}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          'relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600',
          checked ? 'bg-brand-600' : 'bg-slate-300'
        )}
      >
        <span className={cx('inline-block h-5 w-5 transform rounded-full bg-white shadow transition', checked ? 'translate-x-5' : 'translate-x-0.5')} />
      </button>
    </div>
  );
};

export const SearchInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}> = ({ value, onChange, placeholder = 'Search…', label = 'Search', className }) => (
  <div className={cx('relative', className)}>
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
    <input
      type="search"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={cx(inputClass, 'pl-9 pr-8')}
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </div>
);

export const SelectInput: React.FC<
  React.SelectHTMLAttributes<HTMLSelectElement> & { options: Array<{ value: string; label: string }>; label?: string }
> = ({ options, className, label, ...rest }) => (
  <select aria-label={label} className={cx(inputClass, 'pr-8', className)} {...rest}>
    {options.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))}
  </select>
);

export const Pagination: React.FC<{
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}> = ({ page, pageSize, total, onPage }) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-ink-subtle sm:flex-row">
      <span>
        Showing <strong className="font-medium text-ink">{from}</strong>–<strong className="font-medium text-ink">{to}</strong> of{' '}
        <strong className="font-medium text-ink">{total}</strong>
      </span>
      <div className="flex items-center gap-1">
        <IconBtn label="Previous page" onClick={() => onPage(page - 1)} disabled={page <= 1}>
          <ChevronLeft className="h-4 w-4" />
        </IconBtn>
        <span className="px-2 tabular-nums">
          Page {page} of {pages}
        </span>
        <IconBtn label="Next page" onClick={() => onPage(page + 1)} disabled={page >= pages}>
          <ChevronRight className="h-4 w-4" />
        </IconBtn>
      </div>
    </div>
  );
};

/** Free-text list input: type and press Enter or comma to add an item. */
export const TagInput: React.FC<{
  id?: string;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  max?: number;
}> = ({ id, value, onChange, placeholder = 'Type and press Enter', suggestions = [], max = 30 }) => {
  const [draft, setDraft] = useState('');
  const add = (raw: string) => {
    const v = raw.trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!v || value.some((x) => x.toLowerCase() === v.toLowerCase()) || value.length >= max) return;
    onChange([...value, v]);
  };
  const listId = `${id || 'tags'}-suggestions`;
  const unused = suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()));
  return (
    <div>
      <div className={cx(inputClass, 'flex min-h-[42px] flex-wrap items-center gap-1.5 py-1.5')}>
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded bg-brand-50 px-2 py-0.5 text-[13px] text-navy-900 ring-1 ring-inset ring-brand-100">
            {t}
            <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="text-slate-500 hover:text-red-600">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          list={unused.length ? listId : undefined}
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            if (v.endsWith(',')) {
              add(v.slice(0, -1));
              setDraft('');
            } else setDraft(v);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
              setDraft('');
            } else if (e.key === 'Backspace' && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => {
            if (draft) {
              add(draft);
              setDraft('');
            }
          }}
          placeholder={value.length ? '' : placeholder}
          className="min-w-[8rem] flex-1 border-0 bg-transparent p-0.5 text-sm outline-none focus:ring-0"
        />
      </div>
      {unused.length > 0 && (
        <datalist id={listId}>
          {unused.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  );
};

/** Simple tab bar. */
export const Tabs: React.FC<{
  tabs: Array<{ id: string; label: string; count?: number }>;
  active: string;
  onChange: (id: string) => void;
}> = ({ tabs, active, onChange }) => (
  <div className="-mx-1 mb-5 flex gap-1 overflow-x-auto border-b border-line px-1" role="tablist">
    {tabs.map((t) => (
      <button
        key={t.id}
        type="button"
        role="tab"
        aria-selected={active === t.id}
        onClick={() => onChange(t.id)}
        className={cx(
          '-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium',
          active === t.id ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-muted hover:text-navy-900'
        )}
      >
        {t.label}
        {typeof t.count === 'number' && <span className="ml-1.5 rounded bg-slate-100 px-1.5 text-xs text-ink-muted">{t.count}</span>}
      </button>
    ))}
  </div>
);

// ---------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------
/** Compact statistic tile used on the dashboard and summary pages. */
export const StatTile: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  to?: string;
  tone?: 'default' | 'attention';
}> = ({ label, value, hint, icon, to, tone = 'default' }) => {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-ink-muted">{label}</p>
        {icon && <span className={cx('flex h-8 w-8 items-center justify-center rounded-md', tone === 'attention' ? 'bg-amber-50 text-amber-700' : 'bg-brand-50 text-brand-600')}>{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-navy-900">{value}</p>
      {hint && <p className="mt-1 text-[12px] text-ink-subtle">{hint}</p>}
    </>
  );
  const cls = 'block rounded-lg border border-line bg-white p-4';
  return to ? (
    <Link to={to} className={cx(cls, 'transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-brand-600')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
};

export const fmtDate = (iso?: string | null, withTime = false) => {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
};

export const timeAgo = (iso?: string | null) => {
  if (!iso) return '—';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? '' : 's'} ago`;
  return fmtDate(iso);
};

export const fmtBytes = (n?: number | null) => {
  if (!n && n !== 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

/** URL-safe slug: lowercase, hyphenated, ASCII only. */
export const slugify = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '');
