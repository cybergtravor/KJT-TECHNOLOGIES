/**
 * =====================================================================
 * ADMIN — KJT DOCUMENT & BUSINESS MANAGEMENT CENTRE (list)
 * =====================================================================
 * All business documents: quotations, invoices, receipts, proposals,
 * agreements, reports, letters… Filter by type/status/client, search by
 * number, title or client, and start a new document from any of the 28
 * types. Numbers are allocated by the database when a document is created.
 * =====================================================================
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FilePlus2, Files, X } from 'lucide-react';
import { Alert, Badge, Btn, Card, EmptyState, PageHeader, Pagination, SearchInput, SelectInput, SkeletonRows, Tabs, cx, fmtDate } from '../../admin/ui';
import { useAdminSession } from '../../admin/session';
import { CATEGORY_LABEL, type DocumentType, listDocumentTypes } from '../../admin/lib/business';
import { type DocumentRow, listDocuments, markOverdue } from '../../admin/lib/documents';
import { STATUS_META, formatMoney } from '../../documents/model';

const PAGE_SIZE = 25;

export const DocStatusBadge: React.FC<{ status: DocumentRow['status'] }> = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.draft;
  return <Badge tone={m.tone}>{m.label}</Badge>;
};

/** Grouped picker of every active document type the user may create. */
export const NewDocumentDialog: React.FC<{ types: DocumentType[]; onClose: () => void; query?: string }> = ({ types, onClose, query = '' }) => {
  const navigate = useNavigate();
  const session = useAdminSession();
  const usable = types.filter((t) => t.is_active && t.code !== 'receipt' && (session.can.finance || !t.is_financial));
  const groups = (Object.keys(CATEGORY_LABEL) as DocumentType['category'][])
    .map((c) => ({ c, items: usable.filter((t) => t.category === c) }))
    .filter((g) => g.items.length);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="new-doc-title">
      <div className="absolute inset-0 bg-navy-950/50" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-xl bg-white shadow-xl sm:rounded-xl">
        <div className="sticky top-0 flex items-center justify-between border-b border-line bg-white px-5 py-4">
          <h2 id="new-doc-title" className="text-base font-semibold text-navy-900">
            Create a document
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1.5 text-ink-muted hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-6 p-5">
          {groups.map((g) => (
            <div key={g.c}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">{CATEGORY_LABEL[g.c]}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {g.items.map((t) => (
                  <li key={t.code}>
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/documents/new?type=${t.code}${query ? `&${query}` : ''}`)}
                      className="group flex w-full items-start gap-3 rounded-lg border border-line p-3 text-left transition hover:border-brand-600 hover:bg-brand-50/40 focus-visible:outline-2 focus-visible:outline-brand-600"
                    >
                      <span className="mt-0.5 rounded bg-navy-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">{t.prefix}</span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-navy-900 group-hover:text-brand-700">{t.label}</span>
                        {t.description && <span className="mt-0.5 block text-[13px] leading-snug text-ink-subtle">{t.description}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-[13px] text-ink-subtle">
            Receipts are created automatically when a payment is recorded against an invoice. Administrators can add custom document types in Business profile.
          </p>
        </div>
      </div>
    </div>
  );
};

export const AdminDocumentsPage: React.FC = () => {
  const session = useAdminSession();
  const [params, setParams] = useSearchParams();
  const [types, setTypes] = useState<DocumentType[]>([]);
  const [rows, setRows] = useState<DocumentRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [picker, setPicker] = useState(params.get('new') === '1');
  const [search, setSearch] = useState(params.get('q') || '');
  const page = parseInt(params.get('page') || '1', 10) || 1;
  const tab = params.get('tab') || 'all';
  const type = params.get('type') || '';

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  useEffect(() => {
    listDocumentTypes().then(setTypes).catch((e) => setError(e.message));
    if (session.can.finance) markOverdue().catch(() => undefined);
  }, [session.can.finance]);

  useEffect(() => {
    const t = window.setTimeout(() => set('q', search.trim()), 300);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    setRows(null);
    const status = tab === 'all' ? '' : tab;
    listDocuments({ type, status, search: params.get('q') || '', page, pageSize: PAGE_SIZE })
      .then((r) => {
        setRows(r.rows);
        setTotal(r.total);
        setError('');
      })
      .catch((e) => {
        setRows([]);
        setError(e.message);
      });
  }, [type, tab, page, params]);

  const typeMap = useMemo(() => new Map(types.map((t) => [t.code, t])), [types]);
  const typeOptions = [{ value: '', label: 'All document types' }, ...types.map((t) => ({ value: t.code, label: t.label }))];

  return (
    <div>
      <PageHeader
        title="Document centre"
        description="Quotations, invoices, receipts, proposals, agreements, reports and letters — numbered by the server, branded with the KJT letterhead and exported to PDF."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Document centre' }]}
        actions={
          <Btn variant="primary" icon={<FilePlus2 className="h-4 w-4" />} onClick={() => setPicker(true)}>
            New document
          </Btn>
        }
      />
      {picker && <NewDocumentDialog types={types} onClose={() => setPicker(false)} />}
      {error && (
        <Alert className="mb-4" title="Documents could not be loaded">
          {error}
        </Alert>
      )}
      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="min-w-0 lg:flex-1 [&>div]:mb-0 [&>div]:border-0">
            <Tabs
              active={tab}
              onChange={(v) => set('tab', v === 'all' ? '' : v)}
              tabs={[
                { id: 'all', label: 'All' },
                { id: 'drafts', label: 'Drafts & approvals' },
                { id: 'open', label: 'Open / unpaid' },
                { id: 'overdue', label: 'Overdue' },
                { id: 'paid', label: 'Paid' },
                { id: 'cancelled', label: 'Cancelled' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
            <SelectInput label="Document type" value={type} onChange={(e) => set('type', e.target.value)} options={typeOptions} className="sm:w-56" />
            <SearchInput value={search} onChange={setSearch} placeholder="Number, title or client…" className="sm:w-64" />
          </div>
        </div>

        {rows === null ? (
          <SkeletonRows rows={6} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Files className="h-6 w-6" />}
            title={params.get('q') || type || tab !== 'all' ? 'No documents match these filters' : 'No documents yet'}
            action={
              <Btn variant="primary" icon={<FilePlus2 className="h-4 w-4" />} onClick={() => setPicker(true)}>
                Create the first document
              </Btn>
            }
          >
            Start with a quotation or invoice for a client. Each document gets a unique number such as KJT-INV-{new Date().getFullYear()}-0001.
          </EmptyState>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface-muted text-xs uppercase tracking-wider text-ink-subtle">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Number</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Client</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 text-right font-semibold">Total</th>
                    <th className="px-4 py-3 text-right font-semibold">Balance</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((d) => {
                    const t = typeMap.get(d.type_code);
                    return (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <Link to={`/admin/documents/${d.id}`} className="font-mono text-[13px] font-semibold text-brand-700 hover:underline">
                            {d.number}
                          </Link>
                          {d.title && <p className="max-w-[16rem] truncate text-[13px] text-ink-subtle">{d.title}</p>}
                        </td>
                        <td className="px-4 py-3 text-ink-muted">{t?.label || d.type_code}</td>
                        <td className="px-4 py-3">{d.client_snapshot?.name || d.client?.name || <span className="text-ink-subtle">—</span>}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{fmtDate(d.issue_date)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{t?.is_financial ? formatMoney(Number(d.total), d.currency) : '—'}</td>
                        <td className={cx('whitespace-nowrap px-4 py-3 text-right tabular-nums', Number(d.balance) > 0 && 'font-semibold text-navy-900')}>
                          {t?.accepts_payments ? formatMoney(Number(d.balance), d.currency) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <DocStatusBadge status={d.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {/* Mobile cards */}
            <ul className="divide-y divide-line md:hidden">
              {rows.map((d) => {
                const t = typeMap.get(d.type_code);
                return (
                  <li key={d.id}>
                    <Link to={`/admin/documents/${d.id}`} className="block px-4 py-3 hover:bg-slate-50">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-semibold text-brand-700">{d.number}</span>
                        <DocStatusBadge status={d.status} />
                      </div>
                      <p className="mt-1 text-sm font-medium text-navy-900">{d.client_snapshot?.name || d.title || t?.label}</p>
                      <div className="mt-1 flex items-center justify-between text-[13px] text-ink-subtle">
                        <span>
                          {t?.label} · {fmtDate(d.issue_date)}
                        </span>
                        {t?.is_financial && <span className="tabular-nums text-ink">{formatMoney(Number(d.total), d.currency)}</span>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={(p) => set('page', String(p))} />
          </>
        )}
      </Card>
    </div>
  );
};

export default AdminDocumentsPage;
