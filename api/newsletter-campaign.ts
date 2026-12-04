/**
 * POST /api/newsletter-campaign   (CMS only — requires a manager session)
 *
 * Headers: Authorization: Bearer <Supabase access token of the signed-in admin>
 * Body:
 *   { action: "status" }                               → is the email provider configured?
 *   { action: "test", campaignId, email }              → send one test email
 *   { action: "send", campaignId }                     → send / continue sending
 *
 * Sending is resumable: each call sends as many batches as fit in a short
 * time budget, records every recipient in public.newsletter_deliveries
 * (unique per campaign + email, so nobody is emailed twice) and returns
 * { done, sent, failed, remaining }. The CMS calls again until done.
 * Only subscribers whose status is still 'active' are emailed, so
 * unsubscribes take effect immediately, even mid-campaign.
 *
 * A campaign is marked 'sent' only when the provider accepted every email,
 * 'partially_sent' when some failed and 'failed' when none were accepted.
 */
import { randomUUID } from 'node:crypto';
import {
  type ApiRequest,
  type ApiResponse,
  type SupabaseConfig,
  normaliseEmail,
  parseBody,
  resendConfigured,
  sendJson,
  siteUrl,
  supabaseConfig,
  supabaseRest,
} from './_lib/newsletter.js';
import { buildCampaignEmail, sendBatch, sendSingle, type OutgoingEmail } from './_lib/campaign.js';

const BATCH_SIZE = 100; // Resend batch limit
const TIME_BUDGET_MS = 7000; // stays inside short serverless limits
const LEASE_SECONDS = 60;

interface Campaign {
  id: string;
  subject: string;
  preheader: string | null;
  body_html: string;
  status: 'draft' | 'sending' | 'sent' | 'partially_sent' | 'failed';
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  started_at: string | null;
}

async function authenticateManager(req: ApiRequest, cfg: SupabaseConfig): Promise<{ id: string; email: string } | null> {
  const header = req.headers['authorization'];
  const token = (Array.isArray(header) ? header[0] : header || '').replace(/^Bearer\s+/i, '').trim();
  if (!token || token.length < 20) return null;
  const r = await fetch(`${cfg.url}/auth/v1/user`, { headers: { apikey: cfg.key, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const user: any = await r.json().catch(() => null);
  if (!user?.id) return null;
  const rows = await supabaseRest<Array<{ role: string }>>(cfg, 'GET', `admin_profiles?id=eq.${encodeURIComponent(user.id)}&select=role`);
  const role = rows?.[0]?.role;
  return role === 'superadmin' || role === 'admin' ? { id: user.id, email: user.email || '' } : null;
}

async function getCampaign(cfg: SupabaseConfig, id: string): Promise<Campaign | null> {
  const rows = await supabaseRest<Campaign[]>(
    cfg,
    'GET',
    `newsletter_campaigns?id=eq.${encodeURIComponent(id)}&select=id,subject,preheader,body_html,status,recipient_count,sent_count,failed_count,started_at`
  );
  return rows?.[0] || null;
}

async function pagedGet<T>(cfg: SupabaseConfig, path: string): Promise<T[]> {
  const out: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await supabaseRest<T[]>(cfg, 'GET', `${path}&limit=1000&offset=${offset}`);
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

const unsubscribeLinks = (token: string) => ({
  page: `${siteUrl()}/newsletter/unsubscribe?token=${token}`,
  oneClick: `${siteUrl()}/api/newsletter-unsubscribe?token=${token}`,
});

const validId = (v: unknown) => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { success: false, error: 'Method not allowed.' });
  }
  const cfg = supabaseConfig();
  if (!cfg) return sendJson(res, 503, { success: false, error: 'The server is not configured (SUPABASE_SERVICE_ROLE_KEY).' });

  let manager: { id: string; email: string } | null = null;
  try {
    manager = await authenticateManager(req, cfg);
  } catch (err: any) {
    console.error('[campaign] auth check failed:', err?.message);
  }
  if (!manager) return sendJson(res, 403, { success: false, error: 'Only administrators can send newsletters.' });

  const body = parseBody(req) || {};
  const action = body.action;
  const providerReady = resendConfigured();

  if (action === 'status') {
    return sendJson(res, 200, {
      success: true,
      providerConfigured: providerReady,
      sender: providerReady ? process.env.RESEND_SENDER_EMAIL || 'onboarding@resend.dev' : null,
    });
  }

  if (!providerReady) {
    return sendJson(res, 503, {
      success: false,
      error: 'The email provider is not configured. Add RESEND_API_KEY and RESEND_SENDER_EMAIL to the server environment to send newsletters.',
    });
  }
  if (!validId(body.campaignId)) return sendJson(res, 400, { success: false, error: 'Unknown campaign.' });
  const campaign = await getCampaign(cfg, body.campaignId as string);
  if (!campaign) return sendJson(res, 404, { success: false, error: 'Campaign not found.' });
  if (!campaign.subject.trim() || campaign.body_html.replace(/<[^>]+>/g, '').trim().length < 20) {
    return sendJson(res, 400, { success: false, error: 'Add a subject and some content before sending.' });
  }

  // ------------------------------------------------------------------ test
  if (action === 'test') {
    const to = normaliseEmail(body.email);
    if (!to) return sendJson(res, 400, { success: false, error: 'Enter a valid email address for the test.' });
    const links = unsubscribeLinks('00000000-0000-0000-0000-000000000000');
    const { html, text } = buildCampaignEmail({ subject: campaign.subject, preheader: campaign.preheader, bodyHtml: campaign.body_html, email: to, unsubscribeUrl: links.page });
    const result = await sendSingle({ to, subject: `[TEST] ${campaign.subject}`, html, text });
    if (!result.ok) return sendJson(res, 502, { success: false, error: `The email provider did not accept the test email: ${result.error}` });
    await supabaseRest(cfg, 'PATCH', `newsletter_campaigns?id=eq.${campaign.id}`, { test_sent_to: to, test_sent_at: new Date().toISOString() }, 'return=minimal');
    return sendJson(res, 200, { success: true, providerId: result.id });
  }

  if (action !== 'send') return sendJson(res, 400, { success: false, error: 'Unknown action.' });

  // ------------------------------------------------------------------ send
  if (campaign.status !== 'draft' && campaign.status !== 'sending') {
    return sendJson(res, 409, { success: false, error: 'This campaign has already been sent.' });
  }

  // Claim an exclusive lease.
  const lock = randomUUID();
  const now = new Date();
  const claimed = await supabaseRest<Campaign[]>(
    cfg,
    'PATCH',
    `newsletter_campaigns?id=eq.${campaign.id}&status=in.(draft,sending)&or=(send_lock_expires_at.is.null,send_lock_expires_at.lt.${encodeURIComponent(now.toISOString())})`,
    { status: 'sending', send_lock: lock, send_lock_expires_at: new Date(now.getTime() + LEASE_SECONDS * 1000).toISOString() }
  );
  if (!claimed?.length) return sendJson(res, 409, { success: false, error: 'This campaign is already being sent. Please wait a moment.' });

  const release = (patch: Record<string, unknown> = {}) =>
    supabaseRest(cfg, 'PATCH', `newsletter_campaigns?id=eq.${campaign.id}&send_lock=eq.${lock}`, { ...patch, send_lock: null, send_lock_expires_at: null }, 'return=minimal');

  try {
    const started = Date.now();
    const subscribers = await pagedGet<{ id: string; email: string; unsubscribe_token: string }>(
      cfg,
      'newsletter_subscribers?status=eq.active&select=id,email,unsubscribe_token&order=subscribed_at.asc'
    );
    const delivered = await pagedGet<{ email: string; status: string }>(cfg, `newsletter_deliveries?campaign_id=eq.${campaign.id}&select=email,status`);
    const done = new Set(delivered.map((d) => d.email));
    let sent = delivered.filter((d) => d.status === 'sent').length;
    let failed = delivered.length - sent;
    let pending = subscribers.filter((s) => !done.has(s.email));

    if (!campaign.started_at && subscribers.length === 0) {
      await release({ status: 'draft' });
      return sendJson(res, 400, { success: false, error: 'There are no active subscribers to send to.' });
    }
    if (!campaign.started_at) {
      await supabaseRest(cfg, 'PATCH', `newsletter_campaigns?id=eq.${campaign.id}`, { started_at: now.toISOString(), recipient_count: subscribers.length, last_error: null }, 'return=minimal');
    }

    let lastError: string | null = null;
    while (pending.length && Date.now() - started < TIME_BUDGET_MS) {
      const chunk = pending.slice(0, BATCH_SIZE);
      pending = pending.slice(BATCH_SIZE);
      const messages: OutgoingEmail[] = chunk.map((s) => {
        const links = unsubscribeLinks(s.unsubscribe_token);
        const { html, text } = buildCampaignEmail({ subject: campaign.subject, preheader: campaign.preheader, bodyHtml: campaign.body_html, email: s.email, unsubscribeUrl: links.page });
        return { to: s.email, subject: campaign.subject, html, text, unsubscribeOneClick: links.oneClick };
      });
      const results = await sendBatch(messages);
      const rows = results.map((r, i) => ({
        campaign_id: campaign.id,
        subscriber_id: chunk[i].id,
        email: r.to,
        status: r.ok ? 'sent' : 'failed',
        provider_message_id: r.id || null,
        error: r.ok ? null : r.error || 'Unknown error',
      }));
      await supabaseRest(cfg, 'POST', 'newsletter_deliveries?on_conflict=campaign_id,email', rows, 'resolution=ignore-duplicates,return=minimal');
      const ok = results.filter((r) => r.ok).length;
      sent += ok;
      failed += results.length - ok;
      if (ok < results.length) lastError = results.find((r) => !r.ok)?.error || lastError;
      await supabaseRest(
        cfg,
        'PATCH',
        `newsletter_campaigns?id=eq.${campaign.id}&send_lock=eq.${lock}`,
        { sent_count: sent, failed_count: failed, ...(lastError ? { last_error: lastError } : {}), send_lock_expires_at: new Date(Date.now() + LEASE_SECONDS * 1000).toISOString() },
        'return=minimal'
      );
    }

    const finished = pending.length === 0;
    if (finished) {
      const status = failed === 0 ? 'sent' : sent === 0 ? 'failed' : 'partially_sent';
      await release({ status, sent_count: sent, failed_count: failed, completed_at: new Date().toISOString() });
      return sendJson(res, 200, { success: true, done: true, status, sent, failed, remaining: 0 });
    }
    await release();
    return sendJson(res, 200, { success: true, done: false, status: 'sending', sent, failed, remaining: pending.length });
  } catch (err: any) {
    console.error('[campaign] send failed:', err?.message || err);
    await release({ last_error: String(err?.message || err).slice(0, 300) }).catch(() => undefined);
    return sendJson(res, 500, { success: false, error: 'Sending stopped because of a server error. You can resume sending; nobody will be emailed twice.' });
  }
}
