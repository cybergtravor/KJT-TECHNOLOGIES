/**
 * =====================================================================
 * ADMIN — ARTICLE EDITOR (database-backed)
 * =====================================================================
 * Single-page editor replacing the previous six-step wizard:
 *  - Rich-text body (existing KJT editor with paste cleaning, tables and
 *    inline images from the media library)
 *  - Featured image upload, category, tags, author, SEO fields
 *  - Save draft / publish now / schedule / unpublish
 *  - Preview of unsaved changes in the public article style
 *  - Unsaved-change warnings
 * =====================================================================
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarClock, Eye, ExternalLink, Globe, Plus, Save, X, EyeOff } from 'lucide-react';
import { Alert, Btn, Card, Field, PageHeader, SelectInput, Spinner, TagInput, Toggle, cx, fmtDate, inputClass, slugify } from '../../admin/ui';
import { useNavigationGuard, useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import { ImageField } from '../../admin/components/media';
import { RichTextEditor } from '../../components/admin/RichTextEditor';
import {
  type AdminArticle,
  emptyArticle,
  getArticle,
  isArticleSlugTaken,
  isLive,
  listArticleCategories,
  saveArticle,
} from '../../admin/lib/articles';
import { sanitizeArticleHtml } from '../../lib/contentSanitizer';
import { ArticleStatusBadge } from './AdminArticlesPage';

type Mode = 'draft' | 'publish' | 'schedule' | 'unpublish';
type Errors = Partial<Record<'title' | 'slug' | 'excerpt' | 'content' | 'category' | 'coverImage' | 'imageAlt' | 'scheduledFor', string>>;

const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function validate(a: AdminArticle, mode: Mode): Errors {
  const e: Errors = {};
  if (a.title.trim().length < 5) e.title = 'Enter a title (at least 5 characters).';
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(a.slug)) e.slug = 'Use lowercase letters, numbers and hyphens only.';
  if (mode === 'publish' || mode === 'schedule') {
    if (a.excerpt.trim().length < 20) e.excerpt = 'Write a summary (at least 20 characters) — it is shown on the article card.';
    if (a.content.replace(/<[^>]+>/g, '').trim().length < 100) e.content = 'The article body is too short to publish (at least 100 characters).';
    if (!a.category) e.category = 'Choose a category.';
    if (!a.coverImage) e.coverImage = 'Add a featured image.';
    else if (!a.imageAlt.trim()) e.imageAlt = 'Describe the featured image (alternative text).';
  }
  if (mode === 'schedule') {
    if (!a.scheduledFor) e.scheduledFor = 'Choose a publication date and time.';
    else if (new Date(a.scheduledFor) <= new Date()) e.scheduledFor = 'The scheduled time must be in the future.';
  }
  return e;
}

export const ArticleEditorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isNew = !id;
  const navigate = useNavigate();
  const guard = useNavigationGuard();
  const toast = useToast();

  const [form, setForm] = useState<AdminArticle>(emptyArticle());
  const [initial, setInitial] = useState(() => JSON.stringify(form));
  const [saved, setSaved] = useState<AdminArticle | null>(null);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState<Mode | null>(null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [categories, setCategories] = useState<string[]>([]);
  const [newCat, setNewCat] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  const dirty = JSON.stringify(form) !== initial;
  useUnsavedChanges(dirty && !saving, 'article-editor');

  useEffect(() => {
    listArticleCategories().then(setCategories).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (isNew) {
      const blank = emptyArticle();
      setForm(blank);
      setInitial(JSON.stringify(blank));
      return;
    }
    getArticle(id!)
      .then((a) => {
        if (!a) return setLoadError('This article does not exist in the database.');
        setSaved(a);
        setForm(a);
        setInitial(JSON.stringify(a));
        setScheduleOpen(a.status === 'scheduled');
      })
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const set = <K extends keyof AdminArticle>(k: K, v: AdminArticle[K]) => {
    setForm((f) => {
      const next = { ...f, [k]: v };
      if (k === 'title' && !slugTouched) next.slug = slugify(String(v));
      return next;
    });
    if ((errors as any)[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async (mode: Mode) => {
    const status = mode === 'publish' ? 'published' : mode === 'schedule' ? 'scheduled' : 'draft';
    const next: AdminArticle = { ...form, status, slug: form.slug || slugify(form.title) };
    const v = validate(next, mode);
    setErrors(v);
    if (Object.keys(v).length) {
      toast.error(mode === 'draft' || mode === 'unpublish' ? 'Please fix the highlighted fields' : 'Not ready to publish yet', Object.values(v)[0]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setSaving(mode);
    try {
      if (await isArticleSlugTaken(next.slug, isNew ? undefined : next.id)) {
        setErrors({ slug: 'Another article already uses this slug.' });
        toast.error('Slug already in use');
        return;
      }
      const result = await saveArticle(next, isNew);
      setSaved(result);
      setForm(result);
      setInitial(JSON.stringify(result));
      setSlugTouched(true);
      const msg: Record<Mode, [string, string]> = {
        draft: ['Draft saved', 'The article is not visible on the website.'],
        publish: [saved?.status === 'published' ? 'Changes published' : 'Article published', `Live at /blog/${result.slug}.`],
        schedule: ['Article scheduled', `It will appear on the website on ${fmtDate(result.scheduledFor, true)}.`],
        unpublish: ['Article unpublished', 'It has been removed from the website.'],
      };
      toast.success(msg[mode][0], msg[mode][1]);
      if (isNew) navigate(`/admin/articles/edit/${result.id}`, { replace: true });
    } catch (e: any) {
      toast.error('Save failed', e.message);
    } finally {
      setSaving(null);
    }
  };

  const previewHtml = useMemo(
    () => (preview ? sanitizeArticleHtml(form.content || '', { articleTitle: form.title, promoteBoldParagraphsToHeadings: true, allowAnchorIds: true }) : ''),
    [preview, form.content, form.title]
  );

  if (loading) return <Spinner label="Loading article…" />;
  if (loadError)
    return (
      <div className="max-w-xl">
        <Alert title="Article unavailable">{loadError}</Alert>
        <Btn className="mt-4" to="/admin/articles">Back to articles</Btn>
      </div>
    );

  const published = saved?.status === 'published' || (saved && isLive(saved));
  const errorList = Object.values(errors).filter(Boolean);

  return (
    <div>
      <PageHeader
        title={isNew ? 'New article' : form.title || 'Edit article'}
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Articles & news', to: '/admin/articles' }, { label: isNew ? 'New' : 'Edit' }]}
        actions={
          <>
            <Btn icon={<Eye className="h-4 w-4" />} onClick={() => setPreview(true)}>Preview</Btn>
            {saved && published && (
              <Btn icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open(`/blog/${saved.slug}`, '_blank', 'noopener')}>View live</Btn>
            )}
          </>
        }
      />
      {errorList.length > 0 && (
        <Alert className="mb-5" title="Please review the following">
          <ul className="list-disc pl-4">{errorList.map((m) => <li key={m}>{m}</li>)}</ul>
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Card title="Article">
            <div className="space-y-5">
              <Field label="Title" htmlFor="a-title" required error={errors.title} counter={{ value: form.title.length, max: 120 }}>
                <input id="a-title" className={inputClass} value={form.title} maxLength={300} aria-invalid={Boolean(errors.title)} onChange={(e) => set('title', e.target.value)} />
              </Field>
              <Field label="URL slug" htmlFor="a-slug" required error={errors.slug} help={published ? 'Changing the slug of a published article breaks links that have already been shared.' : 'Generated from the title.'}>
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-md border border-r-0 border-slate-300 bg-slate-50 px-3 text-sm text-ink-subtle">/blog/</span>
                  <input
                    id="a-slug"
                    className={cx(inputClass, 'rounded-l-none')}
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set('slug', slugify(e.target.value) + (e.target.value.endsWith('-') ? '-' : ''));
                    }}
                    onBlur={() => set('slug', slugify(form.slug))}
                  />
                </div>
              </Field>
              <Field label="Summary" htmlFor="a-excerpt" required error={errors.excerpt} counter={{ value: form.excerpt.length, max: 300 }} help="Shown on article cards and used as the search description if you leave the SEO description empty.">
                <textarea id="a-excerpt" rows={3} className={inputClass} value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)} />
              </Field>
              <Field label="Article body" required error={errors.content} help="Use Heading 2 for main sections. Pasted text from Word or Google Docs is cleaned automatically.">
                <RichTextEditor value={form.content} onChange={(html) => set('content', html)} />
              </Field>
            </div>
          </Card>

          <Card title="Featured image" description="Shown at the top of the article, on article cards and in social media previews.">
            <ImageField
              id="a-cover"
              folder="articles"
              value={form.coverImage ? { url: form.coverImage, alt: form.imageAlt } : null}
              error={errors.coverImage || errors.imageAlt}
              onChange={(v) => {
                setForm((f) => ({ ...f, coverImage: v?.url || '', imageAlt: v?.alt || '' }));
                setErrors((e) => ({ ...e, coverImage: undefined, imageAlt: undefined }));
              }}
            />
            {form.coverImage && (
              <Field className="mt-4" label="Image caption" htmlFor="a-caption" optional>
                <input id="a-caption" className={inputClass} value={form.imageCaption} onChange={(e) => set('imageCaption', e.target.value)} />
              </Field>
            )}
          </Card>

          <Card title="Search engines and social media" description="Optional — the title and summary are used when left blank.">
            <div className="space-y-5">
              <Field label="SEO title" htmlFor="a-seo-title" optional counter={{ value: form.seoTitle.length, max: 70 }}>
                <input id="a-seo-title" className={inputClass} value={form.seoTitle} maxLength={300} placeholder={form.title} onChange={(e) => set('seoTitle', e.target.value)} />
              </Field>
              <Field label="SEO description" htmlFor="a-seo-desc" optional counter={{ value: form.metaDescription.length, max: 160 }}>
                <textarea id="a-seo-desc" rows={2} className={inputClass} value={form.metaDescription} onChange={(e) => set('metaDescription', e.target.value)} />
              </Field>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Publishing" className="xl:sticky xl:top-24">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-ink-muted">Status</span>
                {saved ? <ArticleStatusBadge a={saved} /> : <span className="text-ink-subtle">Not saved yet</span>}
              </div>
              {saved?.updatedAt && <p className="text-[13px] text-ink-subtle">Last saved {fmtDate(saved.updatedAt, true)}</p>}
              {dirty && <p className="rounded bg-amber-50 px-2.5 py-1.5 text-[13px] text-amber-900">You have unsaved changes.</p>}
              <div className="flex flex-col gap-2">
                <Btn variant="primary" icon={<Globe className="h-4 w-4" />} loading={saving === 'publish'} disabled={Boolean(saving)} onClick={() => submit('publish')}>
                  {saved?.status === 'published' ? 'Update published article' : 'Publish now'}
                </Btn>
                {saved?.status !== 'published' && (
                  <Btn icon={<Save className="h-4 w-4" />} loading={saving === 'draft'} disabled={Boolean(saving)} onClick={() => submit('draft')}>Save draft</Btn>
                )}
                {saved && saved.status !== 'draft' && (
                  <Btn icon={<EyeOff className="h-4 w-4" />} loading={saving === 'unpublish'} disabled={Boolean(saving)} onClick={() => submit('unpublish')}>Unpublish (save as draft)</Btn>
                )}
                {!scheduleOpen ? (
                  <Btn variant="ghost" icon={<CalendarClock className="h-4 w-4" />} onClick={() => setScheduleOpen(true)}>Schedule for later…</Btn>
                ) : (
                  <div className="rounded-md border border-line bg-slate-50 p-3">
                    <Field label="Publish on" htmlFor="a-schedule" error={errors.scheduledFor} help="Uganda time (EAT) if this computer is set to it.">
                      <input
                        id="a-schedule"
                        type="datetime-local"
                        className={inputClass}
                        value={toLocalInput(form.scheduledFor)}
                        onChange={(e) => set('scheduledFor', e.target.value ? new Date(e.target.value).toISOString() : null)}
                      />
                    </Field>
                    <div className="mt-3 flex gap-2">
                      <Btn size="sm" variant="primary" loading={saving === 'schedule'} disabled={Boolean(saving)} onClick={() => submit('schedule')}>Schedule</Btn>
                      <Btn size="sm" variant="ghost" onClick={() => setScheduleOpen(false)}>Cancel</Btn>
                    </div>
                  </div>
                )}
                <Btn variant="ghost" onClick={() => guard(() => navigate('/admin/articles'))}>Cancel</Btn>
              </div>
            </div>
          </Card>

          <Card title="Organisation">
            <div className="space-y-5">
              <Field label="Category" htmlFor="a-category" required error={errors.category}>
                {newCat === null ? (
                  <>
                    <SelectInput
                      id="a-category"
                      value={form.category}
                      onChange={(e) => set('category', e.target.value)}
                      options={[{ value: '', label: 'Choose a category…' }, ...Array.from(new Set([...categories, form.category].filter(Boolean))).map((c) => ({ value: c, label: c }))]}
                    />
                    <button type="button" className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline" onClick={() => setNewCat('')}>
                      <Plus className="h-3.5 w-3.5" /> New category
                    </button>
                  </>
                ) : (
                  <div className="flex gap-2">
                    <input autoFocus aria-label="New category name" className={inputClass} value={newCat} onChange={(e) => setNewCat(e.target.value)} />
                    <Btn
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        const c = newCat.trim().replace(/\s+/g, ' ');
                        if (c.length < 2) return;
                        setCategories((cs) => Array.from(new Set([...cs, c])));
                        set('category', c);
                        setNewCat(null);
                      }}
                    >
                      Add
                    </Btn>
                    <Btn size="sm" variant="ghost" aria-label="Cancel" onClick={() => setNewCat(null)}><X className="h-4 w-4" /></Btn>
                  </div>
                )}
              </Field>
              <Field label="Tags" htmlFor="a-tags" optional help="Press Enter after each tag.">
                <TagInput id="a-tags" value={form.tags} onChange={(v) => set('tags', v)} placeholder="e.g. Ransomware" max={12} />
              </Field>
              <Toggle checked={form.isFeatured} onChange={(v) => set('isFeatured', v)} label="Featured article" description="Highlighted at the top of the Insights page." />
              <Toggle checked={form.isNews} onChange={(v) => set('isNews', v)} label="Company news" description="Marks the article as a news item." />
            </div>
          </Card>

          <Card title="Author">
            <div className="space-y-5">
              <Field label="Author name" htmlFor="a-author">
                <input id="a-author" className={inputClass} value={form.authorName} onChange={(e) => set('authorName', e.target.value)} />
              </Field>
              <Field label="Author role" htmlFor="a-role" optional>
                <input id="a-role" className={inputClass} value={form.authorRole} placeholder="e.g. Network Engineer" onChange={(e) => set('authorRole', e.target.value)} />
              </Field>
            </div>
          </Card>
        </div>
      </div>

      {preview && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label="Article preview">
          <div className="flex items-center justify-between gap-3 bg-navy-900 px-4 py-3 text-white">
            <p className="text-sm"><strong>Preview</strong> <span className="text-slate-300">— includes unsaved changes</span></p>
            <Btn size="sm" icon={<X className="h-4 w-4" />} onClick={() => setPreview(false)}>Close preview</Btn>
          </div>
          <div className="flex-1 overflow-y-auto">
            <article className="container-page max-w-3xl py-10">
              <p className="eyebrow">{form.category || 'Category'}</p>
              <h1 className="mt-3 text-3xl font-semibold leading-tight text-navy-900 sm:text-4xl">{form.title || 'Untitled article'}</h1>
              <p className="mt-4 text-lg text-ink-muted">{form.excerpt}</p>
              <p className="mt-4 text-sm text-ink-subtle">{form.authorName}{form.authorRole && ` · ${form.authorRole}`}</p>
              {form.coverImage && (
                <figure className="mt-8">
                  <img src={form.coverImage} alt={form.imageAlt} className="aspect-[16/9] w-full rounded-lg object-cover" />
                  {form.imageCaption && <figcaption className="mt-2 text-sm text-ink-subtle">{form.imageCaption}</figcaption>}
                </figure>
              )}
              <div className="article-editorial-body-paper mt-8" dangerouslySetInnerHTML={{ __html: previewHtml }} />
            </article>
          </div>
        </div>
      )}
    </div>
  );
};
