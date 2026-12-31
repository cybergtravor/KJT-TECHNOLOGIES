/**
 * =====================================================================
 * ADMIN — DASHBOARD
 * =====================================================================
 * Live overview of the CMS: content and customer figures counted from
 * the database, quick actions, recent items, items needing attention and
 * the activity log. Customer data (enquiries, subscribers) is only loaded
 * for managers.
 * =====================================================================
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  CalendarClock,
  ChevronRight,
  FileText,
  ImageIcon,
  Inbox,
  Mail,
  FilePlus2,
  FolderKanban,
  PenSquare,
  Plus,
  Settings2,
  Upload,
  Users,
} from 'lucide-react';
import { Alert, Badge, Btn, Card, EmptyState, PageHeader, SkeletonRows, StatTile, fmtDate, timeAgo } from '../../admin/ui';
import { useAdminSession } from '../../admin/session';
import { type ActivityItem, type DashboardData, loadDashboard } from '../../admin/lib/dashboard';
import { findBrowserOnlyArticles } from '../../admin/lib/articles';
import { enquiryStatusMeta } from '../../admin/lib/enquiries';
import { BusinessDashboard } from '../../admin/components/BusinessDashboard';

const n = (v: number | null | undefined) => (v === null || v === undefined ? '—' : v.toLocaleString());

const activityText = (a: ActivityItem) => {
  const what: Record<string, string> = {
    project: 'project',
    article: 'article',
    media: 'image',
    enquiry: 'enquiry',
    website_content: 'website section',
    faq: 'FAQ',
  };
  const verb: Record<string, string> = {
    created: 'created',
    received: 'received',
    deleted: 'deleted',
    moved_to_trash: 'moved to the recycle bin',
    restored: 'restored',
    published: 'published',
    unpublished: 'unpublished',
    archived: 'archived',
    scheduled: 'scheduled',
    updated: 'updated',
  };
  if (a.entityType === 'website_content' && a.action === 'created') return { thing: what[a.entityType], verb: 'updated' };
  const v = a.action.startsWith('status_') ? `marked ${a.action.slice(7).replace('_', ' ')}` : verb[a.action] || a.action;
  return { thing: what[a.entityType] || a.entityType, verb: v };
};

const SECTION_TITLES: Record<string, string> = {
  home_hero: 'Homepage hero',
  home_cta: 'Call to action',
  about: 'About page',
  contact: 'Contact details',
  social: 'Social media',
  footer: 'Company description',
};

const activityLink = (a: ActivityItem): string | null => {
  if (a.action === 'deleted') return null;
  switch (a.entityType) {
    case 'project':
      return `/admin/projects/${a.entityId}/edit`;
    case 'article':
      return `/admin/articles/edit/${a.entityId}`;
    case 'media':
      return '/admin/media';
    case 'enquiry':
      return '/admin/enquiries';
    case 'website_content':
    case 'faq':
      return '/admin/content';
    default:
      return null;
  }
};

const ListCard: React.FC<{ title: string; to: string; linkLabel: string; children: React.ReactNode }> = ({ title, to, linkLabel, children }) => (
  <Card
    title={title}
    bodyClassName="p-0"
    actions={
      <Link to={to} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline">
        {linkLabel} <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    }
  >
    {children}
  </Card>
);

export const AdminDashboardPage: React.FC = () => {
  const session = useAdminSession();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [browserOnly, setBrowserOnly] = useState(0);

  const content = session.can.content;
  useEffect(() => {
    loadDashboard(session.isManager)
      .then(setData)
      .catch((e) => setError(e.message));
    findBrowserOnlyArticles()
      .then((a) => setBrowserOnly(a.length))
      .catch(() => undefined);
  }, [session.isManager]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (session.fullName || '').split(' ')[0];

  const attention: Array<{ text: string; to: string; tone: 'amber' | 'red' | 'blue' }> = [];
  if (data) {
    if (session.isManager && data.enquiries.new) attention.push({ text: `${data.enquiries.new} new enquir${data.enquiries.new === 1 ? 'y' : 'ies'} waiting for a reply`, to: '/admin/enquiries', tone: 'red' });
    if (data.quotations.new) attention.push({ text: `${data.quotations.new} new quotation request${data.quotations.new === 1 ? '' : 's'}`, to: '/admin/quotations', tone: 'red' });
    if (data.consultations.pending) attention.push({ text: `${data.consultations.pending} consultation booking${data.consultations.pending === 1 ? '' : 's'} to confirm`, to: '/admin/consultations', tone: 'amber' });
    if (session.isManager && data.campaigns.needsAttention) attention.push({ text: `${data.campaigns.needsAttention} newsletter${data.campaigns.needsAttention === 1 ? '' : 's'} not fully delivered`, to: '/admin/newsletter?tab=campaigns', tone: 'amber' });
    if (data.articles.missingImage) attention.push({ text: `${data.articles.missingImage} published article${data.articles.missingImage === 1 ? ' has' : 's have'} no featured image`, to: '/admin/articles', tone: 'amber' });
    if (data.media.missingAlt) attention.push({ text: `${data.media.missingAlt} image${data.media.missingAlt === 1 ? '' : 's'} without alternative text`, to: '/admin/media', tone: 'blue' });
    if (data.articles.drafts) attention.push({ text: `${data.articles.drafts} article draft${data.articles.drafts === 1 ? '' : 's'} not yet published`, to: '/admin/articles', tone: 'blue' });
    if (data.projects.drafts) attention.push({ text: `${data.projects.drafts} project draft${data.projects.drafts === 1 ? '' : 's'} not yet published`, to: '/admin/projects', tone: 'blue' });
  }
  if (browserOnly) attention.unshift({ text: `${browserOnly} article${browserOnly === 1 ? ' is' : 's are'} saved only in this browser — import ${browserOnly === 1 ? 'it' : 'them'} to the database`, to: '/admin/articles', tone: 'red' });

  return (
    <div>
      <PageHeader
        title={`${greeting}${firstName ? `, ${firstName}` : ''}`}
        description={content && !session.can.business ? 'Here is what is happening on the KJT TECHNOLOGIES website.' : 'Here is what is happening at KJT TECHNOLOGIES today.'}
        actions={
          <>
            {session.can.finance && <Btn to="/admin/documents/new?type=quotation" variant="primary" icon={<FilePlus2 className="h-4 w-4" />}>New quotation</Btn>}
            {session.can.finance && <Btn to="/admin/documents/new?type=invoice" icon={<FilePlus2 className="h-4 w-4" />}>New invoice</Btn>}
            {session.can.projects && !session.can.finance && <Btn to="/admin/engagements" variant="primary" icon={<FolderKanban className="h-4 w-4" />}>Client projects</Btn>}
            {content && !session.can.business && <Btn to="/admin/projects/new" variant="primary" icon={<Plus className="h-4 w-4" />}>Add project</Btn>}
            {content && !session.can.business && <Btn to="/admin/articles/new" icon={<PenSquare className="h-4 w-4" />}>Write article</Btn>}
          </>
        }
      />
      {session.can.business && (
        <div className="mb-8">
          <BusinessDashboard />
        </div>
      )}
      {content && session.can.business && <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-ink-subtle">Website</h2>}
      {error && <Alert className="mb-6" title="The dashboard could not be loaded">{error}</Alert>}

      {content && (
      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Published articles" value={n(data?.articles.published)} hint={data ? `${n(data.articles.drafts)} drafts · ${n(data.articles.scheduled)} scheduled` : ' '} icon={<FileText className="h-4 w-4" />} to="/admin/articles" />
        <StatTile label="Published projects" value={n(data?.projects.published)} hint={data ? `${n(data.projects.completed)} completed · ${n(data.projects.inProgress)} in progress` : ' '} icon={<Briefcase className="h-4 w-4" />} to="/admin/projects" />
        {session.isManager ? (
          <>
            <StatTile label="Newsletter subscribers" value={n(data?.subscribers.active)} hint={data ? `+${n(data.subscribers.newLast30)} in the last 30 days` : ' '} icon={<Users className="h-4 w-4" />} to="/admin/newsletter" />
            <StatTile
              label="New enquiries"
              value={n(data?.enquiries.new)}
              hint={data ? `${n(data.enquiries.open)} open in total` : ' '}
              icon={<Inbox className="h-4 w-4" />}
              tone={data?.enquiries.new ? 'attention' : 'default'}
              to="/admin/enquiries"
            />
          </>
        ) : (
          <>
            <StatTile label="Images in library" value={n(data?.media.total)} icon={<ImageIcon className="h-4 w-4" />} to="/admin/media" />
            <StatTile label="Scheduled articles" value={n(data?.articles.scheduled)} icon={<CalendarClock className="h-4 w-4" />} to="/admin/articles" />
          </>
        )}
      </section>
      )}

      <div className={content || session.isManager ? 'mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3' : 'mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2 [&>div:first-child]:hidden [&>div:last-child]:contents'}>
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {content && (<>
          <Card title="Needs attention">
            {!data && !error ? (
              <SkeletonRows rows={3} />
            ) : attention.length === 0 ? (
              <p className="text-sm text-ink-muted">Nothing needs your attention right now.</p>
            ) : (
              <ul className="divide-y divide-line">
                {attention.map((a) => (
                  <li key={a.text}>
                    <Link to={a.to} className="flex items-center gap-3 py-2.5 text-sm text-navy-900 hover:text-brand-700">
                      <AlertTriangle className={a.tone === 'red' ? 'h-4 w-4 flex-shrink-0 text-red-600' : a.tone === 'amber' ? 'h-4 w-4 flex-shrink-0 text-amber-600' : 'h-4 w-4 flex-shrink-0 text-brand-600'} aria-hidden="true" />
                      <span className="flex-1">{a.text}</span>
                      <ChevronRight className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ListCard title="Recent projects" to="/admin/projects" linkLabel="All projects">
              {!data ? (
                <div className="p-4"><SkeletonRows rows={3} /></div>
              ) : !data.recentProjects?.length ? (
                <EmptyState icon={<Briefcase className="h-6 w-6" />} title="No projects yet" action={<Btn size="sm" variant="primary" to="/admin/projects/new">Add your first project</Btn>} />
              ) : (
                <ul className="divide-y divide-line">
                  {data.recentProjects.map((p) => (
                    <li key={p.id}>
                      <Link to={`/admin/projects/${p.id}/edit`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-navy-900">{p.title}</span>
                        <Badge tone={p.visibility === 'published' ? 'green' : 'neutral'}>{p.visibility === 'published' ? 'Published' : 'Draft'}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </ListCard>
            <ListCard title="Recent articles" to="/admin/articles" linkLabel="All articles">
              {!data ? (
                <div className="p-4"><SkeletonRows rows={3} /></div>
              ) : !data.recentArticles?.length ? (
                <EmptyState icon={<FileText className="h-6 w-6" />} title="No articles yet" action={<Btn size="sm" variant="primary" to="/admin/articles/new">Write an article</Btn>} />
              ) : (
                <ul className="divide-y divide-line">
                  {data.recentArticles.map((a) => (
                    <li key={a.id}>
                      <Link to={`/admin/articles/edit/${a.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                        <span className="min-w-0 flex-1 truncate text-sm font-medium text-navy-900">{a.title}</span>
                        <Badge tone={a.status === 'published' ? 'green' : a.status === 'scheduled' ? 'blue' : 'neutral'}>
                          {a.status === 'published' ? 'Published' : a.status === 'scheduled' ? 'Scheduled' : 'Draft'}
                        </Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </ListCard>
          </div>
          </>)}

          {session.isManager && (
            <ListCard title="Latest enquiries" to="/admin/enquiries" linkLabel="All enquiries">
              {!data ? (
                <div className="p-4"><SkeletonRows rows={3} /></div>
              ) : data.recentEnquiries === null ? (
                <p className="px-5 py-4 text-sm text-ink-muted">Enquiries are not available yet. Run the CMS database migration to enable them.</p>
              ) : !data.recentEnquiries.length ? (
                <EmptyState icon={<Inbox className="h-6 w-6" />} title="No enquiries yet">Messages from the website contact form appear here.</EmptyState>
              ) : (
                <ul className="divide-y divide-line">
                  {data.recentEnquiries.map((e) => {
                    const m = enquiryStatusMeta(e.status);
                    return (
                      <li key={e.id}>
                        <Link to="/admin/enquiries" className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-navy-900">{e.full_name}</p>
                            <p className="truncate text-[13px] text-ink-muted">{e.subject}</p>
                          </div>
                          <span className="hidden text-[12px] text-ink-subtle sm:block">{timeAgo(e.created_at)}</span>
                          <Badge tone={m.tone}>{m.label}</Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </ListCard>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <Card title="Quick actions">
            <div className="grid grid-cols-2 gap-2">
              {[
                { to: '/admin/documents/new?type=quotation', label: 'New quotation', icon: <FilePlus2 className="h-4 w-4" />, show: session.can.finance },
                { to: '/admin/documents/new?type=invoice', label: 'New invoice', icon: <FilePlus2 className="h-4 w-4" />, show: session.can.finance },
                { to: '/admin/payments', label: 'Payments', icon: <Upload className="h-4 w-4 rotate-180" />, show: session.can.finance },
                { to: '/admin/clients', label: 'Clients', icon: <Users className="h-4 w-4" />, show: session.can.business },
                { to: '/admin/engagements', label: 'Client projects', icon: <FolderKanban className="h-4 w-4" />, show: session.can.business },
                { to: '/admin/projects/new', label: 'Add portfolio project', icon: <Briefcase className="h-4 w-4" />, show: content },
                { to: '/admin/articles/new', label: 'Write article', icon: <PenSquare className="h-4 w-4" />, show: content },
                { to: '/admin/media', label: 'Upload images', icon: <Upload className="h-4 w-4" />, show: content },
                { to: '/admin/newsletter/campaigns/new', label: 'New newsletter', icon: <Mail className="h-4 w-4" />, show: session.isManager },
                { to: '/admin/content', label: 'Edit website text', icon: <Settings2 className="h-4 w-4" />, show: session.isManager },
                { to: '/admin/enquiries', label: 'View enquiries', icon: <Inbox className="h-4 w-4" />, show: session.isManager },
              ]
                .filter((a) => a.show)
                .map((a) => (
                  <Link key={a.to} to={a.to} className="flex items-center gap-2 rounded-md border border-line px-3 py-2.5 text-[13px] font-medium text-navy-900 hover:border-brand-600 hover:text-brand-700">
                    <span className="text-brand-600">{a.icon}</span>
                    {a.label}
                  </Link>
                ))}
            </div>
          </Card>

          {session.isManager && (
            <Card title="Newsletter">
              <dl className="grid grid-cols-2 gap-y-2 text-sm">
                <dt className="text-ink-muted">Active subscribers</dt>
                <dd className="text-right font-medium tabular-nums">{n(data?.subscribers.active)}</dd>
                <dt className="text-ink-muted">New in 30 days</dt>
                <dd className="text-right font-medium tabular-nums">{n(data?.subscribers.newLast30)}</dd>
                <dt className="text-ink-muted">Unsubscribed</dt>
                <dd className="text-right font-medium tabular-nums">{n(data?.subscribers.unsubscribed)}</dd>
              </dl>
              <p className="mt-3 border-t border-line pt-3 text-[13px] text-ink-muted">
                {data?.campaigns.lastSent
                  ? `Last newsletter: “${data.campaigns.lastSent.subject}” — ${data.campaigns.lastSent.sentCount} delivered to the provider, ${fmtDate(data.campaigns.lastSent.completedAt)}.`
                  : 'No newsletter has been sent yet.'}
              </p>
            </Card>
          )}

          <Card title="Recent activity">
            {!data ? (
              <SkeletonRows rows={4} />
            ) : !data.activity?.length ? (
              <p className="text-sm text-ink-muted">Changes made in the CMS will be listed here.</p>
            ) : (
              <ol className="space-y-3">
                {data.activity.map((a) => {
                  const { thing, verb } = activityText(a);
                  const link = activityLink(a);
                  return (
                    <li key={a.id} className="text-[13px] leading-snug">
                      <p className="text-ink">
                        <span className="text-ink-muted">{thing.charAt(0).toUpperCase() + thing.slice(1)} {verb}: </span>
                        {(() => {
                          const label = a.entityType === 'website_content' ? SECTION_TITLES[a.entityLabel] || a.entityLabel : a.entityLabel;
                          return link ? <Link to={link} className="font-medium text-navy-900 hover:text-brand-700">{label}</Link> : <span className="font-medium text-navy-900">{label}</span>;
                        })()}
                      </p>
                      <p className="mt-0.5 text-[12px] text-ink-subtle" title={fmtDate(a.createdAt, true)}>
                        {timeAgo(a.createdAt)}
                        {a.actorEmail ? ` · ${a.actorEmail}` : a.action === 'received' ? ' · website' : ''}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
