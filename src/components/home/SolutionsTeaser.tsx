/**
 * HOMEPAGE — SOLUTIONS TEASER
 * Shows up to three published KJT products (CMS → Website → Solutions).
 * The section is optional on the homepage: it is not rendered while
 * loading, when nothing is published, or if loading fails (the failure is
 * logged, and the Solutions page itself shows a visible error).
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import { fetchPublishedSolutions, type Solution } from '../../lib/productsPublic';

export const SolutionsTeaser: React.FC = () => {
  const [items, setItems] = useState<Solution[]>([]);

  useEffect(() => {
    let alive = true;
    fetchPublishedSolutions().then((r) => {
      if (!alive) return;
      if (r.error) console.warn('[home] solutions teaser hidden:', r.error);
      setItems((r.data || []).slice(0, 3));
    });
    return () => {
      alive = false;
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="section-y relative overflow-hidden bg-navy-900 text-white" aria-labelledby="our-solutions">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_100%_50%,rgba(7,86,168,0.45),transparent_65%)]" />
      <div className="container-page relative">
        <div className="reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow text-accent-300">Our solutions</p>
            <h2 id="our-solutions" className="mt-3 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
              Products built by KJT TECHNOLOGIES
            </h2>
          </div>
          <Link to="/solutions" className="inline-flex items-center gap-1.5 font-semibold text-accent-300 hover:text-white">
            All solutions <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className={`mt-10 grid gap-6 ${items.length > 1 ? 'md:grid-cols-2' : ''} ${items.length > 2 ? 'lg:grid-cols-3' : ''}`}>
          {items.map((s) => (
            <Link
              key={s.id}
              to={`/solutions/${s.slug}`}
              className="reveal spotlight tilt-card group flex flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-7 hover:border-accent-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10">
                {s.logoUrl ? <img src={s.logoUrl} alt="" className="max-h-8 max-w-8 object-contain" loading="lazy" /> : <Layers className="h-6 w-6 text-accent-300" aria-hidden="true" />}
              </span>
              <h3 className="mt-5 text-2xl font-bold">{s.name}</h3>
              {s.tagline && <p className="mt-1 text-sm text-slate-400">{s.tagline}</p>}
              {s.summary && <p className="mt-4 flex-1 leading-relaxed text-slate-300">{s.summary}</p>}
              <span className="mt-6 inline-flex items-center gap-1.5 font-semibold text-accent-300 group-hover:text-white">
                Learn more <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};
