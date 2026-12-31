/**
 * =====================================================================
 * ADMIN — FOUNDER PROFILE MANAGEMENT  (/admin/founder)
 * =====================================================================
 * Edits the founder portfolio page (/founder): biography sections,
 * portrait (crop + optimise), timeline, linked products and projects,
 * interests, teaching activities, chosen insight articles, contact
 * details and page SEO.
 *
 * Workflow: Save draft → Preview (/admin/founder/preview) → Publish.
 * Visitors only see the published copy; Unpublish hides the page.
 * Administrators only (superadmin/admin) — enforced in the database.
 * =====================================================================
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Globe, Plus, RotateCcw, Save, Trash2, UploadCloud } from 'lucide-react';
import { Alert, Badge, Btn, Card, Field, IconBtn, PageHeader, Spinner, Tabs, TagInput, Toggle, cx, fmtDate, inputClass } from '../../admin/ui';
import { useConfirm, useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import { useAdminSession } from '../../admin/session';
import { RichTextEditor } from '../../components/admin/RichTextEditor';
import { PortraitCropper } from '../../admin/components/PortraitCropper';
import { ImageField } from '../../admin/components/media';
import { INTEREST_ICON_OPTIONS, InterestIconGlyph } from '../../components/founder/FounderView';
import { type FounderAdminState, listArticleOptions, listPortfolioOptions, loadFounderAdmin, publishFounder, saveFounderDraft, unpublishFounder } from '../../admin/lib/founder';
import { type FounderBlock, type FounderContent, type FounderPortfolioItem, FOUNDER_PATH, type InterestIcon } from '../../lib/founder';
import { FOUNDER_DEFAULTS } from '../../data/founderDefaults';
import { sanitizeArticleHtml } from '../../lib/contentSanitizer';
import { seoConfig } from '../../config/seo';

/** Native select styled like other CMS inputs (children are <option>s). */
const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ className, ...rest }) => (
  <select className={cx(inputClass, 'pr-8', className)} {...rest} />
);

const newId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`;
const move = <T,>(xs: T[], i: number, d: -1 | 1): T[] => {
  const j = i + d;
  if (j < 0 || j >= xs.length) return xs;
  const out = [...xs];
  [out[i], out[j]] = [out[j]!, out[i]!];
  return out;
};
const isHttps = (u: string) => !u || /^https:\/\/[^\s]+\.[^\s]+/.test(u.trim());

const RowControls: React.FC<{ label: string; i: number; n: number; onMove: (d: -1 | 1) => void; onDelete: () => void; visible?: boolean; onToggle?: () => void }> = ({ label, i, n, onMove, onDelete, visible, onToggle }) => (
  <div className="flex flex-shrink-0 items-center gap-1">
    {onToggle && (
      <IconBtn label={visible ? `Hide ${label}` : `Show ${label}`} onClick={onToggle}>
        {visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4 text-amber-700" />}
      </IconBtn>
    )}
    <IconBtn label={`Move ${label} up`} onClick={() => onMove(-1)} disabled={i === 0}><ArrowUp className="h-4 w-4" /></IconBtn>
    <IconBtn label={`Move ${label} down`} onClick={() => onMove(1)} disabled={i === n - 1}><ArrowDown className="h-4 w-4" /></IconBtn>
    <IconBtn label={`Delete ${label}`} onClick={onDelete}><Trash2 className="h-4 w-4 text-red-700" /></IconBtn>
  </div>
);

function validate(c: FounderContent): Record<string, string> {
  const e: Record<string, string> = {};
  if (c.fullName.trim().length < 2) e.fullName = 'Enter the full name.';
  if (!c.headline.trim()) e.headline = 'Enter a headline.';
  if (c.contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.contact.email.trim())) e.email = 'Enter a valid email address.';
  const digits = c.contact.whatsappNumber.replace(/\D/g, '');
  if (digits && digits.length < 9) e.whatsapp = 'Enter the WhatsApp number with country code, e.g. 256708947448.';
  c.portfolio.forEach((p, i) => { if (!isHttps(p.demoUrl)) e[`demo-${i}`] = 'Use a full https:// address.'; });
  if (c.seo.title.length > 70) e.seoTitle = 'Keep the title under 70 characters.';
  if (c.seo.description.length > 170) e.seoDescription = 'Keep the description under 170 characters.';
  if (c.seo.canonicalPath && !c.seo.canonicalPath.startsWith('/')) e.canonical = 'Use a path that starts with “/”, e.g. /founder.';
  return e;
}

const BLOCK_LABEL: Record<FounderBlock, string> = {
  about: 'About sections', timeline: 'Timeline', portfolio: 'Products & projects', interests: 'Technologies & interests',
  teaching: 'Teaching and education', insights: 'Founder insights', contact: 'Contact section',
};

export const AdminFounderPage: React.FC = () => {
  const session = useAdminSession();
  const toast = useToast();
  const confirm = useConfirm();
  const [state, setState] = useState<FounderAdminState | null>(null);
  const [form, setForm] = useState<FounderContent | null>(null);
  const [saved, setSaved] = useState('');
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState<'' | 'save' | 'publish' | 'unpublish'>('');
  const [tab, setTab] = useState('profile');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [portfolioOptions, setPortfolioOptions] = useState<Awaited<ReturnType<typeof listPortfolioOptions>>>([]);
  const [articleOptions, setArticleOptions] = useState<Awaited<ReturnType<typeof listArticleOptions>>>([]);

  const reload = useCallback(async () => {
    setLoadError('');
    try {
      const s = await loadFounderAdmin();
      setState(s);
      setForm(s.draft);
      setSaved(JSON.stringify(s.draft));
    } catch (e: any) {
      setLoadError(e.message);
    }
  }, []);

  useEffect(() => {
    if (!session.can.manager) return;
    reload();
    listPortfolioOptions().then(setPortfolioOptions).catch(() => undefined);
    listArticleOptions().then(setArticleOptions).catch(() => undefined);
  }, [reload, session.can.manager]);

  const dirty = !!form && JSON.stringify(form) !== saved;
  useUnsavedChanges(dirty, 'founder');

  const set = <K extends keyof FounderContent>(k: K, v: FounderContent[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const patch = <K extends 'teaching' | 'insights' | 'contact' | 'seo' | 'visibility'>(k: K, v: Partial<FounderContent[K]>) =>
    setForm((f) => (f ? { ...f, [k]: { ...f[k], ...v } } : f));

  const doSave = async (): Promise<boolean> => {
    if (!form || !state) return false;
    const e = validate(form);
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0]!;
      setTab(first.startsWith('demo-') ? 'portfolio' : ['seoTitle', 'seoDescription', 'canonical'].includes(first) ? 'seo' : ['email', 'whatsapp'].includes(first) ? 'contact' : 'profile');
      toast.error('Please check the highlighted fields', Object.values(e)[0]);
      return false;
    }
    // Sanitise rich text before it is stored.
    const clean: FounderContent = { ...form, sections: form.sections.map((s) => ({ ...s, html: sanitizeArticleHtml(s.html) })) };
    const at = await saveFounderDraft(clean, state.isNew ? null : state.draftUpdatedAt);
    setState({ ...state, draft: clean, draftUpdatedAt: at, updatedAt: at, isNew: false, hasUnpublishedChanges: true });
    setForm(clean);
    setSaved(JSON.stringify(clean));
    return true;
  };

  const run = async (kind: 'save' | 'publish' | 'unpublish') => {
    setBusy(kind);
    try {
      if (kind === 'save') {
        if (await doSave()) toast.success('Draft saved', 'Visitors still see the published version until you publish.');
      } else if (kind === 'publish') {
        if (dirty && !(await doSave())) return;
        await publishFounder();
        await reload();
        toast.success('Published', 'The founder page now shows this version.');
      } else {
        const ok = await confirm({ title: 'Unpublish the founder page?', message: 'Visitors will see “This profile is not available” until you publish again. Your content is kept.', confirmLabel: 'Unpublish', tone: 'danger' });
        if (!ok) return;
        await unpublishFounder();
        await reload();
        toast.success('Unpublished', 'The founder page is hidden from visitors.');
      }
    } catch (e: any) {
      toast.error(kind === 'save' ? 'Not saved' : kind === 'publish' ? 'Not published' : 'Not unpublished', e.message);
    } finally {
      setBusy('');
    }
  };

  const linkedRefs = useMemo(() => new Set(form?.portfolio.map((p) => `${p.kind}:${p.ref}`) || []), [form?.portfolio]);

  if (!session.can.manager) {
    return <Alert tone="amber" title="Administrators only">Only a Super Administrator or Administrator can edit the founder profile.</Alert>;
  }
  if (loadError) return <Alert title="The founder profile could not be loaded">{loadError} <button className="ml-2 underline" onClick={reload}>Try again</button></Alert>;
  if (!form || !state) return <Spinner label="Loading the founder profile…" />;

  const statusBadge = !state.isPublished
    ? <Badge tone="amber">Not published</Badge>
    : state.hasUnpublishedChanges || dirty
      ? <Badge tone="blue">Published — draft has changes</Badge>
      : <Badge tone="green">Published</Badge>;

  const updatePortfolio = (i: number, v: Partial<FounderPortfolioItem>) => set('portfolio', form.portfolio.map((p, j) => (j === i ? { ...p, ...v } : p)));
  const articleLabel = (slug: string) => articleOptions.find((a) => a.slug === slug)?.title || slug;

  return (
    <div className="pb-24">
      <PageHeader
        title="Founder profile"
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Founder profile' }]}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {statusBadge}
            <span>Draft saved {state.draftUpdatedAt ? fmtDate(state.draftUpdatedAt, true) : 'never'}</span>
            <span aria-hidden="true">·</span>
            <span>Last published {state.publishedAt ? fmtDate(state.publishedAt, true) : 'never'}</span>
          </span>
        }
        actions={
          <>
            {state.isPublished && (
              <Btn icon={<Globe className="h-4 w-4" />} onClick={() => window.open(FOUNDER_PATH, '_blank', 'noopener')}>View live</Btn>
            )}
            <Btn icon={<Eye className="h-4 w-4" />} disabled={dirty} title={dirty ? 'Save the draft first' : undefined}
              onClick={() => window.open('/admin/founder/preview', '_blank', 'noopener')}>
              Preview draft
            </Btn>
            <Btn icon={<Save className="h-4 w-4" />} loading={busy === 'save'} disabled={!!busy || (!dirty && !state.isNew)} onClick={() => run('save')}>Save draft</Btn>
            <Btn variant="primary" icon={<UploadCloud className="h-4 w-4" />} loading={busy === 'publish'} disabled={!!busy || (!dirty && state.isPublished && !state.hasUnpublishedChanges)} onClick={() => run('publish')}>
              Publish
            </Btn>
            {state.isPublished && <Btn variant="ghost" loading={busy === 'unpublish'} disabled={!!busy} onClick={() => run('unpublish')}>Unpublish</Btn>}
          </>
        }
      />
      {dirty && <Alert tone="blue" className="mb-4">You have unsaved changes. Save the draft to preview them; publish to put them on the website.</Alert>}

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'profile', label: 'Profile & portrait' },
          { id: 'about', label: 'Biography', count: form.sections.length },
          { id: 'timeline', label: 'Timeline', count: form.timeline.length },
          { id: 'portfolio', label: 'Products & projects', count: form.portfolio.length },
          { id: 'interests', label: 'Interests' },
          { id: 'teaching', label: 'Teaching' },
          { id: 'insights', label: 'Insights', count: form.insights.articleSlugs.length },
          { id: 'contact', label: 'Contact' },
          { id: 'seo', label: 'SEO' },
          { id: 'sections', label: 'Sections shown' },
        ]}
      />

      {tab === 'profile' && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title="Identity and hero" description="The large banner at the top of /founder.">
            <div className="space-y-4">
              <Field label="Full name" htmlFor="f-name" required error={errors.fullName}>
                <input id="f-name" className={inputClass} maxLength={120} value={form.fullName} onChange={(e) => set('fullName', e.target.value)} />
              </Field>
              <Field label="Title" htmlFor="f-title" help="Shown above the name, e.g. Founder, KJT TECHNOLOGIES.">
                <input id="f-title" className={inputClass} maxLength={120} value={form.title} onChange={(e) => set('title', e.target.value)} />
              </Field>
              <Field label="Headline" htmlFor="f-headline" required error={errors.headline} counter={{ value: form.headline.length, max: 120 }}>
                <textarea id="f-headline" rows={2} className={inputClass} value={form.headline} onChange={(e) => set('headline', e.target.value)} />
              </Field>
              <Field label="Introduction" htmlFor="f-desc" counter={{ value: form.heroDescription.length, max: 320 }}>
                <textarea id="f-desc" rows={4} className={inputClass} value={form.heroDescription} onChange={(e) => set('heroDescription', e.target.value)} />
              </Field>
              <Field label="Roles" htmlFor="f-roles" help="Short badges under the introduction. Only roles that are true today.">
                <TagInput id="f-roles" value={form.roles} onChange={(v) => set('roles', v)} max={8} />
              </Field>
              <Field label="Philosophy" htmlFor="f-motto" help="Shown on the portrait card and as a quote in the About area.">
                <input id="f-motto" className={inputClass} maxLength={140} value={form.motto} onChange={(e) => set('motto', e.target.value)} />
              </Field>
            </div>
          </Card>
          <Card title="Portrait" description="Upload a real photo of the founder. Crop a 4:5 portrait and a 1:1 square; both are optimised automatically.">
            <PortraitCropper value={form.portrait} onChange={(v) => set('portrait', v)} personName={form.fullName} />
          </Card>
        </div>
      )}

      {tab === 'about' && (
        <Card title="Biography sections" description="Each section has a heading and rich text. Reorder, hide or add sections; hidden sections stay saved."
          actions={<Btn size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => set('sections', [...form.sections, { id: newId('section'), heading: 'New section', html: '', visible: true }])}>Add section</Btn>}>
          <Field label="About heading" htmlFor="f-about-h" className="mb-6">
            <input id="f-about-h" className={inputClass} maxLength={120} value={form.aboutHeading} onChange={(e) => set('aboutHeading', e.target.value)} />
          </Field>
          <ol className="space-y-6">
            {form.sections.map((s, i) => (
              <li key={s.id} className={cx('rounded-lg border p-4', s.visible ? 'border-line' : 'border-dashed border-amber-300 bg-amber-50/40')}>
                <div className="mb-3 flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`sec-${s.id}`} className="sr-only">Section heading</label>
                    <input id={`sec-${s.id}`} className={cx(inputClass, 'font-semibold')} maxLength={120} value={s.heading} placeholder="Section heading"
                      onChange={(e) => set('sections', form.sections.map((x) => (x.id === s.id ? { ...x, heading: e.target.value } : x)))} />
                  </div>
                  <RowControls label={`section “${s.heading}”`} i={i} n={form.sections.length} visible={s.visible}
                    onToggle={() => set('sections', form.sections.map((x) => (x.id === s.id ? { ...x, visible: !x.visible } : x)))}
                    onMove={(d) => set('sections', move(form.sections, i, d))}
                    onDelete={async () => { if (await confirm({ title: `Delete “${s.heading || 'this section'}”?`, message: 'The section is removed from the draft. Publish to remove it from the website.', confirmLabel: 'Delete', tone: 'danger' })) set('sections', form.sections.filter((x) => x.id !== s.id)); }} />
                </div>
                <RichTextEditor value={s.html} minHeight="160px" onChange={(html) => set('sections', form.sections.map((x) => (x.id === s.id ? { ...x, html } : x)))} />
              </li>
            ))}
          </ol>
          <div className="mt-6">
            <Btn size="sm" variant="ghost" icon={<RotateCcw className="h-4 w-4" />}
              onClick={async () => { if (await confirm({ title: 'Restore the supplied biography?', message: 'Replaces the sections in this draft with the original biography text. Nothing is published until you publish.', confirmLabel: 'Restore' })) set('sections', structuredClone(FOUNDER_DEFAULTS.sections)); }}>
              Restore the original biography
            </Btn>
          </div>
        </Card>
      )}

      {tab === 'timeline' && (
        <Card title="Timeline" description="Milestones in order. Leave the date empty when there is no confirmed date — no date is better than a guessed one."
          actions={<Btn size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => set('timeline', [...form.timeline, { id: newId('milestone'), title: '', date: '', description: '', visible: true }])}>Add milestone</Btn>}>
          <ol className="space-y-4">
            {form.timeline.map((t, i) => (
              <li key={t.id} className={cx('rounded-lg border p-4', t.visible ? 'border-line' : 'border-dashed border-amber-300 bg-amber-50/40')}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="grid flex-1 gap-3 sm:grid-cols-[10rem_1fr]">
                    <Field label="Date or range" htmlFor={`tl-d-${t.id}`} optional>
                      <input id={`tl-d-${t.id}`} className={inputClass} maxLength={40} placeholder="e.g. 2025" value={t.date}
                        onChange={(e) => set('timeline', form.timeline.map((x) => (x.id === t.id ? { ...x, date: e.target.value } : x)))} />
                    </Field>
                    <Field label="Milestone" htmlFor={`tl-t-${t.id}`} required>
                      <input id={`tl-t-${t.id}`} className={inputClass} maxLength={140} value={t.title}
                        onChange={(e) => set('timeline', form.timeline.map((x) => (x.id === t.id ? { ...x, title: e.target.value } : x)))} />
                    </Field>
                    <Field label="Description" htmlFor={`tl-x-${t.id}`} optional className="sm:col-span-2">
                      <textarea id={`tl-x-${t.id}`} rows={2} className={inputClass} maxLength={600} value={t.description}
                        onChange={(e) => set('timeline', form.timeline.map((x) => (x.id === t.id ? { ...x, description: e.target.value } : x)))} />
                    </Field>
                  </div>
                  <RowControls label={`milestone “${t.title}”`} i={i} n={form.timeline.length} visible={t.visible}
                    onToggle={() => set('timeline', form.timeline.map((x) => (x.id === t.id ? { ...x, visible: !x.visible } : x)))}
                    onMove={(d) => set('timeline', move(form.timeline, i, d))}
                    onDelete={async () => { if (await confirm({ title: 'Delete this milestone?', confirmLabel: 'Delete', tone: 'danger' })) set('timeline', form.timeline.filter((x) => x.id !== t.id)); }} />
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {tab === 'portfolio' && (
        <Card title="Products & Digital Innovations"
          description={<>Links to existing records in <a className="underline" href="/admin/projects">Portfolio</a> and <a className="underline" href="/admin/products">Solutions & products</a> — screenshots, technologies, status and GitHub links are edited there, so nothing is duplicated. Unpublished records are hidden from visitors automatically.</>}>
          <Field label="Introduction" htmlFor="pf-intro" className="mb-5">
            <textarea id="pf-intro" rows={2} className={inputClass} value={form.portfolioIntro} onChange={(e) => set('portfolioIntro', e.target.value)} />
          </Field>
          <ol className="space-y-4">
            {form.portfolio.map((p, i) => {
              const opt = portfolioOptions.find((o) => o.kind === p.kind && o.ref === p.ref);
              return (
                <li key={p.id} className={cx('rounded-lg border p-4', p.visible ? 'border-line' : 'border-dashed border-amber-300 bg-amber-50/40')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-navy-900">{opt?.label || p.ref}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-ink-subtle">
                        {p.kind === 'product' ? 'Product' : 'Project'} · {p.ref}
                        {opt ? <Badge tone={opt.state === 'Published' ? 'green' : 'amber'}>{opt.state}</Badge> : <Badge tone="red">Record not found</Badge>}
                      </p>
                    </div>
                    <RowControls label={opt?.label || p.ref} i={i} n={form.portfolio.length} visible={p.visible}
                      onToggle={() => updatePortfolio(i, { visible: !p.visible })}
                      onMove={(d) => set('portfolio', move(form.portfolio, i, d))}
                      onDelete={async () => { if (await confirm({ title: 'Remove from the founder page?', message: 'Only the link is removed. The product or project itself is not changed.', confirmLabel: 'Remove', tone: 'danger' })) set('portfolio', form.portfolio.filter((x) => x.id !== p.id)); }} />
                  </div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <Field label="His role" htmlFor={`pf-role-${p.id}`} optional help="e.g. Founder and lead developer. Leave empty if not confirmed.">
                      <input id={`pf-role-${p.id}`} className={inputClass} maxLength={140} value={p.role} onChange={(e) => updatePortfolio(i, { role: e.target.value })} />
                    </Field>
                    <Field label="Status label" htmlFor={`pf-status-${p.id}`} optional help="Overrides the record’s status, e.g. “In development”. Never call unfinished work complete.">
                      <input id={`pf-status-${p.id}`} className={inputClass} maxLength={60} value={p.statusLabel} onChange={(e) => updatePortfolio(i, { statusLabel: e.target.value })} />
                    </Field>
                    <Field label="Live demo link" htmlFor={`pf-demo-${p.id}`} optional error={errors[`demo-${i}`]} help="Defaults to the record’s live URL.">
                      <input id={`pf-demo-${p.id}`} type="url" className={inputClass} placeholder="https://" value={p.demoUrl} onChange={(e) => updatePortfolio(i, { demoUrl: e.target.value })} />
                    </Field>
                    <div className="flex items-end pb-2">
                      <Toggle label="Feature this item" description="Featured items are listed first." checked={p.featured} onChange={(v) => updatePortfolio(i, { featured: v })} />
                    </div>
                    <Field label="Key capabilities" htmlFor={`pf-cap-${p.id}`} optional className="md:col-span-2" help="Leave empty to use the record’s own features.">
                      <TagInput id={`pf-cap-${p.id}`} value={p.capabilities} onChange={(v) => updatePortfolio(i, { capabilities: v })} max={16} />
                    </Field>
                    <Field label="Related articles" htmlFor={`pf-art-${p.id}`} optional className="md:col-span-2">
                      <ArticlePicker id={`pf-art-${p.id}`} value={p.relatedArticleSlugs} options={articleOptions} labelOf={articleLabel} onChange={(v) => updatePortfolio(i, { relatedArticleSlugs: v })} />
                    </Field>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="mt-5 max-w-md">
            <Field label="Add a product or project" htmlFor="pf-add">
              <Select id="pf-add" value="" onChange={(e) => {
                const [kind, ref] = e.target.value.split(':') as ['product' | 'project', string];
                if (!ref) return;
                set('portfolio', [...form.portfolio, { id: newId(kind), kind, ref, role: '', capabilities: [], statusLabel: '', demoUrl: '', relatedArticleSlugs: [], featured: false, visible: true }]);
              }}>
                <option value="">Choose…</option>
                {portfolioOptions.filter((o) => !linkedRefs.has(`${o.kind}:${o.ref}`)).map((o) => (
                  <option key={`${o.kind}:${o.ref}`} value={`${o.kind}:${o.ref}`}>{o.kind === 'product' ? 'Product' : 'Project'}: {o.label} ({o.state})</option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>
      )}

      {tab === 'interests' && (
        <Card title="Technologies & Areas of Interest" description="Grouped with icons. Interests only — no proficiency percentages or claims of certified expertise."
          actions={<Btn size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => set('interests', [...form.interests, { id: newId('group'), category: 'New category', items: [] }])}>Add category</Btn>}>
          <Field label="Introduction" htmlFor="in-intro" className="mb-5">
            <textarea id="in-intro" rows={2} className={inputClass} value={form.interestsIntro} onChange={(e) => set('interestsIntro', e.target.value)} />
          </Field>
          <div className="space-y-5">
            {form.interests.map((g, gi) => {
              const setGroup = (v: Partial<typeof g>) => set('interests', form.interests.map((x, j) => (j === gi ? { ...x, ...v } : x)));
              return (
                <div key={g.id} className="rounded-lg border border-line p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <label htmlFor={`ig-${g.id}`} className="sr-only">Category name</label>
                      <input id={`ig-${g.id}`} className={cx(inputClass, 'font-semibold')} value={g.category} maxLength={80} onChange={(e) => setGroup({ category: e.target.value })} />
                    </div>
                    <RowControls label={`category “${g.category}”`} i={gi} n={form.interests.length}
                      onMove={(d) => set('interests', move(form.interests, gi, d))}
                      onDelete={async () => { if (await confirm({ title: `Delete “${g.category}” and its items?`, confirmLabel: 'Delete', tone: 'danger' })) set('interests', form.interests.filter((x) => x.id !== g.id)); }} />
                  </div>
                  <ul className="mt-3 space-y-2">
                    {g.items.map((it, ii) => (
                      <li key={it.id} className="flex flex-wrap items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 text-brand-700"><InterestIconGlyph icon={it.icon} className="h-4 w-4" /></span>
                        <label htmlFor={`ii-${it.id}`} className="sr-only">Interest</label>
                        <input id={`ii-${it.id}`} className={cx(inputClass, 'min-w-[12rem] flex-1')} value={it.label} maxLength={80}
                          onChange={(e) => setGroup({ items: g.items.map((x, j) => (j === ii ? { ...x, label: e.target.value } : x)) })} />
                        <label htmlFor={`iic-${it.id}`} className="sr-only">Icon</label>
                        <Select id={`iic-${it.id}`} className="w-36" value={it.icon} onChange={(e) => setGroup({ items: g.items.map((x, j) => (j === ii ? { ...x, icon: e.target.value as InterestIcon } : x)) })}>
                          {INTEREST_ICON_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                        </Select>
                        <RowControls label={it.label} i={ii} n={g.items.length}
                          onMove={(d) => setGroup({ items: move(g.items, ii, d) })}
                          onDelete={() => setGroup({ items: g.items.filter((x) => x.id !== it.id) })} />
                      </li>
                    ))}
                  </ul>
                  <Btn size="sm" variant="ghost" className="mt-2" icon={<Plus className="h-4 w-4" />} onClick={() => setGroup({ items: [...g.items, { id: newId('interest'), label: '', icon: 'lightbulb' }] })}>Add interest</Btn>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {tab === 'teaching' && (
        <div className="space-y-6">
          <Card title="Teaching and education">
            <div className="space-y-4">
              <Field label="Introduction" htmlFor="te-intro">
                <textarea id="te-intro" rows={3} className={inputClass} value={form.teaching.intro} onChange={(e) => patch('teaching', { intro: e.target.value })} />
              </Field>
              <Field label="Areas of interest in education" htmlFor="te-focus">
                <TagInput id="te-focus" value={form.teaching.focus} onChange={(v) => patch('teaching', { focus: v })} max={16} />
              </Field>
            </div>
          </Card>
          <Card title="Educational activities" description="Optional: teaching projects and technology learning initiatives. Shown only when at least one is visible."
            actions={<Btn size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => patch('teaching', { activities: [...form.teaching.activities, { id: newId('activity'), title: '', description: '', date: '', visible: true }] })}>Add activity</Btn>}>
            {form.teaching.activities.length === 0 && <p className="text-sm text-ink-subtle">No activities yet.</p>}
            <ol className="space-y-4">
              {form.teaching.activities.map((a, i) => {
                const upd = (v: Partial<typeof a>) => patch('teaching', { activities: form.teaching.activities.map((x, j) => (j === i ? { ...x, ...v } : x)) });
                return (
                  <li key={a.id} className={cx('rounded-lg border p-4', a.visible ? 'border-line' : 'border-dashed border-amber-300 bg-amber-50/40')}>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <div className="grid flex-1 gap-3 sm:grid-cols-[10rem_1fr]">
                        <Field label="Date" htmlFor={`ac-d-${a.id}`} optional><input id={`ac-d-${a.id}`} className={inputClass} maxLength={40} value={a.date} onChange={(e) => upd({ date: e.target.value })} /></Field>
                        <Field label="Title" htmlFor={`ac-t-${a.id}`} required><input id={`ac-t-${a.id}`} className={inputClass} maxLength={140} value={a.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
                        <Field label="Description" htmlFor={`ac-x-${a.id}`} optional className="sm:col-span-2"><textarea id={`ac-x-${a.id}`} rows={2} className={inputClass} maxLength={800} value={a.description} onChange={(e) => upd({ description: e.target.value })} /></Field>
                      </div>
                      <RowControls label={`activity “${a.title}”`} i={i} n={form.teaching.activities.length} visible={a.visible}
                        onToggle={() => upd({ visible: !a.visible })}
                        onMove={(d) => patch('teaching', { activities: move(form.teaching.activities, i, d) })}
                        onDelete={async () => { if (await confirm({ title: 'Delete this activity?', confirmLabel: 'Delete', tone: 'danger' })) patch('teaching', { activities: form.teaching.activities.filter((x) => x.id !== a.id) }); }} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>
      )}

      {tab === 'insights' && (
        <Card title="Founder insights" description="Choose which published articles appear on the founder page, in this order. Articles are written in Articles & insights.">
          <Field label="Introduction" htmlFor="ins-intro" className="mb-5">
            <textarea id="ins-intro" rows={2} className={inputClass} value={form.insights.intro} onChange={(e) => patch('insights', { intro: e.target.value })} />
          </Field>
          <ArticlePicker id="ins-pick" ordered value={form.insights.articleSlugs} options={articleOptions} labelOf={articleLabel} onChange={(v) => patch('insights', { articleSlugs: v })} />
        </Card>
      )}

      {tab === 'contact' && (
        <Card title="“Have an Idea? Let’s Talk Technology.”" description="Messages from the form are stored in Enquiries, tagged “Founder portfolio enquiry”.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Heading" htmlFor="ct-h" className="md:col-span-2"><input id="ct-h" className={inputClass} maxLength={120} value={form.contact.heading} onChange={(e) => patch('contact', { heading: e.target.value })} /></Field>
            <Field label="Text" htmlFor="ct-t" className="md:col-span-2"><textarea id="ct-t" rows={2} className={inputClass} maxLength={400} value={form.contact.text} onChange={(e) => patch('contact', { text: e.target.value })} /></Field>
            <Field label="WhatsApp number" htmlFor="ct-wa" error={errors.whatsapp} help="Country code, digits only, e.g. 256708947448. Empty hides the button.">
              <input id="ct-wa" type="tel" className={inputClass} value={form.contact.whatsappNumber} onChange={(e) => patch('contact', { whatsappNumber: e.target.value })} />
            </Field>
            <Field label="Email address" htmlFor="ct-em" error={errors.email} help="Use the verified company email.">
              <input id="ct-em" type="email" className={inputClass} value={form.contact.email} onChange={(e) => patch('contact', { email: e.target.value })} />
            </Field>
            <Field label="WhatsApp opening message" htmlFor="ct-msg" className="md:col-span-2" counter={{ value: form.contact.whatsappMessage.length, max: 400 }}>
              <textarea id="ct-msg" rows={3} className={inputClass} value={form.contact.whatsappMessage} onChange={(e) => patch('contact', { whatsappMessage: e.target.value })} />
            </Field>
            <div className="md:col-span-2"><Toggle label="Show the enquiry form" checked={form.contact.showForm} onChange={(v) => patch('contact', { showForm: v })} /></div>
          </div>
        </Card>
      )}

      {tab === 'seo' && (
        <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
          <Card title="Search and social sharing" description="How the founder page appears in Google and when shared.">
            <div className="space-y-4">
              <Field label="Page title" htmlFor="seo-t" error={errors.seoTitle} counter={{ value: form.seo.title.length, max: 60 }}>
                <input id="seo-t" className={inputClass} value={form.seo.title} onChange={(e) => patch('seo', { title: e.target.value })} />
              </Field>
              <Field label="Meta description" htmlFor="seo-d" error={errors.seoDescription} counter={{ value: form.seo.description.length, max: 160 }}>
                <textarea id="seo-d" rows={3} className={inputClass} value={form.seo.description} onChange={(e) => patch('seo', { description: e.target.value })} />
              </Field>
              <Field label="Canonical path" htmlFor="seo-c" error={errors.canonical} help={`Full address: ${seoConfig.siteUrl}${form.seo.canonicalPath || FOUNDER_PATH}`}>
                <input id="seo-c" className={inputClass} value={form.seo.canonicalPath} onChange={(e) => patch('seo', { canonicalPath: e.target.value })} />
              </Field>
              <Field label="Social sharing image" htmlFor="seo-img" optional help="1200 × 630 px works best. Without one, the portrait is used.">
                <ImageField id="seo-img" folder="website" value={form.seo.imageUrl ? { url: form.seo.imageUrl, alt: form.seo.imageAlt } : null}
                  onChange={(v) => patch('seo', { imageUrl: v?.url || '', imageAlt: v?.alt || '' })} />
              </Field>
              <Toggle label="Hide from search engines (noindex)" description="Leave off so the page can be found by name." checked={form.seo.noindex} onChange={(v) => patch('seo', { noindex: v })} />
            </div>
          </Card>
          <Card title="Checklist">
            <SeoChecklist c={form} />
          </Card>
        </div>
      )}

      {tab === 'sections' && (
        <Card title="Sections shown on the page" description="Hidden sections keep their content. Empty sections are hidden automatically.">
          <div className="space-y-4">
            {(Object.keys(BLOCK_LABEL) as FounderBlock[]).map((b) => (
              <Toggle key={b} label={BLOCK_LABEL[b]} checked={form.visibility[b]} onChange={(v) => patch('visibility', { [b]: v } as Partial<FounderContent['visibility']>)} />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

const ArticlePicker: React.FC<{
  id: string;
  value: string[];
  onChange: (v: string[]) => void;
  options: Array<{ slug: string; title: string; author: string; status: string }>;
  labelOf: (slug: string) => string;
  ordered?: boolean;
}> = ({ id, value, onChange, options, labelOf, ordered }) => (
  <div>
    {value.length > 0 && (
      <ol className="mb-3 space-y-2">
        {value.map((slug, i) => {
          const o = options.find((x) => x.slug === slug);
          return (
            <li key={slug} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{labelOf(slug)}</span>
              {o && o.status !== 'published' && <Badge tone="amber">{o.status}</Badge>}
              {!o && <Badge tone="red">Not found</Badge>}
              {ordered && (
                <>
                  <IconBtn label="Move up" disabled={i === 0} onClick={() => onChange(move(value, i, -1))}><ArrowUp className="h-4 w-4" /></IconBtn>
                  <IconBtn label="Move down" disabled={i === value.length - 1} onClick={() => onChange(move(value, i, 1))}><ArrowDown className="h-4 w-4" /></IconBtn>
                </>
              )}
              <IconBtn label={`Remove ${labelOf(slug)}`} onClick={() => onChange(value.filter((x) => x !== slug))}><Trash2 className="h-4 w-4 text-red-700" /></IconBtn>
            </li>
          );
        })}
      </ol>
    )}
    <label htmlFor={id} className="sr-only">Add an article</label>
    <Select id={id} value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])}>
      <option value="">Add an article…</option>
      {options.filter((o) => !value.includes(o.slug)).map((o) => (
        <option key={o.slug} value={o.slug}>{o.title}{o.author ? ` — ${o.author}` : ''}{o.status !== 'published' ? ` (${o.status})` : ''}</option>
      ))}
    </Select>
  </div>
);

const SeoChecklist: React.FC<{ c: FounderContent }> = ({ c }) => {
  const checks: Array<[boolean, string]> = [
    [c.seo.title.length >= 20 && c.seo.title.length <= 60, 'Title is 20–60 characters'],
    [c.seo.title.toLowerCase().includes(c.fullName.toLowerCase().split(' ')[0] || '~'), 'Title includes the founder’s name'],
    [c.seo.description.length >= 70 && c.seo.description.length <= 160, 'Description is 70–160 characters'],
    [!!(c.seo.imageUrl || c.portrait?.url), 'Has a sharing image or portrait'],
    [!!c.portrait?.alt?.trim() || !c.portrait, 'Portrait has alternative text'],
    [c.sections.filter((s) => s.visible).length >= 2, 'At least two visible biography sections'],
    [!c.seo.noindex, 'Page can be indexed'],
    [(c.seo.canonicalPath || FOUNDER_PATH) === FOUNDER_PATH, 'Canonical points to /founder'],
  ];
  return (
    <ul className="space-y-2 text-sm">
      {checks.map(([ok, label]) => (
        <li key={label} className="flex items-start gap-2">
          <span className={cx('mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold', ok ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800')} aria-hidden="true">{ok ? '✓' : '!'}</span>
          <span className={ok ? 'text-ink' : 'text-amber-900'}>{label}<span className="sr-only">{ok ? ' — done' : ' — needs attention'}</span></span>
        </li>
      ))}
    </ul>
  );
};
