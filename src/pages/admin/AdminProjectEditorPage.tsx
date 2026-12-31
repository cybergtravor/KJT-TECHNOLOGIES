/**
 * =====================================================================
 * ADMIN — ADD / EDIT PROJECT
 * =====================================================================
 * Two-column form: content on the left, publishing controls on the right.
 * - Slug generated from the title (editable; locked once published unless
 *   changed deliberately, because changing it breaks shared links)
 * - Save as draft at any time; publishing requires a complete case study
 * - Cover image + gallery uploads with progress, reordering and alt text
 * - Live preview of unsaved changes using the public page layout
 * - Unsaved-change warnings
 * =====================================================================
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Eye, ExternalLink, Globe, Lock, Plus, Save, Trash2, X, EyeOff } from 'lucide-react';
import {
  Alert,
  Badge,
  Btn,
  Card,
  Field,
  PageHeader,
  SelectInput,
  Spinner,
  TagInput,
  Toggle,
  cx,
  fmtDate,
  inputClass,
  slugify,
} from '../../admin/ui';
import { useConfirm, useNavigationGuard, useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import { GalleryField, ImageField, type ImageValue } from '../../admin/components/media';
import {
  type Project,
  type ProjectCategory,
  type ProjectInput,
  createProjectCategory,
  emptyProject,
  getProject,
  isSlugTaken,
  listProjectCategories,
  projectToInput,
  saveProject,
  trashProject,
} from '../../admin/lib/projects';
import { ProjectDetailView } from '../../components/projects/ProjectDetailView';
import { servicesData } from '../../data/servicesData';
import { VisibilityBadge } from './AdminProjectsPage';
import { seoConfig } from '../../config/seo';

const TECH_SUGGESTIONS = [
  'React', 'TypeScript', 'Node.js', 'PHP', 'Laravel', 'Python', 'Django', 'Flutter', 'Android', 'iOS',
  'PostgreSQL', 'MySQL', 'Supabase', 'Firebase', 'WordPress', 'Tailwind CSS', 'AWS', 'Microsoft 365',
  'Cisco switches', 'MikroTik routers', 'Ubiquiti UniFi', 'Fortinet firewall', 'Cat6 cabling', 'Fibre optic cabling',
  'Hikvision IP cameras', 'Dahua NVR', 'Biometric terminals', 'Windows Server', 'Linux', 'VPN',
];

type Errors = Partial<Record<keyof ProjectInput | 'coverAlt' | 'gallery', string>>;

function validate(f: ProjectInput, forPublish: boolean): Errors {
  const e: Errors = {};
  if (f.title.trim().length < 3) e.title = 'Enter a project title (at least 3 characters).';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug)) e.slug = 'Use lowercase letters, numbers and single hyphens only, e.g. "school-cctv-installation".';
  if (f.shortDescription.length > 320) e.shortDescription = 'Keep the short description under 320 characters.';
  if (f.repositoryUrl && !/^https:\/\/[^\s]+\.[^\s]+/.test(f.repositoryUrl.trim())) e.repositoryUrl = 'Enter a full https:// address, e.g. https://github.com/…';
  if (f.externalUrl && !/^https?:\/\/[^\s]+\.[^\s]+/.test(f.externalUrl)) e.externalUrl = 'Enter a full web address starting with https://';
  if (f.coverImageUrl && !f.coverImageAlt.trim() && forPublish) e.coverAlt = 'Describe the cover image (alternative text) before publishing.';
  if (forPublish) {
    if (!f.shortDescription.trim()) e.shortDescription = 'A short description is required to publish.';
    if (f.fullDescription.trim().length < 40) e.fullDescription = 'Write a full description (at least 40 characters) before publishing.';
    if (!f.categoryId) e.categoryId = 'Choose a category before publishing.';
    if (!f.coverImageUrl) e.coverImageUrl = 'Add a cover image before publishing.';
    if (f.gallery.some((g) => !g.alt.trim())) e.gallery = 'Add alternative text to every gallery image before publishing.';
  }
  if (f.seoTitle.length > 200) e.seoTitle = 'SEO title is too long.';
  if (f.seoDescription.length > 320) e.seoDescription = 'Meta description is too long.';
  return e;
}

export const AdminProjectEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isNew = !id;
  const navigate = useNavigate();
  const guard = useNavigationGuard();
  const toast = useToast();
  const confirm = useConfirm();

  const [form, setForm] = useState<ProjectInput>(emptyProject());
  const [initial, setInitial] = useState<string>(JSON.stringify(emptyProject()));
  const [saved, setSaved] = useState<Project | null>(null);
  const [categories, setCategories] = useState<ProjectCategory[]>([]);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState<null | 'draft' | 'publish' | 'update' | 'unpublish'>(null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [slugUnlocked, setSlugUnlocked] = useState(isNew);
  const [preview, setPreview] = useState(false);
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const formTop = useRef<HTMLDivElement>(null);

  const dirty = JSON.stringify(form) !== initial;
  useUnsavedChanges(dirty && !saving, 'project-editor');

  useEffect(() => {
    listProjectCategories()
      .then(setCategories)
      .catch((e) => toast.error('Could not load categories', e.message));
  }, [toast]);

  useEffect(() => {
    if (isNew) return;
    (async () => {
      try {
        const p = await getProject(id!);
        if (!p) {
          setLoadError('This project does not exist or has been deleted permanently.');
          return;
        }
        const input = projectToInput(p);
        setSaved(p);
        setForm(input);
        setInitial(JSON.stringify(input));
        setSlugUnlocked(p.visibility !== 'published');
      } catch (e: any) {
        setLoadError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, isNew]);

  const set = <K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) => {
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === 'title' && !slugTouched) next.slug = slugify(String(value));
      return next;
    });
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const cover: ImageValue | null = form.coverImageUrl ? { url: form.coverImageUrl, alt: form.coverImageAlt, mediaId: form.coverMediaId } : null;
  const isPublished = saved?.visibility === 'published';
  const category = categories.find((c) => c.id === form.categoryId) || null;

  const previewProject: Project = useMemo(
    () => ({
      ...(saved || ({} as Project)),
      ...form,
      id: saved?.id || 'preview',
      category,
      publishedAt: saved?.publishedAt || null,
      deletedAt: null,
      createdAt: saved?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [form, saved, category]
  );

  const submit = async (mode: 'draft' | 'publish' | 'update' | 'unpublish') => {
    const visibility = mode === 'publish' || mode === 'update' ? 'published' : 'draft';
    const toSave: ProjectInput = { ...form, visibility, slug: form.slug || slugify(form.title) };
    const v = validate(toSave, visibility === 'published');
    setErrors(v);
    if (Object.keys(v).length) {
      toast.error(
        visibility === 'published' ? 'Not ready to publish yet' : 'Please fix the highlighted fields',
        Object.values(v)[0]
      );
      formTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setSaving(mode);
    try {
      if (await isSlugTaken(toSave.slug, saved?.id)) {
        setErrors({ slug: 'Another project already uses this slug. Change it to something unique.' });
        toast.error('Slug already in use', 'Change the URL slug and try again.');
        return;
      }
      const result = await saveProject(toSave, saved?.id);
      const input = projectToInput(result);
      setSaved(result);
      setForm(input);
      setInitial(JSON.stringify(input));
      setSlugTouched(true);
      setSlugUnlocked(result.visibility !== 'published');
      const messages = {
        draft: ['Draft saved', 'The project is not visible on the website.'],
        publish: ['Project published', result.projectStatus === 'archived' ? 'Archived projects stay hidden from the website.' : `It is now live at /projects/${result.slug}.`],
        update: ['Changes published', 'The public project page has been updated.'],
        unpublish: ['Project unpublished', 'It has been removed from the website and saved as a draft.'],
      } as const;
      toast.success(messages[mode][0], messages[mode][1]);
      if (isNew) navigate(`/admin/projects/${result.id}/edit`, { replace: true });
    } catch (e: any) {
      toast.error('Save failed', e.message);
    } finally {
      setSaving(null);
    }
  };

  const addCategory = async () => {
    try {
      const c = await createProjectCategory(newCategory || '');
      setCategories((cs) => [...cs, c]);
      set('categoryId', c.id);
      setNewCategory(null);
      toast.success('Category added', c.name);
    } catch (e: any) {
      toast.error('Could not add category', e.message);
    }
  };

  const moveToTrash = async () => {
    if (!saved) return;
    const ok = await confirm({
      title: 'Move to recycle bin?',
      message: 'The project will be unpublished and moved to the recycle bin. You can restore it from the Projects list.',
      confirmLabel: 'Move to recycle bin',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await trashProject(saved.id);
      setInitial(JSON.stringify(form));
      toast.success('Moved to recycle bin');
      navigate('/admin/projects');
    } catch (e: any) {
      toast.error('Could not move to recycle bin', e.message);
    }
  };

  if (loading) return <Spinner label="Loading project…" />;
  if (loadError)
    return (
      <div className="max-w-xl">
        <Alert title="Project unavailable">{loadError}</Alert>
        <Btn className="mt-4" to="/admin/projects">Back to projects</Btn>
      </div>
    );

  const serviceSuggestions = servicesData.map((s) => s.title);
  const seoTitle = form.seoTitle || `${form.title || 'Project title'} | KJT TECHNOLOGIES`;
  const seoDesc = form.seoDescription || form.shortDescription || 'Add a short description or meta description.';

  return (
    <div ref={formTop}>
      <PageHeader
        title={isNew ? 'Add project' : form.title || 'Edit project'}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Projects', to: '/admin/projects' },
          { label: isNew ? 'Add project' : 'Edit' },
        ]}
        description={isNew ? 'Fill in the case study, add images, then save as a draft or publish.' : undefined}
        actions={
          <>
            <Btn icon={<Eye className="h-4 w-4" />} onClick={() => setPreview(true)}>
              Preview
            </Btn>
            {saved && isPublished && saved.projectStatus !== 'archived' && (
              <Btn icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open(`/projects/${saved.slug}`, '_blank', 'noopener')}>
                View live
              </Btn>
            )}
          </>
        }
      />

      {Object.keys(errors).filter((k) => errors[k as keyof Errors]).length > 0 && (
        <Alert className="mb-5" title="Please review the following">
          <ul className="list-disc pl-4">
            {Object.values(errors).filter(Boolean).map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---------------- Main column ---------------- */}
        <div className="min-w-0 space-y-6">
          <Card title="Project basics" description="Shown on the Projects listing and at the top of the project page.">
            <div className="space-y-5">
              <Field label="Project title" htmlFor="p-title" required error={errors.title} counter={{ value: form.title.length, max: 200 }}>
                <input
                  id="p-title"
                  className={inputClass}
                  value={form.title}
                  maxLength={200}
                  aria-invalid={Boolean(errors.title)}
                  placeholder="e.g. CCTV and access control for St. Mary's College"
                  onChange={(e) => set('title', e.target.value)}
                />
              </Field>
              <Field
                label="URL slug"
                htmlFor="p-slug"
                required
                error={errors.slug}
                help={
                  slugUnlocked
                    ? 'Generated from the title. This becomes the web address of the project page.'
                    : 'Locked because the project is published — changing it breaks links people have already shared.'
                }
              >
                <div className="flex items-stretch">
                  <span className="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm text-ink-subtle">/projects/</span>
                  <input
                    id="p-slug"
                    className={cx(inputClass, 'rounded-l-none')}
                    value={form.slug}
                    disabled={!slugUnlocked}
                    aria-invalid={Boolean(errors.slug)}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set('slug', slugify(e.target.value) + (e.target.value.endsWith('-') ? '-' : ''));
                    }}
                    onBlur={() => set('slug', slugify(form.slug))}
                  />
                  {!slugUnlocked && (
                    <Btn
                      className="ml-2"
                      icon={<Lock className="h-4 w-4" />}
                      onClick={async () => {
                        const ok = await confirm({
                          title: 'Change the URL of a published project?',
                          message: 'Links shared on social media, in emails or by search engines will stop working. Only do this if the current slug is wrong.',
                          confirmLabel: 'Unlock slug',
                        });
                        if (ok) setSlugUnlocked(true);
                      }}
                    >
                      Unlock
                    </Btn>
                  )}
                </div>
              </Field>
              <Field
                label="Short description"
                htmlFor="p-short"
                required
                error={errors.shortDescription}
                counter={{ value: form.shortDescription.length, max: 320 }}
                help="One or two sentences summarising the project. Shown on the project card. Aim for under 160 characters."
              >
                <textarea id="p-short" rows={2} className={inputClass} value={form.shortDescription} aria-invalid={Boolean(errors.shortDescription)} onChange={(e) => set('shortDescription', e.target.value)} />
              </Field>
              <Field
                label="Full description"
                htmlFor="p-full"
                required
                error={errors.fullDescription}
                help="Describe the client's situation, what was delivered and how. Leave a blank line between paragraphs."
              >
                <textarea id="p-full" rows={8} className={inputClass} value={form.fullDescription} aria-invalid={Boolean(errors.fullDescription)} onChange={(e) => set('fullDescription', e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card title="Case study" description="Visitors trust specific, measurable details. Write in plain language.">
            <div className="space-y-5">
              <Field label="Challenges" htmlFor="p-challenges" optional help="What problem did the client face before KJT TECHNOLOGIES was involved?">
                <textarea id="p-challenges" rows={4} className={inputClass} value={form.challenges} onChange={(e) => set('challenges', e.target.value)} />
              </Field>
              <Field label="Solution implemented" htmlFor="p-solution" optional help="What did you design, build or install, and why?">
                <textarea id="p-solution" rows={4} className={inputClass} value={form.solution} onChange={(e) => set('solution', e.target.value)} />
              </Field>
              <Field label="Results and outcomes" htmlFor="p-outcomes" optional help="One result per line — each line becomes a bullet point, e.g. “All 24 classrooms now covered by Wi-Fi”.">
                <textarea id="p-outcomes" rows={4} className={inputClass} value={form.outcomes} onChange={(e) => set('outcomes', e.target.value)} />
              </Field>
              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Services provided" htmlFor="p-services" optional help="Choose from your services or type your own and press Enter.">
                  <TagInput id="p-services" value={form.services} onChange={(v) => set('services', v)} suggestions={serviceSuggestions} placeholder="e.g. Computer networking" />
                </Field>
                <Field label="Technologies or equipment used" htmlFor="p-tech" optional help="Press Enter after each item.">
                  <TagInput id="p-tech" value={form.technologies} onChange={(v) => set('technologies', v)} suggestions={TECH_SUGGESTIONS} placeholder="e.g. Hikvision IP cameras" />
                </Field>
              </div>
            </div>
          </Card>

          <Card title="Images" description="The cover image appears on the Projects listing, at the top of the project page and in social media previews.">
            <div className="space-y-6">
              <Field label="Cover image" required error={errors.coverImageUrl || errors.coverAlt} help="Landscape photos work best (at least 1600 × 900 pixels).">
                <ImageField
                  id="p-cover"
                  folder="projects"
                  value={cover}
                  onChange={(v) => {
                    setForm((f) => ({ ...f, coverImageUrl: v?.url || '', coverImageAlt: v?.alt || '', coverMediaId: v?.mediaId || null }));
                    setErrors((e) => ({ ...e, coverImageUrl: undefined, coverAlt: undefined }));
                  }}
                />
              </Field>
              <Field label="Gallery images" optional error={errors.gallery} help="Supporting photos and screenshots. Drag to reorder — the first image is shown first.">
                <GalleryField id="p-gallery" folder="projects" value={form.gallery} onChange={(g) => set('gallery', g)} />
              </Field>
            </div>
          </Card>

          <Card title="Search engines and social media" description="Optional. If left blank, the title and short description are used.">
            <div className="space-y-5">
              <Field label="SEO page title" htmlFor="p-seo-title" optional error={errors.seoTitle} counter={{ value: form.seoTitle.length, max: 70 }}>
                <input id="p-seo-title" className={inputClass} value={form.seoTitle} maxLength={200} placeholder={`${form.title || 'Project title'} | KJT TECHNOLOGIES`} onChange={(e) => set('seoTitle', e.target.value)} />
              </Field>
              <Field label="SEO meta description" htmlFor="p-seo-desc" optional error={errors.seoDescription} counter={{ value: form.seoDescription.length, max: 160 }}>
                <textarea id="p-seo-desc" rows={2} className={inputClass} value={form.seoDescription} maxLength={320} onChange={(e) => set('seoDescription', e.target.value)} />
              </Field>
              <div className="rounded-md border border-line bg-slate-50 p-4" aria-label="Search result preview">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">Search result preview</p>
                <p className="mt-2 truncate text-[17px] text-[#1a0dab]">{seoTitle}</p>
                <p className="truncate text-[13px] text-emerald-800">{new URL(seoConfig.siteUrl).host}/projects/{form.slug || 'project-slug'}</p>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-ink-muted">{seoDesc}</p>
              </div>
            </div>
          </Card>
        </div>

        {/* ---------------- Side column ---------------- */}
        <div className="space-y-6">
          <Card title="Publishing" className="xl:sticky xl:top-24">
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-muted">Visibility</span>
                {saved ? <VisibilityBadge p={saved} /> : <Badge>Not saved yet</Badge>}
              </div>
              {saved && (
                <div className="space-y-1 text-[13px] text-ink-subtle">
                  {saved.publishedAt && <p>First published {fmtDate(saved.publishedAt, true)}</p>}
                  <p>Last saved {fmtDate(saved.updatedAt, true)}</p>
                </div>
              )}
              {dirty && <p className="rounded bg-amber-50 px-2.5 py-1.5 text-[13px] text-amber-900">You have unsaved changes.</p>}
              <div className="flex flex-col gap-2 pt-1">
                {isPublished ? (
                  <>
                    <Btn variant="primary" icon={<Globe className="h-4 w-4" />} loading={saving === 'update'} disabled={Boolean(saving)} onClick={() => submit('update')}>
                      Update published project
                    </Btn>
                    <Btn icon={<EyeOff className="h-4 w-4" />} loading={saving === 'unpublish'} disabled={Boolean(saving)} onClick={() => submit('unpublish')}>
                      Unpublish (save as draft)
                    </Btn>
                  </>
                ) : (
                  <>
                    <Btn variant="primary" icon={<Globe className="h-4 w-4" />} loading={saving === 'publish'} disabled={Boolean(saving)} onClick={() => submit('publish')}>
                      Publish
                    </Btn>
                    <Btn icon={<Save className="h-4 w-4" />} loading={saving === 'draft'} disabled={Boolean(saving)} onClick={() => submit('draft')}>
                      Save draft
                    </Btn>
                  </>
                )}
                <Btn variant="ghost" onClick={() => guard(() => navigate('/admin/projects'))}>
                  Cancel
                </Btn>
              </div>
            </div>
          </Card>

          <Card title="Classification">
            <div className="space-y-5">
              <Field label="Category" htmlFor="p-category" required error={errors.categoryId}>
                {newCategory === null ? (
                  <>
                    <SelectInput
                      id="p-category"
                      value={form.categoryId || ''}
                      aria-invalid={Boolean(errors.categoryId)}
                      onChange={(e) => set('categoryId', e.target.value || null)}
                      options={[{ value: '', label: 'Choose a category…' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
                    />
                    <button type="button" className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline" onClick={() => setNewCategory('')}>
                      <Plus className="h-3.5 w-3.5" /> Add a new category
                    </button>
                  </>
                ) : (
                  <div className="flex gap-2">
                    <input
                      autoFocus
                      aria-label="New category name"
                      className={inputClass}
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCategory())}
                      placeholder="Category name"
                    />
                    <Btn size="sm" variant="primary" onClick={addCategory}>Add</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setNewCategory(null)} aria-label="Cancel new category"><X className="h-4 w-4" /></Btn>
                  </div>
                )}
              </Field>
              <Field label="Project status" htmlFor="p-status" help="Archived projects are always hidden from the website, even if published.">
                <SelectInput
                  id="p-status"
                  value={form.projectStatus}
                  onChange={(e) => set('projectStatus', e.target.value as ProjectInput['projectStatus'])}
                  options={[
                    { value: 'completed', label: 'Completed' },
                    { value: 'in_progress', label: 'In progress' },
                    { value: 'archived', label: 'Archived' },
                  ]}
                />
              </Field>
              <Toggle checked={form.isFeatured} onChange={(v) => set('isFeatured', v)} label="Featured project" description="Featured projects are listed first on the website." />
            </div>
          </Card>

          <Card title="Project details">
            <div className="space-y-5">
              <Field label="Client or organisation" htmlFor="p-client" optional>
                <input id="p-client" className={inputClass} value={form.clientName} maxLength={200} onChange={(e) => set('clientName', e.target.value)} />
              </Field>
              {form.clientName.trim() && (
                <Toggle
                  checked={form.showClient}
                  onChange={(v) => set('showClient', v)}
                  label="Show client name publicly"
                  description="Only switch on if the client has approved being named on the website."
                />
              )}
              <Field label="Location" htmlFor="p-location" optional>
                <input id="p-location" className={inputClass} value={form.location} maxLength={200} placeholder="e.g. Mukono, Uganda" onChange={(e) => set('location', e.target.value)} />
              </Field>
              <Field label="Completion date" htmlFor="p-date" optional>
                <input id="p-date" type="date" className={inputClass} value={form.completionDate || ''} onChange={(e) => set('completionDate', e.target.value || null)} />
              </Field>
              <Field label="External project URL" htmlFor="p-url" optional error={errors.externalUrl} help="Link to the live website or app, if public.">
                <input id="p-url" type="url" inputMode="url" className={inputClass} value={form.externalUrl} placeholder="https://" onChange={(e) => set('externalUrl', e.target.value)} />
              </Field>
              <Field label="Source code (GitHub) URL" htmlFor="p-repo" optional error={errors.repositoryUrl} help="Only if the repository is public. Shown as “View source code”.">
                <input id="p-repo" type="url" inputMode="url" className={inputClass} value={form.repositoryUrl} placeholder="https://github.com/…" onChange={(e) => set('repositoryUrl', e.target.value)} />
              </Field>
            </div>
          </Card>

          {saved && (
            <Card title="Danger zone">
              <Btn variant="ghost" className="w-full text-red-700 hover:bg-red-50 hover:text-red-700" icon={<Trash2 className="h-4 w-4" />} onClick={moveToTrash}>
                Move to recycle bin
              </Btn>
            </Card>
          )}
        </div>
      </div>

      {preview && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label="Project preview">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-navy-900 px-4 py-3 text-white">
            <p className="text-sm">
              <strong>Preview</strong> <span className="text-slate-300">— includes unsaved changes. This is how the project page will look to visitors.</span>
            </p>
            <Btn size="sm" onClick={() => setPreview(false)} icon={<X className="h-4 w-4" />}>
              Close preview
            </Btn>
          </div>
          <div className="flex-1 overflow-y-auto bg-white">
            <ProjectDetailView project={previewProject} preview />
          </div>
        </div>
      )}
    </div>
  );
};
