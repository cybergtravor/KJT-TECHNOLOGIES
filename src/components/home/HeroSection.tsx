/**
 * HOMEPAGE HERO — KJT TECHNOLOGIES
 * Static, readable hero (no auto-rotating slider): headline, supporting
 * copy, two calls to action and one supporting photograph.
 * Text, assurances and photo are editable in the CMS (Admin → Website
 * content → Homepage hero); defaults live in src/lib/siteContent.tsx.
 */
import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '../common/Button';
import { SmartImage } from '../common/SmartImage';
import { useSiteContent } from '../../lib/siteContent';

export const HeroSection: React.FC = () => {
  const hero = useSiteContent().content.home_hero;
  return (
  <section className="relative bg-navy-900 text-white overflow-hidden">
    {/* Single, subtle brand gradient — the only one on the page */}
    <div
      aria-hidden="true"
      className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(42,118,232,0.28),transparent_55%)]"
    />
    <div className="relative container-page grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:py-24">
      <div className="lg:col-span-6 xl:col-span-6">
        <p className="eyebrow text-accent-300">{hero.eyebrow}</p>
        <h1 className="mt-4 text-[2.125rem] leading-[1.15] font-semibold tracking-tight sm:text-5xl sm:leading-[1.1]">
          {hero.headline}
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">{hero.description}</p>

        <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
          <Button to="/request-quote" size="lg" icon={<ArrowRight className="w-4 h-4" />}>
            {hero.primaryCtaLabel}
          </Button>
          <Button to="/services" variant="outline-white" size="lg">
            {hero.secondaryCtaLabel}
          </Button>
        </div>

        <ul className="mt-10 grid gap-3 text-[0.9375rem] text-slate-200">
          {hero.assurances.map((a) => (
            <li key={a} className="flex items-start gap-3">
              <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-400" aria-hidden="true" />
              {a}
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-6 xl:col-span-6">
        <SmartImage
          src={hero.imageUrl}
          alt={hero.imageAlt}
          width={1400}
          height={1050}
          priority
          wrapperClassName="aspect-[16/10] sm:aspect-[4/3] rounded-lg bg-navy-800 ring-1 ring-white/10"
        />
      </div>
    </div>
  </section>
);
};
