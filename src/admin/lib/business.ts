/**
 * KJT CMS — business data: clients, client projects (engagements), tasks,
 * timeline notes, workflow stages, team directory and the business profile.
 * Every call is checked by Row Level Security (supabase/migration_business_v1.sql);
 * reference numbers and authors are always set by the database.
 */
import { db, check } from './db';
import type { CompanyProfile } from '../../documents/model';

// ---------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------
export interface Client {
  id: string;
  reference: string;
  kind: 'organisation' | 'individual';
  name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  alt_phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  tax_number: string | null;
  website: string | null;
  industry: string | null;
  status: 'prospect' | 'active' | 'inactive';
  source: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}
export type ClientInput = Omit<Client, 'id' | 'reference' | 'created_at' | 'updated_at' | 'deleted_at'>;

export const EMPTY_CLIENT: ClientInput = {
  kind: 'organisation',
  name: '',
  contact_person: '',
  email: '',
  phone: '',
  alt_phone: '',
  address: '',
  city: '',
  country: 'Uganda',
  tax_number: '',
  website: '',
  industry: '',
  status: 'active',
  source: '',
  notes: '',
};

const clean = <T extends Record<string, unknown>>(o: T): T => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) out[k] = typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v;
  return out as T;
};

export async function listClients(opts: { search?: string; status?: string; includeDeleted?: boolean } = {}): Promise<Client[]> {
  let q = db().from('clients').select('*').order('name');
  if (!opts.includeDeleted) q = q.is('deleted_at', null);
  if (opts.status) q = q.eq('status', opts.status);
  if (opts.search?.trim()) {
    const t = opts.search.trim().replace(/[%,()]/g, ' ');
    q = q.or(`name.ilike.%${t}%,email.ilike.%${t}%,contact_person.ilike.%${t}%,reference.ilike.%${t}%,phone.ilike.%${t}%`);
  }
  return (check(await q.limit(500)) || []) as Client[];
}

export async function getClient(id: string): Promise<Client> {
  return check(await db().from('clients').select('*').eq('id', id).single(), 'Client not found.') as Client;
}

export async function saveClient(input: ClientInput, id?: string): Promise<Client> {
  if (!input.name.trim()) throw new Error('Enter the client name.');
  if (input.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.email.trim())) throw new Error('Enter a valid email address.');
  const row = clean({ ...input });
  const res = id
    ? await db().from('clients').update(row).eq('id', id).select('*').single()
    : await db().from('clients').insert(row).select('*').single();
  return check(res, 'The client could not be saved.') as Client;
}

/** Soft delete (managers only, enforced by RLS). Documents keep their frozen client details. */
export async function archiveClient(id: string): Promise<void> {
  check(await db().from('clients').update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id').single(), 'Only administrators can remove clients.');
}

export async function restoreClient(id: string): Promise<void> {
  check(await db().from('clients').update({ deleted_at: null }).eq('id', id).select('id').single());
}

/** Finds possible duplicates before creating a client. */
export async function findSimilarClients(name: string, email?: string | null): Promise<Client[]> {
  const parts: string[] = [];
  if (name.trim().length >= 3) parts.push(`name.ilike.%${name.trim().replace(/[%,()]/g, ' ')}%`);
  if (email?.trim()) parts.push(`email.eq.${email.trim().toLowerCase()}`);
  if (!parts.length) return [];
  return (check(await db().from('clients').select('*').is('deleted_at', null).or(parts.join(',')).limit(5)) || []) as Client[];
}

// ---------------------------------------------------------------------
// Workflow stages and engagements (client projects)
// ---------------------------------------------------------------------
export interface Stage {
  code: string;
  label: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
}

export async function listStages(): Promise<Stage[]> {
  return (check(await db().from('workflow_stages').select('*').order('sort_order')) || []) as Stage[];
}

export async function saveStage(s: Stage, isNew: boolean): Promise<void> {
  const row = { code: s.code, label: s.label.trim(), description: s.description?.trim() || null, sort_order: s.sort_order, is_active: s.is_active };
  check(isNew ? await db().from('workflow_stages').insert(row) : await db().from('workflow_stages').update(row).eq('code', s.code));
}

export interface Engagement {
  id: string;
  reference: string;
  client_id: string;
  title: string;
  description: string | null;
  service: string | null;
  stage: string;
  status: 'active' | 'on_hold' | 'completed' | 'cancelled';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  owner_id: string | null;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  estimated_value: number | null;
  currency: string;
  source_enquiry_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  client?: { id: string; name: string; reference: string } | null;
}
export type EngagementInput = Pick<
  Engagement,
  'client_id' | 'title' | 'description' | 'service' | 'stage' | 'status' | 'priority' | 'owner_id' | 'start_date' | 'due_date' | 'estimated_value' | 'currency'
> & { source_enquiry_id?: string | null };

export const ENGAGEMENT_STATUS: Record<Engagement['status'], { label: string; tone: 'blue' | 'amber' | 'green' | 'neutral' }> = {
  active: { label: 'Active', tone: 'blue' },
  on_hold: { label: 'On hold', tone: 'amber' },
  completed: { label: 'Completed', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};
export const PRIORITY: Record<string, { label: string; tone: 'neutral' | 'blue' | 'amber' | 'red' }> = {
  low: { label: 'Low', tone: 'neutral' },
  normal: { label: 'Normal', tone: 'blue' },
  high: { label: 'High', tone: 'amber' },
  urgent: { label: 'Urgent', tone: 'red' },
};

const ENG_SELECT = '*, client:clients(id,name,reference)';

export async function listEngagements(opts: { clientId?: string; status?: string; search?: string } = {}): Promise<Engagement[]> {
  let q = db().from('engagements').select(ENG_SELECT).is('deleted_at', null).order('updated_at', { ascending: false });
  if (opts.clientId) q = q.eq('client_id', opts.clientId);
  if (opts.status) q = q.eq('status', opts.status);
  if (opts.search?.trim()) {
    const t = opts.search.trim().replace(/[%,()]/g, ' ');
    q = q.or(`title.ilike.%${t}%,reference.ilike.%${t}%`);
  }
  return (check(await q.limit(500)) || []) as Engagement[];
}

export async function getEngagement(id: string): Promise<Engagement> {
  return check(await db().from('engagements').select(ENG_SELECT).eq('id', id).single(), 'Project not found.') as Engagement;
}

export async function saveEngagement(input: EngagementInput, id?: string): Promise<Engagement> {
  if (!input.title.trim()) throw new Error('Enter a project title.');
  if (!input.client_id) throw new Error('Choose the client.');
  const row = clean({ ...input, estimated_value: input.estimated_value === null || Number.isNaN(input.estimated_value) ? null : input.estimated_value });
  const res = id
    ? await db().from('engagements').update(row).eq('id', id).select(ENG_SELECT).single()
    : await db().from('engagements').insert(row).select(ENG_SELECT).single();
  return check(res, 'The project could not be saved.') as Engagement;
}

export async function setEngagementStage(id: string, stage: string): Promise<void> {
  check(await db().from('engagements').update({ stage }).eq('id', id).select('id').single());
}

// ---------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------
export interface Task {
  id: string;
  engagement_id: string | null;
  client_id: string | null;
  title: string;
  description: string | null;
  kind: 'task' | 'meeting' | 'deliverable' | 'approval' | 'deadline';
  status: 'todo' | 'in_progress' | 'done' | 'cancelled';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  due_at: string | null;
  assigned_to: string | null;
  completed_at: string | null;
  created_at: string;
  engagement?: { id: string; title: string; reference: string } | null;
  client?: { id: string; name: string } | null;
}
export type TaskInput = Pick<Task, 'engagement_id' | 'client_id' | 'title' | 'description' | 'kind' | 'status' | 'priority' | 'due_at' | 'assigned_to'>;

export const TASK_KINDS = [
  { value: 'task', label: 'Task' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'deliverable', label: 'Deliverable' },
  { value: 'approval', label: 'Approval' },
  { value: 'deadline', label: 'Deadline' },
] as const;
export const TASK_STATUS: Record<Task['status'], { label: string; tone: 'neutral' | 'blue' | 'green' }> = {
  todo: { label: 'To do', tone: 'neutral' },
  in_progress: { label: 'In progress', tone: 'blue' },
  done: { label: 'Done', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

const TASK_SELECT = '*, engagement:engagements(id,title,reference), client:clients(id,name)';

export async function listTasks(opts: { engagementId?: string; clientId?: string; assignedTo?: string; open?: boolean } = {}): Promise<Task[]> {
  let q = db().from('tasks').select(TASK_SELECT).order('due_at', { ascending: true, nullsFirst: false }).order('created_at');
  if (opts.engagementId) q = q.eq('engagement_id', opts.engagementId);
  if (opts.clientId) q = q.eq('client_id', opts.clientId);
  if (opts.assignedTo) q = q.eq('assigned_to', opts.assignedTo);
  if (opts.open) q = q.in('status', ['todo', 'in_progress']);
  return (check(await q.limit(500)) || []) as Task[];
}

export async function saveTask(input: TaskInput, id?: string): Promise<Task> {
  if (!input.title.trim()) throw new Error('Enter a task title.');
  const row = clean({ ...input });
  const res = id
    ? await db().from('tasks').update(row).eq('id', id).select(TASK_SELECT).single()
    : await db().from('tasks').insert(row).select(TASK_SELECT).single();
  return check(res, 'The task could not be saved.') as Task;
}

export async function setTaskStatus(id: string, status: Task['status']): Promise<Task> {
  return check(await db().from('tasks').update({ status }).eq('id', id).select(TASK_SELECT).single(), 'You can only update tasks assigned to you.') as Task;
}

export async function deleteTask(id: string): Promise<void> {
  check(await db().from('tasks').delete().eq('id', id).select('id').single(), 'Only project managers and administrators can delete tasks.');
}

// ---------------------------------------------------------------------
// Client timeline
// ---------------------------------------------------------------------
export interface Activity {
  id: number;
  client_id: string;
  engagement_id: string | null;
  kind: 'note' | 'call' | 'email' | 'meeting' | 'stage_change' | 'document' | 'payment' | 'system';
  body: string;
  created_by_name: string | null;
  created_at: string;
}

export async function listActivities(opts: { clientId?: string; engagementId?: string; limit?: number }): Promise<Activity[]> {
  let q = db().from('client_activities').select('*').order('created_at', { ascending: false }).limit(opts.limit || 100);
  if (opts.clientId) q = q.eq('client_id', opts.clientId);
  if (opts.engagementId) q = q.eq('engagement_id', opts.engagementId);
  return (check(await q) || []) as Activity[];
}

export async function addActivity(a: { client_id: string; engagement_id?: string | null; kind: 'note' | 'call' | 'email' | 'meeting'; body: string }): Promise<Activity> {
  if (!a.body.trim()) throw new Error('Write the note first.');
  return check(await db().from('client_activities').insert({ ...a, body: a.body.trim() }).select('*').single(), 'The note could not be saved.') as Activity;
}

export async function deleteActivity(id: number): Promise<void> {
  check(await db().from('client_activities').delete().eq('id', id).select('id').single(), 'Only administrators can delete notes.');
}

// ---------------------------------------------------------------------
// Team directory and CMS users
// ---------------------------------------------------------------------
export interface TeamMember {
  id: string;
  full_name: string;
  role: string;
  job_title: string | null;
  email: string | null;
  is_active: boolean;
}

export async function listTeam(): Promise<TeamMember[]> {
  return (check(await db().rpc('cms_directory')) || []) as TeamMember[];
}

export async function addCmsUser(email: string, fullName: string, role: string, jobTitle?: string): Promise<void> {
  check(await db().rpc('admin_add_cms_user', { p_email: email, p_full_name: fullName, p_role: role, p_job_title: jobTitle || null }));
}

export async function updateCmsUser(id: string, role: string, isActive: boolean, fullName: string, jobTitle: string | null): Promise<void> {
  check(await db().rpc('admin_update_cms_user', { p_id: id, p_role: role, p_is_active: isActive, p_full_name: fullName, p_job_title: jobTitle }));
}

// ---------------------------------------------------------------------
// Business profile (letterhead) and document types
// ---------------------------------------------------------------------
export interface BusinessProfile extends CompanyProfile {
  tax_enabled: boolean;
  tax_label: string | null;
  tax_rate: number | null;
  currency: string;
  number_prefix: string;
  number_padding: number;
  include_year: boolean;
  default_payment_terms: string | null;
  default_notes: string | null;
  updated_at: string;
}

export async function getBusinessProfile(): Promise<BusinessProfile> {
  return check(await db().from('business_profile').select('*').eq('id', 1).single(), 'The business profile is missing. Run supabase/migration_business_v1.sql.') as BusinessProfile;
}

export async function saveBusinessProfile(p: Partial<BusinessProfile>): Promise<BusinessProfile> {
  const { updated_at: _u, ...rest } = p as BusinessProfile;
  const { data: auth } = await db().auth.getUser();
  const row = clean({ ...rest, updated_by: auth.user?.id || null } as Record<string, unknown>);
  return check(await db().from('business_profile').update(row).eq('id', 1).select('*').single(), 'Only administrators can change the business profile.') as BusinessProfile;
}

export interface DocumentType {
  code: string;
  label: string;
  prefix: string;
  category: 'financial' | 'commercial' | 'project' | 'correspondence' | 'custom';
  is_financial: boolean;
  accepts_payments: boolean;
  default_template: string;
  description: string | null;
  default_terms: string | null;
  default_sections: Array<{ heading: string; content: string }>;
  is_active: boolean;
  is_system: boolean;
  sort_order: number;
}

export const CATEGORY_LABEL: Record<DocumentType['category'], string> = {
  financial: 'Financial',
  commercial: 'Proposals & agreements',
  project: 'Project delivery',
  correspondence: 'Letters & certificates',
  custom: 'Custom',
};

export async function listDocumentTypes(): Promise<DocumentType[]> {
  return (check(await db().from('document_types').select('*').order('sort_order')) || []) as DocumentType[];
}

export async function saveDocumentType(t: Partial<DocumentType> & { code: string }, isNew: boolean): Promise<void> {
  const row = clean({ ...t } as Record<string, unknown>);
  check(isNew ? await db().from('document_types').insert(row) : await db().from('document_types').update(row).eq('code', t.code), 'The document type could not be saved.');
}
