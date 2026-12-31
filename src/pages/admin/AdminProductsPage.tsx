/**
 * =====================================================================
 * ADMIN — SOLUTIONS & PRODUCTS
 * =====================================================================
 * KJT's own products (e.g. Skulora) shown on /solutions. Only published
 * products appear on the website. Removing a product hides it (soft
 * delete) — the row is kept.
 * =====================================================================
 */
import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { Alert, Badge, Btn, Card, EmptyState, Field, PageHeader, SelectInput, SkeletonRows, Toggle, inputClass, slugify } from '../../admin/ui';
import { useConfirm, useToast } from '../../admin/ui/feedback';
import { ImageField } from '../../admin/components/media';
import { Dialog } from '../../admin/components/BusinessForms';
import { type Product, type ProductInput, EMPTY_PRODUCT, listProducts, removeProduct, saveProduct } from '../../admin/lib/products';

const statusTone = { draft: 'amber', published: 'green', archived: 'neutral' } as const;

const ProductDialog: React.FC<{ product: Product | null; onClose: () => void; onSaved: (p: Product) => void }> = ({ product, onClose, onSaved }) => {
  const toast = useToast();
  const [f, setF] = useState<ProductInput>(() => (product ? { ...EMPTY_PRODUCT, ...product, features: product.features || [] } : { ...EMPTY_PRODUCT }));
  const [slugEdited, setSlugEdited] = useState(!!product);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const setFeature = (i: number, patch: Partial<{ title: string; text: string }>) => set('features', f.features.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const submit = async () => {
    setError('');
    if (!f.name.trim()) return setError('Enter the product name.');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug)) return setError('The URL slug may contain lowercase letters, digits and single hyphens.');
    if (f.website_url && !/^https:\/\/\S+$/.test(f.website_url.trim())) return setError('The product website must start with https://');
    if (f.status === 'published' && !f.summary?.trim()) return setError('Add a short summary before publishing.');
    setBusy(true);
    try {
      const p = await saveProduct(f, product?.id);
      toast.success(product ? 'Product saved' : 'Product created', p.status === 'published' ? `Live at /solutions/${p.slug}` : 'Saved as draft — not visible on the website.');
      onSaved(p);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog
      wide
      title={product ? `Edit ${product.name}` : 'New product or solution'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn type="submit" variant="primary" loading={busy}>
            Save
          </Btn>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="p-name" required>
          <input
            id="p-name"
            className={inputClass}
            value={f.name}
            maxLength={120}
            onChange={(e) => {
              set('name', e.target.value);
              if (!slugEdited) set('slug', slugify(e.target.value));
            }}
          />
        </Field>
        <Field label="URL slug" htmlFor="p-slug" required help={`/solutions/${f.slug || '…'}`}>
          <input
            id="p-slug"
            className={inputClass}
            value={f.slug}
            maxLength={120}
            onChange={(e) => {
              setSlugEdited(true);
              set('slug', slugify(e.target.value));
            }}
          />
        </Field>
        <Field label="Tagline" htmlFor="p-tagline" optional>
          <input id="p-tagline" className={inputClass} value={f.tagline || ''} maxLength={200} onChange={(e) => set('tagline', e.target.value)} />
        </Field>
        <Field label="Category" htmlFor="p-cat" optional help="e.g. Education software, Business platform">
          <input id="p-cat" className={inputClass} value={f.category || ''} maxLength={80} onChange={(e) => set('category', e.target.value)} />
        </Field>
        <Field label="Summary" htmlFor="p-summary" help="One or two sentences for cards and search results." className="sm:col-span-2">
          <textarea id="p-summary" rows={2} className={inputClass} value={f.summary || ''} onChange={(e) => set('summary', e.target.value)} />
        </Field>
        <Field label="Full description" htmlFor="p-desc" optional help="Separate paragraphs with a blank line. Describe only real, available capabilities." className="sm:col-span-2">
          <textarea id="p-desc" rows={6} className={inputClass} value={f.description || ''} onChange={(e) => set('description', e.target.value)} />
        </Field>
        <Field label="Who it is for" htmlFor="p-aud" optional className="sm:col-span-2">
          <input id="p-aud" className={inputClass} value={f.audience || ''} maxLength={200} onChange={(e) => set('audience', e.target.value)} placeholder="e.g. Schools and training institutions" />
        </Field>
      </div>

      <fieldset className="rounded-md border border-line p-4">
        <legend className="px-1 text-sm font-semibold text-navy-900">Key features</legend>
        {f.features.length === 0 && <p className="mb-3 text-[13px] text-ink-subtle">No features listed. Add only features the product actually has.</p>}
        <ul className="space-y-3">
          {f.features.map((x, i) => (
            <li key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <input aria-label={`Feature ${i + 1} title`} className={inputClass} placeholder="Feature" value={x.title} onChange={(e) => setFeature(i, { title: e.target.value })} />
              <input aria-label={`Feature ${i + 1} description`} className={inputClass} placeholder="Short explanation" value={x.text} onChange={(e) => setFeature(i, { text: e.target.value })} />
              <Btn variant="ghost" aria-label={`Remove feature ${i + 1}`} onClick={() => set('features', f.features.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4" />
              </Btn>
            </li>
          ))}
        </ul>
        <Btn size="sm" className="mt-3" icon={<Plus className="h-4 w-4" />} onClick={() => set('features', [...f.features, { title: '', text: '' }])}>
          Add feature
        </Btn>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Main image" htmlFor="p-image" optional>
          <ImageField id="p-image" folder="website" value={f.image_url ? { url: f.image_url, alt: f.name } : null} onChange={(v) => set('image_url', v?.url || null)} />
        </Field>
        <Field label="Product logo" htmlFor="p-logo" optional>
          <ImageField id="p-logo" folder="website" aspect="aspect-[3/1]" value={f.logo_url ? { url: f.logo_url, alt: `${f.name} logo` } : null} onChange={(v) => set('logo_url', v?.url || null)} />
        </Field>
        <Field label="Product website" htmlFor="p-web" optional help="https:// address, if the product has its own site.">
          <input id="p-web" type="url" className={inputClass} value={f.website_url || ''} onChange={(e) => set('website_url', e.target.value)} />
        </Field>
        <Field label="Button label" htmlFor="p-cta" optional help="Opens the contact form with this product selected.">
          <input id="p-cta" className={inputClass} value={f.cta_label || ''} maxLength={60} onChange={(e) => set('cta_label', e.target.value)} />
        </Field>
        <Field label="SEO title" htmlFor="p-seo-t" optional help={`${(f.seo_title || '').length}/70`}>
          <input id="p-seo-t" className={inputClass} value={f.seo_title || ''} maxLength={70} onChange={(e) => set('seo_title', e.target.value || null)} />
        </Field>
        <Field label="SEO description" htmlFor="p-seo-d" optional help={`${(f.seo_description || '').length}/170`}>
          <input id="p-seo-d" className={inputClass} value={f.seo_description || ''} maxLength={170} onChange={(e) => set('seo_description', e.target.value || null)} />
        </Field>
        <Field label="Status" htmlFor="p-status">
          <SelectInput
            id="p-status"
            value={f.status}
            onChange={(e) => set('status', e.target.value as ProductInput['status'])}
            options={[
              { value: 'draft', label: 'Draft — not on the website' },
              { value: 'published', label: 'Published' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
        </Field>
        <div className="pt-6">
          <Toggle checked={f.is_featured} onChange={(v) => set('is_featured', v)} label="Feature on the homepage" />
        </div>
      </div>
    </Dialog>
  );
};

export const AdminProductsPage: React.FC = () => {
  const toast = useToast();
  const confirm = useConfirm();
  const [rows, setRows] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<Product | null | 'new'>(null);
  const load = () =>
    listProducts()
      .then(setRows)
      .catch((e) => {
        setRows([]);
        setError(e.message);
      });
  useEffect(() => {
    load();
  }, []);

  const move = async (i: number, dir: -1 | 1) => {
    if (!rows) return;
    const a = rows[i];
    const b = rows[i + dir];
    if (!b) return;
    try {
      await Promise.all([saveProduct({ ...a, sort_order: b.sort_order === a.sort_order ? b.sort_order + dir : b.sort_order }, a.id), saveProduct({ ...b, sort_order: a.sort_order }, b.id)]);
      load();
    } catch (e) {
      toast.error('Order not saved', (e as Error).message);
    }
  };

  return (
    <div>
      <PageHeader
        title="Solutions & products"
        description="KJT TECHNOLOGIES products such as Skulora. Published items appear on the Solutions page of the website."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Solutions & products' }]}
        actions={
          <Btn variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setEdit('new')}>
            New product
          </Btn>
        }
      />
      {error && (
        <Alert className="mb-4" title="Products could not be loaded">
          {error}
        </Alert>
      )}
      <Card bodyClassName="p-0">
        {rows === null ? (
          <SkeletonRows rows={3} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Package className="h-6 w-6" />} title="No products yet" action={<Btn variant="primary" onClick={() => setEdit('new')}>Add a product</Btn>}>
            Add KJT's own software products and solutions.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((p, i) => (
              <li key={p.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div className="flex h-14 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded bg-slate-100">
                  {p.logo_url || p.image_url ? <img src={(p.logo_url || p.image_url) as string} alt="" className="h-full w-full object-contain" /> : <Package className="h-6 w-6 text-slate-400" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy-900">{p.name}</span>
                    <Badge tone={statusTone[p.status]}>{p.status}</Badge>
                    {p.is_featured && <Badge tone="blue">Featured</Badge>}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[13px] text-ink-subtle">{p.summary || p.tagline || 'No summary yet'}</p>
                </div>
                <div className="flex items-center gap-1">
                  <Btn variant="ghost" size="sm" aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </Btn>
                  <Btn variant="ghost" size="sm" aria-label={`Move ${p.name} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </Btn>
                  {p.status === 'published' && (
                    <a href={`/solutions/${p.slug}`} target="_blank" rel="noreferrer" className="rounded p-2 text-ink-muted hover:bg-slate-100" aria-label={`View ${p.name} on the website`}>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <Btn size="sm" icon={<Pencil className="h-4 w-4" />} onClick={() => setEdit(p)}>
                    Edit
                  </Btn>
                  <Btn
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove ${p.name}`}
                    onClick={async () => {
                      if (!(await confirm({ title: `Remove ${p.name}?`, message: 'It disappears from the website and this list. The record is kept in the database.', confirmLabel: 'Remove', tone: 'danger' }))) return;
                      try {
                        await removeProduct(p.id);
                        toast.success('Product removed');
                        load();
                      } catch (e) {
                        toast.error('Not removed', (e as Error).message);
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Btn>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {edit && (
        <ProductDialog
          product={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            load();
          }}
        />
      )}
    </div>
  );
};

export default AdminProductsPage;
