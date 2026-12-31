/**
 * =====================================================================
 * HOMEPAGE HERO — KJT TECHNOLOGIES
 * =====================================================================
 * Deep-navy hero over an animated network (NetworkCanvas: parallax and
 * pointer spotlight, still frame for reduced motion), headline, supporting
 * copy, two calls to action, key points and a scroll indicator.
 *
 * Text, key points, button labels and the optional photo are edited in the
 * CMS (Admin → Website content → Homepage hero); defaults live in
 * src/lib/siteContent.tsx. Buttons link to /solutions and /contact.
 * Without a photo, the right-hand side is left to the network artwork.
 * =====================================================================
 */
import React from 'react';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { Button } from '../common/Button';
import { SmartImage } from '../common/SmartImage';
import { NetworkCanvas } from '../effects/NetworkCanvas';
import { useSiteContent } from '../../lib/siteContent';

export const HeroSection: React.FC = () => {
  const hero = useSiteContent().content.home_hero;
  const hasPhoto = Boolean(hero.imageUrl);

  return (
    <>
      <section className="hero-kjt relative isolate overflow-hidden bg-navy-900 text-white" aria-labelledby="hero-title">
        {/* Depth: corporate-blue glow top right, fading to deep navy */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_70%_at_85%_0%,rgba(7,86,168,0.55),transparent_60%),radial-gradient(ellipse_60%_60%_at_0%_100%,rgba(0,185,241,0.10),transparent_60%)]"
        />
        <NetworkCanvas className="-z-10 opacity-90" />
        {/* Keeps the text side calm and legible over the animation */}
        <div aria-hidden="true" className="absolute inset-y-0 left-0 -z-10 w-full bg-gradient-to-r from-navy-900 via-navy-900/75 to-transparent lg:w-3/5" />

        <div className="container-page relative grid items-center lg:min-h-[calc(100svh-7.25rem)] gap-12 py-16 sm:py-20 lg:grid-cols-12 lg:py-24">
          <div className={hasPhoto ? 'lg:col-span-6' : 'lg:col-span-8 xl:col-span-7'}>
            {hero.eyebrow && (
              <p className="hero-rise eyebrow inline-flex items-center gap-2 text-accent-300">
                <span className="h-px w-8 bg-accent-400" aria-hidden="true" />
                {hero.eyebrow}
              </p>
            )}
            <h1
              id="hero-title"
              className="hero-rise mt-5 text-[2.4rem] font-extrabold leading-[1.08] tracking-[-0.02em] sm:text-6xl lg:text-[4.1rem]"
              style={{ animationDelay: '80ms' }}
            >
              {hero.headline}
            </h1>
            <p className="hero-rise mt-6 max-w-2xl text-lg leading-relaxed text-slate-300 sm:text-xl" style={{ animationDelay: '160ms' }}>
              {hero.description}
            </p>

            <div className="hero-rise mt-9 flex flex-col gap-3 min-[460px]:flex-row" style={{ animationDelay: '240ms' }}>
              <Button to="/solutions" size="lg" className="magnetic" icon={<ArrowRight className="h-4 w-4" />}>
                {hero.primaryCtaLabel}
              </Button>
              <Button to="/contact" variant="outline-white" size="lg" className="magnetic">
                {hero.secondaryCtaLabel}
              </Button>
            </div>

            {hero.assurances.length > 0 && (
              <ul className="hero-rise mt-10 grid gap-3 text-[0.9375rem] text-slate-200 sm:grid-cols-2 lg:max-w-2xl" style={{ animationDelay: '320ms' }}>
                {hero.assurances.map((a) => (
                  <li key={a} className="flex items-start gap-3">
                    <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-400" aria-hidden="true" />
                    {a}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {hasPhoto && (
            <div className="hero-rise lg:col-span-6" style={{ animationDelay: '200ms' }}>
              <SmartImage
                src={hero.imageUrl}
                alt={hero.imageAlt}
                width={1400}
                height={1050}
                priority
                wrapperClassName="aspect-[16/10] sm:aspect-[4/3] rounded-2xl bg-navy-800 ring-1 ring-white/15 shadow-2xl shadow-black/40"
              />
            </div>
          )}
        </div>

        <a
          href="#after-hero"
          className="scroll-cue absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300 hover:text-white sm:flex"
        >
          Scroll
          <ChevronDown className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">to the next section</span>
        </a>
      </section>
      <div id="after-hero" className="scroll-mt-24" />
    </>
  );
};
