/**
 * KJT CMS — create / edit client dialog. Used by the Clients page and
 * inline from the document editor ("New client"). Warns about possible
 * duplicates (same email or similar name) before creating a new client.
 */
import React, { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import { Alert, Btn, Field, SelectInput, inputClass } from '../ui';
import { useToast } from '../ui/feedback';
import { type Client, type ClientInput, EMPTY_CLIENT, findSimilarClients, saveClient } from '../lib/business';

export const ClientFormDialog: React.FC<{
  client?: Client | null;
  initial?: Partial<ClientInput>;
  onClose: () => void;
  onSaved: (c: Client) => void;
}> = ({ client, initial, onClose, onSaved }) => {
  const toast = useToast();
  const id = useId();
  const [f, setF] = useState<ClientInput>(() => {
    const base = client ? { ...EMPTY_CLIENT, ...client } : { ...EMPTY_CLIENT, ...initial };
    const out = { ...base } as Record<string, unknown>;
    for (const k of Object.keys(EMPTY_CLIENT)) if (out[k] === null) out[k] = '';
    return out as unknown as ClientInput;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [similar, setSimilar] = useState<Client[]>([]);
  const [confirmedDup, setConfirmedDup] = useState(false);
  const set = <K extends keyof ClientInput>(k: K, v: ClientInput[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!f.name.trim()) return setError('Enter the client or organisation name.');
    if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setError('Enter a valid email address, or leave it empty.');
    setSaving(true);
    try {
      if (!client && !confirmedDup) {
        const dups = await findSimilarClients(f.name, f.email);
        if (dups.length) {
          setSimilar(dups);
          setConfirmedDup(true);
          setSaving(false);
          return;
        }
      }
      const saved = await saveClient(f, client?.id);
      toast.success(client ? 'Client updated' : `Client ${saved.reference} created`);
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const input = (k: keyof ClientInput, label: string, opts: { type?: string; required?: boolean; span?: boolean; auto?: string } = {}) => (
    <Field label={label} htmlFor={`${id}-${k}`} required={opts.required} className={opts.span ? 'sm:col-span-2' : undefined}>
      <input
        id={`${id}-${k}`}
        type={opts.type || 'text'}
        autoComplete={opts.auto || 'off'}
        className={inputClass}
        value={(f[k] as string) || ''}
        onChange={(e) => set(k, e.target.value as never)}
        required={opts.required}
      />
    </Field>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}>
      <div className="absolute inset-0 bg-navy-950/50" onClick={onClose} />
      <form onSubmit={submit} noValidate className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-xl bg-white shadow-xl sm:rounded-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-5 py-4">
          <h2 id={`${id}-title`} className="text-base font-semibold text-navy-900">
            {client ? `Edit ${client.name}` : 'New client'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1.5 text-ink-muted hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          {error && (
            <Alert className="sm:col-span-2" title="Please check the form">
              {error}
            </Alert>
          )}
          {similar.length > 0 && (
            <Alert tone="amber" className="sm:col-span-2" title="Possible duplicate">
              <p>These existing clients look similar:</p>
              <ul className="mt-1 list-disc pl-5">
                {similar.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="font-semibold underline" onClick={() => onSaved(c)}>
                      Use {c.name}
                    </button>{' '}
                    {c.email && <span className="text-ink-muted">({c.email})</span>} — {c.reference}
                  </li>
                ))}
              </ul>
              <p className="mt-1">Press “Create client” again to create a new one anyway.</p>
            </Alert>
          )}
          <Field label="Client type" htmlFor={`${id}-kind`}>
            <SelectInput
              id={`${id}-kind`}
              value={f.kind}
              onChange={(e) => set('kind', e.target.value as ClientInput['kind'])}
              options={[
                { value: 'organisation', label: 'Organisation' },
                { value: 'individual', label: 'Individual' },
              ]}
            />
          </Field>
          <Field label="Status" htmlFor={`${id}-status`}>
            <SelectInput
              id={`${id}-status`}
              value={f.status}
              onChange={(e) => set('status', e.target.value as ClientInput['status'])}
              options={[
                { value: 'prospect', label: 'Prospect' },
                { value: 'active', label: 'Active client' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
          </Field>
          {input('name', f.kind === 'individual' ? 'Full name' : 'Organisation name', { required: true, span: true })}
          {f.kind === 'organisation' && input('contact_person', 'Contact person')}
          {input('email', 'Email', { type: 'email' })}
          {input('phone', 'Phone', { type: 'tel' })}
          {input('alt_phone', 'Alternative phone', { type: 'tel' })}
          {input('address', 'Address', { span: true })}
          {input('city', 'City / town')}
          {input('country', 'Country')}
          {input('tax_number', 'Client TIN / tax number')}
          {input('industry', 'Industry / sector')}
          {input('website', 'Website', { type: 'url' })}
          {input('source', 'How they found us')}
          <Field label="Notes" htmlFor={`${id}-notes`} className="sm:col-span-2" help="Internal only — never printed on documents.">
            <textarea id={`${id}-notes`} rows={3} className={inputClass} value={f.notes || ''} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </div>
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-line bg-white px-5 py-3">
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn type="submit" variant="primary" loading={saving}>
            {client ? 'Save changes' : 'Create client'}
          </Btn>
        </div>
      </form>
    </div>
  );
};
