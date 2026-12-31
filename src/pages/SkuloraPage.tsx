/**
 * /products/skulora — SKULORA product landing page.
 *
 * SKULORA is a school management and education technology SaaS platform developed, owned
 * and marketed by KJT TECHNOLOGIES. Content lives in src/data/skulora.ts; interface
 * previews in components/skulora/ProductPreviews.tsx are labelled illustrations (the
 * application itself is not in this repository).
 *
 * Section order follows the product brief: hero → positioning → problems → modules →
 * curriculum → NCDC assessment → portals & previews → finance → parents → offline →
 * EduConnect → security → why SKULORA → onboarding → pricing → about → FAQ → enquiry.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Lock, Plus, Smartphone, Sparkles } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';
import { seoConfig } from '../config/seo';
import {
  audiences, curricula, differentiators, eduConnect, faqs, finance, heroHighlights, modules, ncdc, offline,
  onboarding, parentPortal, problems, securityPoints, skulora, skuloraStatusLabel,
} from '../data/skulora';
import { ByKjt, IconBadge, SkuloraIcon, SkuloraLogo } from '../components/skulora/SkuloraBrand';
import { DashboardPreview, PreviewShowcase } from '../components/skulora/ProductPreviews';
import { SkuloraEnquiryForm } from '../components/skulora/SkuloraEnquiryForm';

const SectionHead: React.FC<{ eyebrow: string; title: string; intro?: string; dark?: boolean; center?: boolean; id?: string }> = ({
  eyebrow, title, intro, dark, center, id,
}) => (
  <div className={`max-w-3xl ${center ? 'mx-auto text-center' : ''}`}>
    <p className={`text-sm font-semibold uppercase tracking-[0.12em] ${dark ? 'text-skulora-teal' : 'text-skulora-teal-700'}`}>{eyebrow}</p>
    <h2 id={id} className={`mt-3 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl ${dark ? 'text-white' : 'text-navy-900'}`}>{title}</h2>
    {intro && <p className={`mt-4 text-[1.0625rem] leading-relaxed ${dark ? 'text-slate-300' : 'text-ink-muted'}`}>{intro}</p>}
  </div>
);

const Tick: React.FC<{ children: React.ReactNode; dark?: boolean }> = ({ children, dark }) => (
  <li className="flex gap-2.5">
    <Check className={`mt-0.5 h-4 w-4 flex-shrink-0 ${dark ? 'text-skulora-teal' : 'text-skulora-teal-700'}`} aria-hidden="true" />
    <span>{children}</span>
  </li>
);

const StatusBadge: React.FC<{ label: string | null; dark?: boolean }> = ({ label, dark }) =>
  label ? (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${dark ? 'bg-amber-300/15 text-amber-200' : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'}`}>
      {label}
    </span>
  ) : null;

const primaryBtn = 'magnetic inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-skulora-teal px-6 text-base font-semibold text-skulora-ink transition-colors hover:bg-[#2fcab8] focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-skulora-navy';
const ghostBtn = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/30 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white';
const navyBtn = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-skulora-navy px-6 text-base font-semibold text-white transition-colors hover:bg-skulora-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-skulora-teal focus-visible:ring-offset-2';
const outlineBtn = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-6 text-base font-semibold text-navy-900 transition-colors hover:border-skulora-teal focus:outline-none focus-visible:ring-2 focus-visible:ring-skulora-teal';

const PAGE_NAV = [
  ['Features', '#features'], ['Curriculum', '#curriculum'], ['Assessment', '#assessment'], ['Finance', '#finance'],
  ['Parents', '#parents'], ['Security', '#security'], ['Pricing', '#pricing'], ['FAQ', '#faq'],
];

export const SkuloraPage: React.FC = () => {
  const url = `${seoConfig.siteUrl}${skulora.path}`;
  const schema = [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'SKULORA',
      alternateName: 'SKULORA School Management System',
      applicationCategory: 'EducationalApplication',
      applicationSubCategory: 'School management system',
      operatingSystem: 'Web browser; installable Progressive Web App',
      description: skulora.positioning,
      url,
      image: `${seoConfig.siteUrl}${skulora.ogImage}`,
      author: { '@type': 'Organization', name: 'KJT TECHNOLOGIES', url: seoConfig.siteUrl },
      publisher: { '@type': 'Organization', name: 'KJT TECHNOLOGIES', url: seoConfig.siteUrl },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];

  return (
    <>
      <SEOHead
        title="SKULORA School Management System | Developed by KJT TECHNOLOGIES"
        description="Discover SKULORA, the integrated school management platform developed by KJT TECHNOLOGIES. Manage admissions, academics, school finance, assessment and parent engagement in one connected system."
        canonicalPath={skulora.path}
        ogImage={skulora.ogImage}
        keywords={[
          'SKULORA', 'school management system Uganda', 'school management software Uganda', 'school ERP Uganda',
          'student management system', 'school fees management software', 'NCDC assessment management software',
          'competency-based assessment software Uganda', 'school parent portal', 'school management SaaS',
          'education technology Uganda', 'KJT TECHNOLOGIES SKULORA',
        ]}
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Solutions', item: '/solutions' },
          { name: 'SKULORA', item: skulora.path },
        ]}
        customSchema={schema}
      />

      {/* A · HERO */}
      <section aria-labelledby="skulora-title" className="relative overflow-hidden bg-skulora-navy text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(900px_480px_at_85%_10%,rgba(22,184,166,0.22),transparent_60%),radial-gradient(700px_420px_at_0%_100%,rgba(7,86,168,0.35),transparent_60%)]" />
        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-6">
            <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-300">
              <Link to="/" className="inline-block py-1 hover:text-white">Home</Link> <span aria-hidden="true">/</span>{' '}
              <Link to="/solutions" className="inline-block py-1 hover:text-white">Solutions</Link> <span aria-hidden="true">/</span>{' '}
              <span className="text-white">SKULORA</span>
            </nav>
            <SkuloraLogo tile eager className="h-9 w-auto sm:h-10" />
            <p className="mt-6 text-lg font-semibold text-skulora-teal">{skulora.slogan}</p>
            <h1 id="skulora-title" className="hero-rise mt-3 text-4xl font-extrabold leading-[1.08] tracking-[-0.02em] sm:text-5xl">
              {skulora.headline}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-300">{skulora.heroDescription}</p>
            <ul className="mt-6 grid gap-x-6 gap-y-2.5 text-[0.9375rem] text-slate-200 sm:grid-cols-2">
              {heroHighlights.map((h) => <Tick key={h} dark>{h}</Tick>)}
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href="#demo" className={primaryBtn}>Request a Demo <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
              <a href="#features" className={ghostBtn}>Explore Features</a>
            </div>
            <ByKjt dark className="mt-8" />
          </div>
          <div className="min-w-0 lg:col-span-6">
            <DashboardPreview />
          </div>
        </div>
        <nav aria-label="On this page" className="relative border-t border-white/10 bg-skulora-ink/60">
          <ul className="container-page flex gap-1 overflow-x-auto py-2 text-sm">
            {PAGE_NAV.map(([l, h]) => (
              <li key={h}><a href={h} className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-3 text-slate-300 hover:bg-white/10 hover:text-white">{l}</a></li>
            ))}
            <li><a href="#demo" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-3 font-semibold text-skulora-teal hover:bg-white/10">Request a demo</a></li>
          </ul>
        </nav>
      </section>

      {/* POSITIONING */}
      <section className="border-b border-line bg-white">
        <div className="container-page grid items-center gap-6 py-10 md:grid-cols-12">
          <p className="text-xl font-semibold leading-snug text-navy-900 md:col-span-8 sm:text-2xl">“{skulora.positioning}”</p>
          <div className="flex flex-col gap-1 text-sm text-ink-muted md:col-span-4 md:items-end md:text-right">
            <ByKjt />
            <span>{skulora.category}</span>
          </div>
        </div>
      </section>

      {/* PROBLEMS */}
      <section aria-labelledby="problems-h" className="section-y bg-surface-muted">
        <div className="container-page">
          <SectionHead id="problems-h" eyebrow="The challenge" title="The problems SKULORA is built to solve"
            intro="Schools run on many connected processes. When those processes live in separate systems, files and notebooks, everyone works harder for less information." />
          <div className="reveal mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {problems.map((p) => (
              <article key={p.title} className="rounded-2xl border border-line bg-white p-6">
                <IconBadge name={p.icon} />
                <h3 className="mt-5 text-lg font-bold text-navy-900">{p.title}</h3>
                <p className="mt-2 text-ink-muted">{p.problem}</p>
                <p className="mt-4 border-t border-line pt-4 text-[0.9375rem] font-medium text-navy-900">
                  <span className="text-skulora-teal-700">SKULORA:</span> {p.answer}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* MODULES */}
      <section id="features" aria-labelledby="features-h" className="section-y scroll-mt-28 bg-white">
        <div className="container-page">
          <SectionHead id="features-h" eyebrow="Platform modules" title="One platform for the whole school"
            intro="SKULORA is organised into connected modules. Open a module to see what it covers. We confirm the modules relevant to your school during the demonstration." />
          <div className="reveal mt-12 grid gap-5 md:grid-cols-2">
            {modules.map((m) => (
              <details key={m.id} className="group rounded-2xl border border-line bg-white p-6 transition-shadow open:shadow-md hover:border-skulora-teal/60">
                <summary className="flex cursor-pointer list-none items-start gap-4 [&::-webkit-details-marker]:hidden">
                  <IconBadge name={m.icon} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold text-navy-900">{m.title}</span>
                      <StatusBadge label={skuloraStatusLabel[m.status]} />
                    </span>
                    <span className="mt-1.5 block text-ink-muted">{m.summary}</span>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-skulora-teal-700">
                      <span className="group-open:hidden">See capabilities</span>
                      <span className="hidden group-open:inline">Hide capabilities</span>
                      <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                    </span>
                  </span>
                </summary>
                <ul className="mt-5 grid gap-2 border-t border-line pt-5 text-[0.9375rem] text-ink sm:grid-cols-2 sm:pl-15">
                  {m.capabilities.map((c) => <Tick key={c}>{c}</Tick>)}
                </ul>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CURRICULUM */}
      <section id="curriculum" aria-labelledby="curriculum-h" className="section-y scroll-mt-28 bg-skulora-navy text-white">
        <div className="container-page">
          <SectionHead id="curriculum-h" dark eyebrow="Curriculum support" title="National and international curricula, kept apart"
            intro="Curriculum-specific configurations let a school run different academic pathways without mixing incompatible assessment structures. The exact configuration for each level is confirmed with your school before onboarding." />
          <div className="reveal mt-12 grid gap-5 lg:grid-cols-3">
            {[curricula.uganda, curricula.cambridge].map((c) => (
              <article key={c.title} className="spotlight rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <h3 className="text-xl font-bold">{c.title}</h3>
                <ul className="mt-4 space-y-2.5 text-[0.9375rem] text-slate-200">{c.points.map((p) => <Tick key={p} dark>{p}</Tick>)}</ul>
              </article>
            ))}
            <article className="rounded-2xl border border-dashed border-white/20 p-6">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-bold">{curricula.other.title}</h3>
                <StatusBadge dark label="On the roadmap" />
              </div>
              <p className="mt-3 text-[0.9375rem] text-slate-300">{curricula.other.intro}</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {curricula.other.systems.map((s) => <li key={s} className="rounded-full bg-white/10 px-3 py-1 text-sm text-slate-200">{s}</li>)}
              </ul>
            </article>
          </div>
        </div>
      </section>

      {/* NCDC ASSESSMENT */}
      <section id="assessment" aria-labelledby="assessment-h" className="section-y scroll-mt-28 bg-white">
        <div className="container-page grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHead id="assessment-h" eyebrow="Competency-based assessment" title="NCDC competency-based assessment, organised"
              intro="SKULORA is designed to help teachers and Directors of Studies manage competency-based assessment workflows — Activities of Integration, projects, rubrics, evidence and moderation — in one structured place." />
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {ncdc.benefits.map((b) => (
                <div key={b.title} className="rounded-xl bg-skulora-teal-50 p-4">
                  <p className="font-bold text-navy-900">{b.title}</p>
                  <p className="mt-1 text-sm text-ink-muted">{b.text}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 rounded-lg border border-line bg-surface-muted p-4 text-sm text-ink-muted">
              SKULORA is not endorsed by NCDC or UNEB. Grading rules and any UNEB export formats are configured only
              where the requirements have been verified for your level.
            </p>
          </div>
          <div className="lg:col-span-7">
            <div className="reveal rounded-2xl border border-line p-6 sm:p-8">
              <h3 className="text-lg font-bold text-navy-900">Assessment capabilities</h3>
              <ul className="mt-5 grid gap-2.5 text-[0.9375rem] text-ink sm:grid-cols-2">{ncdc.features.map((f) => <Tick key={f}>{f}</Tick>)}</ul>
            </div>
          </div>
        </div>
      </section>

      {/* PORTALS & PREVIEWS */}
      <section aria-labelledby="portals-h" className="section-y bg-surface-muted">
        <div className="container-page">
          <SectionHead id="portals-h" eyebrow="Role-based portals" title="Who benefits from SKULORA"
            intro="Each person in the school community works in an environment suited to their role, with access limited to the information they are permitted to see." />
          <div className="reveal mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {audiences.map((a) => (
              <article key={a.title} className="tilt-card rounded-2xl border border-line bg-white p-5">
                <IconBadge name={a.icon} />
                <h3 className="mt-4 font-bold text-navy-900">{a.title}</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-ink-muted">{a.points.map((p) => <Tick key={p}>{p}</Tick>)}</ul>
              </article>
            ))}
          </div>
          <div className="mt-20">
            <SectionHead eyebrow="Inside SKULORA" title="See how SKULORA is organised"
              intro="Illustrative previews of key SKULORA areas, drawn with fictional sample data. Ask for a live demonstration to see the current product." />
            <div className="mt-10"><PreviewShowcase /></div>
          </div>
        </div>
      </section>

      {/* FINANCE */}
      <section id="finance" aria-labelledby="finance-h" className="section-y scroll-mt-28 bg-white">
        <div className="container-page grid items-start gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHead id="finance-h" eyebrow="School finance" title="Fees, payments and statements in one place"
              intro="Keep fee structures, invoices, payments, receipts and balances together, with reports that show where collection stands." />
            <div className="mt-8 rounded-2xl border-l-4 border-skulora-teal bg-skulora-teal-50 p-6">
              <h3 className="text-lg font-bold text-navy-900">Individual learner fee arrangements</h3>
              <p className="mt-2 text-ink-muted">
                Learners in the same class can have different agreed arrangements — a scholarship, a sibling discount or
                a negotiated instalment plan — without changing the standard class fee structure.
              </p>
            </div>
            <p className="mt-6 text-sm text-ink-subtle">
              Online payment gateways and automated mobile-money processing are not advertised here. Ask us which payment
              options are available for your school.
            </p>
          </div>
          <div className="lg:col-span-7">
            <ul className="reveal grid gap-3 sm:grid-cols-2">
              {finance.features.map((f) => (
                <li key={f} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.9375rem] text-ink">
                  <SkuloraIcon name="finance" className="h-4 w-4 flex-shrink-0 text-skulora-teal-700" /> {f}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* PARENTS */}
      <section id="parents" aria-labelledby="parents-h" className="section-y scroll-mt-28 bg-skulora-teal-50">
        <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHead id="parents-h" eyebrow="Parent portal" title="Parents who know what is happening"
              intro="Parents can follow their children’s academic and financial progress without visiting the school for every routine enquiry. A parent with several children sees a consolidated family overview, while each child keeps an individual account." />
          </div>
          <ul className="reveal grid gap-3 rounded-2xl bg-white p-6 text-[0.9375rem] text-ink shadow-sm sm:grid-cols-2 sm:p-8">
            {parentPortal.map((p) => <Tick key={p}>{p}</Tick>)}
          </ul>
        </div>
      </section>

      {/* OFFLINE & EDUCONNECT */}
      <section aria-labelledby="offline-h" className="section-y bg-white">
        <div className="container-page grid gap-8 lg:grid-cols-2">
          <article className="rounded-2xl border border-line p-6 sm:p-8">
            <IconBadge name="offline" />
            <h2 id="offline-h" className="mt-5 text-2xl font-extrabold tracking-[-0.02em] text-navy-900">Offline-aware and mobile-friendly</h2>
            <p className="mt-3 text-ink-muted">
              Many schools work with unreliable connectivity. SKULORA is built as an installable Progressive Web App,
              with offline support for selected workflows.
            </p>
            <ul className="mt-6 space-y-4">
              {offline.map((o) => (
                <li key={o.title} className="flex gap-3">
                  <Smartphone className="mt-0.5 h-5 w-5 flex-shrink-0 text-skulora-teal-700" aria-hidden="true" />
                  <span><strong className="text-navy-900">{o.title}.</strong> <span className="text-ink-muted">{o.text}</span></span>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm text-ink-subtle">Offline availability varies by module; not every feature works offline. We confirm the offline workflows for your school during the demonstration.</p>
          </article>
          <article className="rounded-2xl bg-skulora-navy p-6 text-white sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <IconBadge dark name="resources" />
              <StatusBadge dark label="In development" />
            </div>
            <h2 className="mt-5 text-2xl font-extrabold tracking-[-0.02em]">EduConnect — resources and education partners</h2>
            <p className="mt-3 text-slate-300">
              EduConnect extends SKULORA beyond school administration by creating opportunities for schools and educators to
              access useful educational resources and collaborate with trusted education partners.
            </p>
            <p className="mt-5 text-sm font-semibold uppercase tracking-wide text-skulora-teal">Planned and developing capabilities</p>
            <ul className="mt-3 grid gap-2 text-[0.9375rem] text-slate-200 sm:grid-cols-2">{eduConnect.map((e) => <Tick key={e} dark>{e}</Tick>)}</ul>
            <p className="mt-6 text-sm text-slate-400">EduConnect is not yet an operational marketplace. Contact us if you would like to contribute resources as a partner.</p>
          </article>
        </div>
      </section>

      {/* SECURITY */}
      <section id="security" aria-labelledby="security-h" className="section-y scroll-mt-28 bg-surface-muted">
        <div className="container-page grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHead id="security-h" eyebrow="Security and data protection" title="Learner information handled with care"
              intro="Schools hold sensitive information about children and families. SKULORA’s architecture is built around controlled, role-based access and separation of each school’s data. Data protection and operational security are maintained and improved continuously — no system can promise to be impossible to breach, so we focus on sound practice." />
          </div>
          <div className="lg:col-span-7">
            <ul className="reveal grid gap-3 sm:grid-cols-2">
              {securityPoints.map((s) => (
                <li key={s} className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3.5 text-[0.9375rem] text-ink">
                  <Lock className="h-4 w-4 flex-shrink-0 text-skulora-teal-700" aria-hidden="true" /> {s}
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-2xl border border-line bg-white p-5 text-sm leading-relaxed text-ink-muted">
              <p>
                Each school remains responsible for the lawful collection and accuracy of the information it records in
                SKULORA. KJT TECHNOLOGIES is responsible for the service obligations set out in the school’s agreement. We
                handle personal data with Uganda’s Data Protection and Privacy Act, 2019 in mind.
              </p>
              <p className="mt-3">
                Read the KJT TECHNOLOGIES <Link to="/privacy-policy" className="font-semibold text-skulora-teal-700 underline underline-offset-2">Privacy Policy</Link> and{' '}
                <Link to="/terms" className="font-semibold text-skulora-teal-700 underline underline-offset-2">Terms</Link>. SKULORA-specific terms of service and
                data processing documents will be published here once reviewed; until then, ask us for them as part of your enquiry.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* WHY SKULORA */}
      <section aria-labelledby="why-h" className="section-y bg-white">
        <div className="container-page">
          <SectionHead id="why-h" center eyebrow="Why SKULORA" title="Why schools choose SKULORA" />
          <div className="reveal mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {differentiators.map((d) => (
              <article key={d.title} className="rounded-2xl border border-line p-6 transition-colors hover:border-skulora-teal/60">
                <IconBadge name={d.icon} />
                <h3 className="mt-4 text-lg font-bold text-navy-900">{d.title}</h3>
                <p className="mt-2 text-ink-muted">{d.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ONBOARDING */}
      <section aria-labelledby="onboarding-h" className="section-y bg-skulora-navy text-white">
        <div className="container-page">
          <SectionHead id="onboarding-h" dark eyebrow="Getting started" title="From enquiry to a school running on SKULORA"
            intro="Timelines depend on your school’s size, structure and existing records, and are agreed with you after the demonstration." />
          <ol className="reveal mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {onboarding.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-skulora-teal text-lg font-extrabold text-skulora-ink">{i + 1}</span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-slate-300">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* PRICING */}
      <section id="pricing" aria-labelledby="pricing-h" className="section-y scroll-mt-28 bg-white">
        <div className="container-page">
          <div className="reveal mx-auto max-w-4xl rounded-3xl border border-line bg-gradient-to-br from-skulora-teal-50 to-white p-8 text-center sm:p-12">
            <Sparkles className="mx-auto h-8 w-8 text-skulora-teal-700" aria-hidden="true" />
            <h2 id="pricing-h" className="mt-4 text-3xl font-extrabold tracking-[-0.02em] text-navy-900 sm:text-4xl">Flexible plans designed around your school’s needs</h2>
            <p className="mx-auto mt-4 max-w-2xl text-[1.0625rem] text-ink-muted">
              Contact KJT TECHNOLOGIES to discuss the right SKULORA package for your institution, based on school size,
              required modules and operational requirements.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/request-quote" className={navyBtn}>Request a quotation</Link>
              <a href="#demo" className={outlineBtn}>Request a demo</a>
              <Link to={`/contact?subject=${encodeURIComponent('SKULORA — Sales enquiry')}`} className={outlineBtn}>Contact the sales team</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT KJT & SKULORA */}
      <section aria-labelledby="about-h" className="section-y bg-surface-muted">
        <div className="container-page grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="flex flex-col items-start gap-5 rounded-2xl bg-white p-8 shadow-sm">
              <img src="/images/branding/kjt-logo-horizontal.svg" alt="KJT TECHNOLOGIES" width={255} height={30} className="h-7 w-auto" loading="lazy" />
              <Plus className="h-5 w-5 text-ink-subtle" aria-hidden="true" />
              <SkuloraLogo className="h-9 w-auto" />
            </div>
          </div>
          <div className="lg:col-span-8">
            <SectionHead id="about-h" eyebrow="The company behind SKULORA" title="Innovation in Education, Powered by KJT TECHNOLOGIES" />
            <div className="mt-5 space-y-4 text-[1.0625rem] leading-relaxed text-ink-muted">
              <p>At KJT TECHNOLOGIES, we believe technology should make everyday operations simpler, smarter and more efficient. SKULORA represents our commitment to developing practical digital solutions for the education sector.</p>
              <p>Designed to bring together school administration, academic management, finance, communication and educational resources, SKULORA reflects our vision of a more connected and digitally empowered education environment. As the developer and owner of SKULORA, KJT TECHNOLOGIES continues to drive the platform’s development, innovation and improvement.</p>
            </div>
            <Link to="/about" className={`${outlineBtn} mt-8`}>Explore KJT TECHNOLOGIES <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-h" className="section-y scroll-mt-28 bg-white">
        <div className="container-page grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHead id="faq-h" eyebrow="FAQ" title="Frequently asked questions" />
          </div>
          <div className="divide-y divide-line border-y border-line lg:col-span-8">
            {faqs.map((f) => (
              <details key={f.q} className="group py-1">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-left text-lg font-semibold text-navy-900 [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <ChevronDown className="h-5 w-5 flex-shrink-0 text-skulora-teal-700 transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="pb-5 pr-8 text-ink-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ENQUIRY */}
      <section id="demo" aria-labelledby="demo-h" className="section-y scroll-mt-28 bg-skulora-navy">
        <div className="container-page grid gap-10 lg:grid-cols-12">
          <div className="text-white lg:col-span-4">
            <SectionHead id="demo-h" dark eyebrow="Request a demo" title="See SKULORA for your school"
              intro="Tell us about your school. The KJT TECHNOLOGIES team will contact you to arrange a demonstration focused on the areas that matter to you." />
            <ul className="mt-8 space-y-3 text-slate-200">
              <Tick dark>A demonstration tailored to your school</Tick>
              <Tick dark>Advice on modules and curriculum configuration</Tick>
              <Tick dark>A quotation based on your requirements</Tick>
            </ul>
            <p className="mt-8 text-lg font-semibold text-skulora-teal">{skulora.slogan}</p>
            <ByKjt dark className="mt-3" />
          </div>
          <div className="min-w-0 lg:col-span-8">
            <SkuloraEnquiryForm />
          </div>
        </div>
      </section>
    </>
  );
};

export default SkuloraPage;
