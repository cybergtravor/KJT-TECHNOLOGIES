/**
 * KJT CMS — business and finance part of the dashboard. Every figure is
 * counted from the database for the signed-in user's role (RLS decides
 * what each role can read); nothing is estimated or invented.
 */
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronRight, FileClock, FolderKanban, ListChecks, Wallet } from 'lucide-react';
import { Alert, Card, SkeletonRows, StatTile } from '../ui';
import { useAdminSession } from '../session';
import { type Engagement, type Stage, type Task, type TeamMember, listEngagements, listStages, listTasks, listTeam } from '../lib/business';
import { type FinanceSummary, financeSummary } from '../lib/documents';
import { formatMoney } from '../../documents/model';
import { TaskList } from './BusinessForms';

export const BusinessDashboard: React.FC = () => {
  const session = useAdminSession();
  const [fin, setFin] = useState<FinanceSummary | null>(null);
  const [engagements, setEngagements] = useState<Engagement[] | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const fail = (e: Error) => setError(e.message);
    if (session.can.finance) financeSummary().then(setFin).catch(fail);
    listEngagements({ status: 'active' }).then(setEngagements).catch(fail);
    listStages().then(setStages).catch(() => undefined);
    listTasks({ assignedTo: session.userId, open: true }).then(setTasks).catch(fail);
    listTeam().then(setTeam).catch(() => undefined);
  }, [session.can.finance, session.userId]);

  const now = Date.now();
  const overdueTasks = (tasks || []).filter((t) => t.due_at && new Date(t.due_at).getTime() < now).length;
  const attention: Array<{ text: string; to: string }> = [];
  if (fin?.overdueCount) attention.push({ text: `${fin.overdueCount} overdue invoice${fin.overdueCount === 1 ? '' : 's'} — ${formatMoney(fin.overdue, fin.currency)} unpaid`, to: '/admin/documents?tab=overdue' });
  if (fin?.pendingApproval && session.can.manager) attention.push({ text: `${fin.pendingApproval} document${fin.pendingApproval === 1 ? '' : 's'} waiting for your approval`, to: '/admin/documents?tab=pending_approval' });
  if (overdueTasks) attention.push({ text: `${overdueTasks} of your tasks ${overdueTasks === 1 ? 'is' : 'are'} overdue`, to: '/admin/tasks' });

  return (
    <section aria-label="Business overview" className="space-y-6">
      {error && <Alert title="Some business figures could not be loaded">{error}</Alert>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {session.can.finance && (
          <>
            <StatTile label="Outstanding invoices" value={fin ? formatMoney(fin.outstanding, fin.currency) : '—'} hint={fin ? `${fin.openInvoices} open` : ' '} icon={<Wallet className="h-4 w-4" />} to="/admin/documents?tab=open" tone={fin?.overdueCount ? 'attention' : 'default'} />
            <StatTile label="Received this month" value={fin ? formatMoney(fin.paidThisMonth, fin.currency) : '—'} hint={fin ? `${fin.receiptsThisMonth} receipt${fin.receiptsThisMonth === 1 ? '' : 's'} issued` : ' '} icon={<Wallet className="h-4 w-4" />} to="/admin/payments" />
            <StatTile label="Open quotations" value={fin ? fin.quotationsOpen : '—'} hint={fin ? formatMoney(fin.quotationsValue, fin.currency) : ' '} icon={<FileClock className="h-4 w-4" />} to="/admin/documents?type=quotation" />
          </>
        )}
        <StatTile label="Active client projects" value={engagements ? engagements.length : '—'} icon={<FolderKanban className="h-4 w-4" />} to="/admin/engagements" />
        <StatTile label="My open tasks" value={tasks ? tasks.length : '—'} hint={overdueTasks ? `${overdueTasks} overdue` : ' '} icon={<ListChecks className="h-4 w-4" />} to="/admin/tasks" tone={overdueTasks ? 'attention' : 'default'} />
      </div>

      {attention.length > 0 && (
        <Card title="Needs attention">
          <ul className="divide-y divide-line">
            {attention.map((a) => (
              <li key={a.text}>
                <Link to={a.to} className="flex items-center gap-3 py-2.5 text-sm text-navy-900 hover:text-brand-700">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0 text-amber-600" aria-hidden="true" />
                  <span className="flex-1">{a.text}</span>
                  <ChevronRight className="h-4 w-4 text-ink-subtle" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Pipeline"
          description="Active client projects by stage"
          actions={
            <Link to="/admin/engagements" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline">
              Open board <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {!engagements ? (
            <SkeletonRows rows={4} />
          ) : engagements.length === 0 ? (
            <p className="text-sm text-ink-muted">No active client projects.</p>
          ) : (
            <ul className="space-y-2">
              {stages
                .filter((s) => engagements.some((g) => g.stage === s.code))
                .map((s) => {
                  const count = engagements.filter((g) => g.stage === s.code).length;
                  return (
                    <li key={s.code} className="flex items-center gap-3 text-sm">
                      <span className="w-36 flex-shrink-0 truncate text-ink-muted">{s.label}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <span className="block h-full rounded-full bg-brand-600" style={{ width: `${Math.max(6, (count / engagements.length) * 100)}%` }} />
                      </span>
                      <span className="w-6 text-right font-semibold tabular-nums">{count}</span>
                    </li>
                  );
                })}
            </ul>
          )}
        </Card>
        <Card
          title="My tasks"
          bodyClassName="p-0"
          actions={
            <Link to="/admin/tasks" className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline">
              All tasks <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {!tasks ? (
            <div className="p-4">
              <SkeletonRows rows={3} />
            </div>
          ) : (
            <TaskList tasks={tasks.slice(0, 6)} team={team} showContext onChange={(t) => setTasks((x) => (x || []).map((y) => (y.id === t.id ? t : y)).filter((y) => y.status !== 'done'))} />
          )}
        </Card>
      </div>
    </section>
  );
};
