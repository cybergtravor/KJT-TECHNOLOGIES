/**
 * =====================================================================
 * ADMIN — DOCUMENT EDITOR (Document Centre)
 * =====================================================================
 * Create and manage one document:
 *   - client (pick or create inline), client project, dates, template;
 *   - financial types: line items, discount, tax (only when enabled in
 *     Business profile) with live totals; other types: sections;
 *   - live PDF preview of the REAL file that will be downloaded;
 *   - workflow: draft → (pending approval → approved) → issued → sent →
 *     viewed → partially paid / paid / overdue → archived, or cancelled;
 *   - payments with automatic numbered receipts, secure share links,
 *     email delivery and a full history.
 * The database enforces numbering, totals, locking and every status rule
 * (supabase/migration_business_v1.sql). The UI only offers valid actions.
 * =====================================================================
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Ban,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileOutput,
  Link2,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Trash2,
  Undo2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { Alert, Badge, Btn, Card, Field, IconBtn, PageHeader, SelectInput, Spinner, Toggle, cx, fmtDate, inputClass, timeAgo } from '../../admin/ui';
import { useConfirm, useToast, useUnsavedChanges } from '../../admin/ui/feedback';
import { useAdminSession } from '../../admin/session';
import { ClientFormDialog } from '../../admin/components/ClientForm';
import {
  type BusinessProfile,
  type Client,
  type DocumentType,
  type Engagement,
  getBusinessProfile,
  listClients,
  listDocumentTypes,
  listEngagements,
} from '../../admin/lib/business';
import {
  type DocumentEvent,
  type DocumentInput,
  type DocumentRow,
  type Payment,
  type Share,
  createDocument,
  createShare,
  deleteDraft,
  emailDocument,
  getDocument,
  listDocumentEvents,
  listPayments,
  listShares,
  recordPayment,
  revokeShare,
  setDocumentStatus,
  toRenderable,
  updateDocument,
  updateInternalNotes,
  voidPayment,
} from '../../admin/lib/documents';
import {
  EDITABLE_STATUSES,
  PAYMENT_METHODS,
  STATUS_META,
  TEMPLATE_OPTIONS,
  type LineItem,
  type RenderableDocument,
  computeTotals,
  formatMoney,
  paymentMethodLabel,
} from '../../documents/model';
import { DocStatusBadge } from './AdminDocumentsPage';

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const plusDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

const blankItem = (): LineItem => ({ description: '', details: '', quantity: 1, unit: '', unit_price: 0 });

function emptyInput(t: DocumentType, bp: BusinessProfile): DocumentInput {
  const issue = today();
  return {
    title: '',
    template: (t.default_template as DocumentInput['template']) || 'modern',
    client_id: null,
    engagement_id: null,
    related_document_id: null,
    issue_date: issue,
    due_date: ['invoice', 'tax_invoice', 'debit_note'].includes(t.code) ? plusDays(issue, 14) : null,
    valid_until: ['quotation', 'proforma_invoice'].includes(t.code) ? plusDays(issue, 30) : null,
    currency: bp.currency || 'UGX',
    items: t.is_financial ? [blankItem()] : [],
    sections: (t.default_sections || []).map((s) => ({ ...s })),
    discount_type: 'none',
    discount_value: 0,
    tax_enabled: t.code === 'tax_invoice' && bp.tax_enabled,
    tax_label: bp.tax_label,
    tax_rate: bp.tax_enabled ? Number(bp.tax_rate || 0) : 0,
    introduction: '',
    notes: t.is_financial ? bp.default_notes || '' : '',
    terms: t.default_terms || (t.is_financial && t.code !== 'receipt' ? bp.default_payment_terms || '' : ''),
    internal_notes: '',
    signatory_name: '',
    signatory_title: '',
  };
}

function rowToInput(d: DocumentRow): DocumentInput {
  return {
    title: d.title || '',
    template: d.template,
    client_id: d.client_id,
    engagement_id: d.engagement_id,
    related_document_id: d.related_document_id,
    issue_date: d.issue_date,
    due_date: d.due_date,
    valid_until: d.valid_until,
    currency: d.currency,
    items: (d.items || []).map((i) => ({ ...i, details: i.details || '', unit: i.unit || '' })),
    sections: d.sections || [],
    discount_type: d.discount_type,
    discount_value: Number(d.discount_value),
    tax_enabled: d.tax_enabled,
    tax_label: d.tax_label,
    tax_rate: Number(d.tax_rate),
    introduction: d.introduction || '',
    notes: d.notes || '',
    terms: d.terms || '',
    internal_notes: d.internal_notes || '',
    signatory_name: d.signatory_name || '',
    signatory_title: d.signatory_title || '',
  };
}

/** Lazy-loads the PDF engine only when it is needed. */
const loadPdf = () => import('../../documents/pdf/DocumentPdf');

// ---------------------------------------------------------------------
// Small dialogs
// ---------------------------------------------------------------------
const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }> = ({ title, onClose, children, footer }) => {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-navy-950/50" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-xl bg-white shadow-xl sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold text-navy-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1.5 text-ink-muted hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
};

const PaymentDialog: React.FC<{ doc: DocumentRow; onClose: () => void; onDone: (receipt: string | null) => void }> = ({ doc, onClose, onDone }) => {
  const [amount, setAmount] = useState(String(Number(doc.balance)));
  const [paidOn, setPaidOn] = useState(today());
  const [method, setMethod] = useState('bank_transfer');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [receipt, setReceipt] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const value = parseFloat(amount);
  const submit = async () => {
    setError('');
    if (!Number.isFinite(value) || value <= 0) return setError('Enter the amount received.');
    if (value > Number(doc.balance)) return setError(`The amount is more than the balance of ${formatMoney(Number(doc.balance), doc.currency)}.`);
    setBusy(true);
    try {
      const r = await recordPayment({ documentId: doc.id, amount: value, paidOn, method, reference, notes, issueReceipt: receipt });
      onDone(r.receipt_number);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal
      title={`Record payment — ${doc.number}`}
      onClose={onClose}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" loading={busy} onClick={submit} icon={<Wallet className="h-4 w-4" />}>
            Record payment
          </Btn>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}
      <p className="text-sm text-ink-muted">
        Outstanding balance: <strong className="text-navy-900">{formatMoney(Number(doc.balance), doc.currency)}</strong>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`Amount (${doc.currency})`} htmlFor="pay-amount" required>
          <input id="pay-amount" type="number" min="0" step="0.01" inputMode="decimal" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Date received" htmlFor="pay-date" required>
          <input id="pay-date" type="date" max={today()} className={inputClass} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        </Field>
        <Field label="Method" htmlFor="pay-method" required>
          <SelectInput id="pay-method" value={method} onChange={(e) => setMethod(e.target.value)} options={PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))} />
        </Field>
        <Field label="Reference" htmlFor="pay-ref" optional help="Transaction ID, cheque number…">
          <input id="pay-ref" className={inputClass} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="pay-notes" optional>
        <textarea id="pay-notes" rows={2} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <Toggle checked={receipt} onChange={setReceipt} label="Issue a numbered receipt" description="Creates a KJT-RCT receipt linked to this invoice." />
    </Modal>
  );
};

const ShareDialog: React.FC<{ doc: DocumentRow; mode: 'link' | 'email'; onClose: () => void; onDone: () => void }> = ({ doc, mode, onClose, onDone }) => {
  const toast = useToast();
  const [days, setDays] = useState('14');
  const [to, setTo] = useState(doc.client_snapshot?.email || '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  const run = async () => {
    setError('');
    setBusy(true);
    try {
      if (mode === 'link') {
        const r = await createShare(doc.id, parseInt(days, 10));
        setUrl(r.url);
        onDone();
      } else {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to.trim())) throw new Error('Enter a valid email address.');
        await emailDocument(doc.id, to.trim(), message, parseInt(days, 10));
        toast.success('Email sent', `A secure link to ${doc.number} was sent to ${to.trim()}.`);
        onDone();
        onClose();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={mode === 'link' ? 'Create a secure share link' : 'Email this document'}
      onClose={onClose}
      footer={
        url ? (
          <Btn variant="primary" onClick={onClose}>
            Done
          </Btn>
        ) : (
          <>
            <Btn onClick={onClose}>Cancel</Btn>
            <Btn variant="primary" loading={busy} onClick={run} icon={mode === 'link' ? <Link2 className="h-4 w-4" /> : <Send className="h-4 w-4" />}>
              {mode === 'link' ? 'Create link' : 'Send email'}
            </Btn>
          </>
        )
      }
    >
      {error && <Alert>{error}</Alert>}
      {url ? (
        <>
          <Alert tone="green" title="Link created">
            Copy it now. For security only a fingerprint of the link is stored, so it cannot be shown again. You can revoke it at any time.
          </Alert>
          <div className="flex gap-2">
            <input readOnly value={url} className={cx(inputClass, 'font-mono text-xs')} aria-label="Share link" onFocus={(e) => e.target.select()} />
            <Btn
              icon={<Copy className="h-4 w-4" />}
              onClick={() => navigator.clipboard.writeText(url).then(() => toast.success('Link copied'), () => toast.error('Copy failed', 'Select the link and copy it manually.'))}
            >
              Copy
            </Btn>
          </div>
        </>
      ) : (
        <>
          {mode === 'email' && (
            <>
              <Field label="Send to" htmlFor="share-to" required>
                <input id="share-to" type="email" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />
              </Field>
              <Field label="Message" htmlFor="share-msg" optional help="Added above the link in the email.">
                <textarea id="share-msg" rows={3} className={inputClass} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} />
              </Field>
            </>
          )}
          <Field label="Link expires after" htmlFor="share-days">
            <SelectInput
              id="share-days"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              options={[
                { value: '3', label: '3 days' },
                { value: '7', label: '7 days' },
                { value: '14', label: '14 days' },
                { value: '30', label: '30 days' },
                { value: '90', label: '90 days' },
              ]}
            />
          </Field>
          <p className="text-[13px] text-ink-subtle">
            The client can view and download the PDF without signing in. The link contains a random 256-bit key and stops working when it expires or is revoked.
          </p>
        </>
      )}
    </Modal>
  );
};

// ---------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------
export const AdminDocumentEditorPage: React.FC = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const session = useAdminSession();

  const [types, setTypes] = useState<DocumentType[]>([]);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [row, setRow] = useState<DocumentRow | null>(null);
  const [typeCode, setTypeCode] = useState(params.get('type') || '');
  const [form, setForm] = useState<DocumentInput | null>(null);
  const [saved, setSaved] = useState<string>('');
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState<string>('');
  const [clientDialog, setClientDialog] = useState(false);
  const [payDialog, setPayDialog] = useState(false);
  const [shareDialog, setShareDialog] = useState<'link' | 'email' | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [shares, setShares] = useState<Share[]>([]);
  const [events, setEvents] = useState<DocumentEvent[]>([]);
  const [internal, setInternal] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const previewSeq = useRef(0);

  const type = types.find((t) => t.code === typeCode);
  const editable = !row || EDITABLE_STATUSES.includes(row.status);
  const canWrite = type ? session.can.finance || (session.can.projects && !type.is_financial) : false;
  const canEdit = editable && canWrite;
  const dirty = form !== null && JSON.stringify(form) !== saved;
  useUnsavedChanges(dirty && editable, 'document');

  // ---- initial load ---------------------------------------------------
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [t, bp, cl] = await Promise.all([listDocumentTypes(), getBusinessProfile(), listClients()]);
        if (!alive) return;
        setTypes(t);
        setProfile(bp);
        setClients(cl);
        if (id) {
          const d = await getDocument(id);
          if (!alive) return;
          setRow(d);
          setTypeCode(d.type_code);
          const f = rowToInput(d);
          setForm(f);
          setSaved(JSON.stringify(f));
          setInternal(d.internal_notes || '');
        } else {
          const code = params.get('type') || '';
          const tt = t.find((x) => x.code === code);
          if (!tt) {
            // No (or unknown) ?type=: open the type picker in the Document centre instead of a dead end.
            navigate('/admin/documents?new=1', { replace: true });
            return;
          }
          let f = emptyInput(tt, bp);
          const from = params.get('from');
          if (from) {
            // Duplicate or convert (e.g. quotation → invoice): copy content, link the source.
            const src = await getDocument(from);
            const srcInput = rowToInput(src);
            f = {
              ...f,
              ...srcInput,
              title: srcInput.title,
              issue_date: f.issue_date,
              due_date: f.due_date,
              valid_until: f.valid_until,
              related_document_id: src.type_code === tt.code ? null : src.id,
              items: tt.is_financial ? srcInput.items : [],
              sections: tt.is_financial ? [] : srcInput.sections.length ? srcInput.sections : f.sections,
              tax_enabled: srcInput.tax_enabled && bp.tax_enabled,
            };
          }
          if (params.get('client')) f.client_id = params.get('client');
          if (params.get('engagement')) f.engagement_id = params.get('engagement');
          setForm(f);
          setSaved(JSON.stringify(f));
        }
      } catch (e) {
        if (alive) setLoadError((e as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Client projects for the selected client.
  useEffect(() => {
    if (!form?.client_id) {
      setEngagements([]);
      return;
    }
    listEngagements({ clientId: form.client_id }).then(setEngagements).catch(() => setEngagements([]));
  }, [form?.client_id]);

  const refreshSide = useCallback(async (docId: string) => {
    const [p, s, e] = await Promise.all([
      listPayments({ documentId: docId, includeVoided: true }).catch(() => [] as Payment[]),
      listShares(docId).catch(() => [] as Share[]),
      listDocumentEvents(docId).catch(() => [] as DocumentEvent[]),
    ]);
    setPayments(p);
    setShares(s);
    setEvents(e);
  }, []);

  useEffect(() => {
    if (row?.id) refreshSide(row.id);
  }, [row?.id, refreshSide]);

  const set = <K extends keyof DocumentInput>(k: K, v: DocumentInput[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  // ---- live totals & renderable --------------------------------------
  const totals = useMemo(() => {
    if (!form || !type) return null;
    return computeTotals({ ...form, amount_paid: Number(row?.amount_paid || 0), accepts_payments: type.accepts_payments, is_financial: type.is_financial });
  }, [form, type, row?.amount_paid]);

  const renderable: RenderableDocument | null = useMemo(() => {
    if (!form || !type || !totals) return null;
    const client = clients.find((c) => c.id === form.client_id);
    const liveClient = client
      ? Object.fromEntries(
          Object.entries({
            name: client.name,
            contact_person: client.contact_person,
            email: client.email,
            phone: client.phone,
            address: client.address,
            city: client.city,
            country: client.country,
            tax_number: client.tax_number,
            reference: client.reference,
          }).filter(([, v]) => v)
        )
      : {};
    const base = row ? toRenderable(row, type) : null;
    return {
      ...(base || ({} as RenderableDocument)),
      number: row?.number || `${profile?.number_prefix || 'KJT'}-${type.prefix}-…`,
      status: row?.status || 'draft',
      type_code: type.code,
      type_label: type.label,
      is_financial: type.is_financial,
      accepts_payments: type.accepts_payments,
      client: editable ? (liveClient as RenderableDocument['client']) : row?.client_snapshot || {},
      ...form,
      title: form.title,
      ...totals,
      amount_paid: Number(row?.amount_paid || 0),
      meta: row?.meta || {},
    } as RenderableDocument;
  }, [form, type, totals, row, clients, editable, profile]);

  // ---- PDF preview (debounced) ---------------------------------------
  useEffect(() => {
    if (!renderable || !profile) return;
    const seq = ++previewSeq.current;
    const t = window.setTimeout(async () => {
      setPreviewBusy(true);
      try {
        const { renderDocumentPdf } = await loadPdf();
        const blob = await renderDocumentPdf(renderable, profile);
        if (seq !== previewSeq.current) return;
        setPreviewUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
        setPreviewError('');
      } catch (e) {
        if (seq === previewSeq.current) setPreviewError((e as Error).message || 'Preview failed.');
      } finally {
        if (seq === previewSeq.current) setPreviewBusy(false);
      }
    }, 900);
    return () => window.clearTimeout(t);
  }, [renderable, profile]);
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  // ---- actions --------------------------------------------------------
  const validate = (): string => {
    if (!form || !type) return 'Not ready.';
    if (type.is_financial && type.code !== 'statement') {
      const lines = form.items.filter((i) => i.description.trim());
      if (lines.length === 0) return 'Add at least one line item with a description.';
      if (form.items.some((i) => i.description.trim() && (Number(i.quantity) < 0 || Number(i.unit_price) < 0))) return 'Quantities and prices cannot be negative.';
    }
    if (form.due_date && form.due_date < form.issue_date) return 'The due date is before the issue date.';
    if (form.valid_until && form.valid_until < form.issue_date) return 'The “valid until” date is before the issue date.';
    return '';
  };

  const save = async (): Promise<DocumentRow | null> => {
    if (!form || !type) return null;
    const problem = validate();
    setSaveError(problem);
    if (problem) return null;
    setBusy('save');
    try {
      const d = row ? await updateDocument(row.id, form) : await createDocument(type.code, form);
      const f = rowToInput(d);
      setRow(d);
      setForm(f);
      setSaved(JSON.stringify(f));
      toast.success(row ? 'Saved' : `${type.label} ${d.number} created`);
      if (!row) navigate(`/admin/documents/${d.id}`, { replace: true });
      return d;
    } catch (e) {
      setSaveError((e as Error).message);
      return null;
    } finally {
      setBusy('');
    }
  };

  const transition = async (status: DocumentRow['status'], opts: { confirmTitle?: string; message?: string; reason?: string } = {}) => {
    if (!row) return;
    if (opts.confirmTitle && !(await confirm({ title: opts.confirmTitle, message: opts.message, confirmLabel: 'Continue', tone: status === 'cancelled' ? 'danger' : 'primary' }))) return;
    let current = row;
    if (dirty && editable) {
      const s = await save();
      if (!s) return;
      current = s;
    }
    setBusy(status);
    try {
      const d = await setDocumentStatus(current.id, status, opts.reason);
      setRow(d);
      const f = rowToInput(d);
      setForm(f);
      setSaved(JSON.stringify(f));
      toast.success(`${type?.label} ${STATUS_META[status].label.toLowerCase()}`);
      refreshSide(d.id);
    } catch (e) {
      toast.error('Status not changed', (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const cancelDoc = async () => {
    const reason = window.prompt('Reason for cancelling this document (required):', '');
    if (reason === null) return;
    if (!reason.trim()) return toast.error('Not cancelled', 'A reason is required.');
    await transition('cancelled', { reason: reason.trim() });
  };

  const download = async (mode: 'download' | 'print') => {
    if (!renderable || !profile) return;
    if (dirty && editable) {
      toast.info('Save first', 'Save your changes so the PDF matches the stored document.');
      return;
    }
    setBusy(mode);
    try {
      const { renderDocumentPdf, pdfFileName } = await loadPdf();
      const blob = await renderDocumentPdf(renderable, profile);
      const url = URL.createObjectURL(blob);
      if (mode === 'download') {
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfFileName(renderable);
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.success('PDF downloaded', `${pdfFileName(renderable)} (${Math.round(blob.size / 1024)} KB)`);
      } else {
        const w = window.open(url, '_blank', 'noopener');
        if (!w) toast.error('Pop-up blocked', 'Allow pop-ups for this site, or use Download PDF and print the file.');
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      toast.error('PDF not generated', (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const removeDraft = async () => {
    if (!row) return;
    if (!(await confirm({ title: `Delete draft ${row.number}?`, message: 'The draft is deleted permanently. Its number will not be reused.', confirmLabel: 'Delete draft', tone: 'danger' }))) return;
    try {
      await deleteDraft(row.id);
      setSaved(JSON.stringify(form));
      toast.success('Draft deleted');
      navigate('/admin/documents');
    } catch (e) {
      toast.error('Not deleted', (e as Error).message);
    }
  };

  // ---- render ---------------------------------------------------------
  if (loadError) {
    return (
      <div className="max-w-xl">
        <Alert title="This document could not be opened">{loadError}</Alert>
        <Btn className="mt-4" to="/admin/documents">
          Back to the Document centre
        </Btn>
      </div>
    );
  }
  if (!form || !type || !profile || !totals) return <Spinner label="Loading document…" />;

  const status = row?.status || 'draft';
  const cur = form.currency;
  const payable = type.accepts_payments && ['issued', 'sent', 'viewed', 'partially_paid', 'overdue'].includes(status) && Number(row?.balance || 0) > 0;
  const shareable = row && ['issued', 'sent', 'viewed', 'partially_paid', 'paid', 'overdue'].includes(status);
  const convertible = row && ['quotation', 'proforma_invoice'].includes(type.code) && !['draft', 'pending_approval', 'cancelled'].includes(status) && session.can.finance;
  const linkedSource = row?.related_document_id;

  const actionBtns = (
    <>
      {editable && canWrite && (
        <Btn variant="primary" loading={busy === 'save'} disabled={!dirty && !!row} onClick={save}>
          {row ? (dirty ? 'Save changes' : 'Saved') : 'Save draft'}
        </Btn>
      )}
      {row && status === 'draft' && canWrite && !session.can.manager && (
        <Btn loading={busy === 'pending_approval'} onClick={() => transition('pending_approval')} icon={<Send className="h-4 w-4" />}>
          Submit for approval
        </Btn>
      )}
      {row && ['draft', 'pending_approval'].includes(status) && session.can.manager && (
        <Btn loading={busy === 'approved'} onClick={() => transition('approved')} icon={<CheckCircle2 className="h-4 w-4" />}>
          Approve
        </Btn>
      )}
      {row && ['draft', 'approved'].includes(status) && canWrite && (
        <Btn
          variant="primary"
          loading={busy === 'issued'}
          onClick={() =>
            transition('issued', {
              confirmTitle: `Issue ${row.number}?`,
              message: 'Issuing makes the document final: its content, client details and amounts are locked. To change it later you will need to cancel it or issue a credit note.',
            })
          }
          icon={<FileOutput className="h-4 w-4" />}
        >
          Issue
        </Btn>
      )}
      {row && ['pending_approval', 'approved'].includes(status) && canWrite && (
        <Btn variant="ghost" loading={busy === 'draft'} onClick={() => transition('draft')} icon={<Undo2 className="h-4 w-4" />}>
          Back to draft
        </Btn>
      )}
    </>
  );

  return (
    <div>
      <PageHeader
        title={row ? `${type.label} ${row.number}` : `New ${type.label.toLowerCase()}`}
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Document centre', to: '/admin/documents' }, { label: row?.number || 'New' }]}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <DocStatusBadge status={status} />
            {row?.issued_at && <span>Issued {fmtDate(row.issued_at)}</span>}
            {row?.first_viewed_at && <span>· Viewed by client {timeAgo(row.first_viewed_at)}</span>}
            {!row && <span>A number such as {profile.number_prefix}-{type.prefix}-{profile.include_year ? `${new Date().getFullYear()}-` : ''}0001 is assigned when you save.</span>}
          </span>
        }
        actions={actionBtns}
      />

      {!canWrite && (
        <Alert tone="amber" className="mb-4">
          Your role ({session.role.replace('_', ' ')}) can view this document but not change it.
        </Alert>
      )}
      {!editable && status !== 'cancelled' && (
        <Alert tone="blue" className="mb-4" title="This document is locked">
          It has been {STATUS_META[status].label.toLowerCase()}. Content and amounts can no longer be changed. Use “Duplicate” to start a new version, or issue a credit note.
        </Alert>
      )}
      {status === 'cancelled' && (
        <Alert tone="amber" className="mb-4" title="Cancelled">
          {row?.cancel_reason || 'This document was cancelled.'}
        </Alert>
      )}
      {saveError && (
        <Alert className="mb-4" title="Not saved">
          {saveError}
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        {/* ------------------------------ FORM ------------------------------ */}
        <div className="min-w-0 space-y-6">
          <fieldset disabled={!editable || !canWrite} className="min-w-0 space-y-6">
            <Card title="Details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={type.code === 'purchase_order' ? 'Supplier' : 'Client'} htmlFor="doc-client" className="sm:col-span-2" required={type.is_financial && type.code !== 'purchase_order'}>
                  <div className="flex gap-2">
                    <SelectInput
                      id="doc-client"
                      value={form.client_id || ''}
                      onChange={(e) => {
                        set('client_id', e.target.value || null);
                        set('engagement_id', null);
                      }}
                      options={[{ value: '', label: '— Choose a client —' }, ...clients.map((c) => ({ value: c.id, label: `${c.name}${c.email ? ` · ${c.email}` : ''}` }))]}
                    />
                    <Btn icon={<UserPlus className="h-4 w-4" />} onClick={() => setClientDialog(true)} className="flex-shrink-0">
                      <span className="hidden sm:inline">New client</span>
                    </Btn>
                  </div>
                </Field>
                {form.client_id && (
                  <Field label="Client project" htmlFor="doc-eng" optional className="sm:col-span-2">
                    <SelectInput
                      id="doc-eng"
                      value={form.engagement_id || ''}
                      onChange={(e) => set('engagement_id', e.target.value || null)}
                      options={[{ value: '', label: engagements.length ? '— Not linked to a project —' : 'No projects for this client yet' }, ...engagements.map((g) => ({ value: g.id, label: `${g.reference} · ${g.title}` }))]}
                    />
                  </Field>
                )}
                <Field label="Title / subject" htmlFor="doc-title" optional className="sm:col-span-2">
                  <input id="doc-title" className={inputClass} value={form.title || ''} maxLength={250} onChange={(e) => set('title', e.target.value)} placeholder={`e.g. ${type.is_financial ? 'Website development — phase 1' : 'Network upgrade proposal'}`} />
                </Field>
                <Field label="Date" htmlFor="doc-date" required>
                  <input id="doc-date" type="date" className={inputClass} value={form.issue_date} onChange={(e) => set('issue_date', e.target.value)} />
                </Field>
                {['invoice', 'tax_invoice', 'debit_note'].includes(type.code) && (
                  <Field label="Due date" htmlFor="doc-due">
                    <input id="doc-due" type="date" min={form.issue_date} className={inputClass} value={form.due_date || ''} onChange={(e) => set('due_date', e.target.value || null)} />
                  </Field>
                )}
                {['quotation', 'proforma_invoice'].includes(type.code) && (
                  <Field label="Valid until" htmlFor="doc-valid">
                    <input id="doc-valid" type="date" min={form.issue_date} className={inputClass} value={form.valid_until || ''} onChange={(e) => set('valid_until', e.target.value || null)} />
                  </Field>
                )}
                {type.is_financial && (
                  <Field label="Currency" htmlFor="doc-cur">
                    <SelectInput
                      id="doc-cur"
                      value={form.currency}
                      onChange={(e) => set('currency', e.target.value)}
                      options={['UGX', 'USD', 'KES', 'TZS', 'RWF', 'EUR', 'GBP'].map((c) => ({ value: c, label: c }))}
                    />
                  </Field>
                )}
                <Field label="Template" htmlFor="doc-template" help={TEMPLATE_OPTIONS.find((t) => t.value === form.template)?.description}>
                  <SelectInput id="doc-template" value={form.template} onChange={(e) => set('template', e.target.value as DocumentInput['template'])} options={TEMPLATE_OPTIONS.map((t) => ({ value: t.value, label: t.label }))} />
                </Field>
              </div>
            </Card>

            <Card title="Introduction" description="Optional opening paragraph shown under the client details.">
              <textarea aria-label="Introduction" rows={3} className={inputClass} value={form.introduction || ''} onChange={(e) => set('introduction', e.target.value)} />
            </Card>

            {type.is_financial && (
              <Card title="Line items" description="Amounts are recalculated by the server when you save.">
                <div className="space-y-3">
                  {form.items.map((it, i) => {
                    const line = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0);
                    const upd = (patch: Partial<LineItem>) => set('items', form.items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                    return (
                      <div key={i} className="rounded-lg border border-line p-3">
                        <div className="flex items-start gap-2">
                          <span className="mt-2 w-5 text-xs font-semibold text-ink-subtle">{i + 1}</span>
                          {/* Description and details use the full width; numbers sit on one row below. */}
                          <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-[5.5rem_6rem_minmax(0,1fr)_auto]">
                            <input aria-label={`Line ${i + 1} description`} className={cx(inputClass, 'col-span-full')} placeholder="Description" value={it.description} maxLength={500} onChange={(e) => upd({ description: e.target.value })} />
                            <input aria-label={`Line ${i + 1} details`} className={cx(inputClass, 'col-span-full')} placeholder="Details (optional)" value={it.details || ''} maxLength={2000} onChange={(e) => upd({ details: e.target.value })} />
                            <input aria-label={`Line ${i + 1} quantity`} type="number" min="0" step="any" inputMode="decimal" className={inputClass} placeholder="Qty" value={it.quantity} onChange={(e) => upd({ quantity: e.target.value === '' ? 0 : Number(e.target.value) })} />
                            <input aria-label={`Line ${i + 1} unit`} className={inputClass} placeholder="Unit" value={it.unit || ''} maxLength={20} onChange={(e) => upd({ unit: e.target.value })} />
                            <input aria-label={`Line ${i + 1} unit price`} type="number" min="0" step="any" inputMode="decimal" className={cx(inputClass, 'col-span-2 sm:col-span-1')} placeholder="Unit price" value={it.unit_price} onChange={(e) => upd({ unit_price: e.target.value === '' ? 0 : Number(e.target.value) })} />
                            <p className="col-span-2 flex items-center justify-end text-sm font-semibold tabular-nums text-navy-900 sm:col-span-1 sm:min-w-[8rem]">{formatMoney(line, cur)}</p>
                          </div>
                          {canEdit && <div className="flex flex-col">
                            <IconBtn label="Move up" disabled={i === 0} onClick={() => set('items', form.items.map((x, j) => (j === i - 1 ? form.items[i] : j === i ? form.items[i - 1] : x)))}>
                              <ArrowUp className="h-4 w-4" />
                            </IconBtn>
                            <IconBtn label="Move down" disabled={i === form.items.length - 1} onClick={() => set('items', form.items.map((x, j) => (j === i + 1 ? form.items[i] : j === i ? form.items[i + 1] : x)))}>
                              <ArrowDown className="h-4 w-4" />
                            </IconBtn>
                            <IconBtn label={`Remove line ${i + 1}`} onClick={() => set('items', form.items.filter((_, j) => j !== i))} className="hover:text-red-600">
                              <Trash2 className="h-4 w-4" />
                            </IconBtn>
                          </div>}
                        </div>
                      </div>
                    );
                  })}
                  {canEdit && (
                    <Btn icon={<Plus className="h-4 w-4" />} onClick={() => set('items', [...form.items, blankItem()])} disabled={form.items.length >= 200}>
                      Add line
                    </Btn>
                  )}
                </div>

                <div className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-2">
                  <Field label="Discount" htmlFor="doc-disc-type">
                    <div className="flex gap-2">
                      <SelectInput
                        id="doc-disc-type"
                        value={form.discount_type}
                        onChange={(e) => set('discount_type', e.target.value as DocumentInput['discount_type'])}
                        options={[
                          { value: 'none', label: 'No discount' },
                          { value: 'percent', label: 'Percentage' },
                          { value: 'amount', label: `Amount (${cur})` },
                        ]}
                      />
                      {form.discount_type !== 'none' && (
                        <input aria-label="Discount value" type="number" min="0" step="any" max={form.discount_type === 'percent' ? 100 : undefined} className={cx(inputClass, 'w-32')} value={form.discount_value} onChange={(e) => set('discount_value', Number(e.target.value) || 0)} />
                      )}
                    </div>
                  </Field>
                  <div>
                    {profile.tax_enabled ? (
                      <div className="space-y-2">
                        <Toggle checked={form.tax_enabled} onChange={(v) => set('tax_enabled', v)} label={`Apply ${profile.tax_label || 'tax'}`} description={`Rate from Business profile: ${profile.tax_rate ?? 0}%`} />
                        {form.tax_enabled && (
                          <input aria-label="Tax rate (%)" type="number" min="0" max="100" step="0.01" className={cx(inputClass, 'w-32')} value={form.tax_rate} onChange={(e) => set('tax_rate', Number(e.target.value) || 0)} />
                        )}
                      </div>
                    ) : (
                      <p className="text-[13px] text-ink-subtle">
                        Tax is off. Once KJT is registered for tax,{' '}
                        {session.can.manager ? <Link to="/admin/business" className="text-brand-700 underline">switch it on in Business profile</Link> : 'an administrator can switch it on in Business profile'}.
                      </p>
                    )}
                  </div>
                </div>
                <dl className="mt-5 space-y-1.5 rounded-lg bg-surface-muted p-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-ink-muted">Subtotal</dt>
                    <dd className="tabular-nums">{formatMoney(totals.subtotal, cur)}</dd>
                  </div>
                  {totals.discount_total > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-ink-muted">Discount</dt>
                      <dd className="tabular-nums">− {formatMoney(totals.discount_total, cur)}</dd>
                    </div>
                  )}
                  {form.tax_enabled && (
                    <div className="flex justify-between">
                      <dt className="text-ink-muted">
                        {form.tax_label || 'Tax'} ({form.tax_rate}%)
                      </dt>
                      <dd className="tabular-nums">{formatMoney(totals.tax_total, cur)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-navy-900">
                    <dt>Total</dt>
                    <dd className="tabular-nums">{formatMoney(totals.total, cur)}</dd>
                  </div>
                  {type.accepts_payments && row && Number(row.amount_paid) > 0 && (
                    <>
                      <div className="flex justify-between">
                        <dt className="text-ink-muted">Paid</dt>
                        <dd className="tabular-nums">{formatMoney(Number(row.amount_paid), cur)}</dd>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <dt>Balance</dt>
                        <dd className="tabular-nums">{formatMoney(Number(row.balance), cur)}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </Card>
            )}

            {!type.is_financial && (
              <Card title="Content" description="Sections appear in order. Separate paragraphs with a blank line; start lines with “- ” for bullet points.">
                <div className="space-y-4">
                  {form.sections.map((sec, i) => (
                    <div key={i} className="rounded-lg border border-line p-3">
                      <div className="flex gap-2">
                        <input aria-label={`Section ${i + 1} heading`} className={cx(inputClass, 'font-semibold')} placeholder="Section heading (optional)" value={sec.heading} onChange={(e) => set('sections', form.sections.map((x, j) => (j === i ? { ...x, heading: e.target.value } : x)))} />
{canEdit && (<>
                        <IconBtn label="Move up" disabled={i === 0} onClick={() => set('sections', form.sections.map((x, j) => (j === i - 1 ? form.sections[i] : j === i ? form.sections[i - 1] : x)))}>
                          <ArrowUp className="h-4 w-4" />
                        </IconBtn>
                        <IconBtn label={`Remove section ${i + 1}`} onClick={() => set('sections', form.sections.filter((_, j) => j !== i))} className="hover:text-red-600">
                          <Trash2 className="h-4 w-4" />
                        </IconBtn>
                        </>)}
                      </div>
                      <textarea aria-label={`Section ${i + 1} content`} rows={5} className={cx(inputClass, 'mt-2')} value={sec.content} onChange={(e) => set('sections', form.sections.map((x, j) => (j === i ? { ...x, content: e.target.value } : x)))} />
                    </div>
                  ))}
                  {canEdit && (
                    <Btn icon={<Plus className="h-4 w-4" />} onClick={() => set('sections', [...form.sections, { heading: '', content: '' }])}>
                      Add section
                    </Btn>
                  )}
                </div>
              </Card>
            )}

            <Card title="Notes, terms and signature">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Notes for the client" htmlFor="doc-notes" optional className="sm:col-span-2">
                  <textarea id="doc-notes" rows={3} className={inputClass} value={form.notes || ''} onChange={(e) => set('notes', e.target.value)} />
                </Field>
                <Field label="Terms and conditions" htmlFor="doc-terms" optional className="sm:col-span-2">
                  <textarea id="doc-terms" rows={4} className={inputClass} value={form.terms || ''} onChange={(e) => set('terms', e.target.value)} />
                </Field>
                <Field label="Signatory name" htmlFor="doc-sig" optional help={profile.signatory_name ? `Default: ${profile.signatory_name}` : undefined}>
                  <input id="doc-sig" className={inputClass} value={form.signatory_name || ''} onChange={(e) => set('signatory_name', e.target.value)} />
                </Field>
                <Field label="Signatory title" htmlFor="doc-sig-title" optional help={profile.signatory_title ? `Default: ${profile.signatory_title}` : undefined}>
                  <input id="doc-sig-title" className={inputClass} value={form.signatory_title || ''} onChange={(e) => set('signatory_title', e.target.value)} />
                </Field>
              </div>
            </Card>
          </fieldset>

          <Card title="Internal notes" description="Visible to your team only. Never shown to the client or printed.">
            <textarea aria-label="Internal notes" rows={3} className={inputClass} value={editable ? form.internal_notes || '' : internal} disabled={!canWrite} onChange={(e) => (editable ? set('internal_notes', e.target.value) : setInternal(e.target.value))} />
            {!editable && canWrite && internal !== (row?.internal_notes || '') && (
              <Btn
                className="mt-2"
                size="sm"
                onClick={() =>
                  updateInternalNotes(row!.id, internal).then(
                    () => {
                      setRow({ ...row!, internal_notes: internal });
                      toast.success('Internal notes saved');
                    },
                    (e) => toast.error('Not saved', e.message)
                  )
                }
              >
                Save internal notes
              </Btn>
            )}
          </Card>
        </div>

        {/* ---------------------------- PREVIEW ---------------------------- */}
        <div className="min-w-0 space-y-6">
          <Card
            title="Preview"
            description="This is the actual PDF file that will be downloaded or shared."
            actions={previewBusy ? <RefreshCw className="h-4 w-4 animate-spin text-brand-600" aria-label="Updating preview" /> : null}
            bodyClassName="p-0"
          >
            <div className="flex flex-wrap gap-2 border-b border-line p-3">
              <Btn size="sm" icon={<Download className="h-4 w-4" />} loading={busy === 'download'} onClick={() => download('download')}>
                Download PDF
              </Btn>
              <Btn size="sm" icon={<Printer className="h-4 w-4" />} loading={busy === 'print'} onClick={() => download('print')}>
                Print
              </Btn>
              {previewUrl && (
                <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium text-brand-700 hover:bg-brand-50 xl:hidden">
                  <ExternalLink className="h-4 w-4" /> Open preview
                </a>
              )}
            </div>
            {previewError ? (
              <div className="p-4">
                <Alert title="Preview unavailable">{previewError}</Alert>
              </div>
            ) : previewUrl ? (
              <iframe title="Document preview" src={`${previewUrl}#view=FitH&toolbar=0`} className="hidden h-[78vh] w-full rounded-b-lg bg-slate-100 xl:block" />
            ) : (
              <Spinner label="Generating preview…" />
            )}
            <p className="p-4 text-[13px] text-ink-subtle xl:hidden">On small screens, use “Open preview” to view the PDF in your browser’s viewer.</p>
          </Card>

          {row && (
            <Card title="Actions">
              <div className="flex flex-wrap gap-2">
                {payable && session.can.finance && (
                  <Btn variant="primary" icon={<Wallet className="h-4 w-4" />} onClick={() => setPayDialog(true)}>
                    Record payment
                  </Btn>
                )}
                {shareable && canWrite && (
                  <>
                    <Btn icon={<Link2 className="h-4 w-4" />} onClick={() => setShareDialog('link')}>
                      Share link
                    </Btn>
                    <Btn icon={<Mail className="h-4 w-4" />} onClick={() => setShareDialog('email')}>
                      Email to client
                    </Btn>
                  </>
                )}
                {convertible && (
                  <Btn icon={<FileOutput className="h-4 w-4" />} to={`/admin/documents/new?type=invoice&from=${row.id}`}>
                    Convert to invoice
                  </Btn>
                )}
                {canWrite && (
                  <Btn icon={<Copy className="h-4 w-4" />} to={`/admin/documents/new?type=${type.code}&from=${row.id}`}>
                    Duplicate
                  </Btn>
                )}
                {type.code === 'invoice' && status !== 'draft' && session.can.finance && (
                  <Btn icon={<FileOutput className="h-4 w-4" />} to={`/admin/documents/new?type=credit_note&from=${row.id}`}>
                    Credit note
                  </Btn>
                )}
                {canWrite && !['cancelled', 'archived', 'paid', 'partially_paid'].includes(status) && Number(row.amount_paid) === 0 && (
                  <Btn variant="ghost" icon={<Ban className="h-4 w-4" />} loading={busy === 'cancelled'} onClick={cancelDoc} className="text-red-700">
                    Cancel document
                  </Btn>
                )}
                {canWrite && ['issued', 'sent', 'viewed', 'paid', 'overdue', 'cancelled', 'partially_paid'].includes(status) && (
                  <Btn variant="ghost" icon={<Archive className="h-4 w-4" />} loading={busy === 'archived'} onClick={() => transition('archived', { confirmTitle: `Archive ${row.number}?`, message: 'Archived documents stay in the records but are no longer active. Share links stop working.' })}>
                    Archive
                  </Btn>
                )}
                {status === 'draft' && session.can.manager && (
                  <Btn variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={removeDraft} className="text-red-700">
                    Delete draft
                  </Btn>
                )}
              </div>
              {linkedSource && (
                <p className="mt-3 text-[13px] text-ink-subtle">
                  Linked to{' '}
                  <Link to={`/admin/documents/${linkedSource}`} className="text-brand-700 underline">
                    the source document
                  </Link>
                  .
                </p>
              )}
            </Card>
          )}

          {row && type.accepts_payments && (
            <Card title="Payments" bodyClassName="p-0">
              {payments.length === 0 ? (
                <p className="p-5 text-sm text-ink-subtle">No payments recorded.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {payments.map((p) => (
                    <li key={p.id} className={cx('flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm', p.voided_at && 'opacity-60')}>
                      <div>
                        <p className="font-semibold tabular-nums text-navy-900">
                          {formatMoney(Number(p.amount), p.currency)} {p.voided_at && <Badge tone="red">Voided</Badge>}
                        </p>
                        <p className="text-[13px] text-ink-subtle">
                          {fmtDate(p.paid_on)} · {paymentMethodLabel(p.method)}
                          {p.reference ? ` · ${p.reference}` : ''} · by {p.recorded_by_name}
                        </p>
                        {p.void_reason && <p className="text-[13px] text-red-700">{p.void_reason}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        {p.receipt && (
                          <Link to={`/admin/documents/${p.receipt.id}`} className="font-mono text-[13px] text-brand-700 hover:underline">
                            {p.receipt.number}
                          </Link>
                        )}
                        {!p.voided_at && session.can.finance && (
                          <Btn
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              const reason = window.prompt('Why is this payment being voided? (required)', '');
                              if (!reason?.trim()) return;
                              try {
                                await voidPayment(p.id, reason.trim());
                                toast.success('Payment voided');
                                setRow(await getDocument(row.id));
                                refreshSide(row.id);
                              } catch (e) {
                                toast.error('Not voided', (e as Error).message);
                              }
                            }}
                          >
                            Void
                          </Btn>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {row && shares.length > 0 && (
            <Card title="Share links" bodyClassName="p-0">
              <ul className="divide-y divide-line">
                {shares.map((s) => {
                  const expired = new Date(s.expires_at).getTime() < Date.now();
                  const state = s.revoked_at ? 'Revoked' : expired ? 'Expired' : 'Active';
                  return (
                    <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                      <div>
                        <p className="font-medium text-navy-900">
                          {s.channel === 'email' ? `Emailed to ${s.recipient_email}` : 'Share link'}{' '}
                          <Badge tone={state === 'Active' ? 'green' : 'neutral'}>{state}</Badge>
                        </p>
                        <p className="text-[13px] text-ink-subtle">
                          Created {fmtDate(s.created_at)} by {s.created_by_name} · expires {fmtDate(s.expires_at)} · opened {s.view_count}×{s.last_viewed_at ? ` (last ${timeAgo(s.last_viewed_at)})` : ''}
                        </p>
                      </div>
                      {state === 'Active' && canWrite && (
                        <Btn
                          size="sm"
                          variant="ghost"
                          onClick={async () => {
                            if (!(await confirm({ title: 'Revoke this link?', message: 'Anyone with the link will no longer be able to open the document.', confirmLabel: 'Revoke', tone: 'danger' }))) return;
                            try {
                              await revokeShare(s.id);
                              toast.success('Link revoked');
                              refreshSide(row.id);
                            } catch (e) {
                              toast.error('Not revoked', (e as Error).message);
                            }
                          }}
                        >
                          Revoke
                        </Btn>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {row && (
            <Card title="History" bodyClassName="p-0">
              <ol className="divide-y divide-line">
                {events.map((e) => (
                  <li key={e.id} className="px-5 py-2.5 text-[13px]">
                    <span className="font-medium text-navy-900">
                      {e.event === 'status' && e.to_status
                        ? `Status: ${STATUS_META[e.to_status as keyof typeof STATUS_META]?.label || e.to_status}`
                        : e.event.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())}
                    </span>
                    {e.detail && <span className="text-ink-muted"> — {e.detail}</span>}
                    <span className="block text-ink-subtle">
                      {fmtDate(e.created_at, true)} · {e.actor_name || 'System'}
                    </span>
                  </li>
                ))}
                {events.length === 0 && <li className="px-5 py-3 text-sm text-ink-subtle">No history yet.</li>}
              </ol>
            </Card>
          )}
        </div>
      </div>

      {clientDialog && (
        <ClientFormDialog
          onClose={() => setClientDialog(false)}
          onSaved={(c) => {
            setClients((list) => (list.some((x) => x.id === c.id) ? list : [...list, c].sort((a, b) => a.name.localeCompare(b.name))));
            set('client_id', c.id);
            setClientDialog(false);
          }}
        />
      )}
      {payDialog && row && (
        <PaymentDialog
          doc={row}
          onClose={() => setPayDialog(false)}
          onDone={async (receipt) => {
            setPayDialog(false);
            toast.success('Payment recorded', receipt ? `Receipt ${receipt} issued.` : undefined);
            const d = await getDocument(row.id);
            setRow(d);
            refreshSide(row.id);
          }}
        />
      )}
      {shareDialog && row && (
        <ShareDialog
          doc={row}
          mode={shareDialog}
          onClose={() => setShareDialog(null)}
          onDone={async () => {
            setRow(await getDocument(row.id));
            refreshSide(row.id);
          }}
        />
      )}
    </div>
  );
};

export default AdminDocumentEditorPage;
