/**
 * ADMIN — ARTICLES & NEWS
 * Database-backed article management: search, status/category filters,
 * sorting, pagination, publish/unpublish, duplicate, recycle bin.
 * Also offers to import articles that the previous CMS version saved only
 * in this browser's local storage.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Copy, Eye, EyeOff, ExternalLink, FileText, Globe, Pencil, Plus, RotateCcw, Trash2, UploadCloud } from 'lucide-react';
import { Alert, Badge, Btn, EmptyState, PageHeader, Pagination, SearchInput, SelectInput, SkeletonRows, Tabs, fmtDate, timeAgo } from '../../admin/ui';
import { ActionMenu } from '../../admin/ui/menu';
import { useConfirm, useToast } from '../../admin/ui/feedback';
import {
  type AdminArticle,
  type ArticleListQuery,
  deleteArticlePermanently,
  duplicateArticle,
  findBrowserOnlyArticles,
  importBrowserArticle,
  isLive,
  listArticleCategories,
  listArticles,
  restoreArticle,
  setArticleStatus,
  trashArticle,
} from '../../admin/lib/articles';
import type { BlogPostItem } from '../../types';

const PAGE_SIZE = 12;

export const ArticleStatusBadge: React.FC<{ a: AdminArticle }> = ({ a }) => {
  if (a.deletedAt) return <Badge tone="red">In recycle bin</Badge>;
  if (a.status === 'published') return <Badge tone="green">Published</Badge>;
  if (a.status === 'scheduled')
    return isLive(a) ? <Badge tone="green">Published (scheduled)</Badge> : <Badge tone="blue">Scheduled · {fmtDate(a.scheduledFor, true)}</Badge>;
  return <Badge>Draft</Badge>;
};

export const AdminArticlesPage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [query, setQuery] = useState<ArticleListQuery>({ view: 'active', search: '', status: 'all', category: 'all', sort: 'newest', page: 1, pageSize: PAGE_SIZE });
  const [rows, setRows] = useState<AdminArticle[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ active: 0, trash: 0 });
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [browserOnly, setBrowserOnly] = useState<BlogPostItem[]>([]);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    listArticleCategories().then(setCategories).catch(() => undefined);
    findBrowserOnlyArticles().then(setBrowserOnly).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await listArticles(query);
      setRows(r.items);
      setTotal(r.total);
      const [a, t] = await Promise.all([listArticles({ view: 'active', page: 1, pageSize: 1 }), listArticles({ view: 'trash', page: 1, pageSize: 1 })]);
      setCounts({ active: a.total, trash: t.total });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = window.setTimeout(load, query.search ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [load, query.search]);

  const set = (p: Partial<ArticleListQuery>) => setQuery((q) => ({ ...q, page: 1, ...p }));
  const run = async (fn: () => Promise<unknown>, ok: string, detail?: string) => {
    try {
      await fn();
      toast.success(ok, detail);
      await load();
    } catch (e: any) {
      toast.error('Action failed', e.message);
    }
  };

  const importAll = async () => {
    setImporting(true);
    let done = 0;
    const failed: string[] = [];
    for (const a of browserOnly) {
      try {
        await importBrowserArticle(a);
        done++;
      } catch (e: any) {
        failed.push(`${a.title}: ${e.message}`);
      }
    }
    setImporting(false);
    if (done) toast.success(`${done} article${done === 1 ? '' : 's'} imported as drafts`, 'Review each one, then publish.');
    if (failed.length) toast.error('Some articles could not be imported', failed.join(' · '));
    setBrowserOnly(await findBrowserOnlyArticles().catch(() => []));
    load();
  };

  const actionsFor = (a: AdminArticle) =>
    query.view === 'trash'
      ? [
          { label: 'Restore as draft', icon: <RotateCcw className="h-4 w-4" />, onSelect: () => run(() => restoreArticle(a.id), 'Article restored as a draft') },
          'divider' as const,
          {
            label: 'Delete permanently',
            icon: <Trash2 className="h-4 w-4" />,
            tone: 'danger' as const,
            onSelect: async () => {
              if (
                await confirm({
                  title: 'Delete this article permanently?',
                  message: <>“{a.title}” will be removed forever. This cannot be undone.</>,
                  confirmLabel: 'Delete permanently',
                  tone: 'danger',
                  requireText: 'DELETE',
                })
              )
                run(() => deleteArticlePermanently(a.id), 'Article deleted permanently');
            },
          },
        ]
      : [
          { label: 'Edit', icon: <Pencil className="h-4 w-4" />, onSelect: () => navigate(`/admin/articles/edit/${a.id}`) },
          { label: isLive(a) ? 'View on website' : 'Preview', icon: isLive(a) ? <ExternalLink className="h-4 w-4" /> : <Eye className="h-4 w-4" />, onSelect: () => window.open(`/blog/${a.slug}`, '_blank', 'noopener') },
          { label: 'Duplicate as draft', icon: <Copy className="h-4 w-4" />, onSelect: () => run(() => duplicateArticle(a.id), 'Duplicate created', 'The copy is saved as a draft.') },
          'divider' as const,
          {
            label: 'Publish now',
            icon: <Globe className="h-4 w-4" />,
            hidden: a.status === 'published',
            onSelect: () => {
              if (!a.coverImage || !a.excerpt) return toast.error('Not ready to publish', 'Open the article and add a featured image and summary first.');
              run(() => setArticleStatus(a.id, 'published'), 'Article published', 'It now appears on the Insights page.');
            },
          },
          { label: 'Unpublish', icon: <EyeOff className="h-4 w-4" />, hidden: a.status === 'draft', onSelect: () => run(() => setArticleStatus(a.id, 'draft'), 'Article unpublished', 'It is no longer visible on the website.') },
          'divider' as const,
          {
            label: 'Move to recycle bin',
            icon: <Trash2 className="h-4 w-4" />,
            tone: 'danger' as const,
            onSelect: async () => {
              if (await confirm({ title: 'Move to recycle bin?', message: <>“{a.title}” will be unpublished. You can restore it later.</>, confirmLabel: 'Move to recycle bin', tone: 'danger' }))
                run(() => trashArticle(a.id), 'Moved to recycle bin');
            },
          },
        ];

  return (
    <div>
      <PageHeader
        title="Articles & news"
        description="Published articles appear on the Insights page (/blog). Drafts and scheduled articles stay hidden until their time."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Articles & news' }]}
        actions={<Btn variant="primary" to="/admin/articles/new" icon={<Plus className="h-4 w-4" />}>New article</Btn>}
      />

      {browserOnly.length > 0 && (
        <Alert tone="amber" className="mb-5" title={`${browserOnly.length} article${browserOnly.length === 1 ? ' was' : 's were'} saved only in this browser`}>
          <p>The previous CMS version stored these in this browser instead of the database, so visitors could not see them. Import them as drafts to keep them.</p>
          <Btn className="mt-3" size="sm" variant="primary" icon={<UploadCloud className="h-4 w-4" />} loading={importing} onClick={importAll}>
            Import to database
          </Btn>
        </Alert>
      )}

      <Tabs tabs={[{ id: 'active', label: 'All articles', count: counts.active }, { id: 'trash', label: 'Recycle bin', count: counts.trash }]} active={query.view} onChange={(v) => set({ view: v as ArticleListQuery['view'] })} />

      <div className="rounded-lg border border-line bg-white">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[1fr_190px_190px_180px]">
          <SearchInput value={query.search || ''} onChange={(v) => set({ search: v })} placeholder="Search titles and summaries" label="Search articles" />
          <SelectInput label="Filter by status" value={query.status} onChange={(e) => set({ status: e.target.value as ArticleListQuery['status'] })} options={[{ value: 'all', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }, { value: 'scheduled', label: 'Scheduled' }]} />
          <SelectInput label="Filter by category" value={query.category} onChange={(e) => set({ category: e.target.value })} options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]} />
          <SelectInput label="Sort" value={query.sort} onChange={(e) => set({ sort: e.target.value as ArticleListQuery['sort'] })} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'updated', label: 'Recently updated' }, { value: 'title', label: 'Title A–Z' }]} />
        </div>
        {error && <Alert className="m-4">{error}</Alert>}
        {loading && rows.length === 0 ? (
          <SkeletonRows />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" />}
            title={query.view === 'trash' ? 'The recycle bin is empty' : query.search || query.status !== 'all' || query.category !== 'all' ? 'No articles match these filters' : 'No articles in the database yet'}
            action={query.view === 'active' && <Btn variant="primary" to="/admin/articles/new" icon={<Plus className="h-4 w-4" />}>Write an article</Btn>}
          >
            {query.view === 'active' && !query.search && 'Until you publish your own, the Insights page shows the built-in sample articles.'}
          </EmptyState>
        ) : (
          <>
            <div className={`relative hidden overflow-x-auto md:block ${loading ? 'opacity-60' : ''}`}>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                  <tr>
                    <th scope="col" className="px-4 py-3">Article</th>
                    <th scope="col" className="px-4 py-3">Category</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Date</th>
                    <th scope="col" className="px-4 py-3">Updated</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {a.coverImage ? <img src={a.coverImage} alt="" className="h-11 w-16 flex-shrink-0 rounded bg-slate-100 object-cover" /> : <div className="h-11 w-16 flex-shrink-0 rounded bg-slate-100" />}
                          <div className="min-w-0">
                            {query.view === 'trash' ? (
                              <span className="font-medium text-navy-900">{a.title}</span>
                            ) : (
                              <Link to={`/admin/articles/edit/${a.id}`} className="font-medium text-navy-900 hover:text-brand-700 hover:underline">{a.title}</Link>
                            )}
                            <p className="mt-0.5 truncate text-xs text-ink-subtle">
                              {a.authorName}
                              {a.tags.length > 0 && ` · ${a.tags.slice(0, 3).join(', ')}`}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{a.category || '—'}</td>
                      <td className="px-4 py-3"><ArticleStatusBadge a={a} /></td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{fmtDate(a.publishedAt)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{timeAgo(a.updatedAt)}</td>
                      <td className="px-4 py-3 text-right"><ActionMenu label={`Actions for ${a.title}`} actions={actionsFor(a)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {rows.map((a) => (
                <li key={a.id} className="flex gap-3 p-4">
                  {a.coverImage ? <img src={a.coverImage} alt="" className="h-16 w-20 flex-shrink-0 rounded bg-slate-100 object-cover" /> : <div className="h-16 w-20 flex-shrink-0 rounded bg-slate-100" />}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium leading-snug text-navy-900">{a.title}</p>
                    <p className="mt-0.5 text-xs text-ink-subtle">{a.category} · {fmtDate(a.publishedAt)}</p>
                    <div className="mt-1.5"><ArticleStatusBadge a={a} /></div>
                  </div>
                  <ActionMenu label={`Actions for ${a.title}`} actions={actionsFor(a)} />
                </li>
              ))}
            </ul>
            <Pagination page={query.page} pageSize={PAGE_SIZE} total={total} onPage={(page) => setQuery((q) => ({ ...q, page }))} />
          </>
        )}
      </div>
    </div>
  );
};
