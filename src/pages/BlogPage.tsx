/**
 * =====================================================================
 * INSIGHTS (BLOG) — KJT TECHNOLOGIES
 * =====================================================================
 * Articles come from getPublishedArticles(): Supabase when configured,
 * otherwise the bundled articles in src/data/blogData.ts.
 * Features: lead article, keyword search, category filter, sort order,
 * "load more" pagination and newsletter sign-up.
 * =====================================================================
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { SEOHead } from '../components/common/SEOHead';
import { PageHeader } from '../components/common/PageHeader';
import { SmartImage } from '../components/common/SmartImage';
import { NewsletterForm } from '../components/common/NewsletterForm';
import { getPublishedArticles } from '../lib/articlesService';
import type { BlogPostItem } from '../types';

const PAGE_SIZE = 9;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const Meta: React.FC<{ post: BlogPostItem }> = ({ post }) => (
  <p className="text-sm text-ink-subtle">
    <span className="font-medium text-brand-600">{post.category}</span> · <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
    {post.readTime ? ` · ${post.readTime}` : ''}
  </p>
);

const PostCard: React.FC<{ post: BlogPostItem }> = ({ post }) => (
  <article className="group flex flex-col">
    <Link to={`/blog/${post.slug}`} className="block" tabIndex={-1} aria-hidden="true">
      <SmartImage
        src={post.coverImage}
        alt=""
        width={1200}
        height={750}
        wrapperClassName="aspect-[16/10] rounded-lg"
        className="transition-transform duration-500 group-hover:scale-[1.03]"
      />
    </Link>
    <div className="mt-5">
      <Meta post={post} />
      <h3 className="mt-2 text-lg font-semibold leading-snug text-navy-900">
        <Link to={`/blog/${post.slug}`} className="hover:text-brand-600">
          {post.title}
        </Link>
      </h3>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted line-clamp-3">{post.excerpt}</p>
    </div>
  </article>
);

export const BlogPage: React.FC = () => {
  const [articles, setArticles] = useState<BlogPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => {
    let active = true;
    getPublishedArticles()
      .then((data) => active && setArticles(data))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(articles.map((a) => a.category))).sort()],
    [articles]
  );

  const filtering = query.trim() !== '' || category !== 'All' || sort !== 'newest';

  const sorted = useMemo(() => {
    const list = [...articles].sort((a, b) =>
      sort === 'newest' ? b.publishedAt.localeCompare(a.publishedAt) : a.publishedAt.localeCompare(b.publishedAt)
    );
    const q = query.trim().toLowerCase();
    return list.filter((a) => {
      if (category !== 'All' && a.category !== category) return false;
      if (!q) return true;
      return [a.title, a.excerpt, a.category, ...(a.tags || [])].join(' ').toLowerCase().includes(q);
    });
  }, [articles, query, category, sort]);

  // Lead story only on the unfiltered view
  const lead = !filtering ? sorted.find((a) => a.isFeatured) || sorted[0] : undefined;
  const rest = lead ? sorted.filter((a) => a.id !== lead.id) : sorted;

  useEffect(() => setVisible(PAGE_SIZE), [query, category, sort]);

  const reset = () => {
    setQuery('');
    setCategory('All');
    setSort('newest');
  };

  return (
    <>
      <SEOHead
        title="Insights: Technology, Security and Business IT"
        description="Practical articles from KJT TECHNOLOGIES on cybersecurity, software, cloud, networking and technology for businesses and schools in Uganda."
        canonicalPath="/blog"
        breadcrumbs={[
          { name: 'Home', item: '/' },
          { name: 'Insights', item: '/blog' },
        ]}
      />

      <PageHeader
        title="Insights"
        breadcrumbs={[{ label: 'Insights' }]}
        intro="Practical guidance on cybersecurity, software, infrastructure and technology trends for decision makers."
      />

      {/* Controls */}
      <section className="border-b border-line bg-white">
        <div className="container-page py-5 flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1 sm:max-w-md">
              <span className="sr-only">Search articles</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search articles"
                className="form-input pl-9"
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              Sort
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')}
                className="form-input w-auto py-2"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>
            {filtering && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
              >
                <X className="h-4 w-4" aria-hidden="true" /> Clear filters
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by category">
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
                {c === 'All' ? 'All topics' : c}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="container-page py-12 sm:py-16">
        {loading ? (
          <p className="text-ink-muted" role="status">
            Loading articles…
          </p>
        ) : sorted.length === 0 ? (
          <div className="rounded-lg border border-line bg-surface-muted p-8 text-center">
            <p className="font-semibold text-navy-900">No articles match your search.</p>
            <button type="button" onClick={reset} className="mt-3 text-sm font-semibold text-brand-600">
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {lead && (
              <article className="group grid gap-8 border-b border-line pb-12 lg:grid-cols-2 lg:items-center">
                <Link to={`/blog/${lead.slug}`} tabIndex={-1} aria-hidden="true">
                  <SmartImage
                    src={lead.coverImage}
                    alt=""
                    width={1200}
                    height={750}
                    priority
                    wrapperClassName="aspect-[16/10] rounded-lg"
                  />
                </Link>
                <div>
                  <p className="eyebrow mb-3">Featured</p>
                  <Meta post={lead} />
                  <h2 className="mt-3 text-2xl sm:text-3xl font-semibold leading-tight text-navy-900">
                    <Link to={`/blog/${lead.slug}`} className="hover:text-brand-600">
                      {lead.title}
                    </Link>
                  </h2>
                  <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-muted">{lead.excerpt}</p>
                  <Link
                    to={`/blog/${lead.slug}`}
                    className="mt-6 inline-flex font-semibold text-brand-600 hover:text-brand-700"
                  >
                    Read article →
                  </Link>
                </div>
              </article>
            )}

            <p className="mt-10 text-sm text-ink-subtle" aria-live="polite">
              {sorted.length} {sorted.length === 1 ? 'article' : 'articles'}
            </p>
            <div className="mt-6 grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {rest.slice(0, visible).map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
            {rest.length > visible && (
              <div className="mt-12 text-center">
                <button
                  type="button"
                  onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  className="rounded-md border border-slate-300 px-5 py-2.5 font-semibold text-navy-900 hover:border-navy-900"
                >
                  Load more articles
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <section className="border-t border-line bg-surface-muted">
        <div className="container-page py-12 grid gap-6 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-xl font-semibold text-navy-900">Get new articles by email</h2>
            <p className="mt-1 text-ink-muted">Occasional updates only. Unsubscribe at any time.</p>
          </div>
          <NewsletterForm theme="light" source="blog" />
        </div>
      </section>
    </>
  );
};
