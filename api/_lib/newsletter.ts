/**
 * =====================================================================
 * NEWSLETTER — SHARED SERVER-SIDE HELPERS (Vercel Functions)
 * =====================================================================
 * Files inside api/_lib are NOT exposed as endpoints (leading underscore).
 *
 * Storage : Supabase table public.newsletter_subscribers via the RPC
 *           functions in supabase/migration_newsletter.sql.
 * Email   : Resend (https://resend.com) — optional. Without a key, the
 *           subscription is still stored, and the API reports
 *           welcomeEmailSent:false (no pretend emails).
 *
 * Server-only environment variables (Vercel → Settings → Environment
 * Variables). NEVER prefix these with VITE_:
 *   SUPABASE_SERVICE_ROLE_KEY   required
 *   SUPABASE_URL                optional (falls back to VITE_SUPABASE_URL)
 *   RESEND_API_KEY              optional — enables the welcome email
 *   RESEND_SENDER_EMAIL         optional — verified sender, e.g. news@yourdomain
 *   SITE_URL                    optional — falls back to VITE_SITE_URL
 * =====================================================================
 */

export interface ApiRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export interface ApiResponse {
  status(code: number): ApiResponse;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
  end(): void;
}

export const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Live Vercel address; override with SITE_URL when a custom domain is connected.
const DEFAULT_SITE_URL = 'https://kjt-technologies.vercel.app';

export function siteUrl(): string {
  const raw = process.env.SITE_URL || process.env.VITE_SITE_URL || DEFAULT_SITE_URL;
  // Never put a localhost URL into a real email.
  const url = /^https:\/\//.test(raw) ? raw : DEFAULT_SITE_URL;
  return url.replace(/\/+$/, '');
}

export function sendJson(res: ApiResponse, status: number, body: unknown): void {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}

/** Accepts a parsed object or a JSON string body. */
export function parseBody(req: ApiRequest): Record<string, unknown> | null {
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : null;
}

export function normaliseEmail(value: unknown): string | null {
  const email = String(value ?? '').trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) return null;
  return email;
}

// ---------------------------------------------------------------------
// Basic abuse protection — per-instance, best-effort rate limit.
// Serverless instances are short-lived, so this throttles bursts from one
// client; the honeypot field and server-side validation do the rest.
// ---------------------------------------------------------------------
const hits = new Map<string, number[]>();

export function clientIp(req: ApiRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  const first = (Array.isArray(fwd) ? fwd[0] : fwd || '').split(',')[0].trim();
  const real = req.headers['x-real-ip'];
  return first || (Array.isArray(real) ? real[0] : real) || 'unknown';
}

export function isRateLimited(key: string, limit = 5, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > limit;
}

// ---------------------------------------------------------------------
// Supabase (PostgREST) access with the service-role key
// ---------------------------------------------------------------------
export interface SupabaseConfig {
  url: string;
  key: string;
}

export function supabaseConfig(): SupabaseConfig | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  // https only — plain http is accepted for a local Supabase stack (supabase start).
  const validUrl = /^https:\/\//.test(url) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url);
  if (!validUrl || key.length < 20 || key.includes('replace_')) return null;
  return { url, key };
}

export class SupabaseError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/** Generic PostgREST call with the service-role key (server-side only). */
export async function supabaseRest<T>(
  cfg: SupabaseConfig,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  prefer = 'return=representation'
): Promise<T> {
  const response = await fetch(`${cfg.url}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Prefer: prefer,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!response.ok) {
    throw new SupabaseError(response.status, data?.code || '', data?.message || `Supabase HTTP ${response.status}`);
  }
  return data as T;
}

export async function supabaseRpc<T>(cfg: SupabaseConfig, fn: string, args: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(args),
  });
  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  if (!response.ok) {
    throw new SupabaseError(response.status, data?.code || '', data?.message || `Supabase HTTP ${response.status}`);
  }
  return data as T;
}

export async function markWelcomeSent(cfg: SupabaseConfig, id: string): Promise<void> {
  await fetch(`${cfg.url}/rest/v1/newsletter_subscribers?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ welcome_email_sent_at: new Date().toISOString() }),
  });
}

// ---------------------------------------------------------------------
// Resend welcome email
// ---------------------------------------------------------------------
export function resendConfigured(): boolean {
  const key = process.env.RESEND_API_KEY || '';
  return key.startsWith('re_') && !key.includes('REPLACE');
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

export function buildWelcomeEmail(email: string, unsubscribeUrl: string): { html: string; text: string } {
  const site = siteUrl();
  const year = new Date().getFullYear();
  const safeEmail = escapeHtml(email);
  const topics: Array<[string, string]> = [
    ['Cybersecurity', 'Practical guidance to protect your systems, staff and data.'],
    ['Software & web', 'Lessons from building websites, business systems and apps.'],
    ['Networks, CCTV & infrastructure', 'Planning, installation and maintenance advice.'],
    ['Company news', 'New services and announcements from KJT TECHNOLOGIES.'],
  ];
  const topicRows = topics
    .map(
      ([title, desc]) =>
        `<tr><td style="padding:0 0 14px;"><p style="margin:0 0 2px;font:600 15px Arial,Helvetica,sans-serif;color:#0b1f3a;">${title}</p>` +
        `<p style="margin:0;font:14px/1.6 Arial,Helvetica,sans-serif;color:#475569;">${desc}</p></td></tr>`
    )
    .join('');

  const html =
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>' +
    '<title>Welcome to the KJT TECHNOLOGIES newsletter</title></head>' +
    '<body style="margin:0;padding:0;background:#f1f5f9;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f5f9;"><tr><td align="center" style="padding:32px 16px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;">' +
    `<tr><td style="padding:28px 36px;border-bottom:3px solid #1463d6;"><img src="${site}/images/branding/kjt-logo.png" width="200" alt="KJT TECHNOLOGIES" style="display:block;width:200px;height:auto;border:0;"/></td></tr>` +
    '<tr><td style="padding:32px 36px 8px;">' +
    '<h1 style="margin:0 0 16px;font:700 24px/1.3 Arial,Helvetica,sans-serif;color:#0b1f3a;">Thank you for subscribing</h1>' +
    '<p style="margin:0 0 16px;font:15px/1.7 Arial,Helvetica,sans-serif;color:#334155;">You are now subscribed to the KJT TECHNOLOGIES newsletter. We write occasionally, when we have something genuinely useful to share. Here is what to expect:</p>' +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px;">${topicRows}</table>` +
    `<p style="margin:0 0 28px;"><a href="${site}/blog" style="display:inline-block;background:#1463d6;color:#ffffff;font:600 14px Arial,Helvetica,sans-serif;text-decoration:none;padding:12px 22px;border-radius:6px;">Read our latest articles</a></p>` +
    '</td></tr>' +
    '<tr><td style="padding:20px 36px 28px;border-top:1px solid #e2e8f0;">' +
    '<p style="margin:0 0 6px;font:600 13px Arial,Helvetica,sans-serif;color:#0b1f3a;">KJT TECHNOLOGIES</p>' +
    `<p style="margin:0 0 12px;font:12px/1.6 Arial,Helvetica,sans-serif;color:#64748b;">Kampala, Uganda &middot; <a href="${site}" style="color:#1463d6;text-decoration:none;">${escapeHtml(site.replace(/^https:\/\//, ''))}</a></p>` +
    `<p style="margin:0;font:12px/1.6 Arial,Helvetica,sans-serif;color:#64748b;">This email was sent to ${safeEmail} because it was entered in the newsletter form on our website. ` +
    `<a href="${unsubscribeUrl}" style="color:#1463d6;">Unsubscribe</a> at any time.</p>` +
    `<p style="margin:8px 0 0;font:12px Arial,Helvetica,sans-serif;color:#94a3b8;">&copy; ${year} KJT TECHNOLOGIES</p>` +
    '</td></tr></table></td></tr></table></body></html>';

  const text = [
    'Thank you for subscribing to the KJT TECHNOLOGIES newsletter.',
    '',
    'We write occasionally, when we have something genuinely useful to share:',
    ...topics.map(([t, d]) => `- ${t}: ${d}`),
    '',
    `Read our latest articles: ${site}/blog`,
    '',
    `This email was sent to ${email} because it was entered in the newsletter form on ${site}.`,
    `Unsubscribe: ${unsubscribeUrl}`,
  ].join('\n');

  return { html, text };
}

export async function sendWelcomeEmail(email: string, token: string): Promise<{ sent: boolean; error?: string }> {
  if (!resendConfigured()) return { sent: false, error: 'email-provider-not-configured' };

  const site = siteUrl();
  const unsubscribePage = `${site}/newsletter/unsubscribe?token=${token}`;
  const oneClick = `${site}/api/newsletter-unsubscribe?token=${token}`;
  const { html, text } = buildWelcomeEmail(email, unsubscribePage);
  const sender = process.env.RESEND_SENDER_EMAIL || 'onboarding@resend.dev';

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `KJT TECHNOLOGIES <${sender}>`,
        to: [email],
        subject: 'Welcome to the KJT TECHNOLOGIES newsletter',
        html,
        text,
        headers: {
          'List-Unsubscribe': `<${oneClick}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
        tags: [{ name: 'category', value: 'newsletter_welcome' }],
      }),
    });
    if (response.ok) return { sent: true };
    const data: any = await response.json().catch(() => ({}));
    // Log provider details server-side only; never echo them to visitors.
    console.error('[newsletter] Resend rejected welcome email:', response.status, data?.name || '', data?.message || '');
    return { sent: false, error: 'email-provider-error' };
  } catch (err: any) {
    console.error('[newsletter] Resend request failed:', err?.message || err);
    return { sent: false, error: 'email-provider-unreachable' };
  }
}
