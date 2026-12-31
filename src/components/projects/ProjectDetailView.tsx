/**
 * Public project case-study layout. Used by /projects/:slug and by the CMS
 * preview, so administrators see exactly what visitors will see.
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, ChevronLeft, ChevronRight, ExternalLink, MapPin, Building2, X } from 'lucide-react';
import { PageHeader } from '../common/PageHeader';
import { SmartImage } from '../common/SmartImage';
import { CTASection } from '../home/CTASection';
import { type Project, formatCompletion, outcomeLines, paragraphs } from '../../lib/projectsPublic';

const workLabel = { completed: 'Completed', in_progress: 'In progress', archived: 'Archived' } as const;

export const ProjectDetailView: React.FC<{ project: Project; preview?: boolean }> = ({ project: p, preview }) => {
  const [lightbox, setLightbox] = useState<number | null>(null);
  const outcomes = outcomeLines(p.outcomes);
  const facts: Array<{ icon: React.ReactNode; label: string; value: string }> = [];
  if (p.showClient && p.clientName) facts.push({ icon: <Building2 className="h-4 w-4" />, label: 'Client', value: p.clientName });
  if (p.category) facts.push({ icon: <Check className="h-4 w-4" />, label: 'Category', value: p.category.name });
  if (p.location) facts.push({ icon: <MapPin className="h-4 w-4" />, label: 'Location', value: p.location });
  if (p.completionDate || p.projectStatus === 'in_progress')
    facts.push({
      icon: <Calendar className="h-4 w-4" />,
      label: p.projectStatus === 'in_progress' ? 'Status' : 'Completed',
      value: p.projectStatus === 'in_progress' ? workLabel.in_progress : formatCompletion(p.completionDate),
    });

  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight') setLightbox((i) => (i === null ? i : (i + 1) % p.gallery.length));
      if (e.key === 'ArrowLeft') setLightbox((i) => (i === null ? i : (i - 1 + p.gallery.length) % p.gallery.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, p.gallery.length]);

  return (
    <>
      <PageHeader
        title={p.title || 'Untitled project'}
        eyebrow={p.category?.name || 'Project'}
        breadcrumbs={[{ label: 'Projects', to: preview ? undefined : '/projects' }, { label: p.title || 'Project' }]}
        intro={p.shortDescription}
      />

      <article className="section-y">
        <div className="container-page">
          {p.coverImageUrl && (
            <figure>
              <SmartImage
                src={p.coverImageUrl}
                alt={p.coverImageAlt || p.title}
                width={1600}
                height={900}
                priority
                wrapperClassName="aspect-[16/9] rounded-lg"
              />
            </figure>
          )}

          <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-8">
              {p.fullDescription && (
                <section aria-labelledby="overview">
                  <h2 id="overview" className="text-2xl font-semibold text-navy-900">
                    Project overview
                  </h2>
                  <div className="prose-kjt mt-4">
                    {paragraphs(p.fullDescription).map((t, i) => (
                      <p key={i} className="whitespace-pre-line">{t}</p>
                    ))}
                  </div>
                </section>
              )}

              {(p.challenges || p.solution) && (
                <div className="mt-10 grid gap-6 md:grid-cols-2">
                  {p.challenges && (
                    <section className="rounded-lg border border-line bg-surface-muted p-6" aria-labelledby="challenge">
                      <h2 id="challenge" className="text-lg font-semibold text-navy-900">The challenge</h2>
                      <div className="mt-3 space-y-3 text-[0.9375rem] leading-relaxed text-ink-muted">
                        {paragraphs(p.challenges).map((t, i) => (
                          <p key={i} className="whitespace-pre-line">{t}</p>
                        ))}
                      </div>
                    </section>
                  )}
                  {p.solution && (
                    <section className="rounded-lg border border-line bg-surface-muted p-6" aria-labelledby="solution">
                      <h2 id="solution" className="text-lg font-semibold text-navy-900">Our solution</h2>
                      <div className="mt-3 space-y-3 text-[0.9375rem] leading-relaxed text-ink-muted">
                        {paragraphs(p.solution).map((t, i) => (
                          <p key={i} className="whitespace-pre-line">{t}</p>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {outcomes.length > 0 && (
                <section className="mt-10" aria-labelledby="results">
                  <h2 id="results" className="text-2xl font-semibold text-navy-900">Results</h2>
                  <ul className="mt-4 space-y-3">
                    {outcomes.map((o) => (
                      <li key={o} className="flex gap-3 text-ink">
                        <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="leading-relaxed">{o}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {p.gallery.length > 0 && (
                <section className="mt-12" aria-labelledby="gallery">
                  <h2 id="gallery" className="text-2xl font-semibold text-navy-900">Project gallery</h2>
                  <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
                    {p.gallery.map((g, i) => (
                      <li key={`${g.url}-${i}`}>
                        <figure>
                          <button
                            type="button"
                            onClick={() => setLightbox(i)}
                            className="block w-full overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                            aria-label={`Enlarge image: ${g.alt || `gallery image ${i + 1}`}`}
                          >
                            <SmartImage src={g.url} alt={g.alt} wrapperClassName="aspect-[4/3]" className="transition-transform duration-300 hover:scale-[1.03]" />
                          </button>
                          {g.caption && <figcaption className="mt-1.5 text-sm text-ink-subtle">{g.caption}</figcaption>}
                        </figure>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            <aside className="lg:col-span-4">
              <div className="space-y-6 lg:sticky lg:top-24">
                {facts.length > 0 && (
                  <dl className="divide-y divide-line rounded-lg border border-line">
                    {facts.map((f) => (
                      <div key={f.label} className="flex items-start gap-3 p-4">
                        <span className="mt-0.5 text-brand-600" aria-hidden="true">{f.icon}</span>
                        <div>
                          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">{f.label}</dt>
                          <dd className="mt-0.5 text-[0.9375rem] font-medium text-navy-900">{f.value}</dd>
                        </div>
                      </div>
                    ))}
                  </dl>
                )}
                {p.services.length > 0 && (
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-subtle">Services provided</h2>
                    <ul className="mt-3 space-y-2">
                      {p.services.map((s) => (
                        <li key={s} className="flex gap-2 text-[0.9375rem] text-ink">
                          <Check className="mt-1 h-4 w-4 flex-shrink-0 text-brand-600" aria-hidden="true" />
                          {s}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {p.technologies.length > 0 && (
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-subtle">Technologies &amp; equipment</h2>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {p.technologies.map((t) => (
                        <li key={t} className="rounded border border-line bg-white px-2.5 py-1 text-sm text-ink-muted">{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {p.externalUrl && (
                  <a
                    href={p.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
                  >
                    Visit the live project <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                {p.repositoryUrl && (
                  <a
                    href={p.repositoryUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700"
                  >
                    View source code <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                <div className="rounded-lg bg-navy-900 p-6 text-white">
                  <h2 className="text-lg font-semibold">Need something similar?</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    Tell us about your organisation and we will recommend a practical solution and a clear quotation.
                  </p>
                  <div className="mt-5 flex flex-col gap-2">
                    <Link to="/request-quote" className="rounded-md bg-brand-600 px-4 py-2.5 text-center text-sm font-semibold hover:bg-brand-500">
                      Request a quote
                    </Link>
                    <Link to="/contact" className="rounded-md border border-white/30 px-4 py-2.5 text-center text-sm font-semibold hover:bg-white/10">
                      Send an enquiry
                    </Link>
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {!preview && (
            <div className="mt-14 border-t border-line pt-8">
              <Link to="/projects" className="inline-flex items-center gap-2 font-semibold text-brand-600 hover:text-brand-700">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All projects
              </Link>
            </div>
          )}
        </div>
      </article>

      {!preview && <CTASection title="Planning a similar project?" text="Share a few details and we will reply with clear next steps." />}

      {lightbox !== null && p.gallery[lightbox] && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Image viewer" onClick={() => setLightbox(null)}>
          <button type="button" className="absolute right-4 top-4 rounded-full p-2 text-white hover:bg-white/10" aria-label="Close image viewer" onClick={() => setLightbox(null)}>
            <X className="h-6 w-6" />
          </button>
          {p.gallery.length > 1 && (
            <>
              <button
                type="button"
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-white hover:bg-white/10 sm:left-6"
                aria-label="Previous image"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((lightbox - 1 + p.gallery.length) % p.gallery.length);
                }}
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-white hover:bg-white/10 sm:right-6"
                aria-label="Next image"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightbox((lightbox + 1) % p.gallery.length);
                }}
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}
          <figure className="max-h-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <img src={p.gallery[lightbox].url} alt={p.gallery[lightbox].alt} className="max-h-[80vh] w-auto rounded object-contain" />
            <figcaption className="mt-3 text-center text-sm text-slate-300">
              {p.gallery[lightbox].caption || p.gallery[lightbox].alt} · {lightbox + 1} of {p.gallery.length}
            </figcaption>
          </figure>
        </div>
      )}
    </>
  );
};
