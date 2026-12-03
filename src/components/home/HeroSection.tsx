/**
 * HOMEPAGE HERO — KJT TECHNOLOGIES
 * Static, readable hero (no auto-rotating slider): headline, supporting
 * copy, two calls to action and one supporting photograph.
 * EDIT: headline text below; description comes from companyConfig.
 */
import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Button } from '../common/Button';
import { SmartImage } from '../common/SmartImage';
import { companyConfig } from '../../config/company';

// CUSTOMIZE HERE: replace with a photo of the KJT team or a real installation when available.
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1400&q=75';

const assurances = [
  'Software, security and infrastructure from one team',
  'Clear written quotations before work begins',
  'Support and maintenance after handover',
];

export const HeroSection: React.FC = () => (
  <section className="relative bg-navy-900 text-white overflow-hidden">
    {/* Single, subtle brand gradient — the only one on the page */}
    <div
      aria-hidden="true"
      className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(42,118,232,0.28),transparent_55%)]"
    />
    <div className="relative container-page grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:py-24">
      <div className="lg:col-span-6 xl:col-span-6">
        <p className="eyebrow text-accent-300">IT company · Kampala, Uganda</p>
        <h1 className="mt-4 text-[2.125rem] leading-[1.15] font-semibold tracking-tight sm:text-5xl sm:leading-[1.1]">
          Reliable technology for organisations that can't afford downtime.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">{companyConfig.shortDescription}</p>

        <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
          <Button to="/request-quote" size="lg" icon={<ArrowRight className="w-4 h-4" />}>
            Request a quote
          </Button>
          <Button to="/services" variant="outline-white" size="lg">
            Explore our services
          </Button>
        </div>

        <ul className="mt-10 grid gap-3 text-[0.9375rem] text-slate-200">
          {assurances.map((a) => (
            <li key={a} className="flex items-start gap-3">
              <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-accent-400" aria-hidden="true" />
              {a}
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-6 xl:col-span-6">
        <SmartImage
          src={HERO_IMAGE}
          alt="KJT TECHNOLOGIES consultants planning a technology project with a client"
          width={1400}
          height={1050}
          priority
          wrapperClassName="aspect-[16/10] sm:aspect-[4/3] rounded-lg bg-navy-800 ring-1 ring-white/10"
        />
      </div>
    </div>
  </section>
);
