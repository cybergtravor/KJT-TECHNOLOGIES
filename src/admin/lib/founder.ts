/**
 * KJT CMS — founder profile (draft / publish).
 * All calls go through SECURITY DEFINER functions that check the caller is
 * an administrator (supabase/migration_founder_v1.sql); RLS remains the
 * security boundary, the UI only mirrors it.
 */
import { db, friendlyError } from './db';
import { type FounderContent, normaliseFounder } from '../../lib/founder';

export interface FounderAdminState {
  draft: FounderContent;
  published: FounderContent | null;
  isPublished: boolean;
  publishedAt: string | null;
  draftUpdatedAt: string | null;
  updatedAt: string | null;
  hasUnpublishedChanges: boolean;
  /** True when no row exists yet (migration applied but nothing saved). */
  isNew: boolean;
}

const MISSING_FN = /founder_profile_admin|does not exist|PGRST202|42883/i;

export async function loadFounderAdmin(): Promise<FounderAdminState> {
  const { data, error } = await db().rpc('founder_profile_admin');
  if (error) {
    if (MISSING_FN.test(`${(error as any).code} ${error.message}`)) {
      throw new Error('The founder profile tables are not installed yet. Apply supabase/migration_founder_v1.sql in Supabase, then reload.');
    }
    throw new Error(friendlyError(error, 'The founder profile could not be loaded.'));
  }
  if (!data) {
    return { draft: normaliseFounder(null), published: null, isPublished: false, publishedAt: null, draftUpdatedAt: null, updatedAt: null, hasUnpublishedChanges: true, isNew: true };
  }
  return {
    draft: normaliseFounder(data.draft),
    published: data.published ? normaliseFounder(data.published) : null,
    isPublished: Boolean(data.is_published),
    publishedAt: data.published_at ?? null,
    draftUpdatedAt: data.draft_updated_at ?? null,
    updatedAt: data.updated_at ?? null,
    hasUnpublishedChanges: Boolean(data.has_unpublished_changes),
    isNew: false,
  };
}

/** Saves the draft; refuses if someone else saved since `expected`. Returns the new draft timestamp. */
export async function saveFounderDraft(content: FounderContent, expected: string | null): Promise<string> {
  const { data, error } = await db().rpc('save_founder_draft', { p_draft: content, p_expected: expected });
  if (error) {
    // Our own validation / conflict / permission messages are already written for people.
    const code = String((error as any).code || '');
    if (code === 'PT409' || code === '22023' || code === '42501') throw new Error(error.message);
    throw new Error(friendlyError(error, 'The founder profile could not be saved.'));
  }
  return data as string;
}

export async function publishFounder(): Promise<string> {
  const { data, error } = await db().rpc('publish_founder_profile');
  if (error) throw new Error(friendlyError(error, 'The founder profile could not be published.'));
  return data as string;
}

export async function unpublishFounder(): Promise<void> {
  const { error } = await db().rpc('unpublish_founder_profile');
  if (error) throw new Error(friendlyError(error, 'The founder profile could not be unpublished.'));
}

/** Options for the portfolio pickers: existing products and projects, never duplicated. */
export async function listPortfolioOptions(): Promise<Array<{ kind: 'product' | 'project'; ref: string; label: string; state: string }>> {
  const client = db();
  const [products, projects] = await Promise.all([
    client.from('products').select('slug,name,status').is('deleted_at', null).order('sort_order'),
    client.from('projects').select('slug,title,visibility,project_status').is('deleted_at', null).order('title'),
  ]);
  return [
    ...((products.data as any[]) || []).map((p) => ({ kind: 'product' as const, ref: p.slug, label: p.name, state: p.status === 'published' ? 'Published' : 'Not published' })),
    ...((projects.data as any[]) || []).map((p) => ({
      kind: 'project' as const, ref: p.slug, label: p.title,
      state: p.visibility === 'published' && p.project_status !== 'archived' ? 'Published' : 'Not published',
    })),
  ];
}

/** Published articles for the insights / related-article pickers. */
export async function listArticleOptions(): Promise<Array<{ slug: string; title: string; author: string; status: string }>> {
  const { data } = await db().from('articles').select('slug,title,author_name,status').is('deleted_at', null).order('published_at', { ascending: false });
  return ((data as any[]) || []).map((a) => ({ slug: a.slug, title: a.title, author: a.author_name || '', status: a.status }));
}
