/**
 * GET /api/social-preview?type=project|article|founder&slug=…
 *
 * Social networks and messaging apps (WhatsApp, Facebook, LinkedIn, X,
 * Telegram, Slack…) do not run JavaScript, so they cannot see the tags the
 * React app sets. vercel.json routes ONLY their crawlers (matched by
 * User-Agent) for /projects/:slug and /blog/:slug to this function, which
 * returns a tiny HTML page with the correct title, description and image.
 * Visitors and search engines that render JavaScript get the normal site.
 *
 * Reads with the public anon key — Row Level Security guarantees that only
 * published content can ever be returned here.
 */
import { type ApiRequest, type ApiResponse, siteUrl } from './_lib/newsletter.js';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const esc = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

interface Preview {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  path: string;
  type: 'website' | 'article' | 'profile';
}

async function fetchRow(table: string, query: string): Promise<any | null> {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
  if (!url || !key) return null;
  const res = await fetch(`${url}/rest/v1/${table}?${query}&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const rows = (await res.json().catch(() => [])) as any[];
  return rows[0] || null;
}

async function loadPreview(type: string, slug: string): Promise<Preview | null> {
  if (type === 'project') {
    const r = await fetchRow(
      'projects',
      `slug=eq.${slug}&visibility=eq.published&project_status=neq.archived&deleted_at=is.null` +
        '&select=title,slug,short_description,seo_title,seo_description,cover_image_url,cover_image_alt'
    );
    if (!r) return null;
    return {
      title: r.seo_title || `${r.title} | KJT TECHNOLOGIES`,
      description: r.seo_description || r.short_description || '',
      image: r.cover_image_url || '',
      imageAlt: r.cover_image_alt || r.title,
      path: `/projects/${r.slug}`,
      type: 'website',
    };
  }
  if (type === 'founder') {
    // Only the published profile; the draft column is not readable with the anon key.
    const r = await fetchRow('founder_profile', 'id=eq.1&is_published=eq.true&select=published');
    const c = r?.published;
    if (!c || typeof c !== 'object') return null;
    const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const name = s(c.fullName, 120) || 'Founder';
    return {
      title: s(c.seo?.title, 120) || `${name} — Founder of KJT TECHNOLOGIES`,
      description: s(c.seo?.description, 300) || s(c.heroDescription, 300),
      image: s(c.seo?.imageUrl, 500) || s(c.portrait?.url, 500),
      imageAlt: s(c.seo?.imageAlt, 200) || s(c.portrait?.alt, 200) || name,
      path: '/founder',
      type: 'profile' as Preview['type'],
    };
  }
  if (type === 'article') {
    const r = await fetchRow('articles', `slug=eq.${slug}&status=eq.published&select=title,slug,excerpt,seo_title,meta_description,cover_image,image_alt`);
    if (!r) return null;
    return {
      title: r.seo_title || `${r.title} | KJT TECHNOLOGIES`,
      description: r.meta_description || r.excerpt || '',
      image: r.cover_image || '',
      imageAlt: r.image_alt || r.title,
      path: `/blog/${r.slug}`,
      type: 'article',
    };
  }
  return null;
}

export default async function handler(req: ApiRequest, res: ApiResponse & { send?: (b: string) => void }): Promise<void> {
  const q = req.query || {};
  const type = String(Array.isArray(q.type) ? q.type[0] : q.type || '');
  const slug = String(Array.isArray(q.slug) ? q.slug[0] : q.slug || '').toLowerCase();
  const site = siteUrl();

  let preview: Preview | null = null;
  if (SLUG.test(slug) && slug.length <= 200) {
    try {
      preview = await loadPreview(type, slug);
    } catch (err) {
      console.error('[social-preview] lookup failed:', (err as Error)?.message);
    }
  }

  const p: Preview = preview || {
    title: 'KJT TECHNOLOGIES | Software, Cybersecurity and IT Solutions in Uganda',
    description: 'Websites and business software, cybersecurity, networking, CCTV and IT support for organisations in Uganda.',
    image: `${site}/images/branding/og-image.jpg`,
    imageAlt: 'KJT TECHNOLOGIES',
    path: type === 'project' ? '/projects' : type === 'founder' ? '/' : '/blog',
    type: 'website',
  };
  const image = /^https:\/\//.test(p.image) ? p.image : `${site}/images/branding/og-image.jpg`;
  const url = `${site}${p.path}`;

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:site_name" content="KJT TECHNOLOGIES">
<meta property="og:type" content="${p.type}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:alt" content="${esc(p.imageAlt)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.title)}">
<meta name="twitter:description" content="${esc(p.description)}">
<meta name="twitter:image" content="${esc(image)}">
</head><body><h1>${esc(p.title)}</h1><p>${esc(p.description)}</p><p><a href="${esc(url)}">${esc(url)}</a></p></body></html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', preview ? 'public, s-maxage=300, stale-while-revalidate=600' : 'no-store');
  res.status(preview ? 200 : 404);
  if (typeof res.send === 'function') res.send(html);
  else (res as any).end(html);
}
