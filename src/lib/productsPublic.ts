/**
 * =====================================================================
 * SOLUTIONS — PUBLIC DATA ACCESS
 * =====================================================================
 * Reads KJT's own products (e.g. Skulora) from public.products, managed in
 * CMS → Website → Solutions. Row Level Security only returns rows that are
 * published and not deleted; the same filters are applied here so that a
 * signed-in administrator sees exactly what visitors see.
 *
 * Results carry an explicit `error` so pages can tell "nothing published"
 * apart from "could not load" — a failure is never shown as an empty list.
 * =====================================================================
 */
import { supabase, isSupabaseConfigured } from './supabase';

export interface SolutionFeature {
  title: string;
  text: string;
}

export interface Solution {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  summary: string | null;
  description: string | null;
  category: string | null;
  audience: string | null;
  features: SolutionFeature[];
  imageUrl: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
  ctaLabel: string | null;
  isFeatured: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
}

export type LoadResult<T> = { data: T; error: null } | { data: null; error: string };

const COLUMNS =
  'id, slug, name, tagline, summary, description, category, audience, features, image_url, logo_url, website_url, cta_label, is_featured, seo_title, seo_description';

type Row = Record<string, unknown>;

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);

/** Only https links are rendered for external product websites. */
const safeUrl = (v: unknown) => {
  const s = str(v);
  return s && /^https:\/\//i.test(s) ? s : null;
};

const toSolution = (r: Row): Solution => ({
  id: String(r.id),
  slug: String(r.slug),
  name: String(r.name),
  tagline: str(r.tagline),
  summary: str(r.summary),
  description: str(r.description),
  category: str(r.category),
  audience: str(r.audience),
  features: Array.isArray(r.features)
    ? (r.features as SolutionFeature[]).filter((f) => f && typeof f.title === 'string' && f.title.trim())
    : [],
  imageUrl: str(r.image_url),
  logoUrl: str(r.logo_url),
  websiteUrl: safeUrl(r.website_url),
  ctaLabel: str(r.cta_label),
  isFeatured: Boolean(r.is_featured),
  seoTitle: str(r.seo_title),
  seoDescription: str(r.seo_description),
});

const NOT_CONFIGURED = 'The website database is not configured.';

/** Missing table (migration not yet applied) is reported as "nothing published", not as a failure. */
const isMissingTable = (msg: string, code?: string) => code === '42P01' || code === 'PGRST205' || /does not exist|schema cache/i.test(msg);

export async function fetchPublishedSolutions(): Promise<LoadResult<Solution[]>> {
  if (!isSupabaseConfigured() || !supabase) return { data: null, error: NOT_CONFIGURED };
  const { data, error } = await supabase
    .from('products')
    .select(COLUMNS)
    .eq('status', 'published')
    .is('deleted_at', null)
    .order('is_featured', { ascending: false })
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) {
    if (isMissingTable(error.message, error.code)) return { data: [], error: null };
    console.warn('[solutions] could not load:', error.message);
    return { data: null, error: 'Our solutions could not be loaded right now. Please refresh the page or try again shortly.' };
  }
  return { data: (data || []).map((r) => toSolution(r as Row)), error: null };
}

export async function fetchPublishedSolution(slug: string): Promise<LoadResult<Solution | null>> {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return { data: null, error: null };
  if (!isSupabaseConfigured() || !supabase) return { data: null, error: NOT_CONFIGURED };
  const { data, error } = await supabase
    .from('products')
    .select(COLUMNS)
    .eq('slug', slug)
    .eq('status', 'published')
    .is('deleted_at', null)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error.message, error.code)) return { data: null, error: null };
    console.warn('[solutions] could not load solution:', error.message);
    return { data: null, error: 'This page could not be loaded right now. Please refresh the page or try again shortly.' };
  }
  return { data: data ? toSolution(data as Row) : null, error: null };
}

/** Public URL of a solution. SKULORA has its own product page at /products/skulora. */
export const solutionPath = (slug: string): string =>
  slug === 'skulora' ? '/products/skulora' : `/solutions/${slug}`;
