import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface Crumb {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  title: string;
  intro?: React.ReactNode;
  eyebrow?: string;
  breadcrumbs?: Crumb[];
  /** Optional content on the right (buttons, contact box, image). */
  aside?: React.ReactNode;
  children?: React.ReactNode;
}

/** Standard header band for interior pages: breadcrumb, H1 and introduction. */
export const PageHeader: React.FC<PageHeaderProps> = ({ title, intro, eyebrow, breadcrumbs, aside, children }) => (
  <section className="bg-surface-muted border-b border-line">
    <div className="container-page py-10 sm:py-14 lg:py-16">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink-subtle">
            <li>
              <Link to="/" className="hover:text-brand-600">
                Home
              </Link>
            </li>
            {breadcrumbs.map((c, i) => (
              <li key={`${c.label}-${i}`} className="flex items-center gap-1.5 min-w-0">
                <ChevronRight className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
                {c.to ? (
                  <Link to={c.to} className="hover:text-brand-600">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-ink truncate max-w-[16rem] sm:max-w-none">
                    {c.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className={aside ? 'grid gap-10 lg:grid-cols-12 lg:items-center' : ''}>
        <div className={aside ? 'lg:col-span-7' : 'max-w-3xl'}>
          {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
          <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-tight text-navy-900">{title}</h1>
          {intro && <div className="mt-5 text-lg leading-relaxed text-ink-muted">{intro}</div>}
          {children}
        </div>
        {aside && <div className="lg:col-span-5">{aside}</div>}
      </div>
    </div>
  </section>
);
