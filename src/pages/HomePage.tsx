/**
 * =====================================================================
 * HOMEPAGE — KJT TECHNOLOGIES
 * =====================================================================
 * 1. Hero                 — what we do, primary calls to action
 * 2. What we do           — five service areas (links to every service)
 * 3. SKULORA showcase     — flagship product, links to /products/skulora
 * 4. Who we help          — audiences and the problems we solve
 * 4. Why KJT              — how we work (no unverifiable claims)
 * 5. Process              — four delivery steps
 * 6. Latest insights      — newest published articles
 * 7. Closing CTA
 * =====================================================================
 */

import React, { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Code2,
  GraduationCap,
  HandHeart,
  LifeBuoy,
  Network,
  ShieldCheck,
  LayoutDashboard,
} from 'lucide-react';
import { HeroSection } from '../components/home/HeroSection';
import { CTASection } from '../components/home/CTASection';
import { SectionHeading } from '../components/common/SectionHeading';
import { SmartImage } from '../components/common/SmartImage';
import { SEOHead } from '../components/common/SEOHead';
import { serviceCategories } from '../data/serviceCategories';
import { blogData } from '../data/blogData';

const SkuloraShowcase = lazy(() =>
  import('../components/home/SkuloraShowcase').then((m) => ({ default: m.SkuloraShowcase }))
);

const categoryIcons = [Code2, ShieldCheck, Network, LayoutDashboard, LifeBuoy];

const audiences = [
  {
    icon: Building2,
    title: 'Businesses',
    problem: 'Records kept on paper or spreadsheets, slow or unreliable networks, and no clear plan for security or backups.',
    solution: 'Business systems, professional websites, structured networks, backups and dependable IT support.',
    link: { to: '/services/business-management-systems', label: 'Business systems' },
  },
  {
    icon: GraduationCap,
    title: 'Schools',
    problem: 'Fees, results, attendance and parent communication spread across books and different tools.',
    solution: 'School management systems, campus networks and Wi-Fi, CCTV and staff ICT training.',
    link: { to: '/services/school-management-systems', label: 'School systems' },
  },
  {
    icon: HandHeart,
    title: 'Organisations & NGOs',
    problem: 'Sensitive data, staff working from different locations and limited in-house IT capacity.',
    solution: 'Secure cloud and email, data protection, cybersecurity awareness and managed support.',
    link: { to: '/services/cybersecurity-services', label: 'Security services' },
  },
];

const reasons = [
  {
    title: 'One accountable team',
    text: 'Software, networks, security and CCTV are handled by the same team, so nothing falls between suppliers.',
  },
  {
    title: 'Security considered from the start',
    text: 'Access control, backups and safe configuration are part of every project, not an afterthought.',
  },
  {
    title: 'Clear scope and pricing',
    text: 'You receive a written quotation with deliverables and timelines before any work begins.',
  },
  {
    title: 'Local, responsive support',
    text: 'We are based in Kampala and remain available after handover for maintenance, changes and training.',
  },
];

const steps = [
  { title: 'Understand', text: 'We listen to your goals, review your current setup and agree what success looks like.' },
  { title: 'Plan & quote', text: 'You receive a clear proposal: scope, timeline, costs and the technology we recommend.' },
  { title: 'Build & install', text: 'We develop, configure or install the solution and test it thoroughly with you.' },
  { title: 'Train & support', text: 'We hand over with documentation and training, then stay on hand for support.' },
];

export const HomePage: React.FC = () => {
  const latestPosts = [...blogData]
    .filter((p) => p.status === 'published')
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1))
    .slice(0, 3);

  return (
    <>
      <SEOHead
        title="KJT TECHNOLOGIES | Software, Cybersecurity and IT Solutions in Uganda"
        description="KJT TECHNOLOGIES builds websites and business software, secures IT systems, and installs networks and CCTV for businesses, schools and organisations in Uganda."
        canonicalPath="/"
      />

      <HeroSection />

      {/* 2. What we do */}
      <section className="section-y" aria-labelledby="what-we-do">
        <div className="container-page">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              badge="What we do"
              title="Technology services under one roof"
              subtitle="From the software your team uses every day to the network, security and devices it runs on."
            />
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700 flex-shrink-0"
            >
              View all services <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="reveal mt-12 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {serviceCategories.map((cat, i) => {
              const Icon = categoryIcons[i % categoryIcons.length];
              return (
                <div key={cat.name} className="bg-white p-6 sm:p-8">
                  <Icon className="h-7 w-7 text-brand-600" strokeWidth={1.75} aria-hidden="true" />
                  <h3 className="mt-5 text-lg font-semibold text-navy-900">{cat.name}</h3>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{cat.summary}</p>
                  <ul className="mt-5 space-y-2">
                    {cat.items.slice(0, 4).map((svc) => (
                      <li key={svc.slug}>
                        <Link
                          to={`/services/${svc.slug}`}
                          className="group inline-flex items-center gap-1.5 text-[0.9375rem] text-navy-900 hover:text-brand-600"
                        >
                          {svc.title}
                          <ArrowRight
                            className="h-3.5 w-3.5 opacity-0 -translate-x-1 transition group-hover:opacity-100 group-hover:translate-x-0"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            {/* Final tile: help choosing */}
            <div className="bg-surface-muted p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-semibold text-navy-900">Not sure where to start?</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
                  Describe the problem in your own words and we will recommend the right mix of services.
                </p>
              </div>
              <Link
                to="/book-consultation"
                className="mt-6 inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
              >
                Book a consultation <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Who we help */}
      {/* Below the fold: loaded on demand to keep the first download small. */}
      <Suspense fallback={<div className="min-h-[640px] bg-skulora-navy" aria-hidden="true" />}>
        <SkuloraShowcase />
      </Suspense>

      <section className="section-y bg-surface-muted border-y border-line" aria-labelledby="who-we-help">
        <div className="container-page">
          <SectionHeading
            badge="Who we help"
            title="Built for the way your organisation works"
            subtitle="We work with businesses, schools and organisations of different sizes across Uganda."
          />
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {audiences.map(({ icon: Icon, title, problem, solution, link }) => (
              <article key={title} className="reveal tilt-card flex flex-col rounded-lg border border-line bg-white p-6 hover:shadow-lg sm:p-8">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-brand-50 text-brand-600">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-lg font-semibold text-navy-900">{title}</h3>
                </div>
                <dl className="mt-6 space-y-4 text-[0.9375rem] leading-relaxed">
                  <div>
                    <dt className="font-medium text-navy-900">The challenge</dt>
                    <dd className="mt-1 text-ink-muted">{problem}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-navy-900">How we help</dt>
                    <dd className="mt-1 text-ink-muted">{solution}</dd>
                  </div>
                </dl>
                <Link
                  to={link.to}
                  className="mt-auto pt-6 inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
                >
                  {link.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Why KJT */}
      <section className="section-y" aria-labelledby="why-kjt">
        <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-center lg:gap-16">
          <SmartImage
            src="https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=75"
            alt="Organised server rack with structured network cabling"
            width={1200}
            height={900}
            wrapperClassName="aspect-[4/3] rounded-lg order-last lg:order-first"
          />
          <div>
            <SectionHeading
              badge="Why KJT TECHNOLOGIES"
              title="A dependable technology partner, not just a supplier"
            />
            <dl className="reveal mt-10 grid gap-8 sm:grid-cols-2">
              {reasons.map((r) => (
                <div key={r.title} className="border-t-2 border-brand-600 pt-4">
                  <dt className="font-semibold text-navy-900">{r.title}</dt>
                  <dd className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{r.text}</dd>
                </div>
              ))}
            </dl>
            <Link
              to="/about"
              className="mt-10 inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
            >
              More about us <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Process */}
      <section className="section-y bg-surface-muted border-y border-line" aria-labelledby="process">
        <div className="container-page">
          <SectionHeading badge="How we work" title="A simple, predictable process" align="left" />
          <ol className="reveal mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="text-sm font-semibold text-brand-600">Step {i + 1}</span>
                <h3 className="mt-2 text-lg font-semibold text-navy-900">{s.title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 6. Latest insights */}
      {latestPosts.length > 0 && (
        <section className="section-y" aria-labelledby="insights">
          <div className="container-page">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <SectionHeading
                badge="Insights"
                title="Practical advice from our team"
                subtitle="Guides on security, software and IT infrastructure for decision makers."
              />
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700 flex-shrink-0"
              >
                All articles <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="reveal mt-12 grid gap-8 md:grid-cols-3">
              {latestPosts.map((post) => (
                <article key={post.id} className="group">
                  <Link to={`/blog/${post.slug}`} className="block">
                    <SmartImage
                      src={post.coverImage}
                      alt={post.imageAlt || post.title}
                      width={1200}
                      height={750}
                      wrapperClassName="aspect-[16/10] rounded-lg"
                      className="transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <p className="mt-5 text-sm text-ink-subtle">
                      {post.category} ·{' '}
                      {new Date(post.publishedAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                    <h3 className="mt-2 text-lg font-semibold leading-snug text-navy-900 group-hover:text-brand-600">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted line-clamp-3">{post.excerpt}</p>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <CTASection />
    </>
  );
};
