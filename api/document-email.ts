/**
 * POST /api/document-email   (CMS only)
 *
 * Emails a secure, expiring link to an issued document.
 * Headers: Authorization: Bearer <Supabase access token of the signed-in CMS user>
 * Body:    { documentId: uuid, to: email, message?: string, days?: 1–90 }
 *
 * 1. The caller's token is verified with Supabase Auth.
 * 2. The share link is created AS THE CALLER (public.create_document_share),
 *    so the database applies the same role and status rules as the CMS.
 * 3. The email is sent through Resend. If Resend is not configured the
 *    request fails with 503 BEFORE any link is created; if Resend rejects
 *    the email the new link is revoked, and the error is returned.
 *    Success is reported only when Resend accepted the email.
 */
import {
  type ApiRequest,
  type ApiResponse,
  type SupabaseConfig,
  UUID_REGEX,
  isRateLimited,
  normaliseEmail,
  parseBody,
  resendConfigured,
  sendJson,
  siteUrl,
  supabaseConfig,
  supabaseRest,
} from './_lib/newsletter.js';
import { sendSingle } from './_lib/campaign.js';

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

async function verifyUser(cfg: SupabaseConfig, token: string): Promise<{ id: string; email: string } | null> {
  const r = await fetch(`${cfg.url}/auth/v1/user`, { headers: { apikey: cfg.key, Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u: any = await r.json().catch(() => null);
  return u?.id ? { id: u.id, email: u.email || '' } : null;
}

/** Calls an RPC with the USER's token so Row Level Security and role checks apply. */
async function rpcAsUser<T>(cfg: SupabaseConfig, token: string, fn: string, args: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${cfg.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: cfg.key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(args),
  });
  const text = await r.text();
  const data: any = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error(data?.message || `Database error (HTTP ${r.status})`);
  return data as T;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed.' });
  const cfg = supabaseConfig();
  if (!cfg) return sendJson(res, 503, { error: 'The server is not connected to the database (SUPABASE_SERVICE_ROLE_KEY missing).' });
  if (!resendConfigured()) {
    return sendJson(res, 503, { error: 'Email delivery is not configured (RESEND_API_KEY). Create a share link and send it yourself instead.' });
  }

  const header = req.headers['authorization'];
  const token = (Array.isArray(header) ? header[0] : header || '').replace(/^Bearer\s+/i, '').trim();
  const user = token.length > 20 ? await verifyUser(cfg, token) : null;
  if (!user) return sendJson(res, 401, { error: 'Your session has expired. Sign in again.' });
  if (isRateLimited(`doc-email:${user.id}`, 20, 10 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many emails in a short time. Wait a few minutes.' });

  const body = parseBody(req);
  const documentId = String(body?.documentId || '');
  const to = normaliseEmail(body?.to);
  const message = String(body?.message || '').slice(0, 2000);
  const days = Math.min(90, Math.max(1, parseInt(String(body?.days || '14'), 10) || 14));
  if (!UUID_REGEX.test(documentId)) return sendJson(res, 400, { error: 'Unknown document.' });
  if (!to) return sendJson(res, 400, { error: 'Enter a valid email address.' });

  let share: { share_id: string; token: string; expires_at: string };
  try {
    share = await rpcAsUser(cfg, token, 'create_document_share', { p_document: documentId, p_days: days, p_channel: 'email', p_recipient: to });
  } catch (e: any) {
    return sendJson(res, 400, { error: e.message });
  }

  const [doc] = await supabaseRest<any[]>(cfg, 'GET', `documents?id=eq.${documentId}&select=number,title,type_code,client_snapshot,total,currency`);
  const [type] = await supabaseRest<any[]>(cfg, 'GET', `document_types?code=eq.${encodeURIComponent(doc.type_code)}&select=label`);
  const [bp] = await supabaseRest<any[]>(cfg, 'GET', `business_profile?id=eq.1&select=company_name,email,phone,logo_url`);
  const company = bp?.company_name || 'KJT TECHNOLOGIES';
  const link = `${siteUrl()}/d/${share.token}`;
  const label = `${type?.label || 'Document'} ${doc.number}`;
  const expires = new Date(share.expires_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  const greeting = doc.client_snapshot?.contact_person || doc.client_snapshot?.name || 'Hello';
  const logo = `${siteUrl()}${bp?.logo_url && bp.logo_url.startsWith('/') ? bp.logo_url : '/images/branding/kjt-logo.png'}`;
  const contact = [bp?.email, bp?.phone].filter(Boolean).join(' · ');

  const html = `<!doctype html><html><body style="margin:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e3e8ef;border-radius:8px">
<tr><td style="padding:24px 28px;border-bottom:3px solid #0756A8"><img src="${esc(logo)}" alt="${esc(company)}" width="200" style="display:block;width:200px;height:auto;border:0"></td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 14px">Dear ${esc(greeting)},</p>
${message ? `<p style="margin:0 0 14px;white-space:pre-line">${esc(message)}</p>` : `<p style="margin:0 0 14px">Please find your ${esc(label)} from ${esc(company)}${doc.title ? ` — ${esc(doc.title)}` : ''}.</p>`}
<p style="margin:24px 0"><a href="${esc(link)}" style="background:#0756A8;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:6px;font-weight:bold;display:inline-block">View ${esc(label)}</a></p>
<p style="margin:0 0 6px;font-size:13px;color:#5b6676">This secure link expires on ${esc(expires)}. You can view and download the PDF without creating an account.</p>
<p style="margin:0;font-size:13px;color:#5b6676">If the button does not work, copy this address into your browser:<br><span style="word-break:break-all">${esc(link)}</span></p>
</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #e3e8ef;font-size:12px;color:#5b6676">${esc(company)}${contact ? ` · ${esc(contact)}` : ''}</td></tr>
</table></td></tr></table></body></html>`;
  const text = `Dear ${greeting},\n\n${message || `Please find your ${label} from ${company}.`}\n\nView it here: ${link}\n\nThis secure link expires on ${expires}.\n\n${company}${contact ? `\n${contact}` : ''}`;

  const result = await sendSingle({ to, subject: `${label} from ${company}`, html, text });
  if (!result.ok) {
    // Do not leave a working link behind for an email that was never delivered.
    await rpcAsUser(cfg, token, 'revoke_document_share', { p_share: share.share_id }).catch(() => undefined);
    console.error('[document-email] Resend rejected the email:', result.error);
    const hint = /domain|verify|testing emails/i.test(result.error || '') ? ' Resend can only deliver to other addresses once a sending domain is verified (RESEND_SENDER_EMAIL).' : '';
    return sendJson(res, 502, { error: `The email provider did not accept the message.${hint}` });
  }
  return sendJson(res, 200, { ok: true, expiresAt: share.expires_at, emailId: result.id });
}
