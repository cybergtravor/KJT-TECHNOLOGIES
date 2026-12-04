/**
 * =====================================================================
 * ADMIN — NEWSLETTER
 * =====================================================================
 * Subscribers: statistics, search, status filter, CSV export,
 * unsubscribe / resubscribe and permanent removal.
 * Campaigns: list of newsletter broadcasts with honest delivery status.
 * Subscriber email addresses are visible to managers only (RLS) and are
 * never exposed by any public endpoint.
 * =====================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Mail, MailPlus, Send, Trash2, UserCheck, UserMinus, Users, UserX } from 'lucide-react';
import {
  Alert,
  Badge,
  Btn,
  Card,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  SelectInput,
  SkeletonRows,
  StatTile,
  Tabs,
  fmtDate,
} from '../../admin/ui';
import { ActionMenu } from '../../admin/ui/menu';
import { useConfirm, useToast } from '../../admin/ui/feedback';
import {
  CAMPAIGN_STATUS,
  type Campaign,
  type Subscriber,
  type SubscriberQuery,
  type SubscriberStats,
  deleteSubscriber,
  exportSubscribersCsv,
  listCampaigns,
  listSubscribers,
  setSubscriberStatus,
  subscriberStats,
} from '../../admin/lib/newsletter';

const PAGE_SIZE = 25;

const SubscribersTab: React.FC<{ stats: SubscriberStats | null; onStatsChange: () => void }> = ({ stats, onStatsChange }) => {
  const toast = useToast();
  const confirm = useConfirm();
  const [query, setQuery] = useState<SubscriberQuery>({ search: '', status: 'active', sort: 'newest', page: 1, pageSize: PAGE_SIZE });
  const [rows, setRows] = useState<Subscriber[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await listSubscribers(query);
      setRows(r.items);
      setTotal(r.total);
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

  const set = (p: Partial<SubscriberQuery>) => setQuery((q) => ({ ...q, page: 1, ...p }));

  const changeStatus = async (s: Subscriber, status: Subscriber['status']) => {
    if (
      status === 'active' &&
      !(await confirm({
        title: 'Resubscribe this address?',
        message: `Only do this if ${s.email} has asked to receive the newsletter again.`,
        confirmLabel: 'Resubscribe',
      }))
    )
      return;
    try {
      const updated = await setSubscriberStatus(s.id, status);
      setRows((rs) => rs.map((r) => (r.id === s.id ? updated : r)));
      toast.success(status === 'active' ? 'Subscriber reactivated' : 'Subscriber unsubscribed', s.email);
      onStatsChange();
    } catch (e: any) {
      toast.error('Not changed', e.message);
    }
  };
  const remove = async (s: Subscriber) => {
    if (
      !(await confirm({
        title: 'Delete this subscriber permanently?',
        message: `${s.email} will be removed completely, including the record that they unsubscribed. To stop emails, unsubscribing is usually better.`,
        confirmLabel: 'Delete permanently',
        tone: 'danger',
      }))
    )
      return;
    try {
      await deleteSubscriber(s.id);
      setRows((rs) => rs.filter((r) => r.id !== s.id));
      setTotal((t) => t - 1);
      toast.success('Subscriber deleted');
      onStatsChange();
    } catch (e: any) {
      toast.error('Not deleted', e.message);
    }
  };

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <SearchInput className="md:max-w-sm" value={query.search || ''} onChange={(v) => set({ search: v })} placeholder="Search email address" />
        <SelectInput
          label="Filter by status"
          className="md:w-48"
          value={query.status}
          onChange={(e) => set({ status: e.target.value as SubscriberQuery['status'] })}
          options={[
            { value: 'active', label: `Active${stats ? ` (${stats.active})` : ''}` },
            { value: 'unsubscribed', label: `Unsubscribed${stats ? ` (${stats.unsubscribed})` : ''}` },
            { value: 'all', label: `All${stats ? ` (${stats.total})` : ''}` },
          ]}
        />
        <SelectInput
          label="Sort"
          className="md:w-44"
          value={query.sort}
          onChange={(e) => set({ sort: e.target.value as SubscriberQuery['sort'] })}
          options={[
            { value: 'newest', label: 'Newest first' },
            { value: 'oldest', label: 'Oldest first' },
            { value: 'email', label: 'Email A–Z' },
          ]}
        />
        <Btn
          className="md:ml-auto"
          icon={<Download className="h-4 w-4" />}
          loading={exporting}
          onClick={async () => {
            setExporting(true);
            try {
              const n = await exportSubscribersCsv(query.status);
              toast.success('Export ready', `${n} subscriber${n === 1 ? '' : 's'} exported to CSV.`);
            } catch (e: any) {
              toast.error('Export failed', e.message);
            } finally {
              setExporting(false);
            }
          }}
        >
          Export CSV
        </Btn>
      </div>
      {error && <Alert className="mb-4" title="Subscribers could not be loaded">{error}</Alert>}
      <Card bodyClassName="p-0">
        {loading && rows.length === 0 ? (
          <div className="p-4"><SkeletonRows rows={6} /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title={query.search ? 'No subscribers match your search' : 'No subscribers here yet'}>
            People who sign up through the newsletter forms on the website appear here.
          </EmptyState>
        ) : (
          <>
            <table className="hidden w-full text-sm md:table">
              <thead className="border-b border-line bg-slate-50 text-left text-[12px] font-medium uppercase tracking-wide text-ink-subtle">
                <tr>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Subscribed</th>
                  <th className="px-4 py-2.5">Unsubscribed</th>
                  <th className="px-4 py-2.5"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="max-w-[280px] truncate px-4 py-3 font-medium text-navy-900">{s.email}</td>
                    <td className="px-4 py-3"><Badge tone={s.status === 'active' ? 'green' : 'neutral'}>{s.status === 'active' ? 'Active' : 'Unsubscribed'}</Badge></td>
                    <td className="px-4 py-3 capitalize text-ink-muted">{s.source}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{fmtDate(s.subscribedAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-muted">{s.unsubscribedAt ? fmtDate(s.unsubscribedAt) : '—'}</td>
                    <td className="px-4 py-2 text-right">
                      <ActionMenu
                        label={`Actions for ${s.email}`}
                        actions={[
                          { label: 'Unsubscribe', icon: <UserMinus className="h-4 w-4" />, onSelect: () => changeStatus(s, 'unsubscribed'), hidden: s.status !== 'active' },
                          { label: 'Resubscribe', icon: <UserCheck className="h-4 w-4" />, onSelect: () => changeStatus(s, 'active'), hidden: s.status === 'active' },
                          'divider',
                          { label: 'Delete permanently', icon: <Trash2 className="h-4 w-4" />, tone: 'danger', onSelect: () => remove(s) },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-line md:hidden">
              {rows.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-navy-900">{s.email}</p>
                    <p className="mt-0.5 text-[12px] text-ink-subtle">
                      {s.status === 'active' ? 'Active' : 'Unsubscribed'} · since {fmtDate(s.subscribedAt)}
                    </p>
                  </div>
                  <ActionMenu
                    label={`Actions for ${s.email}`}
                    actions={[
                      { label: 'Unsubscribe', icon: <UserMinus className="h-4 w-4" />, onSelect: () => changeStatus(s, 'unsubscribed'), hidden: s.status !== 'active' },
                      { label: 'Resubscribe', icon: <UserCheck className="h-4 w-4" />, onSelect: () => changeStatus(s, 'active'), hidden: s.status === 'active' },
                      'divider',
                      { label: 'Delete permanently', icon: <Trash2 className="h-4 w-4" />, tone: 'danger', onSelect: () => remove(s) },
                    ]}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      <Pagination page={query.page} pageSize={PAGE_SIZE} total={total} onPage={(p) => setQuery((q) => ({ ...q, page: p }))} />
      <p className="mt-4 text-[13px] text-ink-subtle">
        Each email address can only be subscribed once — repeat sign-ups are merged automatically, and people who unsubscribe are never emailed again unless they sign up again.
      </p>
    </>
  );
};

const CampaignsTab: React.FC = () => {
  const [rows, setRows] = useState<Campaign[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    listCampaigns().then(setRows).catch((e) => setError(e.message));
  }, []);
  if (error) return <Alert title="Campaigns could not be loaded">{error}</Alert>;
  if (!rows) return <Card><SkeletonRows rows={4} /></Card>;
  if (!rows.length)
    return (
      <Card>
        <EmptyState icon={<Mail className="h-6 w-6" />} title="No newsletters yet" action={<Btn variant="primary" to="/admin/newsletter/campaigns/new" icon={<MailPlus className="h-4 w-4" />}>Write a newsletter</Btn>}>
          Write a newsletter, send yourself a test, then send it to all active subscribers.
        </EmptyState>
      </Card>
    );
  return (
    <Card bodyClassName="p-0">
      <ul className="divide-y divide-line">
        {rows.map((c) => {
          const meta = CAMPAIGN_STATUS[c.status];
          return (
            <li key={c.id}>
              <Link to={`/admin/newsletter/campaigns/${c.id}`} className="flex flex-col gap-1 px-4 py-3.5 hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-navy-900">{c.subject || 'Untitled newsletter'}</p>
                  <p className="text-[12px] text-ink-subtle">
                    {c.completedAt ? `Finished ${fmtDate(c.completedAt, true)}` : c.startedAt ? `Started ${fmtDate(c.startedAt, true)}` : `Last edited ${fmtDate(c.updatedAt, true)}`}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[13px] text-ink-muted">
                  {c.status !== 'draft' && (
                    <span className="tabular-nums">
                      {c.sentCount} sent{c.failedCount ? ` · ${c.failedCount} failed` : ''}
                    </span>
                  )}
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
};

export const AdminNewsletterPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'campaigns' ? 'campaigns' : 'subscribers';
  const [stats, setStats] = useState<SubscriberStats | null>(null);
  const [statsError, setStatsError] = useState('');
  const loadStats = useCallback(() => {
    subscriberStats()
      .then(setStats)
      .catch((e) => setStatsError(e.message));
  }, []);
  useEffect(loadStats, [loadStats]);

  return (
    <div>
      <PageHeader
        title="Newsletter"
        description="Manage subscribers and send newsletters. Subscriber details are private and visible only to administrators."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Newsletter' }]}
        actions={<Btn variant="primary" to="/admin/newsletter/campaigns/new" icon={<Send className="h-4 w-4" />}>New newsletter</Btn>}
      />
      {statsError && <Alert className="mb-4" title="Newsletter data could not be loaded">{statsError}</Alert>}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Active subscribers" value={stats?.active ?? '—'} icon={<Users className="h-4 w-4" />} />
        <StatTile label="New in last 30 days" value={stats?.newLast30 ?? '—'} icon={<MailPlus className="h-4 w-4" />} />
        <StatTile label="Unsubscribed" value={stats?.unsubscribed ?? '—'} icon={<UserX className="h-4 w-4" />} />
        <StatTile label="All sign-ups" value={stats?.total ?? '—'} icon={<Mail className="h-4 w-4" />} />
      </div>
      <Tabs
        active={tab}
        onChange={(id) => setParams(id === 'campaigns' ? { tab: 'campaigns' } : {}, { replace: true })}
        tabs={[
          { id: 'subscribers', label: 'Subscribers', count: stats?.total },
          { id: 'campaigns', label: 'Newsletters sent' },
        ]}
      />
      {tab === 'subscribers' ? <SubscribersTab stats={stats} onStatsChange={loadStats} /> : <CampaignsTab />}
    </div>
  );
};
