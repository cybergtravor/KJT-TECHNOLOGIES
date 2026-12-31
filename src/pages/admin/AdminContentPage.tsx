/**
 * =====================================================================
 * ADMIN — WEBSITE CONTENT
 * =====================================================================
 * Simple forms for the editable parts of the public website: homepage
 * hero, closing call to action, About page story/mission/vision, contact
 * details, social media links, company description and FAQs.
 * Each section says where it appears. Layouts stay as designed — only
 * text, links and the hero photo change.
 * =====================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, HelpCircle, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Alert, Badge, Btn, Card, EmptyState, Field, IconBtn, PageHeader, Spinner, Tabs, Toggle, fmtDate, inputClass } from '../../admin/ui';
import { useConfirm, useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import { ImageField } from '../../admin/components/media';
import { DEFAULT_CONTENT, type SectionKey, type SiteContent } from '../../lib/siteContent';
import { type Faq, type SectionState, deleteFaq, importBuiltInFaqs, listFaqs, loadSections, reorderFaqs, resetSection, saveFaq, saveSection } from '../../admin/lib/siteContent';

type FieldType = 'text' | 'textarea' | 'list' | 'email' | 'tel' | 'url' | 'image';
interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  help?: string;
  max?: number;
  required?: boolean;
}
interface SectionDef {
  key: SectionKey;
  title: string;
  where: string;
  viewPath: string;
  fields: FieldDef[];
}

const SECTIONS: SectionDef[] = [
  {
    key: 'home_hero',
    title: 'Homepage hero',
    where: 'The large navy banner at the very top of the homepage.',
    viewPath: '/',
    fields: [
      { name: 'eyebrow', label: 'Small heading above the headline', type: 'text', max: 60, required: true },
      { name: 'headline', label: 'Headline', type: 'textarea', max: 110, required: true, help: 'Keep it to one clear sentence.' },
      { name: 'description', label: 'Supporting text', type: 'textarea', max: 260, required: true },
      { name: 'assurances', label: 'Key points (one per line)', type: 'list', help: 'Shown as a checklist under the buttons. Three short points work best.' },
      { name: 'primaryCtaLabel', label: 'Main button text', type: 'text', max: 30, required: true, help: 'Links to the Solutions page.' },
      { name: 'secondaryCtaLabel', label: 'Second button text', type: 'text', max: 30, required: true, help: 'Links to the contact page.' },
      { name: 'imageUrl', label: 'Hero photo', type: 'image', help: 'Optional. Without a photo, the animated network fills the right-hand side. If used: landscape, at least 1400 × 1050 px, ideally your own team or a real installation.' },
    ],
  },
  {
    key: 'home_cta',
    title: 'Call to action',
    where: 'The navy “Tell us what you need” band near the bottom of the homepage, About, Services, service pages, FAQ and articles.',
    viewPath: '/',
    fields: [
      { name: 'title', label: 'Heading', type: 'textarea', max: 100, required: true },
      { name: 'text', label: 'Text', type: 'textarea', max: 260, required: true },
    ],
  },
  {
    key: 'about',
    title: 'About page',
    where: 'The “Who we are” story and the mission and vision cards on the About page.',
    viewPath: '/about',
    fields: [
      { name: 'storyHeading', label: '“Who we are” heading', type: 'text', max: 80, required: true },
      { name: 'storyParagraphs', label: 'Story (one paragraph per line)', type: 'list' },
      { name: 'mission', label: 'Mission', type: 'textarea', max: 400, required: true },
      { name: 'vision', label: 'Vision', type: 'textarea', max: 400, required: true },
    ],
  },
  {
    key: 'contact',
    title: 'Contact details',
    where: 'Top bar, mobile menu, footer, contact page, service pages, call-to-action band and the WhatsApp button.',
    viewPath: '/contact',
    fields: [
      { name: 'primaryPhone', label: 'Main phone number', type: 'tel', required: true, help: 'International format, e.g. +256 767 757 802.' },
      { name: 'secondaryPhone', label: 'Second phone number', type: 'tel' },
      { name: 'whatsappNumber', label: 'WhatsApp number', type: 'tel', required: true, help: 'Digits only with country code, e.g. 256708947448.' },
      { name: 'primaryEmail', label: 'Email address', type: 'email', required: true },
      { name: 'address', label: 'Office address', type: 'textarea', max: 200, required: true },
      { name: 'weekdays', label: 'Opening hours — weekdays', type: 'text', required: true },
      { name: 'saturday', label: 'Opening hours — Saturday', type: 'text' },
      { name: 'sunday', label: 'Opening hours — Sunday', type: 'text' },
    ],
  },
  {
    key: 'social',
    title: 'Social media',
    where: 'Social icons in the footer and on the contact page. Leave a link empty to hide that icon.',
    viewPath: '/contact',
    fields: [
      { name: 'facebook', label: 'Facebook', type: 'url' },
      { name: 'linkedin', label: 'LinkedIn', type: 'url' },
      { name: 'instagram', label: 'Instagram', type: 'url' },
      { name: 'twitter', label: 'X (Twitter)', type: 'url' },
      { name: 'youtube', label: 'YouTube', type: 'url' },
      { name: 'tiktok', label: 'TikTok', type: 'url' },
    ],
  },
  {
    key: 'footer',
    title: 'Company description',
    where: 'The short company description in the footer and at the top of the About page.',
    viewPath: '/about',
    fields: [{ name: 'description', label: 'Company description', type: 'textarea', max: 300, required: true }],
  },
];

function validateSection(def: SectionDef, v: Record<string, any>): Record<string, string> {
  const e: Record<string, string> = {};
  for (const f of def.fields) {
    const val = v[f.name];
    if (f.type === 'list') {
      if (!Array.isArray(val) || !val.some((x: string) => x.trim())) e[f.name] = 'Add at least one line.';
      continue;
    }
    const s = String(val || '').trim();
    if (f.required && !s) e[f.name] = 'This field is required.';
    else if (f.max && s.length > f.max) e[f.name] = `Keep this under ${f.max} characters.`;
    else if (s && f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) e[f.name] = 'Enter a valid email address.';
    else if (s && f.type === 'url' && !/^https:\/\/[^\s]+\.[^\s]+$/.test(s)) e[f.name] = 'Enter a full link starting with https://';
    else if (s && f.type === 'tel' && s.replace(/\D/g, '').length < 9) e[f.name] = 'Enter a complete phone number.';
  }
  if (def.key === 'home_hero' && v.imageUrl && !String(v.imageAlt || '').trim()) e.imageUrl = 'Describe the photo (alternative text).';
  return e;
}

const SectionEditor: React.FC<{ def: SectionDef; state: SectionState; onSaved: (s: SectionState) => void }> = ({ def, state, onSaved }) => {
  const toast = useToast();
  const confirm = useConfirm();
  const [value, setValue] = useState<Record<string, any>>(state.value as any);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'' | 'save' | 'reset'>('');
  useEffect(() => setValue(state.value as any), [state]);
  const dirty = JSON.stringify(value) !== JSON.stringify(state.value);
  useUnsavedChanges(dirty && !busy, `content-${def.key}`);

  const set = (name: string, v: unknown) => {
    setValue((x) => ({ ...x, [name]: v }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: '' }));
  };

  const save = async () => {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) clean[k] = Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : typeof v === 'string' ? v.trim() : v;
    const e = validateSection(def, clean);
    setErrors(e);
    if (Object.keys(e).length) return toast.error('Please fix the highlighted fields');
    setBusy('save');
    try {
      const updatedAt = await saveSection(def.key, clean as any);
      onSaved({ value: clean as any, customised: true, updatedAt });
      toast.success(`${def.title} saved`, 'The website shows the new content on the next page load.');
    } catch (err: any) {
      toast.error('Not saved', err.message);
    } finally {
      setBusy('');
    }
  };

  const reset = async () => {
    if (!(await confirm({ title: `Restore the original ${def.title.toLowerCase()}?`, message: 'Your edits to this section will be removed and the website will show the original text again.', confirmLabel: 'Restore original' }))) return;
    setBusy('reset');
    try {
      await resetSection(def.key);
      onSaved({ value: DEFAULT_CONTENT[def.key] as any, customised: false, updatedAt: null });
      toast.success('Original content restored');
    } catch (err: any) {
      toast.error('Not restored', err.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <Card
      title={def.title}
      description={
        <>
          <strong className="font-medium text-ink">Where it appears:</strong> {def.where}
        </>
      }
      actions={
        <Btn size="sm" variant="ghost" icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open(def.viewPath, '_blank', 'noopener')}>
          View on website
        </Btn>
      }
    >
      <div className="max-w-3xl space-y-5">
        {def.fields.map((f) => {
          const id = `sc-${def.key}-${f.name}`;
          const v = value[f.name];
          if (f.type === 'image') {
            return (
              <Field key={f.name} label={f.label} help={f.help} error={errors[f.name]}>
                <ImageField
                  id={id}
                  folder="website"
                  value={v ? { url: v, alt: value.imageAlt || '' } : null}
                  onChange={(img) => {
                    setValue((x) => ({ ...x, imageUrl: img?.url || DEFAULT_CONTENT.home_hero.imageUrl, imageAlt: img?.alt || (img ? '' : DEFAULT_CONTENT.home_hero.imageAlt) }));
                    setErrors((e) => ({ ...e, imageUrl: '' }));
                  }}
                />
              </Field>
            );
          }
          if (f.type === 'list') {
            return (
              <Field key={f.name} label={f.label} htmlFor={id} help={f.help} error={errors[f.name]}>
                <textarea id={id} rows={Math.max(3, (v || []).length + 1)} className={inputClass} value={(v || []).join('\n')} onChange={(e) => set(f.name, e.target.value.split('\n'))} />
              </Field>
            );
          }
          const common = { id, className: inputClass, value: v || '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(f.name, e.target.value), 'aria-invalid': Boolean(errors[f.name]) || undefined };
          return (
            <Field key={f.name} label={f.label} htmlFor={id} help={f.help} error={errors[f.name]} required={f.required} counter={f.max ? { value: String(v || '').length, max: f.max } : undefined}>
              {f.type === 'textarea' ? <textarea rows={3} {...common} /> : <input type={f.type === 'url' ? 'url' : f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : 'text'} {...common} />}
            </Field>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
        <Btn variant="primary" icon={<Save className="h-4 w-4" />} disabled={!dirty || Boolean(busy)} loading={busy === 'save'} onClick={save}>Save changes</Btn>
        {dirty && <Btn variant="ghost" onClick={() => setValue(state.value as any)}>Discard changes</Btn>}
        <span className="text-[13px] text-ink-subtle">{state.customised ? `Edited ${fmtDate(state.updatedAt, true)}` : 'Showing the original website text'}</span>
        {state.customised && (
          <Btn className="ml-auto" size="sm" variant="ghost" icon={<RotateCcw className="h-4 w-4" />} loading={busy === 'reset'} disabled={Boolean(busy)} onClick={reset}>
            Restore original
          </Btn>
        )}
      </div>
    </Card>
  );
};

// ---------------------------------------------------------------------
// FAQs
// ---------------------------------------------------------------------
const emptyFaq = { question: '', answer: '', category: 'General', isPublished: true };

const FaqEditor: React.FC = () => {
  const toast = useToast();
  const confirm = useConfirm();
  const [faqs, setFaqs] = useState<Faq[] | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState(emptyFaq);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listFaqs()
      .then(setFaqs)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  useUnsavedChanges(editing !== null && (draft.question.trim() !== '' || draft.answer.trim() !== '') && !busy, 'faq-editor');

  const categories = Array.from(new Set(['General', 'Services', 'Pricing', 'Support', 'Security', 'Project', ...(faqs || []).map((f) => f.category)]));

  const startEdit = (f?: Faq) => {
    setEditing(f ? f.id : 'new');
    setDraft(f ? { question: f.question, answer: f.answer, category: f.category, isPublished: f.isPublished } : emptyFaq);
  };

  const save = async () => {
    if (draft.question.trim().length < 5 || draft.answer.trim().length < 5) return toast.error('Enter both a question and an answer');
    setBusy(true);
    try {
      const existing = faqs?.find((f) => f.id === editing);
      const sortOrder = existing ? existing.sortOrder : ((faqs || []).reduce((m, f) => Math.max(m, f.sortOrder), 0) || 0) + 10;
      await saveFaq({ ...draft, sortOrder }, existing?.id);
      toast.success(existing ? 'Question updated' : 'Question added');
      setEditing(null);
      load();
    } catch (e: any) {
      toast.error('Not saved', e.message);
    } finally {
      setBusy(false);
    }
  };

  const move = async (index: number, dir: -1 | 1) => {
    if (!faqs) return;
    const next = [...faqs];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    setFaqs(next);
    try {
      await reorderFaqs(next.map((f) => f.id));
    } catch (e: any) {
      toast.error('Order not saved', e.message);
      load();
    }
  };

  const togglePublished = async (f: Faq) => {
    try {
      await saveFaq({ ...f, isPublished: !f.isPublished }, f.id);
      setFaqs((list) => list?.map((x) => (x.id === f.id ? { ...x, isPublished: !f.isPublished } : x)) || null);
    } catch (e: any) {
      toast.error('Not changed', e.message);
    }
  };

  const remove = async (f: Faq) => {
    if (!(await confirm({ title: 'Delete this question?', message: `“${f.question}” will be removed from the FAQ page.`, confirmLabel: 'Delete', tone: 'danger' }))) return;
    try {
      await deleteFaq(f.id);
      setFaqs((list) => list?.filter((x) => x.id !== f.id) || null);
      toast.success('Question deleted');
    } catch (e: any) {
      toast.error('Not deleted', e.message);
    }
  };

  const form = (
    <div className="space-y-4 rounded-md border border-brand-100 bg-brand-50/40 p-4">
      <Field label="Question" htmlFor="faq-q" required>
        <input id="faq-q" className={inputClass} value={draft.question} maxLength={400} onChange={(e) => setDraft((d) => ({ ...d, question: e.target.value }))} />
      </Field>
      <Field label="Answer" htmlFor="faq-a" required>
        <textarea id="faq-a" rows={4} className={inputClass} value={draft.answer} onChange={(e) => setDraft((d) => ({ ...d, answer: e.target.value }))} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="faq-c" help="Pick an existing category or type a new one.">
          <input id="faq-c" list="faq-categories" className={inputClass} value={draft.category} onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))} />
          <datalist id="faq-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <div className="sm:pt-7">
          <Toggle checked={draft.isPublished} onChange={(v) => setDraft((d) => ({ ...d, isPublished: v }))} label="Show on the website" />
        </div>
      </div>
      <div className="flex gap-2">
        <Btn variant="primary" size="sm" loading={busy} onClick={save}>Save question</Btn>
        <Btn variant="ghost" size="sm" onClick={() => setEditing(null)}>Cancel</Btn>
      </div>
    </div>
  );

  if (error) return <Alert title="FAQs could not be loaded">{error}</Alert>;
  if (!faqs) return <Spinner label="Loading FAQs…" />;

  return (
    <Card
      title="Frequently asked questions"
      description={
        <>
          <strong className="font-medium text-ink">Where it appears:</strong> the FAQ page (/faq), including the search-engine FAQ data.
        </>
      }
      actions={
        <div className="flex gap-2">
          <Btn size="sm" variant="ghost" icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open('/faq', '_blank', 'noopener')}>View on website</Btn>
          {faqs.length > 0 && editing === null && <Btn size="sm" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => startEdit()}>Add question</Btn>}
        </div>
      }
    >
      {faqs.length === 0 && editing === null ? (
        <EmptyState
          icon={<HelpCircle className="h-6 w-6" />}
          title="The FAQ page is showing the built-in questions"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Btn
                variant="primary"
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const n = await importBuiltInFaqs();
                    toast.success(`${n} questions imported`, 'You can now edit, reorder or hide them.');
                    load();
                  } catch (e: any) {
                    toast.error('Import failed', e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Import the current questions to edit them
              </Btn>
              <Btn onClick={() => startEdit()}>Start an empty list</Btn>
            </div>
          }
        >
          Once questions are added here, the FAQ page shows these instead of the built-in list.
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {editing === 'new' && form}
          <ul className="divide-y divide-line rounded-md border border-line">
            {faqs.map((f, i) => (
              <li key={f.id} className="p-3 sm:p-4">
                {editing === f.id ? (
                  form
                ) : (
                  <div className="flex gap-3">
                    <div className="flex flex-col">
                      <IconBtn label={`Move “${f.question}” up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></IconBtn>
                      <IconBtn label={`Move “${f.question}” down`} disabled={i === faqs.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></IconBtn>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="neutral">{f.category}</Badge>
                        {!f.isPublished && <Badge tone="amber">Hidden</Badge>}
                      </div>
                      <p className="mt-1.5 font-medium text-navy-900">{f.question}</p>
                      <p className="mt-1 line-clamp-2 text-[13px] text-ink-muted">{f.answer}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        <Btn size="sm" variant="ghost" onClick={() => startEdit(f)}>Edit</Btn>
                        <Btn size="sm" variant="ghost" onClick={() => togglePublished(f)}>{f.isPublished ? 'Hide' : 'Show'}</Btn>
                        <Btn size="sm" variant="ghost" className="text-red-700" icon={<Trash2 className="h-4 w-4" />} onClick={() => remove(f)}>Delete</Btn>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
};

export const AdminContentPage: React.FC = () => {
  const [sections, setSections] = useState<Awaited<ReturnType<typeof loadSections>> | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<string>('home_hero');

  useEffect(() => {
    loadSections()
      .then(setSections)
      .catch((e) => setError(e.message));
  }, []);

  const def = SECTIONS.find((s) => s.key === tab);

  return (
    <div>
      <PageHeader
        title="Website content"
        description="Edit the text, contact details and links shown on the public website. Page layouts stay the same."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Website content' }]}
      />
      <Tabs active={tab} onChange={setTab} tabs={[...SECTIONS.map((s) => ({ id: s.key, label: s.title })), { id: 'faqs', label: 'FAQs' }]} />
      {error && <Alert title="Website content could not be loaded">{error}</Alert>}
      {tab === 'faqs' ? (
        <FaqEditor />
      ) : !sections ? (
        !error && <Spinner label="Loading content…" />
      ) : (
        def && (
          <SectionEditor
            key={def.key}
            def={def}
            state={sections[def.key] as SectionState}
            onSaved={(s) => setSections((all) => (all ? { ...all, [def.key]: s } : all))}
          />
        )
      )}
    </div>
  );
};
