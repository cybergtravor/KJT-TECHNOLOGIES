/**
 * Admin → SEO (administrators only)
 *
 * - Search settings: default description, Google / Bing verification codes,
 *   Google Analytics 4 measurement ID (public identifiers, never secrets).
 * - Business details used in structured data: legal name, address, areas served.
 *   Only enter verified facts; empty fields are simply left out.
 * - Per-page overrides: title, description, hide from search engines.
 * - Live checklist: opens each public page in an audit window and checks the
 *   tags actually rendered (title, description, H1, canonical, indexing,
 *   structured data, image alt text). No scores or ranking promises.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Globe, ListChecks, Plus, Save, Search, Trash2, XCircle } from 'lucide-react';
import { Alert, Badge, Btn, Card, Field, PageHeader, Spinner, Tabs, TagInput, Toggle, cx, fmtDate, inputClass } from '../../admin/ui';
import { useConfirm, useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import { useAdminSession } from '../../admin/session';
import { loadPageSeo, loadSections, savePageSeo, saveSection } from '../../admin/lib/siteContent';
import { DEFAULT_CONTENT, type PageSeoMap, type PageSeoOverride, type SeoContent } from '../../lib/siteContent';
import { seoConfig } from '../../config/seo';
import { servicesData } from '../../data/servicesData';
import { STATIC_ROUTES } from '../../../api/_lib/staticRoutes';

type TabId = 'settings' | 'business' | 'pages' | 'checklist';

const AUDIT_PATHS: string[] = [
  ...STATIC_ROUTES.pages.map((p) => p.path),
  ...servicesData.slice(0, 3).map((s) => `/services/${s.slug}`),
];
const PAGE_CHOICES: string[] = [...STATIC_ROUTES.pages.map((p) => p.path), ...servicesData.map((s) => `/services/${s.slug}`)];

/** Accepts either the code or the whole <meta …content="code"> tag Google/Bing show. */
function extractToken(v: string): string {
  const m = v.match(/content\s*=\s*["']([^"']+)["']/i);
  return (m ? m[1] : v).trim();
}

function validateSeo(v: SeoContent): Record<string, string> {
  const e: Record<string, string> = {};
  if (v.siteDescription.trim().length < 50) e.siteDescription = 'Write at least 50 characters.';
  if (v.siteDescription.length > 300) e.siteDescription = 'Keep it under 300 characters.';
  if (v.googleVerification && !/^[A-Za-z0-9_-]{10,100}$/.test(v.googleVerification)) e.googleVerification = 'Paste only the code (letters, digits, - and _).';
  if (v.bingVerification && !/^[A-Za-z0-9]{10,64}$/.test(v.bingVerification)) e.bingVerification = 'Paste only the code (letters and digits).';
  if (v.ga4MeasurementId && !/^G-[A-Z0-9]{4,20}$/.test(v.ga4MeasurementId)) e.ga4MeasurementId = 'A GA4 measurement ID looks like G-XXXXXXXXXX.';
  if (!/^[A-Z]{2}$/.test(v.countryCode)) e.countryCode = 'Use the two-letter country code, e.g. UG.';
  if (!v.areaServed.length) e.areaServed = 'Add at least one area, e.g. Uganda.';
  return e;
}

interface AuditResult {
  path: string;
  checks: Array<{ ok: boolean | 'warn'; label: string; detail?: string }>;
  error?: string;
}

function auditDocument(doc: Document, path: string, expectNoindex: boolean): AuditResult {
  const checks: AuditResult['checks'] = [];
  const title = doc.title.trim();
  checks.push({
    ok: !title ? false : title.length >= 25 && title.length <= 65 ? true : 'warn',
    label: 'Title',
    detail: title ? `${title.length} characters — “${title}”` : 'Missing',
  });
  const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || '';
  checks.push({
    ok: !desc ? false : desc.length >= 70 && desc.length <= 160 ? true : 'warn',
    label: 'Meta description',
    detail: desc ? `${desc.length} characters (aim for 70–160)` : 'Missing',
  });
  const h1s = Array.from(doc.querySelectorAll('h1'));
  checks.push({ ok: h1s.length === 1, label: 'One H1 heading', detail: h1s.length === 1 ? `“${h1s[0].textContent?.trim().slice(0, 80)}”` : `${h1s.length} found` });
  const robots = doc.querySelector('meta[name="robots"]')?.getAttribute('content') || '';
  const noindex = /noindex/i.test(robots);
  checks.push({
    ok: noindex === expectNoindex ? true : false,
    label: 'Search engine indexing',
    detail: noindex ? (expectNoindex ? 'Hidden from search engines (as set in Admin → SEO)' : 'Hidden from search engines (noindex)') : 'Can be indexed',
  });
  const canonical = doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
  if (!noindex) {
    checks.push({
      ok: canonical.startsWith(seoConfig.siteUrl) ? true : false,
      label: 'Canonical address',
      detail: canonical || 'Missing',
    });
  }
  const og = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';
  checks.push({ ok: /^https:\/\//.test(og), label: 'Social sharing image', detail: og || 'Missing' });
  const ldTypes: string[] = [];
  let ldOk = true;
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
    try {
      const j = JSON.parse(s.textContent || '{}');
      const items = Array.isArray(j['@graph']) ? j['@graph'] : [j];
      items.forEach((i: any) => i && i['@type'] && ldTypes.push(String(i['@type'])));
    } catch {
      ldOk = false;
    }
  });
  checks.push({ ok: ldOk && ldTypes.length > 0, label: 'Structured data', detail: ldOk ? ldTypes.join(', ') || 'None' : 'Invalid JSON-LD' });
  const imgs = Array.from(doc.querySelectorAll('main img, #main-content img'));
  const noAlt = imgs.filter((i) => !i.hasAttribute('alt')).length;
  checks.push({ ok: noAlt === 0, label: 'Image alt text', detail: noAlt ? `${noAlt} of ${imgs.length} images have no alt attribute` : `${imgs.length} images checked` });
  return { path, checks };
}

const StatusIcon: React.FC<{ ok: boolean | 'warn' }> = ({ ok }) =>
  ok === true ? (
    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Pass" />
  ) : ok === 'warn' ? (
    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" aria-label="Review" />
  ) : (
    <XCircle className="h-4 w-4 shrink-0 text-red-600" aria-label="Fix" />
  );

export const AdminSeoPage: React.FC = () => {
  const session = useAdminSession();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<TabId>('settings');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [seo, setSeo] = useState<SeoContent>(DEFAULT_CONTENT.seo);
  const [savedSeo, setSavedSeo] = useState<SeoContent>(DEFAULT_CONTENT.seo);
  const [seoUpdated, setSeoUpdated] = useState<string | null>(null);
  const [pages, setPages] = useState<PageSeoMap>({});
  const [savedPages, setSavedPages] = useState<PageSeoMap>({});
  const [pagesUpdated, setPagesUpdated] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [newPath, setNewPath] = useState('');
  const [audit, setAudit] = useState<AuditResult[]>([]);
  const [auditing, setAuditing] = useState<string | null>(null);
  const cancelAudit = useRef(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [sections, ps] = await Promise.all([loadSections(), loadPageSeo()]);
      setSeo(sections.seo.value);
      setSavedSeo(sections.seo.value);
      setSeoUpdated(sections.seo.updatedAt);
      setPages(ps.value);
      setSavedPages(ps.value);
      setPagesUpdated(ps.updatedAt);
    } catch (e) {
      setLoadError((e as Error).message || 'The SEO settings could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session.can.manager) reload();
  }, [reload, session.can.manager]);

  const dirtySeo = JSON.stringify(seo) !== JSON.stringify(savedSeo);
  const dirtyPages = JSON.stringify(pages) !== JSON.stringify(savedPages);
  useUnsavedChanges(dirtySeo || dirtyPages, 'seo');

  const tempHost = /\.vercel\.app$|\.netlify\.app$|localhost|127\.0\.0\.1/.test(new URL(seoConfig.siteUrl).host);

  const set = <K extends keyof SeoContent>(k: K, v: SeoContent[K]) => setSeo((s) => ({ ...s, [k]: v }));

  const saveSettings = async () => {
    const clean: SeoContent = {
      ...seo,
      siteDescription: seo.siteDescription.trim(),
      googleVerification: extractToken(seo.googleVerification),
      bingVerification: extractToken(seo.bingVerification),
      ga4MeasurementId: seo.ga4MeasurementId.trim().toUpperCase(),
      legalName: seo.legalName.trim(),
      streetAddress: seo.streetAddress.trim(),
      locality: seo.locality.trim(),
      region: seo.region.trim(),
      postalCode: seo.postalCode.trim(),
      countryCode: seo.countryCode.trim().toUpperCase(),
      areaServed: seo.areaServed.map((a) => a.trim()).filter(Boolean),
    };
    const e = validateSeo(clean);
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0];
      setTab(['legalName', 'streetAddress', 'locality', 'region', 'postalCode', 'countryCode', 'areaServed'].includes(first) ? 'business' : 'settings');
      toast.error('Please check the highlighted fields', Object.values(e)[0]);
      return;
    }
    setSaving(true);
    try {
      const at = await saveSection('seo', clean);
      setSeo(clean);
      setSavedSeo(clean);
      setSeoUpdated(at);
      toast.success('SEO settings saved', 'They apply to visitors on their next page load.');
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const savePages = async () => {
    for (const [p, v] of (Object.entries(pages) as Array<[string, PageSeoOverride]>)) {
      if (v.title.length > 70) return toast.error('Title too long', `${p}: keep the title under 70 characters.`);
      if (v.description.length > 200) return toast.error('Description too long', `${p}: keep the description under 200 characters.`);
    }
    setSaving(true);
    try {
      const at = await savePageSeo(pages);
      setSavedPages(pages);
      setPagesUpdated(at);
      toast.success('Page settings saved');
    } catch (err) {
      toast.error('Not saved', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const runAudit = async (only?: string) => {
    const paths = only ? [only] : AUDIT_PATHS;
    // A separate window: the site forbids being framed (clickjacking protection), so no iframe.
    const win = window.open('about:blank', 'kjt-seo-audit', 'width=1100,height=800');
    if (!win) {
      toast.error('Audit window blocked', 'Allow pop-ups for this site, then try again.');
      return;
    }
    cancelAudit.current = false;
    const results: AuditResult[] = only ? audit.filter((a) => a.path !== only) : [];
    for (const path of paths) {
      if (cancelAudit.current || win.closed) break;
      setAuditing(path);
      try {
        win.location.href = `${window.location.origin}${path}`;
        const started = Date.now();
        // Wait until the page has rendered its own heading and structured data.
        await new Promise<void>((resolve) => {
          const tick = () => {
            if (win.closed) return resolve();
            try {
              const d = win.document;
              const ready =
                d.readyState === 'complete' &&
                win.location.pathname === path &&
                d.querySelector('h1') &&
                d.getElementById('kjt-structured-data-jsonld') &&
                !d.querySelector('[aria-busy="true"]');
              if (ready || Date.now() - started > 9000) return window.setTimeout(resolve, 700);
            } catch {
              /* navigating */
            }
            window.setTimeout(tick, 250);
          };
          window.setTimeout(tick, 400);
        });
        if (win.closed) break;
        results.push(auditDocument(win.document, path, Boolean(savedPages[path]?.noindex)));
      } catch (err) {
        results.push({ path, checks: [], error: (err as Error).message });
      }
      setAudit([...results].sort((a, b) => AUDIT_PATHS.indexOf(a.path) - AUDIT_PATHS.indexOf(b.path)));
    }
    setAuditing(null);
    if (!win.closed) win.close();
  };

  const summary = useMemo(() => {
    let pass = 0;
    let warn = 0;
    let fail = 0;
    audit.forEach((r) => r.checks.forEach((c) => (c.ok === true ? pass++ : c.ok === 'warn' ? warn++ : fail++)));
    return { pass, warn, fail };
  }, [audit]);

  if (!session.can.manager) {
    return (
      <>
        <PageHeader title="SEO" />
        <Alert tone="amber" title="Administrators only">SEO settings can be changed by administrators.</Alert>
      </>
    );
  }

  const fieldErr = (k: string) => errors[k];

  return (
    <>
      <PageHeader
        title="SEO and search visibility"
        description="Search engine settings, verified business details for structured data, page titles and a live checklist. Good SEO helps search engines understand the site; no setting can guarantee a ranking."
        actions={
          tab === 'pages' ? (
            <Btn variant="primary" icon={<Save className="h-4 w-4" />} onClick={savePages} loading={saving} disabled={!dirtyPages}>
              Save pages
            </Btn>
          ) : tab === 'checklist' ? null : (
            <Btn variant="primary" icon={<Save className="h-4 w-4" />} onClick={saveSettings} loading={saving} disabled={!dirtySeo}>
              Save settings
            </Btn>
          )
        }
      />

      {loading ? (
        <div className="flex items-center gap-3 py-10 text-ink-muted">
          <Spinner /> Loading SEO settings…
        </div>
      ) : loadError ? (
        <Alert tone="red" title="Could not load">
          {loadError}{' '}
          <button type="button" className="underline" onClick={reload}>
            Try again
          </button>
        </Alert>
      ) : (
        <>
          <Card className="mb-5" bodyClassName="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                <Globe className="h-4 w-4" /> Site address used for canonical links and the sitemap
              </p>
              <p className="mt-1 break-all font-mono text-sm text-ink">{seoConfig.siteUrl}</p>
              {tempHost && (
                <p className="mt-1 text-[13px] text-amber-800">
                  This is the hosting address. When the company domain is connected, set <code>VITE_SITE_URL</code> and{' '}
                  <code>SITE_URL</code> to it in Vercel and redeploy — every canonical link, the sitemap and robots.txt follow automatically.
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Btn size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />} onClick={() => window.open('/sitemap.xml', '_blank', 'noopener')}>
                Sitemap
              </Btn>
              <Btn size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />} onClick={() => window.open('/robots.txt', '_blank', 'noopener')}>
                robots.txt
              </Btn>
            </div>
          </Card>

          <Tabs
            tabs={[
              { id: 'settings', label: 'Search settings' },
              { id: 'business', label: 'Business details' },
              { id: 'pages', label: 'Pages', count: Object.keys(pages).length },
              { id: 'checklist', label: 'Checklist' },
            ]}
            active={tab}
            onChange={(id) => setTab(id as TabId)}
          />

          {tab === 'settings' && (
            <div className="grid gap-5 lg:grid-cols-2">
              <Card title="Default description" description={seoUpdated ? `Last saved ${fmtDate(seoUpdated, true)}` : 'Not customised yet'}>
                <Field
                  label="Website description"
                  htmlFor="seo-desc"
                  required
                  error={fieldErr('siteDescription')}
                  counter={{ value: seo.siteDescription.length, max: 160 }}
                  help="Used for pages without their own description and in the Organization structured data. Describe what KJT TECHNOLOGIES actually does."
                >
                  <textarea id="seo-desc" rows={4} className={inputClass} value={seo.siteDescription} onChange={(e) => set('siteDescription', e.target.value)} />
                </Field>
              </Card>
              <Card title="Search engine verification" description="Codes from Google Search Console and Bing Webmaster Tools (HTML tag method). They are public, not secret.">
                <div className="space-y-4">
                  <Field label="Google Search Console code" htmlFor="seo-g" optional error={fieldErr('googleVerification')} help="You can paste the whole <meta> tag; the code is extracted.">
                    <input id="seo-g" className={inputClass} value={seo.googleVerification} onChange={(e) => set('googleVerification', e.target.value)} autoComplete="off" />
                  </Field>
                  <Field label="Bing Webmaster Tools code" htmlFor="seo-b" optional error={fieldErr('bingVerification')}>
                    <input id="seo-b" className={inputClass} value={seo.bingVerification} onChange={(e) => set('bingVerification', e.target.value)} autoComplete="off" />
                  </Field>
                </div>
              </Card>
              <Card title="Google Analytics 4" description="Optional. Visitors are asked first; analytics loads only for those who accept, and never in the admin area.">
                <Field label="Measurement ID" htmlFor="seo-ga" optional error={fieldErr('ga4MeasurementId')} help="Looks like G-XXXXXXXXXX (GA4 → Admin → Data streams). Leave empty to use no analytics.">
                  <input id="seo-ga" className={inputClass} value={seo.ga4MeasurementId} onChange={(e) => set('ga4MeasurementId', e.target.value)} placeholder="G-" autoComplete="off" />
                </Field>
                {seo.ga4MeasurementId && (
                  <Alert tone="blue" className="mt-3">
                    The privacy policy and the cookie notice switch to describe Google Analytics automatically once this is saved.
                  </Alert>
                )}
              </Card>
              <Card title="Where else to look">
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-muted">
                  <li>Contact details and opening hours: Website content → Contact details.</li>
                  <li>Social profiles (structured data “sameAs”): Website content → Social media. Only real profiles.</li>
                  <li>Articles, projects and solutions: each editor has its own SEO title and description.</li>
                  <li>Founder page: Founder profile → SEO.</li>
                </ul>
              </Card>
            </div>
          )}

          {tab === 'business' && (
            <Card
              title="Business details for structured data"
              description="Search engines read these from the Organization and ProfessionalService data on every page. Enter only verified facts; leave a field empty rather than guess."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Registered legal name" htmlFor="seo-legal" optional className="sm:col-span-2" help="Only if KJT TECHNOLOGIES is registered under a different legal name. Shown in the footer copyright line.">
                  <input id="seo-legal" className={inputClass} value={seo.legalName} onChange={(e) => set('legalName', e.target.value)} />
                </Field>
                <Field label="Street / plot" htmlFor="seo-street" optional>
                  <input id="seo-street" className={inputClass} value={seo.streetAddress} onChange={(e) => set('streetAddress', e.target.value)} />
                </Field>
                <Field label="Town / locality" htmlFor="seo-loc" optional>
                  <input id="seo-loc" className={inputClass} value={seo.locality} onChange={(e) => set('locality', e.target.value)} />
                </Field>
                <Field label="District / region" htmlFor="seo-region" optional>
                  <input id="seo-region" className={inputClass} value={seo.region} onChange={(e) => set('region', e.target.value)} />
                </Field>
                <Field label="Postal code / P.O. Box" htmlFor="seo-postal" optional>
                  <input id="seo-postal" className={inputClass} value={seo.postalCode} onChange={(e) => set('postalCode', e.target.value)} />
                </Field>
                <Field label="Country code" htmlFor="seo-cc" required error={fieldErr('countryCode')}>
                  <input id="seo-cc" className={inputClass} maxLength={2} value={seo.countryCode} onChange={(e) => set('countryCode', e.target.value.toUpperCase())} />
                </Field>
                <Field label="Areas served" htmlFor="seo-areas" required error={fieldErr('areaServed')} help="Countries or regions you actually serve. Press Enter after each.">
                  <TagInput id="seo-areas" value={seo.areaServed} onChange={(v) => set('areaServed', v)} max={20} />
                </Field>
              </div>
              <p className="mt-4 text-[13px] text-ink-muted">
                The address shown to visitors comes from Website content → Contact details. Keep both the same. Map coordinates,
                ratings and opening-hours schema are deliberately not published.
              </p>
            </Card>
          )}

          {tab === 'pages' && (
            <Card
              title="Page titles and descriptions"
              description={`Override the built-in title or description of a page, or hide it from search engines (also removes it from the sitemap). ${pagesUpdated ? `Last saved ${fmtDate(pagesUpdated, true)}.` : ''}`}
            >
              <div className="mb-5 flex flex-col gap-2 sm:flex-row">
                <label htmlFor="seo-add-page" className="sr-only">
                  Page to customise
                </label>
                <select id="seo-add-page" className={cx(inputClass, 'sm:max-w-md')} value={newPath} onChange={(e) => setNewPath(e.target.value)}>
                  <option value="">Choose a page…</option>
                  {PAGE_CHOICES.filter((p) => !pages[p]).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <Btn
                  icon={<Plus className="h-4 w-4" />}
                  disabled={!newPath}
                  onClick={() => {
                    setPages((ps) => ({ ...ps, [newPath]: { title: '', description: '', noindex: false } }));
                    setNewPath('');
                  }}
                >
                  Customise page
                </Btn>
              </div>
              {Object.keys(pages).length === 0 ? (
                <p className="text-sm text-ink-muted">No overrides. Every page uses its built-in title and description.</p>
              ) : (
                <ul className="space-y-4">
                  {(Object.entries(pages) as Array<[string, PageSeoOverride]>).map(([path, v]) => (
                    <li key={path} className="rounded-lg border border-line p-4">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <a href={path} target="_blank" rel="noopener noreferrer" className="break-all font-mono text-sm font-semibold text-brand-700 hover:underline">
                          {path}
                        </a>
                        <Btn
                          size="sm"
                          variant="ghost"
                          icon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={async () => {
                            if (await confirm({ title: `Remove the override for ${path}?`, message: 'The page goes back to its built-in title and description.', confirmLabel: 'Remove', tone: 'danger' })) {
                              setPages((ps) => {
                                const n = { ...ps };
                                delete n[path];
                                return n;
                              });
                            }
                          }}
                        >
                          Remove
                        </Btn>
                      </div>
                      <div className="grid gap-3">
                        <Field label="Title" htmlFor={`pt-${path}`} optional counter={{ value: v.title.length, max: 65 }} help="Leave empty to keep the built-in title.">
                          <input id={`pt-${path}`} className={inputClass} value={v.title} onChange={(e) => setPages((ps) => ({ ...ps, [path]: { ...v, title: e.target.value } }))} />
                        </Field>
                        <Field label="Description" htmlFor={`pd-${path}`} optional counter={{ value: v.description.length, max: 160 }}>
                          <textarea id={`pd-${path}`} rows={2} className={inputClass} value={v.description} onChange={(e) => setPages((ps) => ({ ...ps, [path]: { ...v, description: e.target.value } }))} />
                        </Field>
                        <Toggle
                          id={`pn-${path}`}
                          checked={v.noindex}
                          onChange={(c) => setPages((ps) => ({ ...ps, [path]: { ...v, noindex: c } }))}
                          label="Hide from search engines"
                          description="Adds noindex and removes the page from the sitemap."
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {tab === 'checklist' && (
            <Card
              title="Live page checklist"
              description="Opens each page in a separate window and checks what visitors and search engines actually receive. Allow pop-ups for this site. Changes you have not saved are not reflected."
              actions={
                auditing ? (
                  <Btn
                    onClick={() => {
                      cancelAudit.current = true;
                    }}
                  >
                    Stop
                  </Btn>
                ) : (
                  <Btn variant="primary" icon={<ListChecks className="h-4 w-4" />} onClick={() => runAudit()}>
                    {audit.length ? 'Run again' : 'Run checklist'}
                  </Btn>
                )
              }
            >
              {auditing && (
                <div className="mb-4 flex items-center gap-2 text-sm text-ink-muted" role="status">
                  <Spinner /> Checking {auditing}…
                </div>
              )}
              {audit.length > 0 && (
                <p className="mb-4 flex flex-wrap gap-2 text-sm" role="status">
                  <Badge tone="green">{summary.pass} passed</Badge>
                  <Badge tone="amber">{summary.warn} to review</Badge>
                  <Badge tone="red">{summary.fail} to fix</Badge>
                </p>
              )}
              {audit.length === 0 && !auditing ? (
                <p className="flex items-center gap-2 text-sm text-ink-muted">
                  <Search className="h-4 w-4" /> Run the checklist to see the result for {AUDIT_PATHS.length} pages.
                </p>
              ) : (
                <ul className="space-y-3">
                  {audit.map((r) => (
                    <li key={r.path} className="rounded-lg border border-line p-4">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span className="break-all font-mono text-sm font-semibold text-navy-900">{r.path}</span>
                        <Btn size="sm" variant="ghost" disabled={Boolean(auditing)} onClick={() => runAudit(r.path)}>
                          Recheck
                        </Btn>
                      </div>
                      {r.error ? (
                        <p className="text-sm text-red-700">{r.error}</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {r.checks.map((c) => (
                            <li key={c.label} className="flex items-start gap-2 text-sm">
                              <StatusIcon ok={c.ok} />
                              <span className="min-w-0">
                                <span className="font-medium text-navy-900">{c.label}</span>
                                {c.detail && <span className="block break-words text-[13px] text-ink-muted">{c.detail}</span>}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </>
      )}
    </>
  );
};

export default AdminSeoPage;
