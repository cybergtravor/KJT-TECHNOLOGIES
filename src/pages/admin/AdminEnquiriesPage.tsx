/**
 * =====================================================================
 * ADMIN — WEBSITE ENQUIRIES
 * =====================================================================
 * Messages submitted through the website contact form. Managers can read
 * sender details, change the follow-up status, keep internal notes and
 * delete enquiries. Enquiries are never readable by the public (RLS).
 * =====================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Inbox, Mail, MessageCircle, Phone, Trash2 } from 'lucide-react';
import {
  Alert,
  Badge,
  Btn,
  Card,
  EmptyState,
  Field,
  PageHeader,
  Pagination,
  SearchInput,
  SelectInput,
  SkeletonRows,
  Tabs,
  cx,
  fmtDate,
  inputClass,
  timeAgo,
} from '../../admin/ui';
import { useConfirm, useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import {
  ENQUIRY_STATUSES,
  type Enquiry,
  type EnquiryQuery,
  type EnquiryStatus,
  deleteEnquiry,
  enquiryStatusCounts,
  enquiryStatusMeta,
  listEnquiries,
  listEnquiryServices,
  updateEnquiry,
} from '../../admin/lib/enquiries';

const PAGE_SIZE = 20;

export const EnquiryStatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const m = enquiryStatusMeta(status);
  return <Badge tone={m.tone}>{m.label}</Badge>;
};

const whatsappLink = (phone: string) => {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('0')) d = `256${d.slice(1)}`;
  return d.length >= 9 ? `https://wa.me/${d}` : '';
};

const EnquiryDetail: React.FC<{ e: Enquiry; onChanged: (e: Enquiry) => void; onDeleted: (id: string) => void; onBack: () => void }> = ({ e, onChanged, onDeleted, onBack }) => {
  const toast = useToast();
  const confirm = useConfirm();
  const [notes, setNotes] = useState(e.adminNotes);
  const [busy, setBusy] = useState<'' | 'status' | 'notes' | 'delete'>('');
  useEffect(() => setNotes(e.adminNotes), [e.id, e.adminNotes]);
  useUnsavedChanges(notes !== e.adminNotes, 'enquiry-notes');

  const setStatus = async (status: EnquiryStatus) => {
    setBusy('status');
    try {
      onChanged(await updateEnquiry(e.id, { status }));
      toast.success(`Marked as ${enquiryStatusMeta(status).label.toLowerCase()}`);
    } catch (err: any) {
      toast.error('Status not changed', err.message);
    } finally {
      setBusy('');
    }
  };
  const saveNotes = async () => {
    setBusy('notes');
    try {
      onChanged(await updateEnquiry(e.id, { adminNotes: notes }));
      toast.success('Notes saved');
    } catch (err: any) {
      toast.error('Notes not saved', err.message);
    } finally {
      setBusy('');
    }
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this enquiry?', message: `The message from ${e.fullName} (${e.reference}) will be deleted permanently. Consider archiving it instead.`, confirmLabel: 'Delete enquiry', tone: 'danger' }))) return;
    setBusy('delete');
    try {
      await deleteEnquiry(e.id);
      toast.success('Enquiry deleted');
      onDeleted(e.id);
    } catch (err: any) {
      toast.error('Enquiry not deleted', err.message);
      setBusy('');
    }
  };

  const wa = e.phone ? whatsappLink(e.phone) : '';

  return (
    <Card>
      <button type="button" onClick={onBack} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 lg:hidden">
        <ArrowLeft className="h-4 w-4" /> All enquiries
      </button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">{e.reference}</p>
          <h2 className="mt-1 break-words text-lg font-semibold text-navy-900">{e.subject}</h2>
          <p className="mt-1 text-[13px] text-ink-subtle">Received {fmtDate(e.createdAt, true)}</p>
        </div>
        <EnquiryStatusBadge status={e.status} />
      </div>

      <dl className="mt-5 grid gap-x-6 gap-y-3 rounded-md border border-line bg-slate-50 p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[12px] text-ink-subtle">Name</dt>
          <dd className="font-medium text-navy-900">{e.fullName}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[12px] text-ink-subtle">Email</dt>
          <dd className="break-all"><a className="font-medium text-brand-700 hover:underline" href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject} [${e.reference}]`)}`}>{e.email}</a></dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink-subtle">Phone</dt>
          <dd>{e.phone ? <a className="font-medium text-brand-700 hover:underline" href={`tel:${e.phone.replace(/[^\d+]/g, '')}`}>{e.phone}</a> : '—'}</dd>
        </div>
        {e.organisation && (
          <div>
            <dt className="text-[12px] text-ink-subtle">Organisation</dt>
            <dd className="text-navy-900">{e.organisation}</dd>
          </div>
        )}
        {e.preferredContact && (
          <div>
            <dt className="text-[12px] text-ink-subtle">Prefers</dt>
            <dd className="text-navy-900">{({ email: 'Email', phone: 'Phone call', whatsapp: 'WhatsApp' } as Record<string, string>)[e.preferredContact] || e.preferredContact}</dd>
          </div>
        )}
        <div>
          <dt className="text-[12px] text-ink-subtle">Service</dt>
          <dd className="text-navy-900">{e.service || '—'}</dd>
        </div>
        {e.sourcePath && (
          <div className="sm:col-span-2">
            <dt className="text-[12px] text-ink-subtle">Sent from page</dt>
            <dd className="break-all text-navy-900">{e.sourcePath}</dd>
          </div>
        )}
      </dl>

      <div className="mt-5">
        <h3 className="text-sm font-semibold text-navy-900">Message</h3>
        <p className="mt-2 whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed text-ink">{e.message}</p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Btn size="sm" icon={<Mail className="h-4 w-4" />} onClick={() => (window.location.href = `mailto:${e.email}?subject=${encodeURIComponent(`Re: ${e.subject} [${e.reference}]`)}`)}>Reply by email</Btn>
        {e.phone && <Btn size="sm" icon={<Phone className="h-4 w-4" />} onClick={() => (window.location.href = `tel:${e.phone.replace(/[^\d+]/g, '')}`)}>Call</Btn>}
        {wa && <Btn size="sm" icon={<MessageCircle className="h-4 w-4" />} onClick={() => window.open(wa, '_blank', 'noopener')}>WhatsApp</Btn>}
      </div>

      <div className="mt-6 border-t border-line pt-5">
        <Field label="Follow-up status" htmlFor="enq-status">
          <SelectInput
            id="enq-status"
            className="sm:max-w-xs"
            value={e.status}
            disabled={busy === 'status'}
            onChange={(ev) => setStatus(ev.target.value as EnquiryStatus)}
            options={ENQUIRY_STATUSES.map((s) => ({ value: s.value, label: s.label }))}
          />
        </Field>
        <Field className="mt-4" label="Internal notes" htmlFor="enq-notes" help="Only visible to administrators. Record calls, quotes sent and next steps.">
          <textarea id="enq-notes" rows={4} className={inputClass} value={notes} onChange={(ev) => setNotes(ev.target.value)} />
        </Field>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <Btn variant="primary" size="sm" disabled={notes === e.adminNotes} loading={busy === 'notes'} onClick={saveNotes}>Save notes</Btn>
          <Btn variant="ghost" size="sm" className="text-red-700" icon={<Trash2 className="h-4 w-4" />} loading={busy === 'delete'} onClick={remove}>Delete</Btn>
        </div>
      </div>
    </Card>
  );
};

export const AdminEnquiriesPage: React.FC = () => {
  const [query, setQuery] = useState<EnquiryQuery>({ status: 'open', search: '', service: 'all', sort: 'newest', page: 1, pageSize: PAGE_SIZE });
  const [rows, setRows] = useState<Enquiry[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<EnquiryStatus, number> | null>(null);
  const [services, setServices] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Enquiry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [r, c] = await Promise.all([listEnquiries(query), enquiryStatusCounts()]);
      setRows(r.items);
      setTotal(r.total);
      setCounts(c);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = setTimeout(load, query.search ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, query.search]);
  useEffect(() => {
    listEnquiryServices().then(setServices).catch(() => undefined);
  }, []);

  const set = (patch: Partial<EnquiryQuery>) => setQuery((q) => ({ ...q, page: 1, ...patch }));
  const open = counts ? counts.new + counts.contacted + counts.in_progress + counts.completed : undefined;

  const onChanged = (e: Enquiry) => {
    setSelected(e);
    setRows((rs) => rs.map((r) => (r.id === e.id ? e : r)));
    enquiryStatusCounts().then(setCounts).catch(() => undefined);
  };

  return (
    <div>
      <PageHeader
        title="Enquiries"
        description="Messages sent through the website contact form. Only administrators can see these."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Enquiries' }]}
      />
      <Tabs
        active={query.status || 'open'}
        onChange={(id) => {
          set({ status: id as EnquiryQuery['status'] });
          setSelected(null);
        }}
        tabs={[
          { id: 'open', label: 'Open', count: open },
          ...ENQUIRY_STATUSES.map((s) => ({ id: s.value, label: s.label, count: counts?.[s.value] })),
          { id: 'all', label: 'All' },
        ]}
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput className="sm:max-w-sm" value={query.search || ''} onChange={(v) => set({ search: v })} placeholder="Search name, email, subject or reference" />
        <SelectInput label="Filter by service" className="sm:w-56" value={query.service} onChange={(e) => set({ service: e.target.value })} options={[{ value: 'all', label: 'All services' }, ...services.map((s) => ({ value: s, label: s }))]} />
        <SelectInput label="Sort" className="sm:w-40" value={query.sort} onChange={(e) => set({ sort: e.target.value as 'newest' | 'oldest' })} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }]} />
      </div>
      {error && <Alert className="mb-4" title="Enquiries could not be loaded">{error}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className={cx('min-w-0', selected && 'hidden lg:block')}>
          <Card bodyClassName="p-0">
            {loading && rows.length === 0 ? (
              <div className="p-4"><SkeletonRows rows={5} /></div>
            ) : rows.length === 0 ? (
              <EmptyState icon={<Inbox className="h-6 w-6" />} title={query.search ? 'No enquiries match your search' : 'No enquiries here'}>
                New messages from the website contact form will appear here.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-line" aria-label="Enquiries">
                {rows.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(r)}
                      aria-current={selected?.id === r.id}
                      className={cx('block w-full px-4 py-3.5 text-left hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none', selected?.id === r.id && 'bg-brand-50/70')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className={cx('truncate text-sm text-navy-900', r.status === 'new' ? 'font-semibold' : 'font-medium')}>
                          {r.status === 'new' && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-brand-600 align-middle" aria-label="New" />}
                          {r.fullName}
                        </p>
                        <span className="flex-shrink-0 text-[12px] text-ink-subtle" title={fmtDate(r.createdAt, true)}>{timeAgo(r.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-ink">{r.subject}</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <EnquiryStatusBadge status={r.status} />
                        {r.service && <span className="truncate text-[12px] text-ink-subtle">{r.service}</span>}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Pagination page={query.page} pageSize={PAGE_SIZE} total={total} onPage={(p) => setQuery((q) => ({ ...q, page: p }))} />
        </div>
        <div className={cx('min-w-0', !selected && 'hidden lg:block')}>
          {selected ? (
            <EnquiryDetail
              e={selected}
              onChanged={onChanged}
              onBack={() => setSelected(null)}
              onDeleted={(id) => {
                setSelected(null);
                setRows((rs) => rs.filter((r) => r.id !== id));
                setTotal((t) => t - 1);
                enquiryStatusCounts().then(setCounts).catch(() => undefined);
              }}
            />
          ) : (
            <Card>
              <EmptyState icon={<Mail className="h-6 w-6" />} title="Select an enquiry">Choose a message from the list to read it and update its status.</EmptyState>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
