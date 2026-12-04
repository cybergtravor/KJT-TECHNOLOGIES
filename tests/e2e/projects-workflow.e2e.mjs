/**
 * End-to-end test of the project portfolio workflow (real browser, real
 * local Supabase). Run against `npm run dev` connected to a LOCAL stack:
 *
 *   E2E_BASE_URL=http://127.0.0.1:3000 E2E_IMAGES=/path/to/images \
 *   E2E_EMAIL=admin@kjt.test E2E_PASSWORD=… node tests/e2e/projects-workflow.e2e.mjs
 *
 * E2E_IMAGES must contain cover.jpg, cover2.jpg, gallery1.jpg, gallery2.png, notimage.txt.
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';

// Playwright may be installed globally (set NODE_PATH) or as a dev dependency.
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const IMG = process.env.E2E_IMAGES;
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
const SHOTS = process.env.E2E_SCREENSHOTS;
if (!IMG || !EMAIL || !PASSWORD) throw new Error('Set E2E_IMAGES, E2E_EMAIL and E2E_PASSWORD');

const title = `Campus network upgrade ${Date.now().toString().slice(-5)}`;
const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const step = (n, s) => console.log(`✔ ${String(n).padStart(2)} ${s}`);

const browser = await chromium.launch();
const admin = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const visitor = await (await browser.newContext()).newPage();
const errors = [];
admin.on('pageerror', (e) => errors.push(e.message));
visitor.on('pageerror', (e) => errors.push(e.message));
const shot = async (p, name) => SHOTS && p.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });

try {
  // 1. Log in
  await admin.goto(`${BASE}/admin/login`);
  await admin.fill('input[type=email]', EMAIL);
  await admin.fill('input[type=password]', PASSWORD);
  await admin.click('button[type=submit]');
  await admin.waitForURL('**/admin/dashboard');
  step(1, 'Logged in as administrator');

  // 2. Projects
  await admin.getByRole('link', { name: 'Projects' }).first().click();
  await admin.getByRole('heading', { name: 'Projects', level: 1 }).waitFor();
  step(2, 'Opened Projects');

  // 3–4. Create and fill
  await admin.getByRole('link', { name: 'Add project' }).first().click();
  await admin.getByLabel('Project title').fill(title);
  assert.equal(await admin.getByLabel('URL slug').inputValue(), slug, 'slug auto-generated');
  await admin.getByLabel('Short description').fill('A campus-wide wired and wireless network for 1,200 students and staff.');
  await admin
    .getByLabel('Full description')
    .fill('The college relied on consumer routers that failed daily.\n\nWe designed and installed a managed network covering all teaching blocks.');
  await admin.getByLabel('Challenges').fill('Frequent outages and no central management.');
  await admin.getByLabel('Solution implemented').fill('Structured Cat6 cabling, fibre backbone and managed Wi-Fi.');
  await admin.getByLabel('Results and outcomes').fill('All 24 classrooms covered by Wi-Fi\nOutages reduced from daily to none in three months');
  await admin.getByLabel('Category').selectOption({ label: 'Networking' });
  await admin.getByLabel('Client or organisation').fill('Sample College');
  await admin.getByLabel('Location').fill('Mukono, Uganda');
  await admin.getByLabel('Completion date').fill('2026-08-15');
  const services = admin.locator('#p-services');
  await services.fill('Computer networking');
  await services.press('Enter');
  const tech = admin.locator('#p-tech');
  await tech.fill('Ubiquiti UniFi');
  await tech.press('Enter');
  step(4, 'Entered project information');

  // Invalid file is rejected client-side
  await admin.locator('input[type=file]').first().setInputFiles(path.join(IMG, 'notimage.txt'));
  await admin.getByText('is not a supported image').waitFor();

  // 5. Cover image
  await admin.locator('input[type=file]').first().setInputFiles(path.join(IMG, 'cover.jpg'));
  await admin.locator('#p-cover-alt').waitFor({ timeout: 30000 });
  await admin.locator('#p-cover-alt').fill('Network cabinet installed in the main administration block');
  step(5, 'Uploaded cover image (3200 px JPG)');

  // 6. Gallery
  const galleryInput = admin.locator('input[type=file][multiple]').first();
  await galleryInput.setInputFiles([path.join(IMG, 'gallery1.jpg'), path.join(IMG, 'gallery2.png')]);
  await admin.getByLabel('Alternative text for gallery image 2').waitFor({ timeout: 30000 });
  await admin.getByLabel('Alternative text for gallery image 1').fill('Server rack after cable management');
  await admin.getByLabel('Alternative text for gallery image 2').fill('Wi-Fi coverage survey map');
  await admin.getByLabel('Move image 2 up').click();
  assert.equal(await admin.getByLabel('Alternative text for gallery image 1').inputValue(), 'Wi-Fi coverage survey map', 'reordered');
  step(6, 'Uploaded and reordered two gallery images');

  // 7. Save as draft
  await admin.getByRole('button', { name: 'Save draft' }).click();
  await admin.getByText('Draft saved').waitFor();
  await admin.waitForURL('**/admin/projects/*/edit');
  const editUrl = admin.url();
  await shot(admin, 'editor-draft');
  step(7, 'Saved as draft');

  // 8. Draft not public
  await visitor.goto(`${BASE}/projects`);
  await visitor.getByRole('heading', { name: 'What we deliver' }).waitFor();
  assert.equal(await visitor.getByText(title).count(), 0, 'draft hidden from listing');
  await visitor.goto(`${BASE}/projects/${slug}`);
  await visitor.getByRole('heading', { name: 'Project not found' }).waitFor();
  step(8, 'Draft is not visible publicly (listing and direct URL)');

  // 9–10. Edit and publish
  await admin.goto(editUrl);
  await admin.getByLabel('Featured project').click();
  await admin.getByRole('button', { name: 'Publish', exact: true }).click();
  await admin.getByText('Project published').waitFor();
  step(10, 'Edited and published');

  // 11–14. Public listing and detail
  await visitor.goto(`${BASE}/projects`);
  await visitor.getByRole('heading', { name: title }).waitFor();
  await shot(visitor, 'public-projects');
  step(12, 'Project appears on /projects');
  await visitor.getByRole('link', { name: `View project: ${title}` }).click();
  await visitor.getByRole('heading', { name: title, level: 1 }).waitFor();
  for (const text of ['Project overview', 'The challenge', 'Our solution', 'All 24 classrooms covered by Wi-Fi', 'Computer networking', 'Ubiquiti UniFi', 'Mukono, Uganda', 'August 2026']) {
    await visitor.getByText(text, { exact: false }).first().waitFor();
  }
  assert.equal(await visitor.getByText('Sample College').count(), 0, 'client hidden unless approved');
  const imgs = await visitor.$$eval('img', (els) => els.filter((e) => e.complete && e.naturalWidth > 0).map((e) => e.getAttribute('src')));
  assert.ok(imgs.filter((s) => s.includes('/cms-media/')).length >= 3, 'cover + 2 gallery images loaded');
  const coverSrc = imgs.find((s) => s.includes('/projects/'));
  assert.ok(coverSrc.endsWith('.webp'), 'large JPG optimised to WebP');
  assert.equal(await visitor.title(), `${title} | KJT TECHNOLOGIES`);
  assert.ok((await visitor.locator('meta[property="og:image"]').getAttribute('content')).includes('/cms-media/'));
  await shot(visitor, 'public-project-detail');
  step(14, 'Detail page shows all information, images and SEO tags');

  // 15. Edit and verify public update
  await admin.goto(editUrl);
  await admin.getByLabel('Short description').fill('UPDATED: campus-wide network for 1,200 students.');
  await admin.getByText('Show client name publicly').waitFor();
  await admin.getByLabel('Show client name publicly').click();
  await admin.getByRole('button', { name: 'Replace image' }).waitFor();
  await admin.locator('input[type=file]').first().setInputFiles(path.join(IMG, 'cover2.jpg'));
  await admin.waitForFunction(() => document.querySelector('#p-cover-alt') && !document.body.innerText.includes('Uploading'));
  await admin.getByRole('button', { name: 'Update published project' }).click();
  await admin.getByText('Changes published').waitFor();
  await visitor.goto(`${BASE}/projects/${slug}`);
  await visitor.getByText('UPDATED: campus-wide network').waitFor();
  await visitor.getByText('Sample College').first().waitFor();
  step(15, 'Edits (text, client approval, replaced cover) appear publicly');

  // 16. Unpublish
  await admin.getByRole('button', { name: 'Unpublish (save as draft)' }).click();
  await admin.getByText('Project unpublished').waitFor();
  await visitor.goto(`${BASE}/projects`);
  await visitor.getByRole('heading', { name: 'What we deliver' }).waitFor();
  assert.equal(await visitor.getByText(title).count(), 0);
  step(16, 'Unpublished project disappears from public listing');

  // 17. Republish from the table
  await admin.goto(`${BASE}/admin/projects`);
  await admin.getByRole('button', { name: `Actions for ${title}` }).first().click();
  await admin.getByRole('menuitem', { name: 'Publish' }).click();
  await admin.getByText('Project published').waitFor();
  await visitor.goto(`${BASE}/projects`);
  await visitor.getByRole('heading', { name: title }).waitFor();
  step(17, 'Republished from the projects table');

  // 18. Archive, trash, restore, permanent delete
  await admin.getByRole('button', { name: `Actions for ${title}` }).first().click();
  await admin.getByRole('menuitem', { name: 'Archive' }).click();
  await admin.getByText('Project archived').waitFor();
  await visitor.goto(`${BASE}/projects/${slug}`);
  await visitor.getByRole('heading', { name: 'Project not found' }).waitFor();
  await admin.getByRole('button', { name: `Actions for ${title}` }).first().click();
  await admin.getByRole('menuitem', { name: 'Move to recycle bin' }).click();
  await admin.getByRole('button', { name: 'Move to recycle bin' }).click();
  await admin.getByText('Moved to recycle bin').waitFor();
  await admin.getByRole('tab', { name: /Recycle bin/ }).click();
  await admin.getByRole('button', { name: `Actions for ${title}` }).first().click();
  await admin.getByRole('menuitem', { name: 'Restore as draft' }).click();
  await admin.getByText('Project restored').waitFor();
  await admin.getByRole('tab', { name: /All projects/ }).click();
  await admin.getByRole('button', { name: `Actions for ${title}` }).first().click();
  await admin.getByRole('menuitem', { name: 'Move to recycle bin' }).click();
  await admin.getByRole('button', { name: 'Move to recycle bin' }).click();
  await admin.getByRole('tab', { name: /Recycle bin/ }).click();
  await admin.getByRole('button', { name: `Actions for ${title}` }).first().click();
  await admin.getByRole('menuitem', { name: 'Delete permanently' }).click();
  const confirmBtn = admin.getByRole('button', { name: 'Delete permanently' });
  assert.ok(await confirmBtn.isDisabled(), 'permanent delete requires typing DELETE');
  await admin.getByLabel(/Type DELETE to confirm/).fill('DELETE');
  await confirmBtn.click();
  await admin.getByText('Project deleted permanently').waitFor();
  step(18, 'Archive hides it; recycle bin, restore and confirmed permanent delete work');

  assert.deepEqual(errors, [], 'no uncaught page errors');
  console.log('\nPROJECT WORKFLOW: ALL STEPS PASSED');
} catch (e) {
  await admin.screenshot({ path: path.join(SHOTS || '.', 'failure-admin.png'), fullPage: true }).catch(() => {});
  await visitor.screenshot({ path: path.join(SHOTS || '.', 'failure-visitor.png'), fullPage: true }).catch(() => {});
  console.error('FAILED:', e.message, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
