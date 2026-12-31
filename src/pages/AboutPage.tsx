/**
 * =====================================================================
 * ABOUT — KJT TECHNOLOGIES
 * =====================================================================
 * Company name, motto and description come from src/config/company.ts.
 * Keep all statements factual: do not add client names, awards or
 * statistics unless they can be verified.
 * =====================================================================
 */

import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Camera,
  Code2,
  Cpu,
  Eye,
  Globe,
  GraduationCap,
  HandHeart,
  Hospital,
  Lock,
  Network,
  ShieldCheck,
  ShoppingCart,
  Target,
  Truck,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { SectionHeading } from '../components/common/SectionHeading';
import { SmartImage } from '../components/common/SmartImage';
import { Button } from '../components/common/Button';
import { CTASection } from '../components/home/CTASection';
import { SEOHead } from '../components/common/SEOHead';
import { useSiteContent } from '../lib/siteContent';

const values = [
  {
    icon: ShieldCheck,
    title: 'Integrity',
    text: 'Honest assessments and recommendations for what you actually need — no unnecessary complexity.',
  },
  {
    icon: Lock,
    title: 'Security by default',
    text: 'Access control, encryption and backups are designed in from the start of every project.',
  },
  {
    icon: Cpu,
    title: 'Quality workmanship',
    text: 'Clean code, tidy cabling and tested configurations that keep working long after handover.',
  },
  {
    icon: Globe,
    title: 'Dependable support',
    text: 'Responsive help when something goes wrong, so your staff can keep working.',
  },
];

const industries = [
  { icon: GraduationCap, title: 'Schools and colleges', text: 'School management systems, computer labs, campus Wi-Fi and CCTV.' },
  { icon: Briefcase, title: 'Small and medium businesses', text: 'Business systems, websites, backups and managed IT support.' },
  { icon: Hospital, title: 'Clinics and health facilities', text: 'Secure record storage, reliable workstations and data backup.' },
  { icon: ShoppingCart, title: 'Retail and supermarkets', text: 'Point-of-sale and inventory systems, CCTV and access control.' },
  { icon: HandHeart, title: 'NGOs and organisations', text: 'Cloud email and collaboration, data protection and staff training.' },
  { icon: Truck, title: 'Logistics and warehousing', text: 'Site-wide networks, field apps, biometric access and surveillance.' },
];

const expertise = [
  {
    icon: Code2,
    title: 'Software and web',
    text: 'Websites, web applications, mobile apps and business systems.',
    tags: ['React', 'TypeScript', 'Node.js', 'Python', 'PostgreSQL'],
  },
  {
    icon: Network,
    title: 'Networks and infrastructure',
    text: 'Structured cabling, Wi-Fi, switching, servers and cloud services.',
    tags: ['Cat6 cabling', 'Fibre', 'Wi-Fi 6', 'VLANs', 'Microsoft 365'],
  },
  {
    icon: Camera,
    title: 'Security and surveillance',
    text: 'CCTV, access control, firewalls and data protection.',
    tags: ['IP cameras', 'NVR', 'Biometrics', 'Firewalls', 'Backups'],
  },
];

const reasons = [
  {
    title: 'Clear proposals',
    text: 'You receive a written quotation with scope, deliverables and timelines before work begins.',
  },
  {
    title: 'Direct access to the people doing the work',
    text: 'You speak with the developers and engineers responsible for your project.',
  },
  {
    title: 'One team for software and infrastructure',
    text: 'Fewer hand-offs between suppliers and one point of accountability.',
  },
  {
    title: 'Training and support after handover',
    text: 'We train your staff and remain available for maintenance and improvements.',
  },
];

export const AboutPage: React.FC = () => {
  const { content, company: companyConfig } = useSiteContent();
  const about = content.about;
  return (
  <>
    <SEOHead
      title="About Us — Software, Security and IT Services"
      description="KJT TECHNOLOGIES is a Ugandan technology company founded in 2025, providing software, cybersecurity, networking, CCTV and IT support to organisations."
      canonicalPath="/about"
      breadcrumbs={[
        { name: 'Home', item: '/' },
        { name: 'About', item: '/about' },
      ]}
    />

    <PageHeader
      title={`About ${companyConfig.name}`}
      breadcrumbs={[{ label: 'About' }]}
      intro={companyConfig.shortDescription}
    >
      <p className="mt-4 font-medium text-navy-900">“{companyConfig.motto}”</p>
    </PageHeader>

    {/* Story */}
    <section className="section-y">
      <div className="container-page grid gap-12 lg:grid-cols-2 lg:items-center">
        <div>
          <SectionHeading badge="Who we are" title={about.storyHeading} />
          <div className="mt-6 space-y-4 text-[1.0625rem] leading-relaxed text-ink-muted">
            {about.storyParagraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button to="/contact" variant="primary">
              Talk to our team
            </Button>
            <Button to="/services" variant="outline">
              Our services
            </Button>
          </div>
        </div>
        <SmartImage
          src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=75"
          alt="Colleagues planning a technology project together"
          width={1200}
          height={800}
          wrapperClassName="aspect-[3/2] rounded-lg"
        />
      </div>
    </section>

    {/* Mission & vision */}
    <section className="section-y bg-surface-muted border-y border-line">
      <div className="container-page grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-line bg-white p-8">
          <Target className="h-6 w-6 text-brand-600" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-semibold text-navy-900">Our mission</h2>
          <p className="mt-3 leading-relaxed text-ink-muted">{about.mission}</p>
        </div>
        <div className="rounded-lg border border-line bg-white p-8">
          <Eye className="h-6 w-6 text-brand-600" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-semibold text-navy-900">Our vision</h2>
          <p className="mt-3 leading-relaxed text-ink-muted">{about.vision}</p>
        </div>
      </div>
    </section>

    {/* Founder */}
    <section aria-labelledby="about-founder-h" className="section-y">
      <div className="container-page">
        <div className="flex flex-col gap-6 rounded-2xl bg-navy-900 p-8 text-white sm:p-10 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-accent-300">Our founder</p>
            <h2 id="about-founder-h" className="mt-2 text-2xl font-bold sm:text-3xl">Katumba Jonah Travor</h2>
            <p className="mt-3 leading-relaxed text-slate-300">
              KJT TECHNOLOGIES was founded in 2025 by Katumba Jonah Travor — a technology enthusiast, ICT and Business educator and
              self-taught software developer.
            </p>
          </div>
          <Link to="/founder" className="inline-flex min-h-12 flex-shrink-0 items-center justify-center rounded-lg bg-accent-400 px-6 font-semibold text-navy-950 hover:bg-accent-300">
            Meet the founder
          </Link>
        </div>
      </div>
    </section>

    {/* Values */}
    <section className="section-y">
      <div className="container-page">
        <SectionHeading badge="Our values" title="How we work" />
        <dl className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {values.map(({ icon: Icon, title, text }) => (
            <div key={title}>
              <Icon className="h-6 w-6 text-brand-600" aria-hidden="true" />
              <dt className="mt-4 font-semibold text-navy-900">{title}</dt>
              <dd className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>

    {/* Industries */}
    <section className="section-y bg-surface-muted border-y border-line">
      <div className="container-page">
        <SectionHeading
          badge="Sectors"
          title="Who we work with"
          subtitle="Solutions adapted to the needs and constraints of different sectors."
        />
        <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {industries.map(({ icon: Icon, title, text }) => (
            <div key={title} className="bg-white p-6">
              <Icon className="h-6 w-6 text-brand-600" aria-hidden="true" />
              <h3 className="mt-4 font-semibold text-navy-900">{title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* Expertise */}
    <section className="section-y">
      <div className="container-page">
        <SectionHeading badge="Expertise" title="Our technical capabilities" />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {expertise.map(({ icon: Icon, title, text, tags }) => (
            <div key={title} className="rounded-lg border border-line p-6">
              <Icon className="h-6 w-6 text-brand-600" aria-hidden="true" />
              <h3 className="mt-4 font-semibold text-navy-900">{title}</h3>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{text}</p>
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <li key={t} className="rounded bg-surface-muted px-2 py-0.5 text-xs text-ink-muted">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* Why KJT */}
    <section className="section-y bg-surface-muted border-y border-line">
      <div className="container-page grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionHeading badge="Why KJT" title="Why organisations choose us" />
          <Link
            to="/projects"
            className="mt-6 inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
          >
            See our project types <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <dl className="grid gap-8 sm:grid-cols-2 lg:col-span-8">
          {reasons.map((r) => (
            <div key={r.title} className="border-t-2 border-brand-600 pt-4">
              <dt className="font-semibold text-navy-900">{r.title}</dt>
              <dd className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{r.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>

    <CTASection />
  </>
);
};
