/**
 * =====================================================================
 * SOLUTIONS — KJT TECHNOLOGIES (public)
 * =====================================================================
 * /solutions          list of KJT's own products (e.g. Skulora)
 * /solutions/:slug    one product
 *
 * All content comes from CMS → Website → Solutions (public.products).
 * Nothing about a product is hard-coded here, so no feature, client or
 * result is ever claimed that KJT has not entered itself. Loading, empty
 * and error states are distinct (a failed load is never shown as "none").
 * =====================================================================
 */
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Check, ExternalLink, Layers } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { SEOHead } from '../components/common/SEOHead';
import { SmartImage } from '../components/common/SmartImage';
import { CTASection } from '../components/home/CTASection';
import { fetchPublishedSolution, fetchPublishedSolutions, solutionPath, type Solution } from '../lib/productsPublic';
import { seoConfig } from '../config/seo';

/** Contact link that pre-selects the enquiry subject for a product. */
const demoLink = (s: Solution) => `/contact?subject=${encodeURIComponent(`${s.name} — ${s.ctaLabel || 'Enquiry'}`)}`;

/** Paragraphs separated by blank lines; lines starting with "- " become bullets. */
const RichText: React.FC<{ text: string }> = ({ text }) => (
  <div className="space-y-4 text-[1.0625rem] leading-relaxed text-ink-muted">
    {text.split(/\n\s*\n/).map((block, i) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length && lines.every((l) => /^[-•*]\s+/.test(l))) {
        return (
          <ul key={i} className="space-y-2">
            {lines.map((l) => (
              <li key={l} className="flex gap-3">
                <Check className="mt-1 h-4 w-4 flex-shrink-0 text-brand-600" aria-hidden="true" />
                <span>{l.replace(/^[-•*]\s+/, '')}</span>
              </li>
            ))}
          </ul>
        );
      }
      return <p key={i}>{lines.join(' ')}</p>;
    })}
  </div>
);

const ErrorNotice: React.FC<{ message: string }> = ({ message }) => (
  <div role="alert" className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-5 text-amber-900">
    <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
    <div>
      <p className="font-semibold">Something went wrong</p>
      <p className="mt-1 text-sm">{message}</p>
    </div>
  </div>
);

const SolutionCard: React.FC<{ s: Solution }> = ({ s }) => (
  <article className="tilt-card group flex flex-col overflow-hidden rounded-xl border border-line bg-white transition-shadow hover:shadow-lg">
    <Link to={solutionPath(s.slug)} tabIndex={-1} aria-hidden="true" className="relative block">
      {s.imageUrl ? (
        <SmartImage src={s.imageUrl} alt="" width={1200} height={750} wrapperClassName="aspect-[16/10]" />
      ) : (
        <div className="flex aspect-[16/10] items-center justify-center bg-navy-900">
          {s.logoUrl ? (
            <img src={s.logoUrl} alt="" className="max-h-20 max-w-[60%] object-contain" loading="lazy" />
          ) : (
            <span className="text-3xl font-extrabold tracking-tight text-white">{s.name}</span>
          )}
        </div>
      )}
    </Link>
    <div className="flex flex-1 flex-col p-6">
      {(s.category || s.isFeatured) && (
        <p className="text-sm font-semibold text-brand-700">{[s.category, s.isFeatured ? 'Featured' : null].filter(Boolean).join(' · ')}</p>
      )}
      <h2 className="mt-1.5 text-xl font-bold text-navy-900">
        <Link to={solutionPath(s.slug)} className="hover:text-brand-700">
          {s.name}
        </Link>
      </h2>
      {s.tagline && <p className="mt-1 text-sm text-ink-subtle">{s.tagline}</p>}
      {s.summary && <p className="mt-3 flex-1 text-[0.9375rem] leading-relaxed text-ink-muted">{s.summary}</p>}
      <Link
        to={solutionPath(s.slug)}
        className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
        aria-label={`Learn more about ${s.name}`}
      >
        Learn more <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </div>
  </article>
);

export const SolutionsPage: React.FC = () => {
  const [items, setItems] = useState<Solution[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchPublishedSolutions().then((r) => {
      if (!alive) return;
      setItems(r.data);
      setError(r.error);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <SEOHead
        title="Solutions and Products"
        description="Software products developed by KJT TECHNOLOGIES, including Skulora. Request a demonstration and see how they fit your organisation."
        canonicalPath="/solutions"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Solutions', item: '/solutions' },
        ]}
      />
      <PageHeader
        title="Solutions"
        eyebrow="KJT products"
        breadcrumbs={[{ label: 'Solutions' }]}
        intro="Software products designed and built by KJT TECHNOLOGIES. Each one can be demonstrated and set up for your organisation."
      />

      <section className="section-y" aria-busy={items === null && !error}>
        <div className="container-page">
          {error ? (
            <ErrorNotice message={error} />
          ) : items === null ? (
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3" aria-label="Loading solutions">
              {[0, 1, 2].map((i) => (
                <div key={i} className="overflow-hidden rounded-xl border border-line">
                  <div className="aspect-[16/10] animate-pulse bg-slate-100" />
                  <div className="space-y-3 p-6">
                    <div className="h-5 w-1/2 animate-pulse rounded bg-slate-100" />
                    <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="mx-auto max-w-xl rounded-xl border border-dashed border-slate-300 p-10 text-center">
              <Layers className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-bold text-navy-900">Product pages are coming soon</h2>
              <p className="mt-2 text-ink-muted">
                We are preparing detailed pages for our products. In the meantime, contact us and we will gladly arrange a demonstration.
              </p>
              <Link to="/contact" className="btn-primary mt-6 inline-flex">
                Contact us
              </Link>
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {items.map((s) => (
                <SolutionCard key={s.id} s={s} />
              ))}
            </div>
          )}
        </div>
      </section>

      <CTASection title="Need something built around your organisation?" text="Beyond our products, we design and build custom software for businesses, schools and organisations." />
    </>
  );
};

export const SolutionDetailPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [item, setItem] = useState<Solution | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setItem(undefined);
    setError(null);
    fetchPublishedSolution(slug).then((r) => {
      if (!alive) return;
      setItem(r.data);
      setError(r.error);
    });
    return () => {
      alive = false;
    };
  }, [slug]);

  if (error) {
    return (
      <>
        <SEOHead title="Solutions" description="KJT TECHNOLOGIES solutions." canonicalPath={`/solutions/${slug}`} noIndex />
        <section className="container-page section-y">
          <ErrorNotice message={error} />
        </section>
      </>
    );
  }

  if (item === undefined) {
    return (
      <section className="container-page section-y" aria-busy="true" aria-label="Loading">
        <div className="h-8 w-1/3 animate-pulse rounded bg-slate-100" />
        <div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-slate-100" />
      </section>
    );
  }

  if (item === null) {
    return (
      <>
        <SEOHead title="Solution not found" description="This page is not available." canonicalPath={`/solutions/${slug}`} noIndex />
        <section className="container-page section-y text-center">
          <h1 className="text-3xl font-bold text-navy-900">Solution not found</h1>
          <p className="mx-auto mt-3 max-w-md text-ink-muted">This page may have been moved or is no longer published.</p>
          <Link to="/solutions" className="btn-primary mt-8 inline-flex">
            View all solutions
          </Link>
        </section>
      </>
    );
  }

  const s = item;
  const url = `${seoConfig.siteUrl}/solutions/${s.slug}`;
  return (
    <>
      <SEOHead
        title={s.seoTitle || `${s.name}${s.tagline ? ` — ${s.tagline}` : ''}`}
        description={s.seoDescription || s.summary || `${s.name} by KJT TECHNOLOGIES.`}
        canonicalPath={`/solutions/${s.slug}`}
        image={s.imageUrl || undefined}
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Solutions', item: '/solutions' },
          { name: s.name, item: `/solutions/${s.slug}` },
        ]}
        customSchema={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: s.name,
          description: s.summary || undefined,
          applicationCategory: 'BusinessApplication',
          url,
          publisher: { '@type': 'Organization', name: 'KJT TECHNOLOGIES', url: seoConfig.siteUrl },
        }}
      />
      <PageHeader
        title={s.name}
        eyebrow={s.category || 'KJT product'}
        breadcrumbs={[{ label: 'Solutions', to: '/solutions' }, { label: s.name }]}
        intro={s.tagline || s.summary || undefined}
        aside={
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link to={demoLink(s)} className="btn-primary">
              {s.ctaLabel || 'Request a demonstration'}
            </Link>
            {s.websiteUrl && (
              <a href={s.websiteUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary inline-flex items-center gap-2">
                Visit website <ExternalLink className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          </div>
        }
      />

      <section className="section-y">
        <div className="container-page grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {s.imageUrl && (
              <SmartImage src={s.imageUrl} alt={`${s.name}`} width={1200} height={750} wrapperClassName="mb-10 aspect-[16/10] overflow-hidden rounded-xl border border-line" />
            )}
            {s.tagline && s.summary && <p className="mb-6 text-lg font-medium text-navy-900">{s.summary}</p>}
            {s.description ? (
              <RichText text={s.description} />
            ) : (
              !s.tagline && !s.summary && <p className="text-ink-muted">Contact us for full details of {s.name}.</p>
            )}
          </div>
          <aside className="lg:col-span-5">
            {s.audience && (
              <div className="rounded-xl border border-line bg-surface-muted p-6">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-ink-subtle">Who it is for</h2>
                <p className="mt-2 text-ink">{s.audience}</p>
              </div>
            )}
            <div className={`rounded-xl bg-navy-900 p-6 text-white ${s.audience ? 'mt-6' : ''}`}>
              <h2 className="text-lg font-bold">See {s.name} in action</h2>
              <p className="mt-2 text-sm text-slate-300">Tell us about your organisation and we will arrange a demonstration at a time that suits you.</p>
              <Link to={demoLink(s)} className="mt-5 inline-flex items-center gap-2 font-semibold text-accent-300 hover:text-white">
                {s.ctaLabel || 'Request a demonstration'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {s.features.length > 0 && (
        <section className="section-y border-t border-line bg-surface-muted" aria-labelledby="features">
          <div className="container-page">
            <h2 id="features" className="text-2xl font-bold text-navy-900 sm:text-3xl">
              Key features
            </h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {s.features.map((f) => (
                <div key={f.title} className="reveal rounded-xl border border-line bg-white p-6">
                  <Check className="h-6 w-6 text-brand-600" aria-hidden="true" />
                  <h3 className="mt-4 font-bold text-navy-900">{f.title}</h3>
                  {f.text && <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{f.text}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <CTASection title={`Interested in ${s.name}?`} text="Get in touch and we will answer your questions and arrange a demonstration." />
    </>
  );
};
