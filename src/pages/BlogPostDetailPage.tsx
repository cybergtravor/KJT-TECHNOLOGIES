/**
 * =====================================================================
 * ARTICLE PAGE — KJT TECHNOLOGIES
 * =====================================================================
 * - Rich HTML articles (from the admin editor) are sanitised with
 *   sanitizeArticleHtml before rendering.
 * - Markdown articles (bundled in blogData.ts) are rendered by
 *   MarkdownContent, which outputs React elements only.
 * - Drafts and scheduled articles are only shown to signed-in staff.
 * =====================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink } from 'lucide-react';
import { FaWhatsapp, FaLinkedinIn, FaXTwitter, FaFacebookF } from 'react-icons/fa6';
import { SEOHead } from '../components/common/SEOHead';
import { SmartImage } from '../components/common/SmartImage';
import { NewsletterForm } from '../components/common/NewsletterForm';
import { MarkdownContent, markdownHeadings, slugifyHeading } from '../components/blog/MarkdownContent';
import { CTASection } from '../components/home/CTASection';
import { getArticleBySlug, getPublishedArticles, trackArticleRead } from '../lib/articlesService';
import { sanitizeArticleHtml, cleanTitle } from '../lib/contentSanitizer';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { BlogPostItem } from '../types';
import { NotFoundPage } from './NotFoundPage';
import { seoConfig } from '../config/seo';

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

const isHtml = (s: string) => /<(p|h2|h3|ul|ol|div|blockquote|table)[\s>]/i.test(s);

/** Staff may preview drafts: verified Supabase session, or local admin flag in development. */
async function hasStaffSession(): Promise<boolean> {
  if (isSupabaseConfigured() && supabase) {
    const { data } = await supabase.auth.getSession();
    return Boolean(data.session);
  }
  return Boolean((import.meta as any).env?.DEV) && localStorage.getItem('kjt_admin_authenticated') === 'true';
}

export const BlogPostDetailPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPostItem | null>(null);
  const [allArticles, setAllArticles] = useState<BlogPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [article, published] = await Promise.all([getArticleBySlug(slug), getPublishedArticles()]);
      let visible = article;
      if (article && article.status && article.status !== 'published') {
        visible = (await hasStaffSession()) ? article : null;
      }
      if (!active) return;
      setPost(visible);
      setAllArticles(published);
      if (visible && visible.status === 'published') trackArticleRead(visible.slug);
      setLoading(false);
    })();
    window.scrollTo({ top: 0 });
    return () => {
      active = false;
    };
  }, [slug]);

  const html = useMemo(() => {
    if (!post || !isHtml(post.content)) return '';
    return sanitizeArticleHtml(post.content, {
      articleTitle: post.title,
      promoteBoldParagraphsToHeadings: true,
      allowAnchorIds: true,
    });
  }, [post]);

  const toc = useMemo(() => {
    if (!post) return [];
    if (post.tableOfContents && post.tableOfContents.length > 0) return post.tableOfContents;
    if (html) {
      const out: { id: string; title: string; level: number }[] = [];
      const re = /<h([23])([^>]*)>(.*?)<\/h\1>/gi;
      let m: RegExpExecArray | null;
      while ((m = re.exec(html)) !== null) {
        const title = m[3].replace(/<[^>]+>/g, '').trim();
        const idMatch = m[2].match(/id="([^"]+)"/);
        out.push({ level: Number(m[1]), title, id: idMatch ? idMatch[1] : slugifyHeading(title) });
      }
      return out;
    }
    return markdownHeadings(post.content);
  }, [post, html]);

  const sorted = useMemo(
    () => [...allArticles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    [allArticles]
  );
  const idx = post ? sorted.findIndex((a) => a.slug === post.slug) : -1;
  const newer = idx > 0 ? sorted[idx - 1] : null;
  const older = idx >= 0 && idx < sorted.length - 1 ? sorted[idx + 1] : null;

  const related = useMemo(() => {
    if (!post) return [];
    const bySlug = (post.relatedPostSlugs || [])
      .map((s) => allArticles.find((a) => a.slug === s || a.id === s))
      .filter((a): a is BlogPostItem => Boolean(a) && a!.slug !== post.slug);
    const sameCat = allArticles.filter((a) => a.slug !== post.slug && a.category === post.category);
    const others = allArticles.filter((a) => a.slug !== post.slug);
    const merged: BlogPostItem[] = [];
    for (const a of [...bySlug, ...sameCat, ...others]) {
      if (!merged.some((m) => m.slug === a.slug)) merged.push(a);
      if (merged.length === 3) break;
    }
    return merged;
  }, [post, allArticles]);

  if (loading) {
    return (
      <div className="container-page py-24 text-ink-muted" role="status">
        Loading article…
      </div>
    );
  }

  if (!post) return <NotFoundPage />;

  const headline = cleanTitle(post.title);
  const url = `${seoConfig.siteUrl}/blog/${post.slug}`;
  const share = {
    whatsapp: `https://api.whatsapp.com/send?text=${encodeURIComponent(`${headline} ${url}`)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(headline)}&url=${encodeURIComponent(url)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const shareBtn = 'inline-flex h-9 w-9 items-center justify-center rounded-md border border-line text-ink-muted hover:border-brand-600 hover:text-brand-600';

  return (
    <>
      <SEOHead
        title={post.seoTitle ? cleanTitle(post.seoTitle) : headline}
        description={post.metaDescription || post.excerpt}
        canonicalPath={`/blog/${post.slug}`}
        type="article"
        image={post.coverImage}
        noIndex={post.status !== undefined && post.status !== 'published'}
        article={{
          publishedTime: post.publishedAt,
          modifiedTime: post.updatedAt || post.publishedAt,
          author: post.author.name,
          section: post.category,
          tags: post.tags,
        }}
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Insights', item: '/blog' },
          { name: headline, item: `/blog/${post.slug}` },
        ]}
      />

      {post.status && post.status !== 'published' && (
        <div className="border-b border-amber-300 bg-amber-50 py-3 text-sm text-amber-900">
          <div className="container-page flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong className="font-semibold">{post.status === 'draft' ? 'Draft' : 'Scheduled'}:</strong> this article is
              not visible to the public.
            </span>
            <Link to={`/admin/articles/edit/${post.id}`} className="font-semibold underline">
              Open in editor
            </Link>
          </div>
        </div>
      )}

      <article>
        <header className="border-b border-line bg-surface-muted">
          <div className="container-page max-w-4xl py-10 sm:py-14">
            <nav aria-label="Breadcrumb" className="text-sm text-ink-subtle">
              <Link to="/" className="hover:text-brand-600">
                Home
              </Link>{' '}
              /{' '}
              <Link to="/blog" className="hover:text-brand-600">
                Insights
              </Link>
            </nav>
            <p className="mt-6 text-sm font-semibold text-brand-600">{post.category}</p>
            <h1 className="mt-3 font-editorial text-3xl font-bold leading-tight text-navy-900 sm:text-4xl lg:text-[2.75rem]">
              {headline}
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-ink-muted">{post.excerpt}</p>
            <p className="mt-6 text-sm text-ink-subtle">
              By <span className="font-medium text-ink">{post.author.name}</span>
              {post.author.role ? `, ${post.author.role}` : ''} ·{' '}
              <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
              {post.updatedAt && post.updatedAt !== post.publishedAt ? ` · Updated ${formatDate(post.updatedAt)}` : ''}
              {post.readTime ? ` · ${post.readTime}` : ''}
            </p>
          </div>
        </header>

        <div className="container-page max-w-4xl pt-8">
          <figure>
            <SmartImage
              src={post.coverImage}
              alt={post.imageAlt || headline}
              width={1200}
              height={675}
              priority
              wrapperClassName="aspect-[16/9] rounded-lg"
            />
            {post.imageCaption && (
              <figcaption className="mt-3 text-sm text-ink-subtle">{post.imageCaption}</figcaption>
            )}
          </figure>
        </div>

        <div className="container-page max-w-6xl py-10 sm:py-14 grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8 min-w-0">
            {toc.length >= 3 && (
              <details className="mb-8 rounded-lg border border-line bg-surface-muted p-5 lg:hidden">
                <summary className="cursor-pointer font-semibold text-navy-900">In this article</summary>
                <ul className="mt-3 space-y-2 text-[0.9375rem]">
                  {toc.map((t) => (
                    <li key={t.id} className={t.level === 3 ? 'pl-4' : ''}>
                      <a href={`#${t.id}`} className="text-ink-muted hover:text-brand-600">
                        {t.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {html ? (
              <div className="article-editorial-body-paper" dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              <MarkdownContent content={post.content} className="article-editorial-body-paper" />
            )}

            {(post.originalSource || post.sourceUrl) && (
              <p className="mt-8 rounded-md border border-line bg-surface-muted p-4 text-sm text-ink-muted">
                <strong className="text-ink">Source:</strong> {post.originalSource || post.sourceUrl}
                {post.eventDate ? ` (${post.eventDate})` : ''}
                {post.sourceUrl && (
                  <>
                    {' '}
                    <a
                      href={post.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-brand-600"
                    >
                      View source <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </>
                )}
              </p>
            )}

            {post.tags.length > 0 && (
              <ul className="mt-10 flex flex-wrap gap-2 border-t border-line pt-6" aria-label="Topics">
                {post.tags.map((tag) => (
                  <li key={tag} className="rounded-full bg-surface-muted px-3 py-1 text-sm text-ink-muted">
                    {tag}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-2">
              <span className="mr-2 text-sm font-medium text-ink">Share</span>
              <a href={share.whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Share on WhatsApp" className={shareBtn}>
                <FaWhatsapp size={16} />
              </a>
              <a href={share.linkedin} target="_blank" rel="noopener noreferrer" aria-label="Share on LinkedIn" className={shareBtn}>
                <FaLinkedinIn size={16} />
              </a>
              <a href={share.x} target="_blank" rel="noopener noreferrer" aria-label="Share on X" className={shareBtn}>
                <FaXTwitter size={15} />
              </a>
              <a href={share.facebook} target="_blank" rel="noopener noreferrer" aria-label="Share on Facebook" className={shareBtn}>
                <FaFacebookF size={15} />
              </a>
              <button type="button" onClick={copyLink} className={`${shareBtn} w-auto px-3 gap-1.5 text-sm`}>
                {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied ? 'Link copied' : 'Copy link'}
              </button>
            </div>

            {(newer || older) && (
              <nav className="mt-10 grid gap-4 border-t border-line pt-8 sm:grid-cols-2" aria-label="More articles">
                {older ? (
                  <Link to={`/blog/${older.slug}`} className="group rounded-lg border border-line p-4 hover:border-brand-600/50">
                    <span className="inline-flex items-center gap-1 text-sm text-ink-subtle">
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Previous
                    </span>
                    <span className="mt-1 block font-medium text-navy-900 group-hover:text-brand-600">{older.title}</span>
                  </Link>
                ) : (
                  <span />
                )}
                {newer && (
                  <Link
                    to={`/blog/${newer.slug}`}
                    className="group rounded-lg border border-line p-4 text-right hover:border-brand-600/50"
                  >
                    <span className="inline-flex items-center gap-1 text-sm text-ink-subtle">
                      Next <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="mt-1 block font-medium text-navy-900 group-hover:text-brand-600">{newer.title}</span>
                  </Link>
                )}
              </nav>
            )}
          </div>

          <aside className="lg:col-span-4 min-w-0">
            <div className="space-y-6 lg:sticky lg:top-28">
              {toc.length >= 3 && (
                <nav aria-label="In this article" className="hidden rounded-lg border border-line p-5 lg:block">
                  <p className="font-semibold text-navy-900">In this article</p>
                  <ul className="mt-3 space-y-2 text-sm">
                    {toc.map((t) => (
                      <li key={t.id} className={t.level === 3 ? 'pl-3' : ''}>
                        <a href={`#${t.id}`} className="text-ink-muted hover:text-brand-600">
                          {t.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
              <div className="rounded-lg border border-line bg-surface-muted p-5">
                <p className="font-semibold text-navy-900">Get new articles by email</p>
                <p className="mt-1 text-sm text-ink-muted">Occasional updates. Unsubscribe any time.</p>
                <div className="mt-4">
                  <NewsletterForm theme="light" source="article" />
                </div>
              </div>
            </div>
          </aside>
        </div>
      </article>

      {related.length > 0 && (
        <section className="section-y border-t border-line bg-surface-muted" aria-labelledby="related-articles">
          <div className="container-page">
            <h2 id="related-articles" className="text-2xl font-semibold text-navy-900">
              Related articles
            </h2>
            <div className="mt-8 grid gap-8 md:grid-cols-3">
              {related.map((r) => (
                <Link key={r.slug} to={`/blog/${r.slug}`} className="group block">
                  <SmartImage src={r.coverImage} alt="" width={1200} height={750} wrapperClassName="aspect-[16/10] rounded-lg" />
                  <p className="mt-4 text-sm text-ink-subtle">
                    {r.category} · {formatDate(r.publishedAt)}
                  </p>
                  <h3 className="mt-1 font-semibold leading-snug text-navy-900 group-hover:text-brand-600">{r.title}</h3>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <CTASection />
    </>
  );
};
