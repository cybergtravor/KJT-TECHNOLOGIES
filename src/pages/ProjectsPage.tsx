/**
 * =====================================================================
 * PROJECTS — KJT TECHNOLOGIES
 * =====================================================================
 * Only REAL projects are shown: entries in src/data/projectsData.ts with
 * `isSampleProject: true` are hidden from the public site, so visitors
 * never see invented clients or results.
 *
 * To publish a case study, add or edit an entry in projectsData.ts with
 * genuine details (and the client's permission) and set
 * `isSampleProject: false`.
 * =====================================================================
 */

import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import { projectsData } from '../data/projectsData';
import { PageHeader } from '../components/common/PageHeader';
import { SmartImage } from '../components/common/SmartImage';
import { CTASection } from '../components/home/CTASection';
import { SEOHead } from '../components/common/SEOHead';
import type { ProjectCategory } from '../types';

/** The kinds of work KJT delivers, with the service page for each. */
const projectTypes: { category: ProjectCategory; text: string; slug: string }[] = [
  {
    category: 'Websites',
    text: 'Company and organisation websites that are fast, secure, mobile-friendly and easy for staff to update.',
    slug: 'website-design-and-development',
  },
  {
    category: 'Mobile applications',
    text: 'Android and iOS apps for customers, field staff and internal processes.',
    slug: 'mobile-app-development',
  },
  {
    category: 'Desktop applications',
    text: 'Desktop software for offices, tills and workstations, including offline-capable systems.',
    slug: 'desktop-software-development',
  },
  {
    category: 'School systems',
    text: 'Admissions, fees, results, report cards, attendance and parent communication in one system.',
    slug: 'school-management-systems',
  },
  {
    category: 'Business systems',
    text: 'Sales, inventory, invoicing, HR and reporting systems built around how your business works.',
    slug: 'business-management-systems',
  },
  {
    category: 'Cybersecurity',
    text: 'Security assessments, firewall configuration, staff awareness training and incident response.',
    slug: 'cybersecurity-services',
  },
  {
    category: 'Networking',
    text: 'Structured cabling, Wi-Fi coverage, switching and secure office or campus networks.',
    slug: 'computer-networking',
  },
  {
    category: 'CCTV installations',
    text: 'IP camera systems with recording, remote viewing and planned coverage of key areas.',
    slug: 'cctv-and-security-camera-installation',
  },
];

const realProjects = projectsData.filter((p) => !p.isSampleProject);

export const ProjectsPage: React.FC = () => {
  const [category, setCategory] = useState<string>('All');
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(realProjects.map((p) => p.category)))],
    []
  );
  const shown = category === 'All' ? realProjects : realProjects.filter((p) => p.category === category);

  return (
    <>
      <SEOHead
        title="Projects and Solutions"
        description="The types of projects KJT TECHNOLOGIES delivers: websites, mobile and desktop apps, school and business systems, cybersecurity, networking and CCTV."
        canonicalPath="/projects"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Projects', item: '/projects' },
        ]}
      />

      <PageHeader
        title="Projects"
        breadcrumbs={[{ label: 'Projects' }]}
        intro="The kinds of solutions we design, build and install for businesses, schools and organisations."
      />

      {realProjects.length > 0 && (
        <section className="section-y" aria-labelledby="case-studies">
          <div className="container-page">
            <h2 id="case-studies" className="text-2xl font-semibold text-navy-900">
              Case studies
            </h2>
            {categories.length > 2 && (
              <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter projects">
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    aria-pressed={category === c}
                    className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                      category === c
                        ? 'border-navy-900 bg-navy-900 text-white'
                        : 'border-slate-300 bg-white text-ink-muted hover:text-ink'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-8 grid gap-8 lg:grid-cols-2">
              {shown.map((p) => (
                <article key={p.id} className="flex flex-col overflow-hidden rounded-lg border border-line bg-white">
                  <SmartImage src={p.image} alt={p.title} width={1200} height={750} wrapperClassName="aspect-[16/10]" />
                  <div className="flex flex-1 flex-col p-6 sm:p-8">
                    <p className="text-sm text-ink-subtle">
                      {p.category}
                      {p.clientName ? ` · ${p.clientName}` : ''}
                      {p.year ? ` · ${p.year}` : ''}
                    </p>
                    <h3 className="mt-2 text-xl font-semibold text-navy-900">{p.title}</h3>
                    <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-muted">{p.shortDescription}</p>
                    <dl className="mt-5 space-y-3 text-[0.9375rem]">
                      <div>
                        <dt className="font-medium text-navy-900">Challenge</dt>
                        <dd className="mt-1 text-ink-muted">{p.challenge}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-navy-900">Solution</dt>
                        <dd className="mt-1 text-ink-muted">{p.solution}</dd>
                      </div>
                    </dl>
                    {p.results.length > 0 && (
                      <ul className="mt-5 space-y-1.5">
                        {p.results.map((r) => (
                          <li key={r} className="flex gap-2 text-[0.9375rem] text-ink">
                            <Check className="mt-1 h-4 w-4 flex-shrink-0 text-brand-600" aria-hidden="true" />
                            {r}
                          </li>
                        ))}
                      </ul>
                    )}
                    {p.projectLink && (
                      <a
                        href={p.projectLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600"
                      >
                        Visit project <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section
        className={`section-y ${realProjects.length > 0 ? 'bg-surface-muted border-t border-line' : ''}`}
        aria-labelledby="project-types"
      >
        <div className="container-page">
          <div className="max-w-2xl">
            <h2 id="project-types" className="text-2xl font-semibold text-navy-900">
              What we deliver
            </h2>
            <p className="mt-3 text-ink-muted">
              Detailed case studies are published with our clients' permission. In the meantime, here are the types of
              projects we take on — we are happy to discuss relevant past work during a consultation.
            </p>
          </div>
          <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {projectTypes.map((t) => (
              <div key={t.category} className="flex flex-col bg-white p-6">
                <h3 className="font-semibold text-navy-900">{t.category}</h3>
                <p className="mt-2 flex-1 text-[0.9375rem] leading-relaxed text-ink-muted">{t.text}</p>
                <Link
                  to={`/services/${t.slug}`}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
                  aria-label={`Learn more about ${t.category.toLowerCase()}`}
                >
                  Learn more <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <CTASection title="Have a project in mind?" text="Tell us what you need and we will prepare a clear proposal." />
    </>
  );
};
