/**
 * CMS API tests — the serverless functions in /api, run through `npm run dev`
 * against a LOCAL Supabase stack and a LOCAL stand-in for the Resend API.
 *
 *   RESEND_API_KEY=re_localtest_key RESEND_API_URL=http://127.0.0.1:4010 \
 *     npx vite --port 3000            (with .env.local pointing to local Supabase)
 *   API_BASE_URL=http://127.0.0.1:3000 SUPABASE_TEST_URL=… \
 *   SUPABASE_TEST_ANON_KEY=… SUPABASE_TEST_SERVICE_KEY=… npm run test:api
 *
 * The Resend stand-in must accept POST /emails and /emails/batch and must not
 * return an id for addresses containing "reject" (tests/mock-resend.mjs).
 * Never point this at production: it creates and deletes records.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const BASE = process.env.API_BASE_URL || 'http://127.0.0.1:3000';
const URL = process.env.SUPABASE_TEST_URL;
const ANON = process.env.SUPABASE_TEST_ANON_KEY;
const SERVICE = process.env.SUPABASE_TEST_SERVICE_KEY;
if (!URL || !ANON || !SERVICE || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(URL) || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(BASE)) {
  console.error('Set API_BASE_URL and SUPABASE_TEST_URL (local only), SUPABASE_TEST_ANON_KEY and SUPABASE_TEST_SERVICE_KEY.');
  process.exit(1);
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(URL, SERVICE, opts);
const anon = createClient(URL, ANON, opts);
const admin = createClient(URL, ANON, opts);
const editor = createClient(URL, ANON, opts);
const random = createClient(URL, ANON, opts);
const tokens = {};
const stamp = Date.now();
const subs = [`a${stamp}@example.com`, `b${stamp}@example.com`, `reject${stamp}@example.com`];
const unsubscribed = `gone${stamp}@example.com`;
let campaignId;
let parked = [];

const post = (path, body, token) =>
  fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => ({})) }));

before(async () => {
  for (const [c, e] of [[admin, 'admin'], [editor, 'editor'], [random, 'random']]) {
    const { data, error } = await c.auth.signInWithPassword({ email: `${e}@kjt.test`, password: 'Passw0rd!Test' });
    assert.ifError(error);
    tokens[e] = data.session.access_token;
  }
  // Isolate the campaign test: park any other active subscribers.
  const { data: active } = await service.from('newsletter_subscribers').select('id').eq('status', 'active');
  parked = (active || []).map((r) => r.id);
  if (parked.length) await service.from('newsletter_subscribers').update({ status: 'unsubscribed' }).in('id', parked);
  await service.from('newsletter_subscribers').insert([
    ...subs.map((email) => ({ email, status: 'active', source: 'website' })),
    { email: unsubscribed, status: 'unsubscribed', source: 'website', unsubscribed_at: new Date().toISOString() },
  ]);
});

after(async () => {
  if (parked.length) await service.from('newsletter_subscribers').update({ status: 'active', unsubscribed_at: null }).in('id', parked);
  await service.from('newsletter_subscribers').delete().like('email', `%${stamp}@example.com`);
  if (campaignId) await service.from('newsletter_campaigns').delete().eq('id', campaignId);
  await service.from('contact_enquiries').delete().like('email', `%${stamp}%`);
});

// ------------------------------------------------------------- enquiries
const enquiry = {
  fullName: 'Test Visitor',
  email: `visitor${stamp}@example.com`,
  phone: '+256 700 000 000',
  service: 'Computer networking',
  subject: 'Office network quote',
  message: 'We need a network for 20 staff in our new office.',
  consent: true,
  sourcePath: '/contact',
};

test('contact form enquiry is stored and only the reference is returned', async () => {
  const r = await post('/api/contact-enquiry', enquiry);
  assert.equal(r.status, 201);
  assert.match(r.json.reference, /^KJT-E-\d{8}-[0-9A-F]{6}$/);
  assert.deepEqual(Object.keys(r.json).sort(), ['reference', 'success']);
  const { data } = await service.from('contact_enquiries').select('*').eq('reference', r.json.reference).single();
  assert.equal(data.email, enquiry.email);
  assert.equal(data.status, 'new');
  const { data: log } = await service.from('activity_log').select('action').eq('entity_id', data.id);
  assert.deepEqual(log.map((l) => l.action), ['received']);
});

test('enquiry validation, honeypot and method checks', async () => {
  assert.equal((await post('/api/contact-enquiry', { ...enquiry, email: 'not-an-email' })).status, 400);
  assert.equal((await post('/api/contact-enquiry', { ...enquiry, consent: false })).status, 400);
  assert.equal((await post('/api/contact-enquiry', { ...enquiry, message: 'short' })).status, 400);
  const before = (await service.from('contact_enquiries').select('id', { count: 'exact', head: true })).count;
  const bot = await post('/api/contact-enquiry', { ...enquiry, botcheck: 'spam' });
  assert.equal(bot.status, 201, 'bots get a generic success');
  const afterCount = (await service.from('contact_enquiries').select('id', { count: 'exact', head: true })).count;
  assert.equal(afterCount, before, 'honeypot submissions are not stored');
  const get = await fetch(`${BASE}/api/contact-enquiry`);
  assert.equal(get.status, 405);
});

test('enquiries are private: anonymous, ordinary and editor users cannot read them', async () => {
  for (const c of [anon, random, editor]) {
    const { data } = await c.from('contact_enquiries').select('id,email').like('email', `%${stamp}%`);
    assert.equal((data || []).length, 0);
  }
  const { data } = await admin.from('contact_enquiries').select('id').like('email', `%${stamp}%`);
  assert.ok(data.length >= 1, 'managers can read enquiries');
  const { error } = await anon.from('contact_enquiries').insert({ reference: `X-${stamp}`, full_name: 'x', email: 'x@x.co', subject: 'x', message: 'xxxxxxxxxx' });
  assert.ok(error, 'anonymous direct insert is refused');
});

test('editors cannot see enquiry entries in the activity log', async () => {
  const { data: mine } = await editor.from('activity_log').select('entity_type').eq('entity_type', 'enquiry');
  assert.equal(mine.length, 0);
  const { data: mgr } = await admin.from('activity_log').select('entity_type').eq('entity_type', 'enquiry');
  assert.ok(mgr.length >= 1);
});

test('subscriber emails are readable by managers only', async () => {
  for (const c of [anon, random, editor]) {
    const { data } = await c.from('newsletter_subscribers').select('email').like('email', `%${stamp}%`);
    assert.equal((data || []).length, 0);
  }
  const { data } = await admin.from('newsletter_subscribers').select('email').like('email', `%${stamp}%`);
  assert.equal(data.length, 4);
});

// ------------------------------------------------------------- campaigns
test('campaign endpoint rejects visitors, ordinary users and editors', async () => {
  assert.equal((await post('/api/newsletter-campaign', { action: 'status' })).status, 403);
  assert.equal((await post('/api/newsletter-campaign', { action: 'status' }, 'not-a-real-token-1234567890')).status, 403);
  assert.equal((await post('/api/newsletter-campaign', { action: 'status' }, tokens.random)).status, 403);
  assert.equal((await post('/api/newsletter-campaign', { action: 'status' }, tokens.editor)).status, 403);
  const ok = await post('/api/newsletter-campaign', { action: 'status' }, tokens.admin);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.providerConfigured, true);
});

test('manager drafts a campaign and sends a test email', async () => {
  const { data, error } = await admin
    .from('newsletter_campaigns')
    .insert({ subject: `Test newsletter ${stamp}`, body_html: '<h2>Hello</h2><p>This is the body of our test newsletter.</p><script>alert(1)</script>' })
    .select('id')
    .single();
  assert.ifError(error);
  campaignId = data.id;
  const bad = await post('/api/newsletter-campaign', { action: 'test', campaignId, email: 'nope' }, tokens.admin);
  assert.equal(bad.status, 400);
  const r = await post('/api/newsletter-campaign', { action: 'test', campaignId, email: 'owner@example.com' }, tokens.admin);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const { data: c } = await service.from('newsletter_campaigns').select('status,test_sent_to').eq('id', campaignId).single();
  assert.equal(c.status, 'draft', 'a test does not change the campaign status');
  assert.equal(c.test_sent_to, 'owner@example.com');
});

test('sending emails active subscribers only, records honest results, never twice', async () => {
  const r = await post('/api/newsletter-campaign', { action: 'send', campaignId }, tokens.admin);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.done, true);
  assert.equal(r.json.status, 'partially_sent');
  assert.equal(r.json.sent, 2);
  assert.equal(r.json.failed, 1);

  const { data: deliveries } = await service.from('newsletter_deliveries').select('email,status,provider_message_id,error').eq('campaign_id', campaignId);
  assert.equal(deliveries.length, 3);
  assert.ok(!deliveries.some((d) => d.email === unsubscribed), 'unsubscribed address not emailed');
  const failed = deliveries.find((d) => d.status === 'failed');
  assert.match(failed.email, /^reject/);
  assert.ok(failed.error);
  assert.ok(deliveries.filter((d) => d.status === 'sent').every((d) => d.provider_message_id));

  const { data: c } = await service.from('newsletter_campaigns').select('*').eq('id', campaignId).single();
  assert.equal(c.status, 'partially_sent');
  assert.equal(c.sent_count, 2);
  assert.equal(c.failed_count, 1);
  assert.equal(c.recipient_count, 3);
  assert.equal(c.send_lock, null, 'lease released');

  const again = await post('/api/newsletter-campaign', { action: 'send', campaignId }, tokens.admin);
  assert.equal(again.status, 409, 'a sent campaign cannot be sent again');

  const { error } = await admin.from('newsletter_campaigns').update({ subject: 'changed' }).eq('id', campaignId).select('id').single();
  assert.ok(error, 'a sent campaign cannot be edited from the browser');
});

test('a campaign is refused while another invocation holds the lease', async () => {
  const { data } = await admin.from('newsletter_campaigns').insert({ subject: `Lease ${stamp}`, body_html: '<p>Lease test body text long enough.</p>' }).select('id').single();
  await service
    .from('newsletter_campaigns')
    .update({ status: 'sending', send_lock: crypto.randomUUID(), send_lock_expires_at: new Date(Date.now() + 60000).toISOString() })
    .eq('id', data.id);
  const r = await post('/api/newsletter-campaign', { action: 'send', campaignId: data.id }, tokens.admin);
  assert.equal(r.status, 409);
  const { count } = await service.from('newsletter_deliveries').select('id', { count: 'exact', head: true }).eq('campaign_id', data.id);
  assert.equal(count, 0);
  await service.from('newsletter_campaigns').delete().eq('id', data.id);
});

test('subscriber data is never exposed by public endpoints', async () => {
  const r = await post('/api/newsletter-subscribe', { email: `a${stamp}@example.com` });
  assert.equal(r.status, 200);
  assert.ok(!JSON.stringify(r.json).includes('@'), 'no email addresses or tokens in the response');
  assert.ok(!('token' in r.json));
});
