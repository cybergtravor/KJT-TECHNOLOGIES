/**
 * End-to-end tests for the other CMS modules (real browser, LOCAL Supabase,
 * LOCAL Resend stand-in — see tests/cms-api.test.mjs for the dev-server setup):
 * articles, media library, enquiries, website content and FAQs, newsletter,
 * dashboard, role permissions and responsive layouts.
 *
 *   E2E_BASE_URL=http://127.0.0.1:3000 E2E_IMAGES=/path/to/images \
 *   E2E_PASSWORD=… [E2E_SCREENSHOTS=/dir] node tests/e2e/cms-modules.e2e.mjs
 *
 * Users: admin@kjt.test (superadmin), editor@kjt.test (editor),
 * random@kjt.test (no admin profile). E2E_IMAGES must contain cover.jpg and gallery1.jpg.
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const IMG = process.env.E2E_IMAGES;
const PASSWORD = process.env.E2E_PASSWORD;
const SHOTS = process.env.E2E_SCREENSHOTS;
if (!IMG || !PASSWORD) throw new Error('Set E2E_IMAGES and E2E_PASSWORD');

const stamp = Date.now().toString().slice(-6);
const ok = (s) => console.log(`✔ ${s}`);
const browser = await chromium.launch();
const errors = [];
const shot = async (p, name) => SHOTS && p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });

async function newPage(viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  return page;
}
async function login(page, who) {
  await page.goto(`${BASE}/admin/login`);
  await page.getByLabel('Email address').fill(`${who}@kjt.test`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const admin = await newPage();
const visitor = await newPage();

try {
  // ------------------------------------------------------------ login
  await login(admin, 'admin');
  await admin.waitForURL('**/admin/dashboard');
  await admin.getByRole('heading', { name: /Good (morning|afternoon|evening)/ }).waitFor();
  ok('Admin signs in (labelled email/password fields) and lands on the dashboard');

  // ------------------------------------------------------------ articles
  const title = `Securing school networks ${stamp}`;
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  await admin.goto(`${BASE}/admin/articles`);
  await admin.getByRole('link', { name: 'New article' }).first().click();
  await admin.locator('#a-title').fill(title);
  assert.equal(await admin.locator('#a-slug').inputValue(), slug);
  await admin.getByRole('button', { name: 'Save draft' }).click();
  await admin.getByText('Not ready to publish yet').or(admin.getByText('Draft saved')).first().waitFor();
  await admin.getByText('Draft saved').waitFor();
  await admin.waitForURL('**/admin/articles/edit/*');
  const articleUrl = admin.url();
  ok('Article draft saved to the database with an auto-generated slug');

  await visitor.goto(`${BASE}/blog/${slug}`);
  await visitor.getByRole('heading', { name: "We couldn't find that page" }).waitFor();
  ok('Draft article is not public');

  await admin.getByRole('button', { name: 'Publish now' }).click();
  await admin.getByText('Not ready to publish yet').waitFor();
  ok('Publishing an incomplete article is blocked with clear validation');

  await admin.locator('#a-excerpt').fill('How schools in Uganda can protect student data with sensible network design.');
  const body = admin.locator('[contenteditable="true"]').first();
  await body.click();
  await admin.keyboard.type('Schools hold sensitive records about students and staff. A well designed network separates administration systems from student Wi-Fi and keeps backups offline.');
  await admin.locator('#a-category').selectOption('Networking');
  await admin.locator('#a-tags').fill('Schools');
  await admin.locator('#a-tags').press('Enter');
  await admin.locator('input[type=file]').first().setInputFiles(path.join(IMG, 'cover.jpg'));
  await admin.locator('#a-cover-alt').waitFor({ timeout: 30000 });
  await admin.locator('#a-cover-alt').fill('Network switches in a school server room');
  await admin.getByRole('button', { name: 'Preview' }).click();
  await admin.getByRole('dialog', { name: 'Article preview' }).getByText('Schools hold sensitive records').waitFor();
  await admin.getByRole('button', { name: 'Close preview' }).click();
  await admin.getByRole('button', { name: 'Publish now' }).click();
  await admin.getByText('Article published').waitFor();
  ok('Article with rich text, tags and an uploaded featured image published; preview works');

  await visitor.goto(`${BASE}/blog`);
  await visitor.getByText(title).first().waitFor();
  await visitor.goto(`${BASE}/blog/${slug}`);
  await visitor.getByRole('heading', { name: title, level: 1 }).waitFor();
  await visitor.getByText('Schools hold sensitive records').waitFor();
  assert.ok((await visitor.locator('meta[property="og:image"]').getAttribute('content')).includes('/cms-media/'));
  await shot(visitor, 'public-article');
  ok('Published article appears on /blog and its own page with the uploaded image as og:image');

  await admin.goto(articleUrl);
  await admin.getByRole('button', { name: 'Schedule for later…' }).click();
  const future = new Date(Date.now() + 3 * 86400000);
  const pad = (n) => String(n).padStart(2, '0');
  await admin.locator('#a-schedule').fill(`${future.getFullYear()}-${pad(future.getMonth() + 1)}-${pad(future.getDate())}T09:00`);
  await admin.getByRole('button', { name: 'Schedule', exact: true }).click();
  await admin.getByText('Article scheduled').waitFor();
  await visitor.goto(`${BASE}/blog/${slug}`);
  await visitor.getByRole('heading', { name: "We couldn't find that page" }).waitFor();
  ok('Scheduling for a future date hides the article until then');

  await admin.getByRole('button', { name: 'Unpublish (save as draft)' }).click();
  await admin.getByText('Article unpublished').waitFor();
  await admin.getByRole('button', { name: 'Publish now' }).click();
  await admin.getByText('Article published').waitFor();
  ok('Unpublish and republish work');

  // ------------------------------------------------------------ media library
  await admin.goto(`${BASE}/admin/media`);
  await admin.getByRole('heading', { name: 'Media library', level: 1 }).waitFor();
  await admin.getByRole('button', { name: 'Upload images' }).first().click();
  await admin.locator('input[type=file]').first().setInputFiles(path.join(IMG, 'gallery1.jpg'));
  await admin.getByRole('button', { name: /^Image details: gallery1/ }).first().waitFor({ timeout: 30000 });
  await admin.getByRole('button', { name: /^Image details: gallery1/ }).first().click();
  await admin.getByText(/\d+ × \d+ px/).waitFor();
  await admin.locator('#m-alt').fill('Rack-mounted network equipment');
  await admin.getByRole('button', { name: 'Save details' }).click();
  await admin.getByText('Image details saved').waitFor();
  await admin.getByText('Not used in any project, article or website section.').waitFor();
  await admin.getByRole('button', { name: 'Delete image' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Delete image' }).click();
  await admin.getByText('Image deleted').waitFor();
  ok('Media library: upload, dimensions, alt-text edit, usage check and deletion of an unused image');

  await admin.getByLabel('Filter by folder').selectOption('articles');
  await admin.getByRole('button', { name: /^Image details: cover/ }).first().click();
  await admin.getByRole('link', { name: title }).waitFor();
  assert.ok(await admin.getByRole('button', { name: 'Delete image' }).isDisabled(), 'in-use image cannot be deleted');
  await admin.getByText('cannot be deleted while it is in use').waitFor();
  ok('An image used by a published article shows where it is used and cannot be deleted');

  // ------------------------------------------------------------ enquiries
  const subject = `Network quote ${stamp}`;
  await visitor.goto(`${BASE}/contact`);
  await visitor.locator('main form').first().locator('input[name=fullName]').fill('Grace Namubiru');
  await visitor.locator('main form').first().locator('input[name=email]').fill(`grace${stamp}@example.com`);
  await visitor.locator('main form').first().locator('input[name=phone]').fill('+256 701 234 567');
  await visitor.locator('main form').first().locator('input[name=subject]').fill(subject);
  await visitor.locator('main form').first().locator('textarea[name=message]').fill('We need a structured network for our new office in Ntinda.');
  await visitor.locator('main form').first().locator('input[name=consent]').check();
  await visitor.locator('main form').first().locator('button[type=submit]').click();
  await visitor.getByRole('heading', { name: 'Message sent' }).waitFor();
  const reference = (await visitor.getByText(/KJT-E-\d{8}-/).textContent()).trim();
  ok(`Contact form stores the enquiry and shows its reference (${reference})`);

  await admin.goto(`${BASE}/admin/enquiries`);
  await admin.getByRole('button', { name: new RegExp(subject) }).click();
  await admin.getByText('We need a structured network for our new office in Ntinda.').waitFor();
  await admin.getByText(reference).waitFor();
  await admin.locator('#enq-status').selectOption('contacted');
  await admin.getByText('Marked as contacted').waitFor();
  await admin.locator('#enq-notes').fill('Called Grace, site visit booked for Monday.');
  await admin.getByRole('button', { name: 'Save notes' }).click();
  await admin.getByText('Notes saved').waitFor();
  await shot(admin, 'admin-enquiries');
  ok('Enquiry appears in the CMS; status and internal notes are saved');

  // ------------------------------------------------------------ website content + FAQs
  const headline = `Dependable IT for Ugandan organisations ${stamp}`;
  await admin.goto(`${BASE}/admin/content`);
  await admin.locator('#sc-home_hero-headline').fill(headline);
  await admin.getByRole('button', { name: 'Save changes' }).click();
  await admin.getByText('Homepage hero saved').waitFor();
  await visitor.goto(`${BASE}/`);
  await visitor.getByRole('heading', { name: headline, level: 1 }).waitFor();
  ok('Homepage hero headline edited in the CMS appears on the website');

  await admin.getByRole('button', { name: 'Restore original' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Restore original' }).click();
  await admin.getByText('Original content restored').waitFor();
  await visitor.goto(`${BASE}/`);
  await visitor.getByRole('heading', { name: "Reliable technology for organisations that can't afford downtime.", level: 1 }).waitFor();
  ok('Restoring the original hero text works');

  await admin.getByRole('tab', { name: 'Contact details' }).click();
  const email = admin.locator('#sc-contact-primaryEmail');
  const originalEmail = await email.inputValue();
  await email.fill(`hello${stamp}@kjttechnologies.com`);
  await admin.getByRole('button', { name: 'Save changes' }).click();
  await admin.getByText('Contact details saved').waitFor();
  await visitor.goto(`${BASE}/contact`);
  await visitor.getByText(`hello${stamp}@kjttechnologies.com`).first().waitFor();
  await email.fill(originalEmail);
  await admin.getByRole('button', { name: 'Restore original' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Restore original' }).click();
  await admin.getByText('Original content restored').waitFor();
  ok('Contact email edited in the CMS appears on the contact page and footer; restored');

  await admin.getByRole('tab', { name: 'FAQs' }).click();
  const importBtn = admin.getByRole('button', { name: 'Import the current questions to edit them' });
  if (await importBtn.isVisible().catch(() => false)) {
    await importBtn.click();
    await admin.getByText(/questions imported/).waitFor();
  }
  await admin.getByRole('button', { name: 'Add question' }).click();
  const q = `Do you support schools outside Kampala ${stamp}?`;
  await admin.locator('#faq-q').fill(q);
  await admin.locator('#faq-a').fill('Yes. We install and support systems across Uganda.');
  await admin.getByRole('button', { name: 'Save question' }).click();
  await admin.getByText('Question added').waitFor();
  await visitor.goto(`${BASE}/faq`);
  await visitor.getByText(q).waitFor();
  ok('FAQs imported into the CMS; a new question appears on /faq');

  // ------------------------------------------------------------ newsletter
  const subEmail = `reader${stamp}@example.com`;
  await visitor.goto(`${BASE}/`);
  const footerForm = visitor.locator('footer form');
  await footerForm.getByPlaceholder('Your email address').fill(subEmail);
  await footerForm.getByRole('button').click();
  await visitor.getByText(/You are subscribed/).first().waitFor();
  ok('Visitor subscribes from the footer');

  await admin.goto(`${BASE}/admin/newsletter`);
  await admin.getByPlaceholder('Search email address').fill(subEmail);
  await admin.getByRole('cell', { name: subEmail, exact: true }).waitFor();
  const [download] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: 'Export CSV' }).click()]);
  const csv = fs.readFileSync(await download.path(), 'utf8');
  assert.ok(csv.includes(subEmail) && csv.startsWith('﻿email,status'), 'CSV export contains the subscriber');
  ok('Subscriber listed, searchable and exported to CSV');

  await admin.getByRole('link', { name: 'New newsletter' }).click();
  await admin.locator('#c-subject').fill(`KJT update ${stamp}`);
  await admin.locator('[contenteditable="true"]').first().click();
  await admin.keyboard.type('This month we completed three school network projects and launched CCTV maintenance plans.');
  await admin.getByRole('button', { name: 'Save draft' }).click();
  await admin.getByText('Draft saved').waitFor();
  await admin.waitForURL('**/admin/newsletter/campaigns/*');
  await admin.locator('#c-test').fill('owner@example.com');
  await admin.getByRole('button', { name: 'Send test email' }).click();
  await admin.getByText('Test email accepted by the email provider').waitFor();
  await admin.getByRole('button', { name: 'Send to all active subscribers' }).click();
  const dialog = admin.getByRole('alertdialog');
  const sendBtn = dialog.getByRole('button', { name: 'Send newsletter' });
  assert.ok(await sendBtn.isDisabled(), 'sending requires typing SEND');
  await dialog.getByLabel(/Type SEND to confirm/).fill('SEND');
  await sendBtn.click();
  await admin.getByText('Newsletter sent').waitFor({ timeout: 30000 });
  await admin.getByText('Accepted by provider').waitFor();
  await shot(admin, 'admin-campaign-sent');
  ok('Newsletter drafted, test email sent, then sent to subscribers with provider-confirmed counts');

  // ------------------------------------------------------------ dashboard
  await admin.goto(`${BASE}/admin/dashboard`);
  await admin.getByText('Recent activity').waitFor();
  await admin.getByRole('link', { name: title }).first().waitFor();
  await admin.getByText(/Enquiry received/i).first().waitFor();
  await shot(admin, 'admin-dashboard');
  ok('Dashboard shows live figures, recent articles and the activity log');

  // ------------------------------------------------------------ cleanup article
  await admin.goto(`${BASE}/admin/articles`);
  await admin.getByRole('button', { name: `Actions for ${title}` }).first().click();
  await admin.getByRole('menuitem', { name: 'Move to recycle bin' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Move to recycle bin' }).click();
  await admin.getByText('Moved to recycle bin').waitFor();
  await visitor.goto(`${BASE}/blog/${slug}`);
  await visitor.getByRole('heading', { name: "We couldn't find that page" }).waitFor();
  ok('Article moved to the recycle bin disappears from the website');

  // ------------------------------------------------------------ permissions
  const editor = await newPage();
  await login(editor, 'editor');
  await editor.waitForURL('**/admin/dashboard');
  const nav = editor.getByRole('navigation').first();
  assert.equal(await nav.getByRole('link', { name: 'Enquiries' }).count(), 0);
  assert.equal(await nav.getByRole('link', { name: 'Newsletter' }).count(), 0);
  await editor.goto(`${BASE}/admin/enquiries`);
  await editor.getByRole('heading', { name: 'You do not have access to this page' }).waitFor();
  await editor.goto(`${BASE}/admin/projects`);
  await editor.getByRole('heading', { name: 'Projects', level: 1 }).waitFor();
  ok('Editor manages content but cannot open enquiries or the newsletter');

  const random = await newPage();
  await login(random, 'random');
  await random.getByRole('heading', { name: 'Access not permitted' }).waitFor();
  await random.goto(`${BASE}/admin/projects`);
  await random.getByRole('heading', { name: 'Access not permitted' }).waitFor();
  assert.equal(await random.getByRole('heading', { name: 'Projects', level: 1 }).count(), 0);
  await random.getByRole('button', { name: 'Sign out' }).click();
  await random.waitForURL('**/admin/login**');
  ok('A signed-in user without an admin profile is refused on every CMS page and can sign out');

  const anon = await newPage();
  await anon.goto(`${BASE}/admin/dashboard`);
  await anon.waitForURL('**/admin/login**');
  ok('Visitors are redirected to the login page');

  // ------------------------------------------------------------ responsive
  const sizes = [
    ['mobile', { width: 375, height: 812 }],
    ['tablet', { width: 768, height: 1024 }],
    ['desktop', { width: 1440, height: 900 }],
  ];
  const adminPaths = ['/admin/dashboard', '/admin/projects', '/admin/projects/new', '/admin/articles', '/admin/articles/new', '/admin/media', '/admin/enquiries', '/admin/newsletter', '/admin/content', '/admin/quotations', '/admin/consultations'];
  const publicPaths = ['/', '/projects', '/contact', '/faq', '/about'];
  for (const [name, viewport] of sizes) {
    const p = await newPage(viewport);
    await login(p, 'admin');
    await p.waitForURL('**/admin/dashboard');
    for (const route of [...adminPaths, ...publicPaths]) {
      await p.goto(`${BASE}${route}`);
      await p.waitForLoadState('networkidle');
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 1, `${name} ${route}: horizontal overflow of ${overflow}px`);
      if (name === 'mobile') await shot(p, `mobile${route.replace(/\//g, '_') || '_home'}`);
    }
    if (name === 'mobile') {
      await p.goto(`${BASE}/admin/dashboard`);
      await p.getByRole('button', { name: 'Open navigation' }).click();
      await p.getByRole('link', { name: 'Media library' }).click();
      await p.getByRole('heading', { name: 'Media library', level: 1 }).waitFor();
    }
    await p.context().close();
    ok(`${name} (${viewport.width}px): ${adminPaths.length + publicPaths.length} pages without horizontal overflow`);
  }

  assert.deepEqual(errors, [], 'no uncaught page errors');
  console.log('\nCMS MODULES: ALL CHECKS PASSED');
} catch (e) {
  await admin.screenshot({ path: path.join(SHOTS || '.', 'failure-admin.png'), fullPage: true }).catch(() => {});
  await visitor.screenshot({ path: path.join(SHOTS || '.', 'failure-visitor.png'), fullPage: true }).catch(() => {});
  console.error('FAILED:', e.message, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
