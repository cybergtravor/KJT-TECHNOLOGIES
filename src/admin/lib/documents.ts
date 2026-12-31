/**
 * KJT CMS — Document Centre data: documents, payments, receipts, share
 * links and history. Numbers, totals, statuses driven by payments and
 * share tokens are produced by the DATABASE (migration_business_v1.sql);
 * the browser only sends the editable content.
 */
import { db, check } from './db';
import type { DocumentType } from './business';
import type { DiscountType, DocSection, DocumentStatus, LineItem, RenderableDocument, TemplateKey } from '../../documents/model';

export interface DocumentRow {
  id: string;
  type_code: string;
  number: string;
  title: string | null;
  status: DocumentStatus;
  template: TemplateKey;
  client_id: string | null;
  client_snapshot: Record<string, string>;
  engagement_id: string | null;
  related_document_id: string | null;
  issue_date: string;
  due_date: string | null;
  valid_until: string | null;
  currency: string;
  items: LineItem[];
  sections: DocSection[];
  discount_type: DiscountType;
  discount_value: number;
  tax_enabled: boolean;
  tax_label: string | null;
  tax_rate: number;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  total: number;
  amount_paid: number;
  balance: number;
  introduction: string | null;
  notes: string | null;
  terms: string | null;
  internal_notes: string | null;
  signatory_name: string | null;
  signatory_title: string | null;
  meta: Record<string, unknown>;
  approved_at: string | null;
  issued_at: string | null;
  sent_at: string | null;
  first_viewed_at: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
  client?: { id: string; name: string } | null;
  engagement?: { id: string; title: string; reference: string } | null;
}

/** Fields the editor may send. Everything else is set by the database. */
export type DocumentInput = Pick<
  DocumentRow,
  | 'title'
  | 'template'
  | 'client_id'
  | 'engagement_id'
  | 'related_document_id'
  | 'issue_date'
  | 'due_date'
  | 'valid_until'
  | 'currency'
  | 'items'
  | 'sections'
  | 'discount_type'
  | 'discount_value'
  | 'tax_enabled'
  | 'tax_label'
  | 'tax_rate'
  | 'introduction'
  | 'notes'
  | 'terms'
  | 'internal_notes'
  | 'signatory_name'
  | 'signatory_title'
>;

const SELECT = '*, client:clients(id,name), engagement:engagements(id,title,reference)';
const nul = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

function toPayload(d: DocumentInput) {
  return {
    title: nul(d.title),
    template: d.template,
    client_id: d.client_id || null,
    engagement_id: d.engagement_id || null,
    related_document_id: d.related_document_id || null,
    issue_date: d.issue_date,
    due_date: d.due_date || null,
    valid_until: d.valid_until || null,
    currency: d.currency,
    items: d.items
      .filter((i) => i.description.trim())
      .map((i) => ({ description: i.description.trim(), details: nul(i.details) ?? undefined, quantity: Number(i.quantity) || 0, unit: nul(i.unit) ?? undefined, unit_price: Number(i.unit_price) || 0 })),
    sections: d.sections.map((s) => ({ heading: s.heading.trim(), content: s.content })),
    discount_type: d.discount_type,
    discount_value: Number(d.discount_value) || 0,
    tax_enabled: d.tax_enabled,
    tax_label: nul(d.tax_label),
    tax_rate: Number(d.tax_rate) || 0,
    introduction: nul(d.introduction),
    notes: nul(d.notes),
    terms: nul(d.terms),
    internal_notes: nul(d.internal_notes),
    signatory_name: nul(d.signatory_name),
    signatory_title: nul(d.signatory_title),
  };
}

export interface DocumentQuery {
  type?: string;
  status?: string;
  clientId?: string;
  engagementId?: string;
  search?: string;
  category?: 'financial' | 'other';
  page?: number;
  pageSize?: number;
}

export async function listDocuments(q: DocumentQuery = {}): Promise<{ rows: DocumentRow[]; total: number }> {
  const size = q.pageSize || 25;
  const from = ((q.page || 1) - 1) * size;
  let query = db().from('documents').select(SELECT, { count: 'exact' }).order('created_at', { ascending: false }).range(from, from + size - 1);
  if (q.type) query = query.eq('type_code', q.type);
  if (q.status === 'open') query = query.in('status', ['issued', 'sent', 'viewed', 'partially_paid', 'overdue']);
  else if (q.status === 'drafts') query = query.in('status', ['draft', 'pending_approval', 'approved']);
  else if (q.status) query = query.eq('status', q.status);
  if (q.clientId) query = query.eq('client_id', q.clientId);
  if (q.engagementId) query = query.eq('engagement_id', q.engagementId);
  if (q.search?.trim()) {
    const t = q.search.trim().replace(/[%,()]/g, ' ');
    query = query.or(`number.ilike.%${t}%,title.ilike.%${t}%,client_snapshot->>name.ilike.%${t}%`);
  }
  const res = await query;
  return { rows: (check(res) || []) as DocumentRow[], total: res.count || 0 };
}

export async function getDocument(id: string): Promise<DocumentRow> {
  return check(await db().from('documents').select(SELECT).eq('id', id).single(), 'Document not found, or your role cannot open it.') as DocumentRow;
}

export async function createDocument(type: string, d: DocumentInput, status: 'draft' | 'pending_approval' = 'draft'): Promise<DocumentRow> {
  return check(
    await db().from('documents').insert({ type_code: type, status, ...toPayload(d) }).select(SELECT).single(),
    'The document could not be created.'
  ) as DocumentRow;
}

export async function updateDocument(id: string, d: DocumentInput): Promise<DocumentRow> {
  return check(await db().from('documents').update(toPayload(d)).eq('id', id).select(SELECT).single(), 'The document could not be saved.') as DocumentRow;
}

/** Internal notes stay editable after issue (they never appear on the PDF). */
export async function updateInternalNotes(id: string, internal_notes: string): Promise<void> {
  check(await db().from('documents').update({ internal_notes: nul(internal_notes) }).eq('id', id).select('id').single());
}

export async function setDocumentStatus(id: string, status: DocumentStatus, reason?: string): Promise<DocumentRow> {
  const patch: Record<string, unknown> = { status };
  if (status === 'cancelled') patch.cancel_reason = reason || null;
  return check(await db().from('documents').update(patch).eq('id', id).select(SELECT).single(), 'The status could not be changed.') as DocumentRow;
}

export async function deleteDraft(id: string): Promise<void> {
  check(await db().from('documents').delete().eq('id', id).eq('status', 'draft').select('id').single(), 'Only administrators can delete drafts. Issued documents can only be cancelled.');
}

export async function markOverdue(): Promise<number> {
  const { data, error } = await db().rpc('mark_overdue_documents');
  if (error) return 0; // not a finance role — nothing to do
  return (data as number) || 0;
}

/** Converts a row into the shape the PDF / preview renderer expects. */
export function toRenderable(row: DocumentRow, type: Pick<DocumentType, 'label' | 'is_financial' | 'accepts_payments'>): RenderableDocument {
  return {
    number: row.number,
    title: row.title,
    status: row.status,
    template: row.template,
    type_code: row.type_code,
    type_label: type.label,
    is_financial: type.is_financial,
    accepts_payments: type.accepts_payments,
    client: row.client_snapshot || {},
    issue_date: row.issue_date,
    due_date: row.due_date,
    valid_until: row.valid_until,
    currency: row.currency,
    items: row.items || [],
    sections: row.sections || [],
    discount_type: row.discount_type,
    discount_value: Number(row.discount_value),
    tax_enabled: row.tax_enabled,
    tax_label: row.tax_label,
    tax_rate: Number(row.tax_rate),
    subtotal: Number(row.subtotal),
    discount_total: Number(row.discount_total),
    tax_total: Number(row.tax_total),
    total: Number(row.total),
    amount_paid: Number(row.amount_paid),
    balance: Number(row.balance),
    introduction: row.introduction,
    notes: row.notes,
    terms: row.terms,
    signatory_name: row.signatory_name,
    signatory_title: row.signatory_title,
    meta: row.meta,
  };
}

// ---------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------
export interface Payment {
  id: string;
  document_id: string;
  amount: number;
  currency: string;
  paid_on: string;
  method: string;
  reference: string | null;
  notes: string | null;
  receipt_id: string | null;
  recorded_by_name: string | null;
  created_at: string;
  voided_at: string | null;
  void_reason: string | null;
  receipt?: { id: string; number: string } | null;
  document?: { id: string; number: string; client_snapshot: Record<string, string> } | null;
}

const PAY_SELECT = '*, receipt:documents!payments_receipt_id_fkey(id,number), document:documents!payments_document_id_fkey(id,number,client_snapshot)';

export async function listPayments(opts: { documentId?: string; from?: string; to?: string; includeVoided?: boolean } = {}): Promise<Payment[]> {
  let q = db().from('payments').select(PAY_SELECT).order('paid_on', { ascending: false }).order('created_at', { ascending: false }).limit(500);
  if (opts.documentId) q = q.eq('document_id', opts.documentId);
  if (opts.from) q = q.gte('paid_on', opts.from);
  if (opts.to) q = q.lte('paid_on', opts.to);
  if (!opts.includeVoided) q = q.is('voided_at', null);
  return (check(await q) || []) as Payment[];
}

export async function recordPayment(p: { documentId: string; amount: number; paidOn: string; method: string; reference?: string; notes?: string; issueReceipt: boolean }) {
  const data = check(
    await db().rpc('record_payment', {
      p_document: p.documentId,
      p_amount: p.amount,
      p_paid_on: p.paidOn,
      p_method: p.method,
      p_reference: p.reference || null,
      p_notes: p.notes || null,
      p_issue_receipt: p.issueReceipt,
    }),
    'The payment could not be recorded.'
  ) as { payment_id: string; receipt_id: string | null; receipt_number: string | null };
  return data;
}

export async function voidPayment(id: string, reason: string): Promise<void> {
  check(await db().rpc('void_payment', { p_payment: id, p_reason: reason }), 'The payment could not be voided.');
}

// ---------------------------------------------------------------------
// Sharing
// ---------------------------------------------------------------------
export interface Share {
  id: string;
  document_id: string;
  channel: 'link' | 'email';
  recipient_email: string | null;
  expires_at: string;
  revoked_at: string | null;
  view_count: number;
  last_viewed_at: string | null;
  created_by_name: string | null;
  created_at: string;
}

export async function listShares(documentId: string): Promise<Share[]> {
  return (check(
    await db()
      .from('document_shares')
      .select('id,document_id,channel,recipient_email,expires_at,revoked_at,view_count,last_viewed_at,created_by_name,created_at')
      .eq('document_id', documentId)
      .order('created_at', { ascending: false })
  ) || []) as Share[];
}

/** Returns the full link once; only a hash is stored, so it cannot be shown again. */
export async function createShare(documentId: string, days: number): Promise<{ url: string; expiresAt: string }> {
  const data = check(
    await db().rpc('create_document_share', { p_document: documentId, p_days: days, p_channel: 'link', p_recipient: null }),
    'The link could not be created.'
  ) as { token: string; expires_at: string };
  return { url: `${window.location.origin}/d/${data.token}`, expiresAt: data.expires_at };
}

export async function revokeShare(id: string): Promise<void> {
  check(await db().rpc('revoke_document_share', { p_share: id }), 'The link could not be revoked.');
}

/** Emails a share link through the server (Resend). Fails honestly when email is not configured. */
export async function emailDocument(documentId: string, to: string, message: string, days: number): Promise<{ expiresAt: string }> {
  const { data: s } = await db().auth.getSession();
  const token = s.session?.access_token;
  if (!token) throw new Error('Your session has expired. Sign in again.');
  const res = await fetch('/api/document-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ documentId, to, message, days }),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; expiresAt?: string };
  if (!res.ok) throw new Error(body.error || `Email could not be sent (HTTP ${res.status}).`);
  return { expiresAt: body.expiresAt || '' };
}

// ---------------------------------------------------------------------
// History
// ---------------------------------------------------------------------
export interface DocumentEvent {
  id: number;
  event: string;
  from_status: string | null;
  to_status: string | null;
  detail: string | null;
  actor_name: string | null;
  created_at: string;
}

export async function listDocumentEvents(documentId: string): Promise<DocumentEvent[]> {
  return (check(await db().from('document_events').select('*').eq('document_id', documentId).order('created_at', { ascending: false }).limit(200)) || []) as DocumentEvent[];
}

// ---------------------------------------------------------------------
// Finance summary (dashboard)
// ---------------------------------------------------------------------
export interface FinanceSummary {
  outstanding: number;
  overdue: number;
  overdueCount: number;
  openInvoices: number;
  paidThisMonth: number;
  quotationsOpen: number;
  quotationsValue: number;
  drafts: number;
  pendingApproval: number;
  receiptsThisMonth: number;
  currency: string;
}

export async function financeSummary(currency = 'UGX'): Promise<FinanceSummary> {
  const monthStart = new Date();
  monthStart.setDate(1);
  const ms = monthStart.toISOString().slice(0, 10);
  const [inv, quo, drafts, pend, pays, rct] = await Promise.all([
    db().from('documents').select('balance,status,currency').in('type_code', ['invoice', 'tax_invoice', 'debit_note']).in('status', ['issued', 'sent', 'viewed', 'partially_paid', 'overdue']),
    db().from('documents').select('total,currency').eq('type_code', 'quotation').in('status', ['issued', 'sent', 'viewed']),
    db().from('documents').select('id', { count: 'exact', head: true }).eq('status', 'draft'),
    db().from('documents').select('id', { count: 'exact', head: true }).eq('status', 'pending_approval'),
    db().from('payments').select('amount,currency').is('voided_at', null).gte('paid_on', ms),
    db().from('documents').select('id', { count: 'exact', head: true }).eq('type_code', 'receipt').neq('status', 'cancelled').gte('issue_date', ms),
  ]);
  for (const r of [inv, quo, drafts, pend, pays, rct]) if (r.error) throw r.error;
  const same = <T extends { currency: string }>(rows: T[] | null) => (rows || []).filter((r) => r.currency === currency);
  const invRows = same(inv.data as Array<{ balance: number; status: string; currency: string }>);
  return {
    outstanding: invRows.reduce((s, r) => s + Number(r.balance), 0),
    overdue: invRows.filter((r) => r.status === 'overdue').reduce((s, r) => s + Number(r.balance), 0),
    overdueCount: invRows.filter((r) => r.status === 'overdue').length,
    openInvoices: invRows.length,
    paidThisMonth: same(pays.data as Array<{ amount: number; currency: string }>).reduce((s, r) => s + Number(r.amount), 0),
    quotationsOpen: (quo.data || []).length,
    quotationsValue: same(quo.data as Array<{ total: number; currency: string }>).reduce((s, r) => s + Number(r.total), 0),
    drafts: drafts.count || 0,
    pendingApproval: pend.count || 0,
    receiptsThisMonth: rct.count || 0,
    currency,
  };
}
