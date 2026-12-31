/**
 * KJT CMS — website content sections (public.site_settings) and FAQs.
 * The public site reads these through src/lib/siteContent.tsx.
 */
import { db, check } from './db';
import { DEFAULT_CONTENT, mergeSection, normalisePageSeo, type PageSeoMap, type SectionKey, type SiteContent } from '../../lib/siteContent';
import { faqData } from '../../data/faqData';

export interface SectionState<K extends SectionKey = SectionKey> {
  value: SiteContent[K];
  customised: boolean;
  updatedAt: string | null;
}

export async function loadSections(): Promise<{ [K in SectionKey]: SectionState<K> }> {
  const rows = check(await db().from('site_settings').select('key,value,updated_at')) || [];
  const byKey = new Map<string, any>(rows.map((r: any) => [r.key, r]));
  const out: Record<string, SectionState> = {};
  for (const key of Object.keys(DEFAULT_CONTENT) as SectionKey[]) {
    const row = byKey.get(key);
    out[key] = { value: mergeSection(key, row?.value), customised: Boolean(row), updatedAt: row?.updated_at || null };
  }
  return out as { [K in SectionKey]: SectionState<K> };
}

export async function saveSection<K extends SectionKey>(key: K, value: SiteContent[K]): Promise<string> {
  const { data: auth } = await db().auth.getUser();
  const row = check(
    await db()
      .from('site_settings')
      .upsert({ key, value, updated_by: auth.user?.id || null }, { onConflict: 'key' })
      .select('updated_at')
      .single(),
    'The section could not be saved.'
  );
  return row.updated_at;
}

/** Removes the stored version so the website shows the original default text again. */
export async function resetSection(key: SectionKey): Promise<void> {
  check(await db().from('site_settings').delete().eq('key', key));
}

// ---------------------------------------------------------------------
// FAQs
// ---------------------------------------------------------------------
export interface Faq {
  id: string;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  isPublished: boolean;
}

const rowToFaq = (r: any): Faq => ({
  id: r.id,
  question: r.question,
  answer: r.answer,
  category: r.category,
  sortOrder: r.sort_order,
  isPublished: r.is_published,
});

export async function listFaqs(): Promise<Faq[]> {
  return (check(await db().from('faqs').select('*').order('sort_order').order('created_at')) || []).map(rowToFaq);
}

export async function saveFaq(f: Omit<Faq, 'id'>, id?: string): Promise<Faq> {
  const row = { question: f.question.trim(), answer: f.answer.trim(), category: f.category.trim() || 'General', sort_order: f.sortOrder, is_published: f.isPublished };
  const res = id ? await db().from('faqs').update(row).eq('id', id).select('*').single() : await db().from('faqs').insert(row).select('*').single();
  return rowToFaq(check(res, 'The question could not be saved.'));
}

export async function deleteFaq(id: string): Promise<void> {
  check(await db().from('faqs').delete().eq('id', id).select('id').single());
}

export async function reorderFaqs(ids: string[]): Promise<void> {
  await Promise.all(ids.map((id, i) => db().from('faqs').update({ sort_order: (i + 1) * 10 }).eq('id', id).then((r) => check(r))));
}

/** Copies the built-in FAQ list into the database so it can be edited. */
export async function importBuiltInFaqs(): Promise<number> {
  const rows = faqData.map((f, i) => ({ question: f.question, answer: f.answer, category: f.category, sort_order: (i + 1) * 10, is_published: true }));
  check(await db().from('faqs').insert(rows));
  return rows.length;
}

// ---------------------------------------------------------------------
// Per-page SEO overrides (site_settings key "page_seo", Admin → SEO)
// ---------------------------------------------------------------------
export async function loadPageSeo(): Promise<{ value: PageSeoMap; updatedAt: string | null }> {
  const row = check(await db().from('site_settings').select('value,updated_at').eq('key', 'page_seo').maybeSingle());
  return { value: normalisePageSeo(row?.value), updatedAt: row?.updated_at || null };
}

export async function savePageSeo(value: PageSeoMap): Promise<string> {
  const { data: auth } = await db().auth.getUser();
  const row = check(
    await db()
      .from('site_settings')
      .upsert({ key: 'page_seo', value: normalisePageSeo(value), updated_by: auth.user?.id || null }, { onConflict: 'key' })
      .select('updated_at')
      .single(),
    'The page settings could not be saved.'
  );
  return row.updated_at;
}
