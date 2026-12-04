/**
 * PROJECT DETAIL — /projects/:slug (public)
 * Loads one published project from the CMS. Drafts, archived and deleted
 * projects return "not found" (enforced by Row Level Security).
 * Social media crawlers receive server-rendered preview tags from
 * api/social-preview.ts (see vercel.json), because they do not run JavaScript.
 */
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SEOHead } from '../components/common/SEOHead';
import { ProjectDetailView } from '../components/projects/ProjectDetailView';
import { fetchPublishedProjectBySlug, type Project } from '../lib/projectsPublic';
import { seoConfig } from '../config/seo';

export const ProjectDetailPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [project, setProject] = useState<Project | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    setProject(undefined);
    fetchPublishedProjectBySlug(slug).then((p) => alive && setProject(p));
    return () => {
      alive = false;
    };
  }, [slug]);

  if (project === undefined) {
    return (
      <div className="container-page section-y" role="status" aria-live="polite">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
        <div className="mt-4 h-10 w-2/3 animate-pulse rounded bg-slate-100" />
        <div className="mt-10 aspect-[16/9] animate-pulse rounded-lg bg-slate-100" />
        <span className="sr-only">Loading project…</span>
      </div>
    );
  }

  if (!project) {
    return (
      <>
        <SEOHead title="Project not found" description="This project is not available." canonicalPath={`/projects/${slug}`} noIndex />
        <section className="container-page section-y text-center">
          <h1 className="text-3xl font-semibold text-navy-900">Project not found</h1>
          <p className="mx-auto mt-3 max-w-md text-ink-muted">This project may have been moved or is no longer published.</p>
          <Link to="/projects" className="mt-8 inline-block rounded-md bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-700">
            View all projects
          </Link>
        </section>
      </>
    );
  }

  const url = `${seoConfig.siteUrl}/projects/${project.slug}`;
  return (
    <>
      <SEOHead
        title={project.seoTitle || `${project.title} | KJT TECHNOLOGIES`}
        description={project.seoDescription || project.shortDescription}
        canonicalPath={`/projects/${project.slug}`}
        image={project.coverImageUrl || undefined}
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Projects', item: '/projects' },
          { name: project.title, item: `/projects/${project.slug}` },
        ]}
        customSchema={{
          '@type': 'CreativeWork',
          '@id': `${url}#project`,
          name: project.title,
          headline: project.title,
          description: project.seoDescription || project.shortDescription,
          url,
          image: project.coverImageUrl || undefined,
          genre: project.category?.name,
          dateCreated: project.completionDate || undefined,
          datePublished: project.publishedAt || undefined,
          dateModified: project.updatedAt,
          keywords: [...project.services, ...project.technologies].join(', ') || undefined,
          creator: { '@id': `${seoConfig.siteUrl}/#organization` },
        }}
      />
      <ProjectDetailView project={project} />
    </>
  );
};
