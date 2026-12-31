/**
 * =====================================================================
 * KJT DOCUMENT CENTRE — shared document model
 * =====================================================================
 * One shape for a document as it is rendered, used by:
 *   - the CMS editor's live preview,
 *   - the PDF generator (src/documents/pdf/DocumentPdf.tsx),
 *   - the public share page (/d/:token).
 *
 * Totals shown while editing are calculated here with the SAME rules the
 * database trigger uses (public.documents_before_write). The database
 * always recalculates on save, so the stored figures are authoritative.
 * =====================================================================
 */

export type DocumentStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'issued'
  | 'sent'
  | 'viewed'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'cancelled'
  | 'archived';

export type TemplateKey = 'modern' | 'minimalist' | 'financial' | 'agreement' | 'technical';
export type DiscountType = 'none' | 'percent' | 'amount';

export interface LineItem {
  description: string;
  details?: string | null;
  quantity: number;
  unit?: string | null;
  unit_price: number;
  line_total?: number;
}

export interface DocSection {
  heading: string;
  content: string;
}

export interface ClientSnapshot {
  name?: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  tax_number?: string;
  reference?: string;
}

/** Letterhead details (public.business_profile). */
export interface CompanyProfile {
  company_name: string;
  tagline?: string | null;
  logo_url?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  registration_number?: string | null;
  tax_number?: string | null;
  bank_details?: string | null;
  mobile_money_details?: string | null;
  footer_text?: string | null;
  brand_color?: string | null;
  accent_color?: string | null;
  signatory_name?: string | null;
  signatory_title?: string | null;
}

/** Everything needed to draw a document. */
export interface RenderableDocument {
  number: string;
  title?: string | null;
  status: DocumentStatus;
  template: TemplateKey;
  type_code: string;
  type_label: string;
  is_financial: boolean;
  accepts_payments: boolean;
  client: ClientSnapshot;
  issue_date: string;
  due_date?: string | null;
  valid_until?: string | null;
  currency: string;
  items: LineItem[];
  sections: DocSection[];
  discount_type: DiscountType;
  discount_value: number;
  tax_enabled: boolean;
  tax_label?: string | null;
  tax_rate: number;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  total: number;
  amount_paid: number;
  balance: number;
  introduction?: string | null;
  notes?: string | null;
  terms?: string | null;
  signatory_name?: string | null;
  signatory_title?: string | null;
  meta?: Record<string, unknown>;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
};

/** Mirrors the database calculation so the preview matches the saved figures. */
export function computeTotals(input: {
  items: LineItem[];
  discount_type: DiscountType;
  discount_value: number;
  tax_enabled: boolean;
  tax_rate: number;
  amount_paid?: number;
  accepts_payments: boolean;
  is_financial: boolean;
}) {
  if (!input.is_financial) {
    return { items: [] as LineItem[], subtotal: 0, discount_total: 0, tax_total: 0, total: 0, balance: 0 };
  }
  const items = input.items.map((i) => {
    const q = num(i.quantity);
    const p = num(i.unit_price);
    return { ...i, quantity: q, unit_price: p, line_total: round2(q * p) };
  });
  const subtotal = round2(items.reduce((s, i) => s + (i.line_total || 0), 0));
  const dv = Math.max(0, num(input.discount_value));
  const discount_total =
    input.discount_type === 'percent'
      ? round2((subtotal * Math.min(dv, 100)) / 100)
      : input.discount_type === 'amount'
        ? Math.min(dv, subtotal)
        : 0;
  const tax_total = input.tax_enabled ? round2(((subtotal - discount_total) * num(input.tax_rate)) / 100) : 0;
  const total = round2(subtotal - discount_total + tax_total);
  const balance = input.accepts_payments ? round2(total - num(input.amount_paid)) : 0;
  return { items, subtotal, discount_total, tax_total, total, balance };
}

/** Currencies without minor units are shown without decimals. */
const ZERO_DECIMAL = new Set(['UGX', 'KES', 'RWF', 'TZS', 'BIF', 'JPY']);

export function formatMoney(amount: number, currency = 'UGX'): string {
  const digits = ZERO_DECIMAL.has(currency) && Number.isInteger(round2(amount)) ? 0 : 2;
  const n = new Intl.NumberFormat('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: 2 }).format(amount || 0);
  return `${currency} ${n}`;
}

export function formatDocDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const STATUS_META: Record<DocumentStatus, { label: string; tone: 'neutral' | 'blue' | 'green' | 'amber' | 'red' | 'cyan' | 'navy' }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending_approval: { label: 'Pending approval', tone: 'amber' },
  approved: { label: 'Approved', tone: 'cyan' },
  issued: { label: 'Issued', tone: 'blue' },
  sent: { label: 'Sent', tone: 'blue' },
  viewed: { label: 'Viewed', tone: 'blue' },
  partially_paid: { label: 'Partially paid', tone: 'amber' },
  paid: { label: 'Paid', tone: 'green' },
  overdue: { label: 'Overdue', tone: 'red' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  archived: { label: 'Archived', tone: 'neutral' },
};

/** Statuses in which content can still be edited (enforced by the database). */
export const EDITABLE_STATUSES: DocumentStatus[] = ['draft', 'pending_approval'];

/** Text shown as a watermark band on PDFs that are not final. */
export function watermarkFor(status: DocumentStatus): string | null {
  if (status === 'draft' || status === 'pending_approval') return 'DRAFT';
  if (status === 'approved') return 'APPROVED — NOT YET ISSUED';
  if (status === 'cancelled') return 'CANCELLED';
  return null;
}

/** Headings for the date block depend on the document type. */
export function dateLabels(type: string): { due: string | null; valid: string | null } {
  if (type === 'quotation' || type === 'proforma_invoice') return { due: null, valid: 'Valid until' };
  if (['invoice', 'tax_invoice', 'debit_note'].includes(type)) return { due: 'Due date', valid: null };
  return { due: null, valid: null };
}

export const TEMPLATE_OPTIONS: Array<{ value: TemplateKey; label: string; description: string }> = [
  { value: 'modern', label: 'Modern', description: 'Navy header band with accent rule. Good for proposals and general documents.' },
  { value: 'minimalist', label: 'Minimalist', description: 'Clean white letterhead with fine rules. Good for letters and notes.' },
  { value: 'financial', label: 'Financial', description: 'Structured for quotations, invoices and receipts with a strong totals panel.' },
  { value: 'agreement', label: 'Agreement', description: 'Formal layout with numbered clauses and signature blocks.' },
  { value: 'technical', label: 'Technical', description: 'Numbered sections and a document-control table. Good for reports and plans.' },
];

export const PAYMENT_METHODS = [
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'mobile_money', label: 'Mobile money' },
  { value: 'cash', label: 'Cash' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
] as const;

export const paymentMethodLabel = (m: string) => PAYMENT_METHODS.find((p) => p.value === m)?.label || m;
