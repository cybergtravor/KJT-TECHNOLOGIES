/**
 * KJT CMS — articles & news administration, backed by public.articles.
 * Replaces the previous browser-localStorage store: every change is saved
 * to the database and errors are reported instead of silently ignored.
 * HTML is cleaned by the existing sanitizer before it is stored.
 */
import { db, check } from './db';
import { mapArticleRow, getLocalArticles } from '../../lib/articlesService';
import { sanitizeArticleHtml, cleanTitle, generateCleanSlug } from '../../lib/contentSanitizer';
import type { BlogPostItem } from '../../types';

export type ArticleStatus = 'draft' | 'published' | 'scheduled';

export interface AdminArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  tags: string[];
  status: ArticleStatus;
  scheduledFor: string | null;
  publishedAt: string | null;
  coverImage: string;
  imageAlt: string;
  imageCaption: string;
  seoTitle: string;
  metaDescription: string;
  authorName: string;
  authorRole: string;
  isFeatured: boolean;
  isNews: boolean;
  readTime: string;
  deletedAt: string | null;
  updatedAt: string | null;
  createdAt: string | null;
}

export const DEFAULT_ARTICLE_CATEGORIES = [
  'Cybersecurity',
  'Software Development',
  'Networking',
  'CCTV & Security',
  'Cloud & Backup',
  'IT Support',
  'Digital Transformation',
  'Company News',
];

const rowToAdmin = (r: any): AdminArticle => ({
  id: r.id,
  slug: r.slug,
  title: r.title || '',
  excerpt: r.excerpt || '',
  content: r.content || '',
  category: r.category || '',
  tags: Array.isArray(r.tags) ? r.tags : [],
  status: (r.status || 'draft') as ArticleStatus,
  scheduledFor: r.scheduled_for ?? null,
  publishedAt: r.published_at ?? null,
  coverImage: r.cover_image || '',
  imageAlt: r.image_alt || '',
  imageCaption: r.image_caption || '',
  seoTitle: r.seo_title || '',
  metaDescription: r.meta_description || '',
  authorName: r.author_name || 'KJT TECHNOLOGIES',
  authorRole: r.author_role || '',
  isFeatured: Boolean(r.is_featured),
  isNews: Boolean(r.is_news),
  readTime: r.read_time || '',
  deletedAt: r.deleted_at ?? null,
  updatedAt: r.updated_at ?? null,
  createdAt: r.created_at ?? null,
});

export const isLive = (a: Pick<AdminArticle, 'status' | 'scheduledFor' | 'deletedAt'>) =>
  !a.deletedAt && (a.status === 'published' || (a.status === 'scheduled' && !!a.scheduledFor && new Date(a.scheduledFor) <= new Date()));

export interface ArticleListQuery {
  view: 'active' | 'trash';
  search?: string;
  status?: 'all' | ArticleStatus;
  category?: string;
  sort?: 'newest' | 'oldest' | 'updated' | 'title';
  page: number;
  pageSize: number;
}

const LIST_COLUMNS =
  'id,slug,title,excerpt,category,tags,status,scheduled_for,published_at,cover_image,image_alt,author_name,is_featured,is_news,deleted_at,updated_at,created_at';

export async function listArticles(q: ArticleListQuery): Promise<{ items: AdminArticle[]; total: number }> {
  let query = db().from('articles').select(LIST_COLUMNS, { count: 'exact' });
  query = q.view === 'trash' ? query.not('deleted_at', 'is', null) : query.is('deleted_at', null);
  if (q.search?.trim()) {
    const s = q.search.trim().replace(/[%,()]/g, ' ');
    query = query.or(`title.ilike.%${s}%,excerpt.ilike.%${s}%,slug.ilike.%${s}%`);
  }
  if (q.status && q.status !== 'all') query = query.eq('status', q.status);
  if (q.category && q.category !== 'all') query = query.eq('category', q.category);
  if (q.sort === 'oldest') query = query.order('published_at', { ascending: true, nullsFirst: false });
  else if (q.sort === 'updated') query = query.order('updated_at', { ascending: false, nullsFirst: false });
  else if (q.sort === 'title') query = query.order('title', { ascending: true });
  else query = query.order('published_at', { ascending: false, nullsFirst: false }).order('updated_at', { ascending: false });
  const res = await query.range((q.page - 1) * q.pageSize, q.page * q.pageSize - 1);
  const data = check(res);
  return { items: (data || []).map(rowToAdmin), total: res.count || 0 };
}

export async function getArticle(id: string): Promise<AdminArticle | null> {
  const data = check(await db().from('articles').select('*').eq('id', id).maybeSingle());
  return data ? rowToAdmin(data) : null;
}

export async function listArticleCategories(): Promise<string[]> {
  const names = new Set(DEFAULT_ARTICLE_CATEGORIES);
  const { data } = await db().from('articles').select('category').limit(1000);
  (data || []).forEach((r: any) => r.category && names.add(r.category));
  const { data: cats } = await db().from('categories').select('name');
  (cats || []).forEach((c: any) => c.name && names.add(c.name));
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}

export async function isArticleSlugTaken(slug: string, exceptId?: string): Promise<boolean> {
  let q = db().from('articles').select('id').eq('slug', slug);
  if (exceptId) q = q.neq('id', exceptId);
  return (check(await q.limit(1)) || []).length > 0;
}

export const estimateReadTime = (html: string) => {
  const words = html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 220))} min read`;
};

export async function saveArticle(a: AdminArticle, isNew: boolean): Promise<AdminArticle> {
  const content = sanitizeArticleHtml(a.content || '', { articleTitle: a.title, promoteBoldParagraphsToHeadings: true, allowAnchorIds: true });
  const title = cleanTitle(a.title);
  const today = new Date().toISOString().slice(0, 10);
  const row: Record<string, unknown> = {
    id: a.id,
    slug: generateCleanSlug(a.slug || title),
    title,
    excerpt: a.excerpt.trim(),
    content,
    category: a.category || 'Company News',
    tags: a.tags.map((t) => cleanTitle(t.replace(/^#+/, ''))).filter(Boolean),
    status: a.status,
    scheduled_for: a.status === 'scheduled' ? a.scheduledFor : null,
    published_at:
      a.status === 'scheduled' && a.scheduledFor
        ? a.scheduledFor.slice(0, 10)
        : a.status === 'published'
        ? a.publishedAt || today
        : a.publishedAt || today,
    cover_image: a.coverImage || '',
    image_alt: a.imageAlt.trim() || null,
    image_caption: a.imageCaption.trim() || null,
    seo_title: a.seoTitle.trim() || null,
    meta_description: a.metaDescription.trim() || a.excerpt.trim() || null,
    author_name: a.authorName.trim() || 'KJT TECHNOLOGIES',
    author_role: a.authorRole.trim() || null,
    is_featured: a.isFeatured,
    is_news: a.isNews,
    read_time: estimateReadTime(content),
    updated_at: new Date().toISOString(),
  };
  const client = db();
  const res = isNew
    ? await client.from('articles').insert(row).select('*').single()
    : await client.from('articles').update(row).eq('id', a.id).select('*').single();
  return rowToAdmin(check(res, 'The article could not be saved.'));
}

export async function setArticleStatus(id: string, status: ArticleStatus): Promise<void> {
  const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
  if (status === 'published') {
    patch.scheduled_for = null;
    patch.published_at = new Date().toISOString().slice(0, 10);
  }
  check(await db().from('articles').update(patch).eq('id', id).select('id').single());
}

export async function trashArticle(id: string): Promise<void> {
  check(await db().from('articles').update({ deleted_at: new Date().toISOString(), status: 'draft' }).eq('id', id).select('id').single());
}
export async function restoreArticle(id: string): Promise<void> {
  check(await db().from('articles').update({ deleted_at: null }).eq('id', id).select('id').single());
}
export async function deleteArticlePermanently(id: string): Promise<void> {
  check(await db().from('articles').delete().eq('id', id).not('deleted_at', 'is', null).select('id').single(), 'Only articles in the recycle bin can be deleted permanently.');
}

export async function duplicateArticle(id: string): Promise<AdminArticle> {
  const src = await getArticle(id);
  if (!src) throw new Error('Article not found.');
  const suffix = Math.random().toString(36).slice(2, 6);
  return saveArticle(
    { ...src, id: newArticleId(), title: `${src.title} (copy)`, slug: `${src.slug}-copy-${suffix}`, status: 'draft', scheduledFor: null, publishedAt: null, isFeatured: false, deletedAt: null },
    true
  );
}

export const newArticleId = () => `art-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const emptyArticle = (): AdminArticle => ({
  id: newArticleId(),
  slug: '',
  title: '',
  excerpt: '',
  content: '',
  category: '',
  tags: [],
  status: 'draft',
  scheduledFor: null,
  publishedAt: null,
  coverImage: '',
  imageAlt: '',
  imageCaption: '',
  seoTitle: '',
  metaDescription: '',
  authorName: 'KJT TECHNOLOGIES',
  authorRole: '',
  isFeatured: false,
  isNews: false,
  readTime: '',
  deletedAt: null,
  updatedAt: null,
  createdAt: null,
});

// ---------------------------------------------------------------------
// Articles saved only in this browser by the previous CMS version
// ---------------------------------------------------------------------
export async function findBrowserOnlyArticles(): Promise<BlogPostItem[]> {
  const local = getLocalArticles();
  if (!local.length) return [];
  const { data } = await db().from('articles').select('id,slug');
  const ids = new Set((data || []).map((r: any) => r.id));
  const slugs = new Set((data || []).map((r: any) => r.slug));
  return local.filter((a) => !ids.has(a.id) && !slugs.has(a.slug));
}

export async function importBrowserArticle(a: BlogPostItem): Promise<void> {
  await saveArticle(
    {
      ...emptyArticle(),
      id: a.id,
      slug: a.slug,
      title: a.title,
      excerpt: a.excerpt || '',
      content: a.content || '',
      category: a.category,
      tags: a.tags || [],
      // Imported as drafts so nothing goes live without review.
      status: 'draft',
      publishedAt: a.publishedAt || null,
      coverImage: a.coverImage?.startsWith('data:') ? '' : a.coverImage || '',
      imageAlt: a.imageAlt || '',
      imageCaption: a.imageCaption || '',
      seoTitle: a.seoTitle || '',
      metaDescription: a.metaDescription || '',
      authorName: a.author?.name || 'KJT TECHNOLOGIES',
      authorRole: a.author?.role || '',
      isFeatured: Boolean(a.isFeatured),
      isNews: Boolean(a.isNews),
    },
    true
  );
}

export { mapArticleRow };
