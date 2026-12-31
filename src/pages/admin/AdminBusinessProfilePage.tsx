/**
 * =====================================================================
 * ADMIN — BUSINESS PROFILE (letterhead, tax, numbering, document types,
 * workflow stages). Managers only; enforced by Row Level Security.
 * =====================================================================
 * Registration and tax numbers are left EMPTY until KJT supplies them —
 * they are never invented. Tax is off until switched on here.
 * =====================================================================
 */
import React, { useEffect, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { Alert, Badge, Btn, Card, Field, PageHeader, SelectInput, Spinner, Tabs, Toggle, inputClass } from '../../admin/ui';
import { useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import { useCompany } from '../../lib/siteContent';
import {
  type BusinessProfile,
  type DocumentType,
  type Stage,
  CATEGORY_LABEL,
  getBusinessProfile,
  listDocumentTypes,
  listStages,
  saveBusinessProfile,
  saveDocumentType,
  saveStage,
} from '../../admin/lib/business';
import { TEMPLATE_OPTIONS } from '../../documents/model';

const ProfileTab: React.FC = () => {
  const toast = useToast();
  const company = useCompany();
  const [p, setP] = useState<BusinessProfile | null>(null);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getBusinessProfile()
      .then((x) => {
        setP(x);
        setSaved(JSON.stringify(x));
      })
      .catch((e) => setError(e.message));
  }, []);
  const dirty = !!p && JSON.stringify(p) !== saved;
  useUnsavedChanges(dirty, 'business-profile');
  if (error) return <Alert title="Business profile unavailable">{error}</Alert>;
  if (!p) return <Spinner />;
  const set = <K extends keyof BusinessProfile>(k: K, v: BusinessProfile[K]) => setP({ ...p, [k]: v });
  const text = (k: keyof BusinessProfile, label: string, help?: string, span = false) => (
    <Field label={label} htmlFor={`bp-${k}`} help={help} className={span ? 'sm:col-span-2' : undefined}>
      <input id={`bp-${k}`} className={inputClass} value={(p[k] as string) || ''} onChange={(e) => set(k, e.target.value as never)} />
    </Field>
  );
  const area = (k: keyof BusinessProfile, label: string, help?: string) => (
    <Field label={label} htmlFor={`bp-${k}`} help={help} className="sm:col-span-2">
      <textarea id={`bp-${k}`} rows={3} className={inputClass} value={(p[k] as string) || ''} onChange={(e) => set(k, e.target.value as never)} />
    </Field>
  );
  const save = async () => {
    setError('');
    if (p.tax_enabled && (p.tax_rate === null || Number.isNaN(Number(p.tax_rate)))) return setError('Enter the tax rate, or switch tax off.');
    if (!/^[A-Z0-9]{1,10}$/.test(p.number_prefix)) return setError('The number prefix must be 1–10 capital letters or digits (e.g. KJT).');
    setBusy(true);
    try {
      const x = await saveBusinessProfile(p);
      setP(x);
      setSaved(JSON.stringify(x));
      toast.success('Business profile saved', 'New documents will use these details.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const example = `${p.number_prefix}-INV-${p.include_year ? `${new Date().getFullYear()}-` : ''}${'1'.padStart(p.number_padding, '0')}`;

  return (
    <div className="space-y-6">
      {error && <Alert title="Not saved">{error}</Alert>}
      <Card
        title="Letterhead"
        description="Printed at the top and bottom of every document and used in document emails."
        actions={
          <Btn
            size="sm"
            onClick={() =>
              setP({
                ...p,
                phone: p.phone || company.contact.displayPhone || company.contact.primaryPhone,
                email: p.email || company.contact.primaryEmail,
                website: p.website || company.websiteUrl,
                address: p.address || company.address.fullFormatted,
              })
            }
          >
            Fill empty fields from website settings
          </Btn>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {text('company_name', 'Company name')}
          {text('tagline', 'Tagline')}
          {text('logo_url', 'Logo file', 'Path or https address. Default: the official KJT logo (/images/branding/kjt-logo.png).', true)}
          {area('address', 'Address', 'Check this is the registered office address before issuing documents.')}
          {text('phone', 'Phone')}
          {text('email', 'Email')}
          {text('website', 'Website')}
          {text('footer_text', 'Footer text', 'Optional. Shown at the bottom of every page.')}
          {text('registration_number', 'Company registration number', 'Leave empty until you have the official number. It is only printed when filled in.')}
          {text('tax_number', 'Tax identification number (TIN)', 'Leave empty until registered. It is only printed when filled in.')}
          {text('signatory_name', 'Default signatory name')}
          {text('signatory_title', 'Default signatory title')}
          <Field label="Brand colour" htmlFor="bp-brand" help="Headers and totals panel.">
            <div className="flex gap-2">
              <input id="bp-brand" type="color" className="h-10 w-14 rounded border border-slate-300" value={p.brand_color || '#071B3D'} onChange={(e) => set('brand_color', e.target.value)} />
              <input aria-label="Brand colour hex" className={inputClass} value={p.brand_color || ''} onChange={(e) => set('brand_color', e.target.value)} />
            </div>
          </Field>
          <Field label="Accent colour" htmlFor="bp-accent" help="Rules and highlights.">
            <div className="flex gap-2">
              <input id="bp-accent" type="color" className="h-10 w-14 rounded border border-slate-300" value={p.accent_color || '#0756A8'} onChange={(e) => set('accent_color', e.target.value)} />
              <input aria-label="Accent colour hex" className={inputClass} value={p.accent_color || ''} onChange={(e) => set('accent_color', e.target.value)} />
            </div>
          </Field>
        </div>
      </Card>
      <Card title="Payment details" description="Printed on quotations, invoices and statements.">
        <div className="grid gap-4 sm:grid-cols-2">
          {area('bank_details', 'Bank details', 'Bank name, account name, account number, branch, SWIFT.')}
          {area('mobile_money_details', 'Mobile money details', 'e.g. MTN MoMo merchant code / Airtel Money number and registered name.')}
          {area('default_payment_terms', 'Default terms for new financial documents')}
          {area('default_notes', 'Default notes for new financial documents')}
        </div>
      </Card>
      <Card title="Tax and numbering">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Toggle
              checked={p.tax_enabled}
              onChange={(v) => set('tax_enabled', v)}
              label="KJT charges tax (e.g. VAT)"
              description="Only switch on once KJT is registered. When off, documents cannot include tax."
            />
          </div>
          {p.tax_enabled && (
            <>
              {text('tax_label', 'Tax name', 'e.g. VAT')}
              <Field label="Default tax rate (%)" htmlFor="bp-rate">
                <input id="bp-rate" type="number" min="0" max="100" step="0.01" className={inputClass} value={p.tax_rate ?? ''} onChange={(e) => set('tax_rate', e.target.value === '' ? null : Number(e.target.value))} />
              </Field>
            </>
          )}
          <Field label="Default currency" htmlFor="bp-cur">
            <SelectInput id="bp-cur" value={p.currency} onChange={(e) => set('currency', e.target.value)} options={['UGX', 'USD', 'KES', 'TZS', 'RWF', 'EUR', 'GBP'].map((c) => ({ value: c, label: c }))} />
          </Field>
          <Field label="Number prefix" htmlFor="bp-prefix" help={`Example: ${example}`}>
            <input id="bp-prefix" className={inputClass} value={p.number_prefix} maxLength={10} onChange={(e) => set('number_prefix', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
          </Field>
          <Field label="Digits in the running number" htmlFor="bp-pad">
            <SelectInput id="bp-pad" value={String(p.number_padding)} onChange={(e) => set('number_padding', Number(e.target.value))} options={[3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} (${'1'.padStart(n, '0')})` }))} />
          </Field>
          <div className="sm:col-span-2">
            <Toggle checked={p.include_year} onChange={(v) => set('include_year', v)} label="Include the year and restart numbering each year" description="Numbers are never reused, even if a draft is deleted." />
          </div>
        </div>
      </Card>
      <div className="sticky bottom-4 flex justify-end">
        <Btn variant="primary" icon={<Save className="h-4 w-4" />} loading={busy} disabled={!dirty} onClick={save} className="shadow-lg">
          {dirty ? 'Save business profile' : 'Saved'}
        </Btn>
      </div>
    </div>
  );
};

const TypesTab: React.FC = () => {
  const toast = useToast();
  const [types, setTypes] = useState<DocumentType[] | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ code: string; label: string; prefix: string; category: DocumentType['category']; default_template: string } | null>(null);
  const load = () => listDocumentTypes().then(setTypes).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  if (!types) return error ? <Alert>{error}</Alert> : <Spinner />;
  const update = async (t: DocumentType, patch: Partial<DocumentType>) => {
    try {
      await saveDocumentType({ code: t.code, ...patch }, false);
      setTypes(types.map((x) => (x.code === t.code ? { ...x, ...patch } : x)));
      toast.success(`${t.label} updated`);
    } catch (e) {
      toast.error('Not saved', (e as Error).message);
    }
  };
  return (
    <div className="space-y-6">
      {error && <Alert>{error}</Alert>}
      <Card
        title="Document types"
        description="Change prefixes, default templates and which types are offered. Built-in behaviour (line items, payments) cannot be changed."
        actions={
          <Btn size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setDraft({ code: '', label: '', prefix: '', category: 'custom', default_template: 'modern' })}>
            Add custom type
          </Btn>
        }
        bodyClassName="p-0"
      >
        {draft && (
          <div className="grid gap-3 border-b border-line bg-brand-50/40 p-4 sm:grid-cols-5">
            <Field label="Name" htmlFor="nt-label">
              <input id="nt-label" className={inputClass} value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value, code: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) })} />
            </Field>
            <Field label="Prefix" htmlFor="nt-prefix" help="2–8 capitals">
              <input id="nt-prefix" className={inputClass} value={draft.prefix} maxLength={8} onChange={(e) => setDraft({ ...draft, prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
            </Field>
            <Field label="Group" htmlFor="nt-cat">
              <SelectInput id="nt-cat" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as DocumentType['category'] })} options={(['commercial', 'project', 'correspondence', 'custom'] as const).map((c) => ({ value: c, label: CATEGORY_LABEL[c] }))} />
            </Field>
            <Field label="Template" htmlFor="nt-tpl">
              <SelectInput id="nt-tpl" value={draft.default_template} onChange={(e) => setDraft({ ...draft, default_template: e.target.value })} options={TEMPLATE_OPTIONS.map((t) => ({ value: t.value, label: t.label }))} />
            </Field>
            <div className="flex items-end gap-2">
              <Btn
                variant="primary"
                onClick={async () => {
                  if (!draft.label.trim() || draft.prefix.length < 2 || !draft.code) return toast.error('Incomplete', 'Enter a name and a 2–8 character prefix.');
                  try {
                    await saveDocumentType({ ...draft, label: draft.label.trim(), is_financial: false, default_sections: [{ heading: '', content: '' }], sort_order: 950 }, true);
                    toast.success('Document type added');
                    setDraft(null);
                    load();
                  } catch (e) {
                    toast.error('Not added', (e as Error).message);
                  }
                }}
              >
                Add
              </Btn>
              <Btn variant="ghost" onClick={() => setDraft(null)}>
                Cancel
              </Btn>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface-muted text-xs uppercase tracking-wider text-ink-subtle">
              <tr>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Prefix</th>
                <th className="px-4 py-3 font-semibold">Default template</th>
                <th className="px-4 py-3 font-semibold">Offered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {types.map((t) => (
                <tr key={t.code}>
                  <td className="px-4 py-2.5">
                    <span className="font-medium text-navy-900">{t.label}</span>
                    <span className="ml-2 text-[12px] text-ink-subtle">{CATEGORY_LABEL[t.category]}</span>
                    {t.accepts_payments && <Badge tone="green" className="ml-2">Payments</Badge>}
                    {!t.is_system && <Badge tone="cyan" className="ml-2">Custom</Badge>}
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      aria-label={`${t.label} prefix`}
                      defaultValue={t.prefix}
                      maxLength={8}
                      className={`${inputClass} w-24 font-mono uppercase`}
                      onBlur={(e) => {
                        const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                        if (v !== t.prefix) {
                          if (v.length < 2) {
                            e.target.value = t.prefix;
                            return toast.error('Prefix too short', 'Use 2–8 capital letters or digits.');
                          }
                          update(t, { prefix: v });
                        }
                      }}
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <SelectInput aria-label={`${t.label} template`} value={t.default_template} onChange={(e) => update(t, { default_template: e.target.value })} options={TEMPLATE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} className="w-40" />
                  </td>
                  <td className="px-4 py-2.5">
                    <input type="checkbox" aria-label={`Offer ${t.label}`} className="h-4 w-4 accent-brand-600" checked={t.is_active} onChange={(e) => update(t, { is_active: e.target.checked })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="text-[13px] text-ink-subtle">Changing a prefix affects new documents only. Existing numbers never change.</p>
    </div>
  );
};

const StagesTab: React.FC = () => {
  const toast = useToast();
  const [stages, setStages] = useState<Stage[] | null>(null);
  const [error, setError] = useState('');
  const [label, setLabel] = useState('');
  const load = () => listStages().then(setStages).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);
  if (!stages) return error ? <Alert>{error}</Alert> : <Spinner />;
  const save = async (s: Stage, isNew = false) => {
    try {
      await saveStage(s, isNew);
      toast.success('Stage saved');
      load();
    } catch (e) {
      toast.error('Not saved', (e as Error).message);
    }
  };
  return (
    <Card title="Client workflow stages" description="The stages client projects move through. Switch off stages KJT does not use; rename them freely." bodyClassName="p-0">
      <ul className="divide-y divide-line">
        {stages.map((s, i) => (
          <li key={s.code} className="flex flex-wrap items-center gap-3 px-5 py-2.5">
            <span className="w-6 text-[12px] tabular-nums text-ink-subtle">{i + 1}</span>
            <input aria-label={`Stage ${i + 1} name`} defaultValue={s.label} className={`${inputClass} max-w-xs`} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== s.label && save({ ...s, label: e.target.value })} />
            <label className="flex items-center gap-2 text-[13px] text-ink-muted">
              <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={s.is_active} onChange={(e) => save({ ...s, is_active: e.target.checked })} /> In use
            </label>
            <span className="text-[12px] text-ink-subtle">{s.description}</span>
          </li>
        ))}
      </ul>
      <div className="flex gap-2 border-t border-line p-4">
        <input aria-label="New stage name" className={`${inputClass} max-w-xs`} placeholder="New stage name" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Btn
          icon={<Plus className="h-4 w-4" />}
          disabled={!label.trim()}
          onClick={() => {
            const code = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
            const last = stages[stages.length - 1]?.sort_order || 0;
            save({ code, label: label.trim(), description: null, sort_order: last + 5, is_active: true }, true).then(() => setLabel(''));
          }}
        >
          Add stage
        </Btn>
      </div>
    </Card>
  );
};

export const AdminBusinessProfilePage: React.FC = () => {
  const [tab, setTab] = useState('profile');
  return (
    <div>
      <PageHeader
        title="Business profile"
        description="Company details used on every quotation, invoice, receipt and letter, plus numbering, tax and workflow settings."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Business profile' }]}
      />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'profile', label: 'Letterhead, tax & numbering' },
          { id: 'types', label: 'Document types' },
          { id: 'stages', label: 'Workflow stages' },
        ]}
      />
      {tab === 'profile' && <ProfileTab />}
      {tab === 'types' && <TypesTab />}
      {tab === 'stages' && <StagesTab />}
    </div>
  );
};

export default AdminBusinessProfilePage;
