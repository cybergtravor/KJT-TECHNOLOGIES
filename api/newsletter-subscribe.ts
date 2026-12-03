/**
 * POST /api/newsletter-subscribe
 * Body: { "email": "name@example.com", "source"?: "footer" | "homepage" | ..., "website"?: "" }
 *
 * 1. Validates the email and the honeypot field ("website" must be empty).
 * 2. Stores the subscriber in Supabase (public.newsletter_subscribers) via
 *    the newsletter_subscribe() RPC — duplicates are detected atomically.
 * 3. Sends a welcome email through Resend when RESEND_API_KEY is set.
 *
 * Responses
 *   200 { success: true, status: 'subscribed' | 'resubscribed' | 'already_subscribed', welcomeEmailSent: boolean }
 *   400 invalid input · 405 wrong method · 429 too many attempts
 *   503 storage not configured · 502/500 storage failure
 */
import {
  type ApiRequest,
  type ApiResponse,
  SupabaseError,
  clientIp,
  isRateLimited,
  markWelcomeSent,
  normaliseEmail,
  parseBody,
  sendJson,
  sendWelcomeEmail,
  supabaseConfig,
  supabaseRpc,
} from './_lib/newsletter.js';

interface SubscribeRow {
  out_id: string;
  out_outcome: 'subscribed' | 'resubscribed' | 'already_subscribed';
  out_token: string;
}

const ALLOWED_SOURCES = new Set(['website', 'footer', 'homepage', 'blog', 'article']);

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { success: false, error: 'Method not allowed.' });
  }

  const body = parseBody(req);
  if (!body) {
    return sendJson(res, 400, { success: false, error: 'Invalid request.' });
  }

  // Honeypot: real visitors never see or fill this field. Bots that do are
  // given a generic 200 so they do not retry, and nothing is stored.
  if (typeof body.website === 'string' && body.website.trim() !== '') {
    return sendJson(res, 200, { success: true, status: 'subscribed', welcomeEmailSent: false });
  }

  const email = normaliseEmail(body.email);
  if (!email) {
    return sendJson(res, 400, { success: false, error: 'Please enter a valid email address.' });
  }

  if (isRateLimited(`sub:${clientIp(req)}`)) {
    return sendJson(res, 429, {
      success: false,
      error: 'Too many attempts from your connection. Please wait a few minutes and try again.',
    });
  }

  const cfg = supabaseConfig();
  if (!cfg) {
    console.error('[newsletter] SUPABASE_SERVICE_ROLE_KEY or Supabase URL is not configured on the server.');
    return sendJson(res, 503, {
      success: false,
      error: 'Newsletter sign-up is temporarily unavailable. Please try again later.',
    });
  }

  const source = typeof body.source === 'string' && ALLOWED_SOURCES.has(body.source) ? body.source : 'website';

  let row: SubscribeRow | undefined;
  try {
    const rows = await supabaseRpc<SubscribeRow[]>(cfg, 'newsletter_subscribe', { p_email: email, p_source: source });
    row = Array.isArray(rows) ? rows[0] : undefined;
  } catch (err) {
    if (err instanceof SupabaseError && err.code === '22023') {
      return sendJson(res, 400, { success: false, error: 'Please enter a valid email address.' });
    }
    const detail = err instanceof SupabaseError ? `${err.status} ${err.code} ${err.message}` : String(err);
    console.error('[newsletter] Failed to store subscriber:', detail);
    return sendJson(res, 502, {
      success: false,
      error: 'We could not save your subscription right now. Please try again shortly.',
    });
  }

  if (!row) {
    console.error('[newsletter] newsletter_subscribe returned no row.');
    return sendJson(res, 502, { success: false, error: 'We could not save your subscription right now.' });
  }

  let welcomeEmailSent = false;
  if (row.out_outcome !== 'already_subscribed') {
    const result = await sendWelcomeEmail(email, row.out_token);
    welcomeEmailSent = result.sent;
    if (result.sent) {
      await markWelcomeSent(cfg, row.out_id).catch(() => undefined);
    }
  }

  return sendJson(res, 200, { success: true, status: row.out_outcome, welcomeEmailSent });
}
