/**
 * =====================================================================
 * PROJECTS — KJT TECHNOLOGIES (public)
 * =====================================================================
 * The case studies come from the CMS (Admin → Projects). Only projects
 * that are published, not archived and not in the recycle bin are shown —
 * enforced by the database, not just this page. Nothing is hardcoded here:
 * publishing, editing, unpublishing or deleting a project in the CMS
 * changes this page on the next visit.
 * =====================================================================
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Star } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { SmartImage } from '../components/common/SmartImage';
import { CTASection } from '../components/home/CTASection';
import { SEOHead } from '../components/common/SEOHead';
import { fetchPublishedProjects, formatCompletion, type Project } from '../lib/projectsPublic';

/** The kinds of work KJT delivers, with the service page for each. */
const projectTypes: { category: string; text: string; slug: string }[] = [
  { category: 'Websites', text: 'Company and organisation websites that are fast, secure, mobile-friendly and easy for staff to update.', slug: 'website-design-and-development' },
  { category: 'Mobile applications', text: 'Android and iOS apps for customers, field staff and internal processes.', slug: 'mobile-app-development' },
  { category: 'Desktop applications', text: 'Desktop software for offices, tills and workstations, including offline-capable systems.', slug: 'desktop-software-development' },
  { category: 'School systems', text: 'Admissions, fees, results, report cards, attendance and parent communication in one system.', slug: 'school-management-systems' },
  { category: 'Business systems', text: 'Sales, inventory, invoicing, HR and reporting systems built around how your business works.', slug: 'business-management-systems' },
  { category: 'Cybersecurity', text: 'Security assessments, firewall configuration, staff awareness training and incident response.', slug: 'cybersecurity-services' },
  { category: 'Networking', text: 'Structured cabling, Wi-Fi coverage, switching and secure office or campus networks.', slug: 'computer-networking' },
  { category: 'CCTV installations', text: 'IP camera systems with recording, remote viewing and planned coverage of key areas.', slug: 'cctv-and-security-camera-installation' },
];

const ProjectCard: React.FC<{ p: Project }> = ({ p }) => (
  <article className="group flex flex-col overflow-hidden rounded-lg border border-line bg-white transition-shadow hover:shadow-md">
    <Link to={`/projects/${p.slug}`} tabIndex={-1} aria-hidden="true" className="block">
      <SmartImage
        src={p.coverImageUrl}
        alt=""
        width={1200}
        height={750}
        wrapperClassName="aspect-[16/10]"
        className="transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </Link>
    <div className="flex flex-1 flex-col p-6">
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-subtle">
        <span className="font-medium text-brand-700">{p.category?.name || 'Project'}</span>
        {p.completionDate && p.projectStatus === 'completed' && <span>· {formatCompletion(p.completionDate)}</span>}
        {p.projectStatus === 'in_progress' && <span>· In progress</span>}
        {p.isFeatured && (
          <span className="inline-flex items-center gap-1 text-amber-700">
            · <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> Featured
          </span>
        )}
      </p>
      <h3 className="mt-2 text-xl font-semibold leading-snug text-navy-900">
        <Link to={`/projects/${p.slug}`} className="hover:text-brand-700">
          {p.title}
        </Link>
      </h3>
      <p className="mt-3 flex-1 text-[0.9375rem] leading-relaxed text-ink-muted">{p.shortDescription}</p>
      <Link
        to={`/projects/${p.slug}`}
        className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700"
        aria-label={`View project: ${p.title}`}
      >
        View project <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  </article>
);

export const ProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [category, setCategory] = useState('All');

  useEffect(() => {
    let alive = true;
    fetchPublishedProjects().then((p) => alive && setProjects(p));
    return () => {
      alive = false;
    };
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set((projects || []).map((p) => p.category?.name).filter(Boolean) as string[]))],
    [projects]
  );
  const shown = !projects ? [] : category === 'All' ? projects : projects.filter((p) => p.category?.name === category);
  const hasProjects = Boolean(projects && projects.length > 0);

  return (
    <>
      <SEOHead
        title="Projects and Case Studies"
        description="Completed projects by KJT TECHNOLOGIES: websites, business and school systems, cybersecurity, networking and CCTV installations in Uganda."
        canonicalPath="/projects"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Projects', item: '/projects' },
        ]}
      />

      <PageHeader
        title="Projects"
        breadcrumbs={[{ label: 'Projects' }]}
        intro="Selected work we have designed, built and installed for businesses, schools and organisations."
      />

      {projects === null ? (
        <section className="section-y" aria-busy="true" aria-label="Loading projects">
          <div className="container-page grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="overflow-hidden rounded-lg border border-line">
                <div className="aspect-[16/10] animate-pulse bg-slate-100" />
                <div className="space-y-3 p-6">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        hasProjects && (
          <section className="section-y" aria-labelledby="case-studies">
            <div className="container-page">
              <h2 id="case-studies" className="sr-only">
                Case studies
              </h2>
              {categories.length > 2 && (
                <div className="mb-8 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter projects by category">
                  {categories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      aria-pressed={category === c}
                      className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium ${
                        category === c ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-300 bg-white text-ink-muted hover:text-ink'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                {shown.map((p) => (
                  <ProjectCard key={p.id} p={p} />
                ))}
              </div>
            </div>
          </section>
        )
      )}

      <section className={`section-y ${hasProjects ? 'bg-surface-muted border-t border-line' : ''}`} aria-labelledby="project-types">
        <div className="container-page">
          <div className="max-w-2xl">
            <h2 id="project-types" className="text-2xl font-semibold text-navy-900">
              What we deliver
            </h2>
            <p className="mt-3 text-ink-muted">
              {hasProjects
                ? 'Beyond the case studies above, these are the types of projects we take on.'
                : "Detailed case studies are published with our clients' permission. In the meantime, here are the types of projects we take on — we are happy to discuss relevant past work during a consultation."}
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
