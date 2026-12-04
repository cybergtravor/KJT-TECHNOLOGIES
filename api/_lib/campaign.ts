/**
 * Newsletter campaign helpers (server-side only).
 * - Builds the branded campaign email (HTML + plain text) with a personal
 *   unsubscribe link per recipient.
 * - Sends through Resend's batch endpoint and reports exactly what the
 *   provider confirmed.
 */
import { siteUrl } from './newsletter.js';

export const RESEND_API = (process.env.RESEND_API_URL || 'https://api.resend.com').replace(/\/+$/, '');

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Defence in depth: the body is written by an authenticated manager and was
 * already sanitised in the CMS. Strip anything active before emailing it.
 */
export function cleanEmailBody(html: string): string {
  return html
    .replace(/<(script|style|iframe|object|embed|form|input|button|textarea|select|meta|link|base)\b[\s\S]*?(<\/\1>|\/?>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')\s*(javascript|vbscript|data):[^"']*\2/gi, '$1="#"');
}

/** Inline styles for common elements so the article HTML renders well in email clients. */
function styleBody(html: string): string {
  const site = siteUrl();
  return cleanEmailBody(html)
    .replace(/<h2(\s[^>]*)?>/gi, '<h2 style="margin:28px 0 10px;font:700 20px/1.35 Arial,Helvetica,sans-serif;color:#0b1f3a;">')
    .replace(/<h3(\s[^>]*)?>/gi, '<h3 style="margin:22px 0 8px;font:700 17px/1.4 Arial,Helvetica,sans-serif;color:#0b1f3a;">')
    .replace(/<p(\s[^>]*)?>/gi, '<p style="margin:0 0 16px;font:15px/1.7 Arial,Helvetica,sans-serif;color:#334155;">')
    .replace(/<(ul|ol)(\s[^>]*)?>/gi, '<$1 style="margin:0 0 16px;padding-left:22px;font:15px/1.7 Arial,Helvetica,sans-serif;color:#334155;">')
    .replace(/<blockquote(\s[^>]*)?>/gi, '<blockquote style="margin:0 0 16px;padding:4px 0 4px 16px;border-left:3px solid #1463d6;color:#475569;">')
    .replace(/<img\s/gi, '<img style="display:block;max-width:100%;height:auto;border:0;margin:8px 0 16px;" ')
    .replace(/<a\s/gi, '<a style="color:#1463d6;" ')
    // Make root-relative links absolute so they work from an inbox.
    .replace(/(href|src)="\/(?!\/)/gi, `$1="${site}/`);
}

export function buildCampaignEmail(opts: { subject: string; preheader?: string | null; bodyHtml: string; email: string; unsubscribeUrl: string }): { html: string; text: string } {
  const site = siteUrl();
  const year = new Date().getFullYear();
  const pre = opts.preheader ? escapeHtml(opts.preheader) : '';
  const html =
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>' +
    `<title>${escapeHtml(opts.subject)}</title></head>` +
    '<body style="margin:0;padding:0;background:#f1f5f9;">' +
    (pre ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${pre}</div>` : '') +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f5f9;"><tr><td align="center" style="padding:32px 16px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;">' +
    `<tr><td style="padding:28px 36px;border-bottom:3px solid #1463d6;"><img src="${site}/images/branding/kjt-logo.png" width="200" alt="KJT TECHNOLOGIES" style="display:block;width:200px;height:auto;border:0;"/></td></tr>` +
    '<tr><td style="padding:32px 36px 12px;">' +
    `<h1 style="margin:0 0 20px;font:700 24px/1.3 Arial,Helvetica,sans-serif;color:#0b1f3a;">${escapeHtml(opts.subject)}</h1>` +
    styleBody(opts.bodyHtml) +
    '</td></tr>' +
    '<tr><td style="padding:20px 36px 28px;border-top:1px solid #e2e8f0;">' +
    '<p style="margin:0 0 6px;font:600 13px Arial,Helvetica,sans-serif;color:#0b1f3a;">KJT TECHNOLOGIES</p>' +
    `<p style="margin:0 0 12px;font:12px/1.6 Arial,Helvetica,sans-serif;color:#64748b;">Kampala, Uganda &middot; <a href="${site}" style="color:#1463d6;text-decoration:none;">${escapeHtml(site.replace(/^https:\/\//, ''))}</a></p>` +
    `<p style="margin:0;font:12px/1.6 Arial,Helvetica,sans-serif;color:#64748b;">You are receiving this email because ${escapeHtml(opts.email)} is subscribed to the KJT TECHNOLOGIES newsletter. ` +
    `<a href="${opts.unsubscribeUrl}" style="color:#1463d6;">Unsubscribe</a>.</p>` +
    `<p style="margin:8px 0 0;font:12px Arial,Helvetica,sans-serif;color:#94a3b8;">&copy; ${year} KJT TECHNOLOGIES</p>` +
    '</td></tr></table></td></tr></table></body></html>';

  const text = [
    opts.subject,
    '',
    cleanEmailBody(opts.bodyHtml)
      .replace(/<\/(p|h[1-6]|li|blockquote)>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '- ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    '',
    '—',
    `KJT TECHNOLOGIES · ${site}`,
    `Unsubscribe: ${opts.unsubscribeUrl}`,
  ].join('\n');
  return { html, text };
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeOneClick?: string;
}

export interface SendResult {
  to: string;
  ok: boolean;
  id?: string;
  error?: string;
}

const sender = () => `KJT TECHNOLOGIES <${process.env.RESEND_SENDER_EMAIL || 'onboarding@resend.dev'}>`;

const payload = (m: OutgoingEmail) => ({
  from: sender(),
  to: [m.to],
  subject: m.subject,
  html: m.html,
  text: m.text,
  ...(m.unsubscribeOneClick
    ? { headers: { 'List-Unsubscribe': `<${m.unsubscribeOneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }
    : {}),
});

/** Sends up to 100 emails in one Resend batch request. */
export async function sendBatch(messages: OutgoingEmail[]): Promise<SendResult[]> {
  if (!messages.length) return [];
  try {
    const response = await fetch(`${RESEND_API}/emails/batch`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(messages.map(payload)),
    });
    const data: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = `${response.status} ${data?.name || ''} ${data?.message || ''}`.trim().slice(0, 300);
      console.error('[campaign] Resend rejected batch:', error);
      return messages.map((m) => ({ to: m.to, ok: false, error }));
    }
    const ids: Array<{ id?: string }> = Array.isArray(data?.data) ? data.data : [];
    // Resend returns one id per accepted email, in order.
    return messages.map((m, i) => (ids[i]?.id ? { to: m.to, ok: true, id: ids[i].id } : { to: m.to, ok: false, error: 'Provider did not confirm this email.' }));
  } catch (err: any) {
    const error = `Provider unreachable: ${err?.message || err}`.slice(0, 300);
    console.error('[campaign]', error);
    return messages.map((m) => ({ to: m.to, ok: false, error }));
  }
}

export async function sendSingle(m: OutgoingEmail): Promise<SendResult> {
  try {
    const response = await fetch(`${RESEND_API}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload(m)),
    });
    const data: any = await response.json().catch(() => ({}));
    if (response.ok && data?.id) return { to: m.to, ok: true, id: data.id };
    return { to: m.to, ok: false, error: `${response.status} ${data?.name || ''} ${data?.message || ''}`.trim().slice(0, 300) };
  } catch (err: any) {
    return { to: m.to, ok: false, error: `Provider unreachable: ${err?.message || err}`.slice(0, 300) };
  }
}
