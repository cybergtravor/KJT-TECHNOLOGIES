/**
 * KJT CMS — newsletter subscribers and campaigns.
 * Subscribers and campaigns are readable by managers only (RLS). Emails are
 * sent exclusively by the server (api/newsletter-campaign.ts); the browser
 * never holds the email provider key.
 */
import { db, check } from './db';

export interface Subscriber {
  id: string;
  email: string;
  status: 'active' | 'unsubscribed';
  source: string;
  subscribedAt: string;
  unsubscribedAt: string | null;
  welcomeEmailSentAt: string | null;
}

const rowToSubscriber = (r: any): Subscriber => ({
  id: r.id,
  email: r.email,
  status: r.status,
  source: r.source,
  subscribedAt: r.subscribed_at,
  unsubscribedAt: r.unsubscribed_at,
  welcomeEmailSentAt: r.welcome_email_sent_at,
});

const SUB_COLUMNS = 'id,email,status,source,subscribed_at,unsubscribed_at,welcome_email_sent_at';

export interface SubscriberQuery {
  search?: string;
  status?: 'all' | 'active' | 'unsubscribed';
  sort?: 'newest' | 'oldest' | 'email';
  page: number;
  pageSize: number;
}

export async function listSubscribers(q: SubscriberQuery): Promise<{ items: Subscriber[]; total: number }> {
  let query = db().from('newsletter_subscribers').select(SUB_COLUMNS, { count: 'exact' });
  if (q.search?.trim()) query = query.ilike('email', `%${q.search.trim().toLowerCase().replace(/[%,()]/g, '')}%`);
  if (q.status && q.status !== 'all') query = query.eq('status', q.status);
  if (q.sort === 'email') query = query.order('email');
  else query = query.order('subscribed_at', { ascending: q.sort === 'oldest' });
  const res = await query.range((q.page - 1) * q.pageSize, q.page * q.pageSize - 1);
  return { items: (check(res) || []).map(rowToSubscriber), total: res.count || 0 };
}

const count = async (build: (q: any) => any) => {
  const res = await build(db().from('newsletter_subscribers').select('id', { count: 'exact', head: true }));
  check(res);
  return res.count || 0;
};

export interface SubscriberStats {
  total: number;
  active: number;
  unsubscribed: number;
  newLast30: number;
}

export async function subscriberStats(): Promise<SubscriberStats> {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [total, active, unsubscribed, newLast30] = await Promise.all([
    count((q) => q),
    count((q) => q.eq('status', 'active')),
    count((q) => q.eq('status', 'unsubscribed')),
    count((q) => q.eq('status', 'active').gte('subscribed_at', since)),
  ]);
  return { total, active, unsubscribed, newLast30 };
}

export async function setSubscriberStatus(id: string, status: Subscriber['status']): Promise<Subscriber> {
  const patch =
    status === 'unsubscribed'
      ? { status, unsubscribed_at: new Date().toISOString(), updated_at: new Date().toISOString() }
      : { status, unsubscribed_at: null, updated_at: new Date().toISOString() };
  return rowToSubscriber(check(await db().from('newsletter_subscribers').update(patch).eq('id', id).select(SUB_COLUMNS).single()));
}

export async function deleteSubscriber(id: string): Promise<void> {
  check(await db().from('newsletter_subscribers').delete().eq('id', id).select('id').single());
}

/** Downloads subscribers as CSV (only for signed-in managers; RLS enforces it). */
export async function exportSubscribersCsv(status: SubscriberQuery['status']): Promise<number> {
  const all: Subscriber[] = [];
  for (let page = 1; ; page++) {
    const r = await listSubscribers({ status, sort: 'oldest', page, pageSize: 1000 });
    all.push(...r.items);
    if (r.items.length < 1000) break;
  }
  const cell = (v: unknown) => {
    let s = String(v ?? '');
    // Prevent spreadsheet formula injection.
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [
    ['email', 'status', 'source', 'subscribed_at', 'unsubscribed_at'].join(','),
    ...all.map((r) => [r.email, r.status, r.source, r.subscribedAt, r.unsubscribedAt || ''].map(cell).join(',')),
  ];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kjt-newsletter-subscribers-${status || 'all'}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return all.length;
}

// ---------------------------------------------------------------------
// Campaigns
// ---------------------------------------------------------------------
export type CampaignStatus = 'draft' | 'sending' | 'sent' | 'partially_sent' | 'failed';

export interface Campaign {
  id: string;
  subject: string;
  preheader: string;
  bodyHtml: string;
  status: CampaignStatus;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  lastError: string;
  testSentTo: string;
  testSentAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const rowToCampaign = (r: any): Campaign => ({
  id: r.id,
  subject: r.subject || '',
  preheader: r.preheader || '',
  bodyHtml: r.body_html || '',
  status: r.status,
  recipientCount: r.recipient_count || 0,
  sentCount: r.sent_count || 0,
  failedCount: r.failed_count || 0,
  lastError: r.last_error || '',
  testSentTo: r.test_sent_to || '',
  testSentAt: r.test_sent_at,
  startedAt: r.started_at,
  completedAt: r.completed_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; tone: 'neutral' | 'blue' | 'green' | 'amber' | 'red' }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  sending: { label: 'Sending', tone: 'blue' },
  sent: { label: 'Sent', tone: 'green' },
  partially_sent: { label: 'Partially sent', tone: 'amber' },
  failed: { label: 'Failed', tone: 'red' },
};

export async function listCampaigns(): Promise<Campaign[]> {
  return (check(await db().from('newsletter_campaigns').select('*').order('created_at', { ascending: false }).limit(200)) || []).map(rowToCampaign);
}

export async function getCampaign(id: string): Promise<Campaign | null> {
  const data = check(await db().from('newsletter_campaigns').select('*').eq('id', id).maybeSingle());
  return data ? rowToCampaign(data) : null;
}

export async function saveCampaignDraft(c: Pick<Campaign, 'subject' | 'preheader' | 'bodyHtml'>, id?: string): Promise<Campaign> {
  const row = { subject: c.subject.trim().slice(0, 200), preheader: c.preheader.trim().slice(0, 200) || null, body_html: c.bodyHtml };
  if (id) return rowToCampaign(check(await db().from('newsletter_campaigns').update(row).eq('id', id).select('*').single(), 'Only draft campaigns can be edited.'));
  const { data: auth } = await db().auth.getUser();
  return rowToCampaign(check(await db().from('newsletter_campaigns').insert({ ...row, created_by: auth.user?.id }).select('*').single()));
}

export async function deleteCampaign(id: string): Promise<void> {
  check(await db().from('newsletter_campaigns').delete().eq('id', id).select('id').single(), 'Only draft campaigns can be deleted.');
}

export async function listFailedDeliveries(campaignId: string): Promise<Array<{ email: string; error: string; createdAt: string }>> {
  const data = check(
    await db().from('newsletter_deliveries').select('email,error,created_at').eq('campaign_id', campaignId).eq('status', 'failed').order('created_at').limit(500)
  );
  return (data || []).map((r: any) => ({ email: r.email, error: r.error || '', createdAt: r.created_at }));
}

/** Calls the server-side campaign endpoint with the admin's session token. */
export async function campaignApi<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data } = await db().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Your session has expired. Please sign in again.');
  let response: Response;
  try {
    response = await fetch('/api/newsletter-campaign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  const json: any = await response.json().catch(() => ({}));
  if (!response.ok || !json.success) {
    const err = new Error(json.error || `The server returned an error (${response.status}).`) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }
  return json as T;
}
