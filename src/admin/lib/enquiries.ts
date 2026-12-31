/**
 * KJT CMS — website contact enquiries (public.contact_enquiries).
 * Rows are inserted only by the server (api/contact-enquiry.ts). Reading,
 * updating and deleting are restricted to managers by RLS.
 */
import { db, check } from './db';

export type EnquiryStatus = 'new' | 'contacted' | 'in_progress' | 'completed' | 'archived';

export const ENQUIRY_STATUSES: Array<{ value: EnquiryStatus; label: string; tone: 'blue' | 'amber' | 'cyan' | 'green' | 'neutral' }> = [
  { value: 'new', label: 'New', tone: 'blue' },
  { value: 'contacted', label: 'Contacted', tone: 'cyan' },
  { value: 'in_progress', label: 'In progress', tone: 'amber' },
  { value: 'completed', label: 'Completed', tone: 'green' },
  { value: 'archived', label: 'Archived', tone: 'neutral' },
];
export const enquiryStatusMeta = (s: string) => ENQUIRY_STATUSES.find((x) => x.value === s) || ENQUIRY_STATUSES[0];

export interface Enquiry {
  id: string;
  reference: string;
  fullName: string;
  email: string;
  phone: string;
  /** Added by migration_business_v1.sql; empty for older enquiries. */
  organisation: string;
  preferredContact: string;
  service: string;
  subject: string;
  message: string;
  sourcePath: string;
  status: EnquiryStatus;
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

const rowToEnquiry = (r: any): Enquiry => ({
  id: r.id,
  reference: r.reference,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone || '',
  organisation: r.organisation || '',
  preferredContact: r.preferred_contact || '',
  service: r.service || '',
  subject: r.subject,
  message: r.message,
  sourcePath: r.source_path || '',
  status: r.status,
  adminNotes: r.admin_notes || '',
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export interface EnquiryQuery {
  search?: string;
  status?: 'all' | 'open' | EnquiryStatus;
  service?: string;
  sort?: 'newest' | 'oldest';
  page: number;
  pageSize: number;
}

export async function listEnquiries(q: EnquiryQuery): Promise<{ items: Enquiry[]; total: number }> {
  let query = db().from('contact_enquiries').select('*', { count: 'exact' });
  if (q.search?.trim()) {
    const s = q.search.trim().replace(/[%,()]/g, ' ');
    query = query.or(`full_name.ilike.%${s}%,email.ilike.%${s}%,subject.ilike.%${s}%,reference.ilike.%${s}%,phone.ilike.%${s}%`);
  }
  if (q.status === 'open') query = query.neq('status', 'archived');
  else if (q.status && q.status !== 'all') query = query.eq('status', q.status);
  if (q.service && q.service !== 'all') query = query.eq('service', q.service);
  query = query.order('created_at', { ascending: q.sort === 'oldest' });
  const res = await query.range((q.page - 1) * q.pageSize, q.page * q.pageSize - 1);
  return { items: (check(res) || []).map(rowToEnquiry), total: res.count || 0 };
}

export async function enquiryStatusCounts(): Promise<Record<EnquiryStatus, number>> {
  const out = { new: 0, contacted: 0, in_progress: 0, completed: 0, archived: 0 } as Record<EnquiryStatus, number>;
  await Promise.all(
    ENQUIRY_STATUSES.map(async ({ value }) => {
      const res = await db().from('contact_enquiries').select('id', { count: 'exact', head: true }).eq('status', value);
      check(res);
      out[value] = res.count || 0;
    })
  );
  return out;
}

export async function listEnquiryServices(): Promise<string[]> {
  const { data } = await db().from('contact_enquiries').select('service').not('service', 'is', null).limit(1000);
  return Array.from(new Set((data || []).map((r: any) => r.service).filter(Boolean))).sort() as string[];
}

export async function updateEnquiry(id: string, patch: { status?: EnquiryStatus; adminNotes?: string }): Promise<Enquiry> {
  const row: Record<string, unknown> = {};
  if (patch.status) row.status = patch.status;
  if (patch.adminNotes !== undefined) row.admin_notes = patch.adminNotes;
  const { data: auth } = await db().auth.getUser();
  if (auth.user) row.handled_by = auth.user.id;
  return rowToEnquiry(check(await db().from('contact_enquiries').update(row).eq('id', id).select('*').single(), 'The enquiry could not be updated.'));
}

export async function deleteEnquiry(id: string): Promise<void> {
  check(await db().from('contact_enquiries').delete().eq('id', id).select('id').single(), 'The enquiry could not be deleted.');
}
