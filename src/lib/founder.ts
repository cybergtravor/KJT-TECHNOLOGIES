/**
 * =====================================================================
 * FOUNDER PORTFOLIO — CONTENT MODEL AND PUBLIC DATA ACCESS
 * =====================================================================
 * The founder page (/founder) is driven by one document stored in
 * public.founder_profile. Administrators edit a draft in the CMS
 * (/admin/founder) and publish it; visitors only ever receive the
 * published copy (column grants + Row Level Security, see
 * supabase/migration_founder_v1.sql).
 *
 * Products and projects are NOT copied here: portfolio items point at
 * existing rows in public.products / public.projects by slug, so the
 * portfolio CMS stays the single source for screenshots, technologies,
 * links and status. Only founder-specific notes (his role, chosen
 * capabilities, related articles, order) live in this document.
 * =====================================================================
 */
import { supabase, isSupabaseConfigured } from './supabase';
import { FOUNDER_DEFAULTS } from '../data/founderDefaults';
import { type Project, PROJECT_COLUMNS, rowToProject } from './projectsPublic';
import { type Solution, fetchPublishedSolutions } from './productsPublic';

export interface FounderPortrait {
  /** 4:5 portrait crop used in the hero. */
  url: string;
  /** 1:1 crop used for avatars, author boxes and structured data. */
  squareUrl: string;
  alt: string;
  mediaId?: string | null;
}

export interface FounderSection {
  id: string;
  heading: string;
  /** Sanitised rich text (HTML). */
  html: string;
  visible: boolean;
}

export interface FounderTimelineItem {
  id: string;
  title: string;
  /** Free text: a year, a date or a range ("2025", "2024 – present"). Empty = no date shown. */
  date: string;
  description: string;
  visible: boolean;
}

export interface FounderPortfolioItem {
  id: string;
  kind: 'product' | 'project';
  /** Slug of the products/projects row. */
  ref: string;
  /** Katumba's role on this item. Empty = not shown. */
  role: string;
  /** Optional override of the key capabilities shown on the founder page. */
  capabilities: string[];
  /** Optional honest status label shown instead of the record's own status, e.g. "In development". */
  statusLabel: string;
  /** Optional live demonstration link (https). */
  demoUrl: string;
  relatedArticleSlugs: string[];
  featured: boolean;
  visible: boolean;
}

export type InterestIcon =
  | 'code' | 'globe' | 'smartphone' | 'sparkles' | 'database' | 'shield' | 'fingerprint'
  | 'briefcase' | 'workflow' | 'graduation' | 'trending' | 'cpu' | 'cloud' | 'lock' | 'book' | 'lightbulb';

export interface FounderInterest {
  id: string;
  label: string;
  icon: InterestIcon;
}

export interface FounderInterestGroup {
  id: string;
  category: string;
  items: FounderInterest[];
}

export interface FounderActivity {
  id: string;
  title: string;
  description: string;
  date: string;
  visible: boolean;
}

export type FounderBlock = 'about' | 'timeline' | 'portfolio' | 'interests' | 'teaching' | 'insights' | 'contact';

export interface FounderContent {
  fullName: string;
  /** Short professional title, e.g. "Founder, KJT TECHNOLOGIES". */
  title: string;
  /** Identity badges shown in the hero. */
  roles: string[];
  headline: string;
  heroDescription: string;
  portrait: FounderPortrait | null;
  aboutHeading: string;
  sections: FounderSection[];
  motto: string;
  timeline: FounderTimelineItem[];
  portfolioIntro: string;
  portfolio: FounderPortfolioItem[];
  interestsIntro: string;
  interests: FounderInterestGroup[];
  teaching: { intro: string; focus: string[]; activities: FounderActivity[] };
  insights: { intro: string; articleSlugs: string[] };
  contact: { heading: string; text: string; whatsappNumber: string; whatsappMessage: string; email: string; showForm: boolean };
  seo: { title: string; description: string; imageUrl: string; imageAlt: string; canonicalPath: string; noindex: boolean };
  visibility: Record<FounderBlock, boolean>;
}

export const FOUNDER_PATH = '/founder';

/** Builds a WhatsApp click-to-chat link (works on desktop and mobile). */
export function whatsappLink(number: string, message: string): string {
  const digits = (number || '').replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `256${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = <T,>(v: unknown, fallback: T[]): T[] => (Array.isArray(v) ? (v as T[]) : fallback);
const s = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);

/**
 * Normalises a stored document against the current model so older or
 * partial documents never crash the page. Missing keys take defaults;
 * present-but-empty values are respected (the editor chose them).
 */
export function normaliseFounder(raw: unknown): FounderContent {
  const d = FOUNDER_DEFAULTS;
  if (!isObj(raw)) return structuredClone(d);
  const r = raw;
  const p = isObj(r.portrait) && s(r.portrait.url) ? (r.portrait as FounderPortrait) : null;
  return {
    fullName: s(r.fullName, d.fullName),
    title: s(r.title, d.title),
    roles: arr<string>(r.roles, d.roles).filter((x) => typeof x === 'string'),
    headline: s(r.headline, d.headline),
    heroDescription: s(r.heroDescription, d.heroDescription),
    portrait: p ? { url: s(p.url), squareUrl: s(p.squareUrl) || s(p.url), alt: s(p.alt), mediaId: p.mediaId ?? null } : null,
    aboutHeading: s(r.aboutHeading, d.aboutHeading),
    sections: arr<FounderSection>(r.sections, d.sections).filter(isObj).map((x) => ({ id: s(x.id), heading: s(x.heading), html: s(x.html), visible: x.visible !== false })),
    motto: s(r.motto, d.motto),
    timeline: arr<FounderTimelineItem>(r.timeline, d.timeline).filter(isObj).map((x) => ({ id: s(x.id), title: s(x.title), date: s(x.date), description: s(x.description), visible: x.visible !== false })),
    portfolioIntro: s(r.portfolioIntro, d.portfolioIntro),
    portfolio: arr<FounderPortfolioItem>(r.portfolio, d.portfolio).filter(isObj).map((x) => ({
      id: s(x.id), kind: x.kind === 'product' ? 'product' : 'project', ref: s(x.ref), role: s(x.role),
      capabilities: arr<string>(x.capabilities, []), statusLabel: s(x.statusLabel), demoUrl: s(x.demoUrl),
      relatedArticleSlugs: arr<string>(x.relatedArticleSlugs, []), featured: !!x.featured, visible: x.visible !== false,
    })),
    interestsIntro: s(r.interestsIntro, d.interestsIntro),
    interests: arr<FounderInterestGroup>(r.interests, d.interests).filter(isObj).map((g) => ({ id: s(g.id), category: s(g.category), items: arr<FounderInterest>(g.items, []).filter(isObj).map((i) => ({ id: s(i.id), label: s(i.label), icon: (s(i.icon) || 'lightbulb') as InterestIcon })) })),
    teaching: isObj(r.teaching)
      ? { intro: s(r.teaching.intro, d.teaching.intro), focus: arr<string>(r.teaching.focus, d.teaching.focus), activities: arr<FounderActivity>(r.teaching.activities, []).filter(isObj).map((a) => ({ id: s(a.id), title: s(a.title), description: s(a.description), date: s(a.date), visible: a.visible !== false })) }
      : structuredClone(d.teaching),
    insights: isObj(r.insights) ? { intro: s(r.insights.intro, d.insights.intro), articleSlugs: arr<string>(r.insights.articleSlugs, []) } : structuredClone(d.insights),
    contact: isObj(r.contact)
      ? { heading: s(r.contact.heading, d.contact.heading), text: s(r.contact.text, d.contact.text), whatsappNumber: s(r.contact.whatsappNumber, d.contact.whatsappNumber), whatsappMessage: s(r.contact.whatsappMessage, d.contact.whatsappMessage), email: s(r.contact.email, d.contact.email), showForm: r.contact.showForm !== false }
      : structuredClone(d.contact),
    seo: isObj(r.seo)
      ? { title: s(r.seo.title, d.seo.title), description: s(r.seo.description, d.seo.description), imageUrl: s(r.seo.imageUrl), imageAlt: s(r.seo.imageAlt), canonicalPath: s(r.seo.canonicalPath, FOUNDER_PATH) || FOUNDER_PATH, noindex: !!r.seo.noindex }
      : structuredClone(d.seo),
    visibility: { ...d.visibility, ...(isObj(r.visibility) ? r.visibility : {}) },
  };
}

export interface FounderPublic {
  content: FounderContent;
  publishedAt: string | null;
  updatedAt: string | null;
}

export type FounderLoad = { status: 'ok'; data: FounderPublic } | { status: 'unpublished' } | { status: 'error'; message: string };

/** Loads the published founder profile. Visitors never receive the draft. */
export async function fetchPublishedFounder(): Promise<FounderLoad> {
  if (!isSupabaseConfigured() || !supabase) {
    // No database configured (local preview builds): show the supplied defaults.
    return { status: 'ok', data: { content: structuredClone(FOUNDER_DEFAULTS), publishedAt: null, updatedAt: null } };
  }
  const { data, error } = await supabase
    .from('founder_profile')
    .select('published, is_published, published_at, updated_at')
    .eq('id', 1)
    .maybeSingle();
  if (error) {
    // Table not created yet (migration not applied): fall back to the supplied text.
    if ((error as any).code === '42P01' || (error as any).code === 'PGRST205') {
      return { status: 'ok', data: { content: structuredClone(FOUNDER_DEFAULTS), publishedAt: null, updatedAt: null } };
    }
    return { status: 'error', message: 'The founder profile could not be loaded. Please refresh the page.' };
  }
  if (!data || !data.is_published || !data.published) return { status: 'unpublished' };
  return { status: 'ok', data: { content: normaliseFounder(data.published), publishedAt: data.published_at, updatedAt: data.updated_at } };
}

// ---------------------------------------------------------------------
// Linked records: products, projects and articles referenced by slug
// ---------------------------------------------------------------------

export interface FounderArticleCard {
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string;
  imageAlt: string;
  category: string;
  publishedAt: string | null;
}

export interface FounderRelated {
  products: Record<string, Solution>;
  projects: Record<string, Project>;
  articles: Record<string, FounderArticleCard>;
}

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))];

/** Every article slug the page can show (insights + per-item related articles). */
export function founderArticleSlugs(c: FounderContent): string[] {
  return uniq([...c.insights.articleSlugs, ...c.portfolio.flatMap((p) => p.relatedArticleSlugs)]);
}

/**
 * Loads only the published records the founder page links to. Unpublished,
 * archived or deleted records are simply absent (RLS + filters), so the page
 * never shows something the portfolio CMS has hidden.
 */
export async function fetchFounderRelated(c: FounderContent): Promise<FounderRelated> {
  const out: FounderRelated = { products: {}, projects: {}, articles: {} };
  if (!isSupabaseConfigured() || !supabase) return out;
  const projectSlugs = uniq(c.portfolio.filter((p) => p.kind === 'project').map((p) => p.ref));
  const wantsProducts = c.portfolio.some((p) => p.kind === 'product');
  const articleSlugs = founderArticleSlugs(c);

  const [projects, products, articles] = await Promise.all([
    projectSlugs.length
      ? supabase.from('projects').select(PROJECT_COLUMNS).in('slug', projectSlugs).eq('visibility', 'published').is('deleted_at', null).neq('project_status', 'archived')
      : Promise.resolve({ data: [], error: null } as any),
    wantsProducts ? fetchPublishedSolutions() : Promise.resolve({ data: [], error: null } as any),
    articleSlugs.length
      ? supabase.from('articles').select('slug,title,excerpt,cover_image,image_alt,category,published_at,status,scheduled_for').in('slug', articleSlugs).is('deleted_at', null)
      : Promise.resolve({ data: [], error: null } as any),
  ]);
  for (const r of (projects.data as any[]) || []) out.projects[r.slug] = rowToProject(r);
  for (const s of (products.data as Solution[]) || []) out.products[s.slug] = s;
  const now = Date.now();
  for (const a of (articles.data as any[]) || []) {
    const live = a.status === 'published' || (a.status === 'scheduled' && a.scheduled_for && Date.parse(a.scheduled_for) <= now);
    if (!live) continue;
    out.articles[a.slug] = {
      slug: a.slug, title: a.title || '', excerpt: a.excerpt || '', coverImage: a.cover_image || '',
      imageAlt: a.image_alt || '', category: a.category || '', publishedAt: a.published_at ?? null,
    };
  }
  return out;
}
