/**
 * POST /api/newsletter-unsubscribe
 *   Body  { "token": "<uuid>" }            — used by /newsletter/unsubscribe page
 *   Query ?token=<uuid>                     — RFC 8058 one-click (List-Unsubscribe-Post)
 *
 * GET requests are rejected on purpose: email scanners pre-fetch links, and a
 * GET must never unsubscribe somebody without their action.
 *
 * Responses
 *   200 { success: true, status: 'unsubscribed' | 'already_unsubscribed' }
 *   400 invalid token · 404 unknown token · 405 wrong method · 503 not configured
 */
import {
  type ApiRequest,
  type ApiResponse,
  UUID_REGEX,
  clientIp,
  isRateLimited,
  parseBody,
  sendJson,
  supabaseConfig,
  supabaseRpc,
} from './_lib/newsletter.js';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { success: false, error: 'Method not allowed.' });
  }

  const body = parseBody(req) || {};
  const queryToken = req.query?.token;
  const token = String(body.token ?? (Array.isArray(queryToken) ? queryToken[0] : queryToken) ?? '').trim();

  if (!UUID_REGEX.test(token)) {
    return sendJson(res, 400, { success: false, error: 'This unsubscribe link is not valid.' });
  }

  if (isRateLimited(`unsub:${clientIp(req)}`, 20)) {
    return sendJson(res, 429, { success: false, error: 'Too many attempts. Please try again in a few minutes.' });
  }

  const cfg = supabaseConfig();
  if (!cfg) {
    console.error('[newsletter] SUPABASE_SERVICE_ROLE_KEY or Supabase URL is not configured on the server.');
    return sendJson(res, 503, {
      success: false,
      error: 'Unsubscribe is temporarily unavailable. Please try again later or contact us directly.',
    });
  }

  try {
    const outcome = await supabaseRpc<string>(cfg, 'newsletter_unsubscribe', { p_token: token });
    if (outcome === 'not_found') {
      return sendJson(res, 404, { success: false, error: 'We could not find a subscription for this link.' });
    }
    return sendJson(res, 200, { success: true, status: outcome });
  } catch (err) {
    console.error('[newsletter] Unsubscribe failed:', String((err as Error)?.message || err));
    return sendJson(res, 502, { success: false, error: 'We could not process your request right now. Please try again.' });
  }
}
