/**
 * GET /sitemap.xml (vercel.json rewrites it here)
 *
 * Lists the public pages plus the content that is live right now: published
 * solutions, published projects and published articles. It reads with the
 * public anon key, so Row Level Security guarantees that drafts, archived and
 * deleted items can never appear. Pages marked "Hide from search engines" in
 * Admin → SEO are left out. Every URL uses the configured site address
 * (SITE_URL / VITE_SITE_URL), never a preview or temporary hosting URL.
 */
import { type ApiRequest, type ApiResponse, siteUrl } from './_lib/newsletter.js';
import { STATIC_ROUTES } from './_lib/staticRoutes.js';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const xmlEsc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c] as string));

async function rest(path: string): Promise<any[] | null> {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
}

const day = (v?: string | null) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '');

export default async function handler(_req: ApiRequest, res: ApiResponse & { send?: (b: string) => void }): Promise<void> {
  const site = siteUrl();
  const nowIso = new Date().toISOString();

  const [products, projects, articles, pageSeoRows, founderRows] = await Promise.all([
    rest('products?select=slug,updated_at&status=eq.published&deleted_at=is.null'),
    rest('projects?select=slug,updated_at&visibility=eq.published&project_status=neq.archived&deleted_at=is.null'),
    rest(
      `articles?select=slug,updated_at,published_at&deleted_at=is.null&or=(status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${encodeURIComponent(nowIso)}))`
    ),
    rest('site_settings?select=value&key=eq.page_seo'),
    rest('founder_profile?select=is_published,updated_at&id=eq.1'),
  ]);

  const hidden = new Set<string>();
  const pageSeo = pageSeoRows?.[0]?.value;
  if (pageSeo && typeof pageSeo === 'object') {
    for (const [path, v] of Object.entries(pageSeo as Record<string, any>)) if (v && v.noindex === true) hidden.add(path);
  }
  // The founder page is listed only while it is published (or before the table exists).
  if (founderRows && founderRows.length && founderRows[0].is_published === false) hidden.add('/founder');

  const entries: Array<{ loc: string; lastmod?: string; changefreq?: string; priority?: string }> = [];
  const add = (path: string, extra: { lastmod?: string; changefreq?: string; priority?: string } = {}) => {
    if (hidden.has(path)) return;
    entries.push({ loc: `${site}${path === '/' ? '/' : path}`, ...extra });
  };

  for (const p of STATIC_ROUTES.pages) {
    add(p.path, { changefreq: p.changefreq, priority: p.priority, lastmod: p.path === '/founder' ? day(founderRows?.[0]?.updated_at) : undefined });
  }
  for (const slug of STATIC_ROUTES.services) add(`/services/${slug}`, { changefreq: 'monthly', priority: '0.8' });
  for (const r of products || []) {
    // Skulora has its own page at /products/skulora (already listed above).
    if (SLUG.test(r.slug) && r.slug !== 'skulora') add(`/solutions/${r.slug}`, { lastmod: day(r.updated_at), priority: '0.7' });
  }
  for (const r of projects || []) if (SLUG.test(r.slug)) add(`/projects/${r.slug}`, { lastmod: day(r.updated_at), priority: '0.6' });
  // Same rule as the website: database articles once any exist, otherwise the bundled ones.
  if (articles && articles.length) {
    for (const r of articles) if (SLUG.test(r.slug)) add(`/blog/${r.slug}`, { lastmod: day(r.updated_at || r.published_at), priority: '0.6' });
  } else {
    for (const a of STATIC_ROUTES.bundledArticles) add(`/blog/${a.slug}`, { lastmod: day(a.lastmod), priority: '0.5' });
  }

  const body = entries
    .map(
      (e) =>
        `  <url>\n    <loc>${xmlEsc(e.loc)}</loc>` +
        (e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : '') +
        (e.changefreq ? `\n    <changefreq>${e.changefreq}</changefreq>` : '') +
        (e.priority ? `\n    <priority>${e.priority}</priority>` : '') +
        `\n  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
  res.status(200);
  if (typeof res.send === 'function') res.send(xml);
  else (res as any).end(xml);
}
