/**
 * Homepage showcase for SKULORA, the school management platform developed by
 * KJT TECHNOLOGIES. Links to the product page (/products/skulora) and its demo form.
 * The dashboard is a labelled illustration (see components/skulora/ProductPreviews.tsx).
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { skulora } from '../../data/skulora';
import { ByKjt, SkuloraLogo } from '../skulora/SkuloraBrand';
import { DashboardPreview } from '../skulora/ProductPreviews';

const capabilities = [
  'Admissions and learner records',
  'Academic management and report cards',
  'NCDC competency-based assessment',
  'School fees, invoices and receipts',
  'Parent portal with family statements',
  'Management dashboards and reports',
];

export const SkuloraShowcase: React.FC = () => (
  <section aria-labelledby="skulora-showcase-h" className="relative overflow-hidden bg-skulora-navy text-white">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(800px_420px_at_100%_0%,rgba(22,184,166,0.2),transparent_60%)]" />
    <div className="container-page section-y relative grid items-center gap-12 lg:grid-cols-12">
      <div className="reveal lg:col-span-5">
        <p className="text-sm font-semibold uppercase tracking-[0.12em] text-skulora-teal">Our flagship product</p>
        <SkuloraLogo tile className="mt-5 h-8 w-auto sm:h-9" />
        <h2 id="skulora-showcase-h" className="mt-6 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
          Introducing SKULORA – A Smarter Way to Manage Schools.
        </h2>
        <p className="mt-5 text-[1.0625rem] leading-relaxed text-slate-300">
          Meet SKULORA, an integrated school management platform developed by KJT TECHNOLOGIES to help educational
          institutions simplify administration, strengthen academic management, improve financial visibility and connect
          their entire school community.
        </p>
        <p className="mt-4 leading-relaxed text-slate-400">
          From admissions and academic records to school finance, parent engagement, competency-based assessment and
          intelligent reporting, SKULORA brings essential school operations together in one connected platform.
        </p>
        <ul className="mt-6 grid gap-2.5 text-[0.9375rem] text-slate-200 sm:grid-cols-2">
          {capabilities.map((c) => (
            <li key={c} className="flex gap-2.5">
              <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-skulora-teal" aria-hidden="true" />
              {c}
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to={skulora.path} className="magnetic inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-skulora-teal px-6 font-semibold text-skulora-ink transition-colors hover:bg-[#2fcab8] focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Explore SKULORA <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to={`${skulora.path}#demo`} className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/30 px-6 font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Request a Demo
          </Link>
        </div>
        <ByKjt dark className="mt-8" />
      </div>
      <div className="reveal min-w-0 lg:col-span-7">
        <DashboardPreview />
      </div>
    </div>
  </section>
);
