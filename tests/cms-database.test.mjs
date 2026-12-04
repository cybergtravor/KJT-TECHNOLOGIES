/**
 * CMS database & permission tests — run against a LOCAL Supabase stack only.
 *
 *   supabase start                      (Docker)
 *   psql … -f supabase/setup.sql, migration_media_files.sql,
 *            migration_newsletter.sql, migration_cms_v2.sql
 *   SUPABASE_TEST_URL=http://127.0.0.1:54321 \
 *   SUPABASE_TEST_ANON_KEY=… SUPABASE_TEST_SERVICE_KEY=… npm run test:db
 *
 * Expects three confirmed users (password Passw0rd!Test):
 *   admin@kjt.test  (admin_profiles role superadmin)
 *   editor@kjt.test (admin_profiles role editor)
 *   random@kjt.test (NO admin profile — an ordinary signed-up user)
 *
 * Never point this at production: it creates and deletes records.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_TEST_URL;
const ANON = process.env.SUPABASE_TEST_ANON_KEY;
const SERVICE = process.env.SUPABASE_TEST_SERVICE_KEY;
if (!URL || !ANON || !SERVICE || !/^http:\/\/(127\.0\.0\.1|localhost)/.test(URL)) {
  console.error('Set SUPABASE_TEST_URL (local only), SUPABASE_TEST_ANON_KEY and SUPABASE_TEST_SERVICE_KEY.');
  process.exit(1);
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const anon = createClient(URL, ANON, opts);
const service = createClient(URL, SERVICE, opts);
const admin = createClient(URL, ANON, opts);
const editor = createClient(URL, ANON, opts);
const random = createClient(URL, ANON, opts);
const slug = `test-project-${Date.now()}`;
let projectId;

before(async () => {
  for (const [c, e] of [[admin, 'admin'], [editor, 'editor'], [random, 'random']]) {
    const { error } = await c.auth.signInWithPassword({ email: `${e}@kjt.test`, password: 'Passw0rd!Test' });
    assert.ifError(error);
  }
});

after(async () => {
  await service.from('projects').delete().like('slug', 'test-project-%');
  await service.from('contact_enquiries').delete().like('reference', 'TEST-%');
});

test('ordinary signed-up user cannot create a project', async () => {
  const { error } = await random.from('projects').insert({ title: 'Hack', slug: `${slug}-hack` });
  assert.ok(error, 'insert should be rejected by RLS');
});

test('anonymous visitor cannot create a project', async () => {
  const { error } = await anon.from('projects').insert({ title: 'Hack', slug: `${slug}-anon` });
  assert.ok(error);
});

test('admin creates a DRAFT project; it is hidden from the public', async () => {
  const { data: cat } = await admin.from('project_categories').select('id').eq('slug', 'networking').single();
  const { data, error } = await admin
    .from('projects')
    .insert({ title: 'Campus network upgrade', slug, short_description: 'Short', category_id: cat.id })
    .select()
    .single();
  assert.ifError(error);
  projectId = data.id;
  assert.equal(data.visibility, 'draft');
  const { data: pub } = await anon.from('projects').select('id').eq('slug', slug);
  assert.equal(pub.length, 0, 'draft must not be visible publicly');
});

test('publishing makes it public and sets published_at', async () => {
  const { data, error } = await admin.from('projects').update({ visibility: 'published' }).eq('id', projectId).select().single();
  assert.ifError(error);
  assert.ok(data.published_at);
  const { data: pub } = await anon.from('projects').select('id,title').eq('slug', slug);
  assert.equal(pub.length, 1);
});

test('gallery is replaced atomically and public only while published', async () => {
  const { error } = await admin.rpc('replace_project_gallery', {
    p_project_id: projectId,
    p_images: [
      { image_url: 'https://cdn.test/a.webp', alt_text: 'A' },
      { image_url: 'https://cdn.test/b.webp', alt_text: 'B' },
    ],
  });
  assert.ifError(error);
  const { data } = await anon.from('project_images').select('image_url,sort_order').eq('project_id', projectId).order('sort_order');
  assert.deepEqual(data.map((d) => d.image_url), ['https://cdn.test/a.webp', 'https://cdn.test/b.webp']);
  const { error: e2 } = await random.rpc('replace_project_gallery', { p_project_id: projectId, p_images: [] });
  assert.ok(e2, 'non-admin cannot replace gallery');
});

test('archived, unpublished and trashed projects are hidden publicly', async () => {
  for (const patch of [{ project_status: 'archived' }, { visibility: 'draft' }, { deleted_at: new Date().toISOString() }]) {
    await admin.from('projects').update({ visibility: 'published', project_status: 'completed', deleted_at: null }).eq('id', projectId);
    await admin.from('projects').update(patch).eq('id', projectId);
    const { data } = await anon.from('projects').select('id').eq('id', projectId);
    assert.equal(data.length, 0, `should be hidden after ${JSON.stringify(patch)}`);
    const { data: imgs } = await anon.from('project_images').select('id').eq('project_id', projectId);
    assert.equal(imgs.length, 0, 'gallery hidden too');
  }
});

test('editor can manage content but cannot read enquiries', async () => {
  const { error } = await editor.from('projects').update({ title: 'Campus network upgrade (edited)' }).eq('id', projectId);
  assert.ifError(error);
  await service.from('contact_enquiries').insert({
    reference: `TEST-${Date.now()}`, full_name: 'T', email: 't@t.test', subject: 'S', message: 'Message body',
  });
  const { data: asEditor } = await editor.from('contact_enquiries').select('id');
  assert.equal(asEditor.length, 0);
  const { data: asAdmin } = await admin.from('contact_enquiries').select('id');
  assert.ok(asAdmin.length >= 1);
  const { data: asAnon, error: anonErr } = await anon.from('contact_enquiries').select('id');
  assert.ok(anonErr || asAnon.length === 0);
});

test('ordinary user cannot edit existing articles (hardening applied)', async () => {
  const { data } = await random.from('articles').update({ title: 'Defaced' }).eq('id', 'art-1').select();
  assert.equal((data || []).length, 0);
  const { data: check } = await service.from('articles').select('title').eq('id', 'art-1').single();
  assert.notEqual(check.title, 'Defaced');
});

test('scheduled article becomes public only after its time', async () => {
  const id = `art-sched-${Date.now()}`;
  const base = { slug: id, title: 'Sched', excerpt: 'x', content: '<p>x</p>', category: 'News', author_name: 'KJT', cover_image: 'https://cdn.test/c.webp' };
  await admin.from('articles').insert({ id, ...base, status: 'scheduled', scheduled_for: new Date(Date.now() + 3600e3).toISOString() });
  let { data } = await anon.from('articles').select('id').eq('id', id);
  assert.equal(data.length, 0);
  await admin.from('articles').update({ scheduled_for: new Date(Date.now() - 1000).toISOString() }).eq('id', id);
  ({ data } = await anon.from('articles').select('id').eq('id', id));
  assert.equal(data.length, 1);
  await service.from('articles').delete().eq('id', id);
});

test('media still used by a project cannot be deleted; unused media can', async () => {
  const usedId = `media-test-used-${Date.now()}`;
  const freeId = `media-test-free-${Date.now()}`;
  await admin.from('media_files').insert([
    { id: usedId, name: 'used.webp', url: `https://cdn.test/${usedId}.webp` },
    { id: freeId, name: 'free.webp', url: `https://cdn.test/${freeId}.webp` },
  ]);
  await admin.from('projects').update({ cover_media_id: usedId, cover_image_url: `https://cdn.test/${usedId}.webp` }).eq('id', projectId);
  const { error } = await admin.from('media_files').delete().eq('id', usedId);
  assert.ok(error && /media_in_use/.test(error.message), 'delete of used media must be blocked');
  const { data: usage } = await admin.rpc('media_usage', { p_url: `https://cdn.test/${usedId}.webp`, p_media_id: usedId });
  assert.equal(usage[0].entity_type, 'project');
  const { error: e2 } = await admin.from('media_files').delete().eq('id', freeId);
  assert.ifError(e2);
  await admin.from('projects').update({ cover_media_id: null, cover_image_url: null }).eq('id', projectId);
  await admin.from('media_files').delete().eq('id', usedId);
});

test('activity log records who did what, and cannot be written by clients', async () => {
  const { data } = await admin.from('activity_log').select('action,entity_type,actor_email').eq('entity_id', projectId);
  const actions = data.map((d) => d.action);
  assert.ok(actions.includes('created') && actions.includes('published'));
  assert.ok(data.some((d) => d.actor_email === 'admin@kjt.test'));
  const { error } = await admin.from('activity_log').insert({ action: 'forged', entity_type: 'x' });
  assert.ok(error);
});

test('newsletter campaigns: editors blocked, managers can only draft', async () => {
  const { error: edErr } = await editor.from('newsletter_campaigns').insert({ subject: 'x' });
  assert.ok(edErr);
  const { error: sentErr } = await admin.from('newsletter_campaigns').insert({ subject: 'x', status: 'sent' });
  assert.ok(sentErr, 'clients cannot mark a campaign as sent');
  const { data, error } = await admin.from('newsletter_campaigns').insert({ subject: 'Draft' }).select().single();
  assert.ifError(error);
  await admin.from('newsletter_campaigns').delete().eq('id', data.id);
});

test('storage: non-admin cannot upload to cms-media, admin can; non-images rejected', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const path = `tests/${Date.now()}.png`;
  const { error: rErr } = await random.storage.from('cms-media').upload(path, png, { contentType: 'image/png' });
  assert.ok(rErr, 'ordinary user upload must fail');
  const { error: aErr } = await admin.storage.from('cms-media').upload(path, png, { contentType: 'image/png' });
  assert.ifError(aErr);
  const { error: htmlErr } = await admin.storage.from('cms-media').upload(`${path}.html`, Buffer.from('<script>1</script>'), { contentType: 'text/html' });
  assert.ok(htmlErr, 'HTML upload must be rejected by bucket MIME rules');
  await admin.storage.from('cms-media').remove([path]);
});
