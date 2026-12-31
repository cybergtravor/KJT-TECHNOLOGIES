/**
 * /founder — Katumba Jonah Travor, founder of KJT TECHNOLOGIES.
 *
 * Content: the published founder profile (CMS → Founder profile).
 * Products and projects come from the existing portfolio records.
 * Structured data: Person (linked to the Organization as its founder) and
 * ProfilePage — built only from what the page itself shows.
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SEOHead } from '../components/common/SEOHead';
import { FounderView } from '../components/founder/FounderView';
import { seoConfig } from '../config/seo';
import { type FounderContent, type FounderRelated, FOUNDER_PATH, fetchFounderRelated, fetchPublishedFounder } from '../lib/founder';

const absolute = (u: string) => (!u ? '' : /^https?:\/\//.test(u) ? u : `${seoConfig.siteUrl}${u.startsWith('/') ? '' : '/'}${u}`);

const stripHtml = (h: string) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export function founderSchema(c: FounderContent, updatedAt: string | null) {
  const url = `${seoConfig.siteUrl}${c.seo.canonicalPath || FOUNDER_PATH}`;
  const personId = `${seoConfig.siteUrl}${FOUNDER_PATH}#person`;
  const image = absolute(c.portrait?.squareUrl || c.portrait?.url || '');
  const intro = c.sections.find((s) => s.visible && s.html.trim());
  const knowsAbout = c.interests.flatMap((g) => g.items.map((i) => i.label)).filter(Boolean);
  const person: Record<string, any> = {
    '@type': 'Person',
    '@id': personId,
    name: c.fullName,
    url,
    jobTitle: 'Founder',
    description: c.seo.description || (intro ? stripHtml(intro.html).slice(0, 300) : c.heroDescription),
    worksFor: { '@id': `${seoConfig.siteUrl}/#organization` },
    affiliation: { '@id': `${seoConfig.siteUrl}/#organization` },
  };
  if (image) person.image = image;
  if (knowsAbout.length) person.knowsAbout = knowsAbout;
  if (c.contact.email) person.email = `mailto:${c.contact.email}`;
  const page: Record<string, any> = {
    '@type': 'ProfilePage',
    '@id': `${url}#profilepage`,
    url,
    name: c.seo.title || c.fullName,
    isPartOf: { '@id': `${seoConfig.siteUrl}/#website` },
    mainEntity: { '@id': personId },
    about: { '@id': personId },
  };
  if (updatedAt) page.dateModified = updatedAt;
  return [person, page];
}

export const FounderPage: React.FC = () => {
  const [state, setState] = useState<
    { s: 'loading' } | { s: 'ok'; content: FounderContent; related: FounderRelated; updatedAt: string | null } | { s: 'unpublished' } | { s: 'error'; message: string }
  >({ s: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      const r = await fetchPublishedFounder();
      if (!active) return;
      if (r.status !== 'ok') return setState(r.status === 'unpublished' ? { s: 'unpublished' } : { s: 'error', message: r.message });
      const related = await fetchFounderRelated(r.data.content).catch(() => ({ products: {}, projects: {}, articles: {} }));
      if (active) setState({ s: 'ok', content: r.data.content, related, updatedAt: r.data.updatedAt });
    })();
    return () => { active = false; };
  }, [attempt]);

  if (state.s === 'loading') {
    return (
      <div className="min-h-[70vh] bg-navy-950" role="status" aria-live="polite">
        <span className="sr-only">Loading the founder profile…</span>
      </div>
    );
  }
  if (state.s === 'unpublished' || state.s === 'error') {
    return (
      <>
        <SEOHead title="Founder | KJT TECHNOLOGIES" description="The founder profile of KJT TECHNOLOGIES." canonicalPath={FOUNDER_PATH} noIndex />
        <section className="section-y bg-white">
          <div className="container-page max-w-2xl text-center">
            <h1 className="text-3xl font-extrabold text-navy-900">
              {state.s === 'unpublished' ? 'This profile is not available at the moment' : 'Something went wrong'}
            </h1>
            <p className="mt-4 text-ink-muted">
              {state.s === 'unpublished' ? 'Please visit again soon, or contact KJT TECHNOLOGIES directly.' : state.message}
            </p>
            <div className="mt-8 flex justify-center gap-3">
              {state.s === 'error' && (
                <button type="button" onClick={() => { setState({ s: 'loading' }); setAttempt((a) => a + 1); }} className="btn-primary">Try again</button>
              )}
              <Link to="/contact" className="btn-secondary">Contact us</Link>
            </div>
          </div>
        </section>
      </>
    );
  }

  const c = state.content;
  const ogImage = c.seo.imageUrl || c.portrait?.url || undefined;
  return (
    <>
      <SEOHead
        title={c.seo.title || `${c.fullName} | KJT TECHNOLOGIES`}
        description={c.seo.description || c.heroDescription}
        canonicalPath={c.seo.canonicalPath || FOUNDER_PATH}
        ogType="profile"
        ogImage={ogImage}
        noIndex={c.seo.noindex}
        breadcrumbs={[{ name: 'Home', item: '/' }, { name: 'About', item: '/about' }, { name: 'Founder', item: FOUNDER_PATH }]}
        customSchema={founderSchema(c, state.updatedAt)}
      />
      <FounderView content={c} related={state.related} />
    </>
  );
};

export default FounderPage;
