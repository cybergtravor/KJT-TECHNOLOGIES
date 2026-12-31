/**
 * Founder portfolio — presentation.
 *
 * Shared by the public page (/founder, published copy) and the CMS preview
 * (/admin/founder/preview, draft copy) so what the administrator previews is
 * exactly what visitors will see. All rich text is sanitised before render.
 */
import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, Briefcase, Cloud, Code2, Cpu, Database, ExternalLink, Fingerprint, Github, Globe,
  GraduationCap, Lightbulb, Lock, Mail, Quote, ShieldCheck, Smartphone, Sparkles, TrendingUp, Workflow,
} from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { sanitizeArticleHtml } from '../../lib/contentSanitizer';
import { type FounderContent, type FounderPortfolioItem, type FounderRelated, type InterestIcon, whatsappLink } from '../../lib/founder';
import { solutionPath } from '../../lib/productsPublic';
import { skulora as skuloraData } from '../../data/skulora';
import { FounderEnquiryForm } from './FounderEnquiryForm';

const ICONS: Record<InterestIcon, React.ComponentType<{ className?: string }>> = {
  code: Code2, globe: Globe, smartphone: Smartphone, sparkles: Sparkles, database: Database, shield: ShieldCheck,
  fingerprint: Fingerprint, briefcase: Briefcase, workflow: Workflow, graduation: GraduationCap, trending: TrendingUp,
  cpu: Cpu, cloud: Cloud, lock: Lock, book: BookOpen, lightbulb: Lightbulb,
};
export const INTEREST_ICON_OPTIONS = Object.keys(ICONS) as InterestIcon[];
export const InterestIconGlyph: React.FC<{ icon: InterestIcon; className?: string }> = ({ icon, className }) => {
  const I = ICONS[icon] || Lightbulb;
  return <I className={className} />;
};

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).slice(0, 3).join('') || 'KJT';

const lines = (t: string, max = 4) =>
  t.split(/\r?\n/).map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim()).filter(Boolean).slice(0, max);

const Eyebrow: React.FC<{ children: React.ReactNode; dark?: boolean }> = ({ children, dark }) => (
  <p className={`text-sm font-semibold uppercase tracking-[0.14em] ${dark ? 'text-accent-300' : 'text-brand-600'}`}>{children}</p>
);

const SectionHead: React.FC<{ id: string; eyebrow: string; title: string; intro?: string; dark?: boolean }> = ({ id, eyebrow, title, intro, dark }) => (
  <div className="max-w-3xl">
    <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
    <h2 id={id} className={`mt-3 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl ${dark ? 'text-white' : 'text-navy-900'}`}>{title}</h2>
    {intro && <p className={`mt-4 text-[1.0625rem] leading-relaxed ${dark ? 'text-slate-300' : 'text-ink-muted'}`}>{intro}</p>}
  </div>
);

const btnPrimary =
  'magnetic inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-accent-400 px-6 text-base font-semibold text-navy-950 transition-colors hover:bg-accent-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy-900';
const btnGhost =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/30 px-6 text-base font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white';

const STATUS_LABEL: Record<string, string> = { completed: 'Completed', in_progress: 'In development' };

interface ResolvedItem {
  item: FounderPortfolioItem;
  name: string;
  kindLabel: string;
  href: string;
  description: string;
  problem: string[];
  solution: string[];
  capabilities: string[];
  technologies: string[];
  images: Array<{ url: string; alt: string }>;
  status: string;
  demoUrl: string;
  repoUrl: string;
}

function resolveItem(item: FounderPortfolioItem, related: FounderRelated): ResolvedItem | null {
  if (item.kind === 'product') {
    const p = related.products[item.ref];
    if (!p) return null;
    const isSkulora = p.slug === 'skulora';
    const img = p.imageUrl || (isSkulora ? skuloraData.ogImage : '');
    return {
      item, name: p.name, kindLabel: 'KJT TECHNOLOGIES product', href: solutionPath(p.slug),
      description: (isSkulora ? skuloraData.positioning : '') || p.summary || p.tagline || '',
      problem: [], solution: [],
      capabilities: item.capabilities.length ? item.capabilities : p.features.map((f) => f.title).filter(Boolean).slice(0, 8),
      technologies: [],
      images: img ? [{ url: img, alt: `${p.name} — ${p.tagline || 'KJT TECHNOLOGIES product'}` }] : [],
      status: item.statusLabel, demoUrl: item.demoUrl || p.websiteUrl || '', repoUrl: '',
    };
  }
  const p = related.projects[item.ref];
  if (!p) return null;
  const images = [
    ...(p.coverImageUrl ? [{ url: p.coverImageUrl, alt: p.coverImageAlt || p.title }] : []),
    ...p.gallery.map((g) => ({ url: g.url, alt: g.alt || p.title })),
  ];
  return {
    item, name: p.title, kindLabel: p.category?.name || 'Project', href: `/projects/${p.slug}`,
    description: p.shortDescription, problem: lines(p.challenges), solution: lines(p.solution),
    capabilities: item.capabilities, technologies: p.technologies, images,
    status: item.statusLabel || STATUS_LABEL[p.projectStatus] || '',
    demoUrl: item.demoUrl || p.externalUrl, repoUrl: p.repositoryUrl,
  };
}

export const FounderView: React.FC<{
  content: FounderContent;
  related: FounderRelated;
  /** Shown only in the CMS preview: references that will not appear publicly. */
  preview?: boolean;
}> = ({ content: c, related, preview }) => {
  const sections = useMemo(
    () => c.sections.filter((s) => s.visible && (s.heading.trim() || s.html.trim())).map((s) => ({ ...s, safe: sanitizeArticleHtml(s.html) })),
    [c.sections]
  );
  const items = c.portfolio.filter((i) => i.visible);
  const resolved = items.map((i) => resolveItem(i, related));
  const shown = resolved.filter(Boolean) as ResolvedItem[];
  shown.sort((a, b) => Number(b.item.featured) - Number(a.item.featured));
  const missing = items.filter((_, i) => !resolved[i]);
  const timeline = c.timeline.filter((t) => t.visible && t.title.trim());
  const activities = c.teaching.activities.filter((a) => a.visible && a.title.trim());
  const insights = c.insights.articleSlugs.map((s) => related.articles[s]).filter(Boolean);
  const wa = whatsappLink(c.contact.whatsappNumber, c.contact.whatsappMessage);
  const firstName = c.fullName.split(/\s+/)[0] || c.fullName;

  const show = {
    about: c.visibility.about && sections.length > 0,
    timeline: c.visibility.timeline && timeline.length > 0,
    portfolio: c.visibility.portfolio && shown.length > 0,
    interests: c.visibility.interests && c.interests.some((g) => g.items.length),
    teaching: c.visibility.teaching && (c.teaching.intro.trim() || c.teaching.focus.length || activities.length),
    insights: c.visibility.insights && insights.length > 0,
    contact: c.visibility.contact,
  };
  const nav = [
    show.about && ['About', '#about'], show.timeline && ['Journey', '#journey'], show.portfolio && ['Work', '#work'],
    show.interests && ['Interests', '#interests'], show.teaching && ['Education', '#education'],
    show.insights && ['Insights', '#insights'], show.contact && ['Contact', '#contact'],
  ].filter(Boolean) as string[][];

  return (
    <>
      {preview && missing.length > 0 && (
        <div role="note" className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <div className="container-page">
            Preview note: {missing.map((m) => m.ref).join(', ')} {missing.length === 1 ? 'is' : 'are'} not published (or no longer exist) in the
            portfolio, so {missing.length === 1 ? 'it is' : 'they are'} hidden from visitors.
          </div>
        </div>
      )}

      {/* HERO */}
      <section aria-labelledby="founder-name" className="founder-hero relative overflow-hidden bg-navy-950 text-white">
        <div className="founder-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="founder-glow founder-glow-a pointer-events-none absolute" aria-hidden="true" />
        <div className="founder-glow founder-glow-b pointer-events-none absolute" aria-hidden="true" />
        <div className="container-page relative grid items-center gap-12 py-14 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-7">
            <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-300">
              <Link to="/" className="inline-block py-1 hover:text-white">Home</Link> <span aria-hidden="true">/</span>{' '}
              <Link to="/about" className="inline-block py-1 hover:text-white">About</Link> <span aria-hidden="true">/</span>{' '}
              <span className="text-white">Founder</span>
            </nav>
            <p className="inline-flex items-center gap-2 rounded-full border border-accent-400/30 bg-accent-400/10 px-3 py-1 text-sm font-semibold text-accent-300">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-400" aria-hidden="true" /> {c.title}
            </p>
            <h1 id="founder-name" className="hero-rise mt-5 text-4xl font-extrabold leading-[1.05] tracking-[-0.025em] sm:text-5xl lg:text-6xl">
              {c.fullName}
            </h1>
            <p className="hero-rise mt-5 bg-gradient-to-r from-white via-accent-300 to-brand-100 bg-clip-text text-2xl font-bold leading-snug text-transparent sm:text-3xl">
              {c.headline}
            </p>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">{c.heroDescription}</p>
            {c.roles.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Roles">
                {c.roles.map((r) => (
                  <li key={r} className="rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-sm text-slate-200">{r}</li>
                ))}
              </ul>
            )}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {show.portfolio && (
                <a href="#work" className={btnPrimary}>Explore his work <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
              )}
              {show.contact && <a href="#contact" className={btnGhost}>Let&rsquo;s talk technology</a>}
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="founder-portrait relative mx-auto aspect-[4/5] w-full max-w-[17rem] sm:max-w-sm">
              <div className="absolute -inset-px rounded-[1.75rem] bg-gradient-to-br from-accent-400/70 via-brand-500/40 to-transparent" aria-hidden="true" />
              <div className="relative h-full overflow-hidden rounded-[1.7rem] bg-navy-900">
                {c.portrait?.url ? (
                  <img src={c.portrait.url} alt={c.portrait.alt || `Portrait of ${c.fullName}`} width={800} height={1000}
                    className="h-full w-full object-cover" fetchPriority="high" decoding="async" />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(0,185,241,0.25),transparent_60%)]">
                    <span className="text-7xl font-extrabold tracking-tight text-white/90" aria-hidden="true">{initials(c.fullName)}</span>
                    <span className="sr-only">{c.fullName}</span>
                  </div>
                )}
              </div>
              {c.motto && (
                <p className="absolute -bottom-5 left-4 right-4 rounded-xl border border-white/10 bg-navy-900/90 px-4 py-3 text-center text-sm font-semibold text-accent-300 shadow-xl backdrop-blur">
                  {c.motto}
                </p>
              )}
            </div>
          </div>
        </div>
        {nav.length > 1 && (
          <nav aria-label="On this page" className="relative border-t border-white/10 bg-navy-900/70">
            <ul className="container-page flex gap-1 overflow-x-auto py-2 text-sm">
              {nav.map(([l, h]) => (
                <li key={h}><a href={h} className="inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-3 text-slate-300 hover:bg-white/10 hover:text-white">{l}</a></li>
              ))}
            </ul>
          </nav>
        )}
      </section>

      {/* ABOUT */}
      {show.about && (
        <section id="about" aria-labelledby="about-h" className="section-y scroll-mt-28 bg-white">
          <div className="container-page grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-28">
                <Eyebrow>About</Eyebrow>
                <h2 id="about-h" className="mt-3 text-3xl font-extrabold tracking-[-0.02em] text-navy-900 sm:text-4xl">{c.aboutHeading}</h2>
                <ul className="mt-6 hidden space-y-1 border-l border-line lg:block">
                  {sections.map((s) => s.heading && (
                    <li key={s.id}><a href={`#about-${s.id}`} className="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-sm text-ink-muted hover:border-brand-600 hover:text-navy-900">{s.heading}</a></li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="max-w-3xl space-y-10 lg:col-span-8">
              {sections.map((s) => (
                <article key={s.id} id={`about-${s.id}`} aria-labelledby={s.heading ? `about-${s.id}-h` : undefined} className="scroll-mt-28">
                  {s.heading && <h3 id={`about-${s.id}-h`} className="text-xl font-bold text-navy-900">{s.heading}</h3>}
                  <div className="prose-kjt mt-3 text-[1.0625rem]" dangerouslySetInnerHTML={{ __html: s.safe }} />
                </article>
              ))}
              {c.motto && (
                <figure className="relative overflow-hidden rounded-2xl bg-navy-900 p-8 text-white">
                  <Quote className="absolute right-6 top-6 h-10 w-10 text-white/10" aria-hidden="true" />
                  <blockquote className="text-2xl font-bold leading-snug text-white sm:text-3xl">{c.motto}</blockquote>
                  <figcaption className="mt-4 text-sm text-slate-300">{c.fullName} — personal philosophy</figcaption>
                </figure>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TIMELINE */}
      {show.timeline && (
        <section id="journey" aria-labelledby="journey-h" className="section-y scroll-mt-28 bg-surface-muted">
          <div className="container-page">
            <SectionHead id="journey-h" eyebrow="Journey" title="Milestones and learning" />
            <ol className="relative mt-12 space-y-8 border-l-2 border-brand-100 pl-8 sm:ml-4">
              {timeline.map((t) => (
                <li key={t.id} className="relative">
                  <span className="absolute -left-[2.6rem] top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-4 border-surface-muted bg-brand-600" aria-hidden="true" />
                  <div className="rounded-xl border border-line bg-white p-5 shadow-sm sm:p-6">
                    {t.date && <p className="text-sm font-bold tracking-wide text-brand-600">{t.date}</p>}
                    <h3 className="mt-1 text-lg font-bold text-navy-900">{t.title}</h3>
                    {t.description && <p className="mt-2 leading-relaxed text-ink-muted">{t.description}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* PRODUCTS & DIGITAL INNOVATIONS */}
      {show.portfolio && (
        <section id="work" aria-labelledby="work-h" className="section-y scroll-mt-28 bg-white">
          <div className="container-page">
            <SectionHead id="work-h" eyebrow="Work" title="Products & Digital Innovations" intro={c.portfolioIntro} />
            <div className="mt-12 space-y-8">
              {shown.map((r) => (
                <article key={r.item.id} aria-labelledby={`work-${r.item.id}`} className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-shadow hover:shadow-md">
                  <div className="grid lg:grid-cols-12">
                    <div className="relative bg-navy-900 lg:col-span-5">
                      {r.images[0] ? (
                        <img src={r.images[0].url} alt={r.images[0].alt} loading="lazy" decoding="async" width={800} height={500}
                          className="aspect-[16/10] h-full w-full object-cover" />
                      ) : (
                        <div className="flex aspect-[16/10] h-full items-center justify-center bg-[radial-gradient(circle_at_30%_30%,rgba(0,185,241,0.22),transparent_60%)] p-8 text-center text-xl font-extrabold text-white/80 sm:text-2xl" aria-hidden="true">
                          <span className="block min-w-0 max-w-full break-words">{r.name}</span>
                        </div>
                      )}
                      {r.images.length > 1 && (
                        <ul className="absolute bottom-3 left-3 flex gap-2" aria-label="More images">
                          {r.images.slice(1, 4).map((im) => (
                            <li key={im.url}><img src={im.url} alt={im.alt} loading="lazy" className="h-12 w-16 rounded-md border border-white/40 object-cover" /></li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="p-6 sm:p-8 lg:col-span-7">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                        <span className="rounded-full bg-brand-50 px-2.5 py-1 text-brand-700 ring-1 ring-brand-100">{r.kindLabel}</span>
                        {r.status && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800 ring-1 ring-amber-200">{r.status}</span>}
                        {r.item.featured && <span className="rounded-full bg-navy-900 px-2.5 py-1 text-white">Featured</span>}
                      </div>
                      <h3 id={`work-${r.item.id}`} className="mt-3 text-2xl font-bold text-navy-900">{r.name}</h3>
                      {r.description && <p className="mt-3 leading-relaxed text-ink-muted">{r.description}</p>}
                      {r.item.role && <p className="mt-3 text-sm text-ink"><strong className="font-semibold text-navy-900">Role:</strong> {r.item.role}</p>}
                      {(r.problem.length > 0 || r.solution.length > 0) && (
                        <div className="mt-5 grid gap-5 sm:grid-cols-2">
                          {r.problem.length > 0 && (
                            <div>
                              <h4 className="text-sm font-bold uppercase tracking-wide text-navy-900">The problem</h4>
                              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-muted">{r.problem.map((x) => <li key={x}>• {x}</li>)}</ul>
                            </div>
                          )}
                          {r.solution.length > 0 && (
                            <div>
                              <h4 className="text-sm font-bold uppercase tracking-wide text-navy-900">The solution</h4>
                              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-ink-muted">{r.solution.map((x) => <li key={x}>• {x}</li>)}</ul>
                            </div>
                          )}
                        </div>
                      )}
                      {r.capabilities.length > 0 && (
                        <div className="mt-5">
                          <h4 className="text-sm font-bold uppercase tracking-wide text-navy-900">Key capabilities</h4>
                          <ul className="mt-2 grid gap-x-4 gap-y-1.5 text-sm text-ink sm:grid-cols-2">
                            {r.capabilities.map((x) => <li key={x} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-accent-400" aria-hidden="true" />{x}</li>)}
                          </ul>
                        </div>
                      )}
                      {r.technologies.length > 0 && (
                        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Technologies">
                          {r.technologies.map((t) => <li key={t} className="rounded border border-line bg-surface-muted px-2.5 py-1 text-xs text-ink-muted">{t}</li>)}
                        </ul>
                      )}
                      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold">
                        <Link to={r.href} className="inline-flex min-h-10 items-center gap-1.5 text-brand-600 hover:text-brand-700">
                          View details <ArrowRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> about {r.name}</span>
                        </Link>
                        {r.demoUrl && (
                          <a href={r.demoUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-10 items-center gap-1.5 text-brand-600 hover:text-brand-700">
                            Live demo <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          </a>
                        )}
                        {r.repoUrl && (
                          <a href={r.repoUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-10 items-center gap-1.5 text-brand-600 hover:text-brand-700">
                            <Github className="h-4 w-4" aria-hidden="true" /> Source code
                          </a>
                        )}
                      </div>
                      {r.item.relatedArticleSlugs.some((s) => related.articles[s]) && (
                        <div className="mt-5 border-t border-line pt-4">
                          <h4 className="text-xs font-bold uppercase tracking-wide text-ink-subtle">Related articles</h4>
                          <ul className="mt-2 space-y-1 text-sm">
                            {r.item.relatedArticleSlugs.map((s) => related.articles[s]).filter(Boolean).map((a) => (
                              <li key={a!.slug}><Link to={`/blog/${a!.slug}`} className="text-brand-600 underline-offset-2 hover:underline">{a!.title}</Link></li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* INTERESTS */}
      {show.interests && (
        <section id="interests" aria-labelledby="interests-h" className="section-y scroll-mt-28 bg-navy-950 text-white">
          <div className="container-page">
            <SectionHead id="interests-h" dark eyebrow="Interests" title="Technologies & Areas of Interest" intro={c.interestsIntro} />
            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {c.interests.filter((g) => g.items.length).map((g) => (
                <div key={g.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-accent-300">{g.category}</h3>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {g.items.map((i) => (
                      <li key={i.id} className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-3 text-[0.9375rem] text-slate-100">
                        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-accent-400/15 text-accent-300">
                          <InterestIconGlyph icon={i.icon} className="h-5 w-5" />
                        </span>
                        {i.label}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TEACHING */}
      {show.teaching && (
        <section id="education" aria-labelledby="education-h" className="section-y scroll-mt-28 bg-white">
          <div className="container-page grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHead id="education-h" eyebrow="Teaching and education" title="An educator in technology" intro={c.teaching.intro} />
            </div>
            <div className="lg:col-span-7">
              {c.teaching.focus.length > 0 && (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {c.teaching.focus.map((f) => (
                    <li key={f} className="flex items-start gap-3 rounded-xl border border-line bg-surface-muted p-4 text-ink">
                      <GraduationCap className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-600" aria-hidden="true" /> {f}
                    </li>
                  ))}
                </ul>
              )}
              {activities.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-lg font-bold text-navy-900">Educational activities and initiatives</h3>
                  <ul className="mt-4 space-y-4">
                    {activities.map((a) => (
                      <li key={a.id} className="rounded-xl border border-line p-5">
                        {a.date && <p className="text-sm font-semibold text-brand-600">{a.date}</p>}
                        <h4 className="font-bold text-navy-900">{a.title}</h4>
                        {a.description && <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{a.description}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* INSIGHTS */}
      {show.insights && (
        <section id="insights" aria-labelledby="insights-h" className="section-y scroll-mt-28 bg-surface-muted">
          <div className="container-page">
            <SectionHead id="insights-h" eyebrow="Insights" title={`Insights from ${firstName}`} intro={c.insights.intro} />
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {insights.map((a) => (
                <li key={a!.slug}>
                  <Link to={`/blog/${a!.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-shadow hover:shadow-md">
                    {a!.coverImage && <img src={a!.coverImage} alt={a!.imageAlt || ''} loading="lazy" className="aspect-[16/9] w-full object-cover" />}
                    <div className="flex flex-1 flex-col p-5">
                      {a!.category && <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{a!.category}</p>}
                      <h3 className="mt-2 font-bold leading-snug text-navy-900 group-hover:text-brand-700">{a!.title}</h3>
                      {a!.excerpt && <p className="mt-2 line-clamp-3 text-sm text-ink-muted">{a!.excerpt}</p>}
                      <span className="mt-auto pt-4 text-sm font-semibold text-brand-600">Read article →</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* CONTACT */}
      {show.contact && (
        <section id="contact" aria-labelledby="contact-h" className="founder-contact section-y relative scroll-mt-28 overflow-hidden bg-navy-900 text-white">
          <div className="founder-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="container-page relative grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHead id="contact-h" dark eyebrow="Contact" title={c.contact.heading} intro={c.contact.text} />
              <div className="mt-8 flex flex-col gap-4">
                {c.contact.whatsappNumber.replace(/\D/g, '').length >= 9 && (
                  <a href={wa} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-14 items-center justify-center gap-3 rounded-xl bg-[#25D366] px-6 text-base font-bold text-[#073b20] shadow-lg shadow-[#25D366]/20 transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy-900 sm:self-start">
                    <FaWhatsapp size={24} /> Talk Directly to {firstName} on WhatsApp
                  </a>
                )}
                {c.contact.email && (
                  <a href={`mailto:${c.contact.email}`} className="inline-flex min-h-11 items-center gap-2 text-slate-200 hover:text-white sm:self-start">
                    <Mail className="h-5 w-5 text-accent-300" aria-hidden="true" /> {c.contact.email}
                  </a>
                )}
              </div>
            </div>
            {c.contact.showForm && (
              <div className="min-w-0 lg:col-span-7">
                <FounderEnquiryForm founderFirstName={firstName} disabled={preview} />
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
};
