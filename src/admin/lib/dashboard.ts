/**
 * KJT CMS — dashboard figures. Every number is a live count from the
 * database (no placeholders). A figure that cannot be loaded (for example a
 * table the signed-in role may not read) is returned as null and shown as “—”.
 */
import { db } from './db';

type Count = number | null;

async function count(table: string, build: (q: any) => any = (q) => q): Promise<Count> {
  try {
    const res = await build(db().from(table).select('*', { count: 'exact', head: true }));
    if (res.error) return null;
    return res.count ?? 0;
  } catch {
    return null;
  }
}

async function rows<T>(build: () => PromiseLike<{ data: any; error: any }>): Promise<T[] | null> {
  try {
    const res = await build();
    return res.error ? null : ((res.data || []) as T[]);
  } catch {
    return null;
  }
}

export interface ActivityItem {
  id: number;
  action: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  actorEmail: string;
  createdAt: string;
}

export interface DashboardData {
  articles: { published: Count; drafts: Count; scheduled: Count; missingImage: Count };
  projects: { published: Count; completed: Count; drafts: Count; inProgress: Count };
  subscribers: { active: Count; newLast30: Count; unsubscribed: Count };
  enquiries: { new: Count; open: Count };
  quotations: { new: Count };
  consultations: { pending: Count };
  media: { total: Count; missingAlt: Count };
  campaigns: { needsAttention: Count; lastSent: { subject: string; completedAt: string; sentCount: number } | null };
  recentProjects: Array<{ id: string; title: string; visibility: string; project_status: string; updated_at: string }> | null;
  recentArticles: Array<{ id: string; title: string; status: string; updated_at: string; scheduled_for: string | null }> | null;
  recentEnquiries: Array<{ id: string; full_name: string; subject: string; status: string; created_at: string }> | null;
  activity: ActivityItem[] | null;
}

export async function loadDashboard(isManager: boolean): Promise<DashboardData> {
  const since30 = new Date(Date.now() - 30 * 86400000).toISOString();
  const nowIso = new Date().toISOString();
  const liveArticle = (q: any) => q.is('deleted_at', null);
  const liveProject = (q: any) => q.is('deleted_at', null);
  const mgr = <T,>(p: Promise<T>): Promise<T | null> => (isManager ? p : Promise.resolve(null));

  const [
    artPublished,
    artDrafts,
    artScheduled,
    artMissingImage,
    projPublished,
    projCompleted,
    projDrafts,
    projInProgress,
    subActive,
    subNew,
    subUnsub,
    enqNew,
    enqOpen,
    quoteNew,
    consultPending,
    mediaTotal,
    mediaMissingAlt,
    campaignsAttention,
    lastCampaign,
    recentProjects,
    recentArticles,
    recentEnquiries,
    activity,
  ] = await Promise.all([
    count('articles', (q) => liveArticle(q).or(`status.eq.published,and(status.eq.scheduled,scheduled_for.lte.${nowIso})`)),
    count('articles', (q) => liveArticle(q).eq('status', 'draft')),
    count('articles', (q) => liveArticle(q).eq('status', 'scheduled').gt('scheduled_for', nowIso)),
    count('articles', (q) => liveArticle(q).eq('status', 'published').or('cover_image.is.null,cover_image.eq.')),
    count('projects', (q) => liveProject(q).eq('visibility', 'published').neq('project_status', 'archived')),
    count('projects', (q) => liveProject(q).eq('project_status', 'completed')),
    count('projects', (q) => liveProject(q).eq('visibility', 'draft')),
    count('projects', (q) => liveProject(q).eq('project_status', 'in_progress')),
    mgr(count('newsletter_subscribers', (q) => q.eq('status', 'active'))),
    mgr(count('newsletter_subscribers', (q) => q.eq('status', 'active').gte('subscribed_at', since30))),
    mgr(count('newsletter_subscribers', (q) => q.eq('status', 'unsubscribed'))),
    mgr(count('contact_enquiries', (q) => q.eq('status', 'new'))),
    mgr(count('contact_enquiries', (q) => q.in('status', ['new', 'contacted', 'in_progress']))),
    count('quotation_requests', (q) => q.eq('status', 'New')),
    count('consultation_bookings', (q) => q.eq('status', 'Pending')),
    count('media_files'),
    count('media_files', (q) => q.or('alt_text.is.null,alt_text.eq.')),
    mgr(count('newsletter_campaigns', (q) => q.in('status', ['sending', 'partially_sent', 'failed']))),
    mgr(
      rows<any>(() => db().from('newsletter_campaigns').select('subject,completed_at,sent_count').in('status', ['sent', 'partially_sent']).order('completed_at', { ascending: false }).limit(1))
    ),
    rows<any>(() => db().from('projects').select('id,title,visibility,project_status,updated_at').is('deleted_at', null).order('updated_at', { ascending: false }).limit(5)),
    rows<any>(() => db().from('articles').select('id,title,status,updated_at,scheduled_for').is('deleted_at', null).order('updated_at', { ascending: false, nullsFirst: false }).limit(5)),
    mgr(rows<any>(() => db().from('contact_enquiries').select('id,full_name,subject,status,created_at').order('created_at', { ascending: false }).limit(5))),
    rows<any>(() => db().from('activity_log').select('*').order('created_at', { ascending: false }).limit(12)),
  ]);

  const last = (lastCampaign as any[] | null)?.[0];
  return {
    articles: { published: artPublished, drafts: artDrafts, scheduled: artScheduled, missingImage: artMissingImage },
    projects: { published: projPublished, completed: projCompleted, drafts: projDrafts, inProgress: projInProgress },
    subscribers: { active: subActive, newLast30: subNew, unsubscribed: subUnsub },
    enquiries: { new: enqNew, open: enqOpen },
    quotations: { new: quoteNew },
    consultations: { pending: consultPending },
    media: { total: mediaTotal, missingAlt: mediaMissingAlt },
    campaigns: { needsAttention: campaignsAttention, lastSent: last ? { subject: last.subject, completedAt: last.completed_at, sentCount: last.sent_count } : null },
    recentProjects,
    recentArticles,
    recentEnquiries,
    activity: activity
      ? activity.map((a: any) => ({
          id: a.id,
          action: a.action,
          entityType: a.entity_type,
          entityId: a.entity_id,
          entityLabel: a.entity_label,
          actorEmail: a.actor_email,
          createdAt: a.created_at,
        }))
      : null,
  };
}
