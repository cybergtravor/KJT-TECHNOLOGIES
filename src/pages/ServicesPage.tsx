/**
 * =====================================================================
 * SERVICES OVERVIEW — KJT TECHNOLOGIES
 * =====================================================================
 * Services are grouped by category (src/data/serviceCategories.ts) with
 * a keyword search and category filter. Each service links to its
 * detail page and to the quotation form.
 * Full service content lives in src/data/servicesData.ts.
 * =====================================================================
 */

import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';
import { PageHeader } from '../components/common/PageHeader';
import { ServiceIcon } from '../components/common/ServiceIcon';
import { CTASection } from '../components/home/CTASection';
import { servicesData } from '../data/servicesData';
import { serviceCategories } from '../data/serviceCategories';
import type { ServiceItem } from '../types';

const bySlug = new Map(servicesData.map((s) => [s.slug, s]));

const matches = (svc: ServiceItem, q: string) =>
  [svc.title, svc.shortDescription, svc.tagline, svc.badge, ...(svc.whatIsIncluded || []), ...(svc.suitableCustomers || [])]
    .join(' ')
    .toLowerCase()
    .includes(q);

export const ServicesPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return serviceCategories
      .filter((c) => category === 'all' || c.name === category)
      .map((c) => ({
        ...c,
        services: c.items
          .map((i) => bySlug.get(i.slug))
          .filter((s): s is ServiceItem => Boolean(s) && (!q || matches(s as ServiceItem, q))),
      }))
      .filter((c) => c.services.length > 0);
  }, [query, category]);

  const total = groups.reduce((n, g) => n + g.services.length, 0);

  return (
    <>
      <SEOHead
        title="IT Services: Software, Cybersecurity, Networking & CCTV"
        description="Explore KJT TECHNOLOGIES services: website and software development, cybersecurity, CCTV, networking, cloud, school and business systems, and IT support in Uganda."
        canonicalPath="/services"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Services', item: '/services' },
        ]}
      />

      <PageHeader
        title="Our services"
        breadcrumbs={[{ label: 'Services' }]}
        intro="Practical technology services for businesses, schools and organisations — from software and websites to security, networks and day-to-day IT support."
      />

      {/* Search and filter */}
      <section className="border-b border-line bg-white">
        <div className="container-page py-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative w-full lg:max-w-sm">
            <span className="sr-only">Search services</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search services, e.g. CCTV, website, backup"
              className="form-input pl-9 pr-9"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-subtle hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
          <div className="flex gap-2 overflow-x-auto pb-1 -mb-1" role="group" aria-label="Filter by category">
            {['all', ...serviceCategories.map((c) => c.name)].map((name) => {
              const active = category === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setCategory(name)}
                  aria-pressed={active}
                  className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'border-navy-900 bg-navy-900 text-white'
                      : 'border-slate-300 bg-white text-ink-muted hover:border-slate-400 hover:text-ink'
                  }`}
                >
                  {name === 'all' ? 'All services' : name}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="container-page py-12 sm:py-16">
        <p className="text-sm text-ink-subtle" aria-live="polite">
          Showing {total} of {servicesData.length} services
        </p>

        {total === 0 && (
          <div className="mt-10 rounded-lg border border-line bg-surface-muted p-8 text-center">
            <p className="text-lg font-semibold text-navy-900">No services match “{query}”.</p>
            <p className="mt-2 text-ink-muted">
              Try another keyword, or{' '}
              <Link to="/contact" className="text-brand-600 underline underline-offset-2">
                tell us what you need
              </Link>
              .
            </p>
          </div>
        )}

        <div className="mt-8 space-y-16">
          {groups.map((group) => (
            <section key={group.name} aria-labelledby={`cat-${group.name}`}>
              <div className="max-w-2xl">
                <h2 id={`cat-${group.name}`} className="text-2xl font-semibold text-navy-900">
                  {group.name}
                </h2>
                <p className="mt-2 text-ink-muted">{group.summary}</p>
              </div>
              <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {group.services.map((svc) => (
                  <article
                    key={svc.slug}
                    className="group flex flex-col rounded-lg border border-line bg-white p-6 transition-colors hover:border-brand-600/50"
                  >
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-brand-50 text-brand-600">
                      <ServiceIcon name={svc.iconName} className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-lg font-semibold text-navy-900">
                      <Link to={`/services/${svc.slug}`} className="hover:text-brand-600">
                        {svc.title}
                      </Link>
                    </h3>
                    <p className="mt-2 flex-1 text-[0.9375rem] leading-relaxed text-ink-muted">{svc.shortDescription}</p>
                    <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.9375rem]">
                      <Link
                        to={`/services/${svc.slug}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
                        aria-label={`Learn more about ${svc.title}`}
                      >
                        Learn more <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      <Link
                        to={`/request-quote?service=${svc.slug}`}
                        className="font-medium text-ink-muted hover:text-navy-900"
                        aria-label={`Request a quote for ${svc.title}`}
                      >
                        Request a quote
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>

      <CTASection />
    </>
  );
};
