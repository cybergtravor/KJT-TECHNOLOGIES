/**
 * =====================================================================
 * ADMIN — CLIENT PROJECTS (workflow pipeline + project page)
 * =====================================================================
 * Tracks every client job through the configurable workflow:
 * enquiry → review → quotation → approval → agreement → set-up → work in
 * progress → completion → handover → invoicing → payment → closed.
 * Stage changes are written to the client timeline by the database.
 * =====================================================================
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, FilePlus2, FolderKanban, LayoutGrid, List, ListPlus, Pencil, Plus } from 'lucide-react';
import { Alert, Badge, Btn, Card, EmptyState, PageHeader, SearchInput, SelectInput, SkeletonRows, Spinner, cx, fmtDate } from '../../admin/ui';
import { useToast } from '../../admin/ui/feedback';
import { useAdminSession } from '../../admin/session';
import { EngagementDialog, TaskDialog, TaskList, Timeline } from '../../admin/components/BusinessForms';
import {
  type Activity,
  type Client,
  type DocumentType,
  type Engagement,
  type Stage,
  type Task,
  type TeamMember,
  ENGAGEMENT_STATUS,
  PRIORITY,
  getEngagement,
  listActivities,
  listClients,
  listDocumentTypes,
  listEngagements,
  listStages,
  listTasks,
  listTeam,
  setEngagementStage,
} from '../../admin/lib/business';
import { type DocumentRow, listDocuments } from '../../admin/lib/documents';
import { formatMoney } from '../../documents/model';
import { DocStatusBadge, NewDocumentDialog } from './AdminDocumentsPage';

export const AdminEngagementsPage: React.FC = () => {
  const session = useAdminSession();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Engagement[] | null>(null);
  const [stages, setStages] = useState<Stage[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [error, setError] = useState('');
  const [view, setView] = useState<'board' | 'list'>(() => (localStorage.getItem('kjt_eng_view') as 'board' | 'list') || 'board');
  const [status, setStatus] = useState('active');
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(false);
  const canEdit = session.can.projects || session.can.finance;

  useEffect(() => localStorage.setItem('kjt_eng_view', view), [view]);
  useEffect(() => {
    listStages().then(setStages).catch((e) => setError(e.message));
    listTeam().then(setTeam).catch(() => undefined);
    if (canEdit) listClients().then(setClients).catch(() => undefined);
  }, [canEdit]);
  useEffect(() => {
    const t = window.setTimeout(() => {
      listEngagements({ status, search })
        .then(setRows)
        .catch((e) => {
          setRows([]);
          setError(e.message);
        });
    }, 250);
    return () => window.clearTimeout(t);
  }, [status, search]);

  const active = stages.filter((s) => s.is_active);
  const owner = (id: string | null) => team.find((t) => t.id === id)?.full_name;

  return (
    <div>
      <PageHeader
        title="Client projects"
        description="Every client job from first enquiry to final receipt. Move a project through the stages as work progresses."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Client projects' }]}
        actions={
          canEdit && (
            <Btn variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog(true)}>
              New project
            </Btn>
          )
        }
      />
      {error && (
        <Alert className="mb-4" title="Projects could not be loaded">
          {error}
        </Alert>
      )}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder="Title or reference…" className="sm:max-w-xs sm:flex-1" />
        <SelectInput
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="sm:w-44"
          options={[
            { value: '', label: 'All statuses' },
            { value: 'active', label: 'Active' },
            { value: 'on_hold', label: 'On hold' },
            { value: 'completed', label: 'Completed' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
        <div className="ml-auto inline-flex rounded-md border border-line bg-white p-0.5" role="group" aria-label="View">
          {(['board', 'list'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cx('inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-medium', view === v ? 'bg-navy-900 text-white' : 'text-ink-muted hover:text-navy-900')}
            >
              {v === 'board' ? <LayoutGrid className="h-4 w-4" /> : <List className="h-4 w-4" />} {v === 'board' ? 'Board' : 'List'}
            </button>
          ))}
        </div>
      </div>

      {rows === null ? (
        <Card bodyClassName="p-0">
          <SkeletonRows rows={5} />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={<FolderKanban className="h-6 w-6" />} title="No client projects" action={canEdit && <Btn variant="primary" onClick={() => setDialog(true)}>Create a project</Btn>}>
            Create a project for a client to track meetings, quotations, agreements, delivery, invoices and payments in one place.
          </EmptyState>
        </Card>
      ) : view === 'board' ? (
        <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex gap-3" style={{ minWidth: `${active.length * 15}rem` }}>
            {active.map((s) => {
              const items = rows.filter((r) => r.stage === s.code);
              return (
                <section key={s.code} aria-label={s.label} className="flex w-60 flex-shrink-0 flex-col rounded-lg bg-slate-100/70">
                  <h2 className="flex items-center justify-between px-3 py-2.5 text-[13px] font-semibold text-navy-900">
                    {s.label}
                    <span className="rounded bg-white px-1.5 text-xs text-ink-muted">{items.length}</span>
                  </h2>
                  <ul className="flex-1 space-y-2 px-2 pb-2">
                    {items.map((g) => (
                      <li key={g.id}>
                        <Link to={`/admin/engagements/${g.id}`} className="block rounded-md border border-line bg-white p-3 shadow-sm transition hover:border-brand-600">
                          <p className="text-sm font-semibold leading-snug text-navy-900">{g.title}</p>
                          <p className="mt-1 truncate text-[12px] text-ink-subtle">{g.client?.name}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-subtle">
                            <span className="font-mono">{g.reference}</span>
                            {g.priority !== 'normal' && <Badge tone={PRIORITY[g.priority].tone}>{PRIORITY[g.priority].label}</Badge>}
                            {g.status !== 'active' && <Badge tone={ENGAGEMENT_STATUS[g.status].tone}>{ENGAGEMENT_STATUS[g.status].label}</Badge>}
                            {g.due_date && <span>due {fmtDate(g.due_date)}</span>}
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <Card bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {rows.map((g) => (
              <li key={g.id}>
                <Link to={`/admin/engagements/${g.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-navy-900">{g.title}</span>
                    <span className="text-[13px] text-ink-subtle">
                      {g.reference} · {g.client?.name} · {stages.find((s) => s.code === g.stage)?.label}
                      {owner(g.owner_id) ? ` · ${owner(g.owner_id)}` : ''}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {g.estimated_value ? <span className="text-[13px] tabular-nums text-ink-muted">{formatMoney(Number(g.estimated_value), g.currency)}</span> : null}
                    <Badge tone={ENGAGEMENT_STATUS[g.status].tone}>{ENGAGEMENT_STATUS[g.status].label}</Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {dialog && (
        <EngagementDialog
          clients={clients}
          stages={stages}
          team={team}
          onClose={() => setDialog(false)}
          onSaved={(g) => {
            setDialog(false);
            navigate(`/admin/engagements/${g.id}`);
          }}
        />
      )}
    </div>
  );
};

export const AdminEngagementDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const session = useAdminSession();
  const toast = useToast();
  const [g, setG] = useState<Engagement | null>(null);
  const [error, setError] = useState('');
  const [stages, setStages] = useState<Stage[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [types, setTypes] = useState<DocumentType[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [dialog, setDialog] = useState<'edit' | 'task' | 'doc' | null>(null);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [moving, setMoving] = useState('');
  const canEdit = session.can.projects || session.can.finance;

  useEffect(() => {
    getEngagement(id).then(setG).catch((e) => setError(e.message));
    listStages().then(setStages).catch(() => undefined);
    listTeam().then(setTeam).catch(() => undefined);
    listTasks({ engagementId: id }).then(setTasks).catch(() => undefined);
    listActivities({ engagementId: id }).then(setActivities).catch(() => undefined);
    if (session.can.documents) {
      listDocuments({ engagementId: id, pageSize: 100 }).then((r) => setDocuments(r.rows)).catch(() => undefined);
      listDocumentTypes().then(setTypes).catch(() => undefined);
    }
    if (canEdit) listClients().then(setClients).catch(() => undefined);
  }, [id, session.can.documents, canEdit]);

  const typeMap = useMemo(() => new Map(types.map((t) => [t.code, t])), [types]);
  if (error) return <Alert title="Project not found">{error}</Alert>;
  if (!g) return <Spinner label="Loading project…" />;
  const flow = stages.filter((s) => s.is_active || s.code === g.stage);
  const idx = flow.findIndex((s) => s.code === g.stage);

  const move = async (code: string) => {
    setMoving(code);
    try {
      await setEngagementStage(g.id, code);
      setG({ ...g, stage: code });
      toast.success(`Moved to ${stages.find((s) => s.code === code)?.label}`);
      listActivities({ engagementId: id }).then(setActivities).catch(() => undefined);
    } catch (e) {
      toast.error('Stage not changed', (e as Error).message);
    } finally {
      setMoving('');
    }
  };

  return (
    <div>
      <PageHeader
        title={g.title}
        breadcrumbs={[{ label: 'Client projects', to: '/admin/engagements' }, { label: g.reference }]}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={ENGAGEMENT_STATUS[g.status].tone}>{ENGAGEMENT_STATUS[g.status].label}</Badge>
            <span className="font-mono">{g.reference}</span>
            <span>
              for{' '}
              <Link to={`/admin/clients/${g.client_id}`} className="font-medium text-brand-700 hover:underline">
                {g.client?.name}
              </Link>
            </span>
          </span>
        }
        actions={
          canEdit && (
            <>
              <Btn icon={<Pencil className="h-4 w-4" />} onClick={() => setDialog('edit')}>
                Edit
              </Btn>
              {session.can.documents && (
                <Btn variant="primary" icon={<FilePlus2 className="h-4 w-4" />} onClick={() => setDialog('doc')}>
                  New document
                </Btn>
              )}
            </>
          )
        }
      />

      <Card title="Workflow" className="mb-6">
        <ol className="flex flex-wrap gap-2" aria-label="Project stages">
          {flow.map((s, i) => {
            const done = i < idx;
            const current = i === idx;
            return (
              <li key={s.code}>
                <button
                  type="button"
                  disabled={!canEdit || current || !!moving}
                  onClick={() => move(s.code)}
                  aria-current={current ? 'step' : undefined}
                  title={s.description || undefined}
                  className={cx(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-medium transition',
                    current && 'border-brand-600 bg-brand-600 text-white',
                    done && 'border-emerald-200 bg-emerald-50 text-emerald-800',
                    !current && !done && 'border-line bg-white text-ink-muted',
                    canEdit && !current && 'hover:border-brand-600 hover:text-brand-700',
                    'disabled:cursor-default'
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : <span className="text-[11px] tabular-nums opacity-70">{i + 1}</span>}
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
        {canEdit && idx < flow.length - 1 && (
          <Btn className="mt-4" variant="primary" size="sm" loading={moving === flow[idx + 1]?.code} onClick={() => move(flow[idx + 1].code)}>
            Advance to “{flow[idx + 1]?.label}”
          </Btn>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {g.description && (
            <Card title="Description">
              <p className="whitespace-pre-line text-sm text-ink">{g.description}</p>
            </Card>
          )}
          <Card
            title="Tasks, meetings and deliverables"
            actions={
              canEdit && (
                <Btn size="sm" icon={<ListPlus className="h-4 w-4" />} onClick={() => setDialog('task')}>
                  Add
                </Btn>
              )
            }
            bodyClassName="p-0"
          >
            <TaskList
              tasks={tasks}
              team={team}
              onChange={(t) => setTasks((x) => x.map((y) => (y.id === t.id ? t : y)))}
              onEdit={(t) => setEditTask(t)}
              onDeleted={(tid) => setTasks((x) => x.filter((y) => y.id !== tid))}
            />
          </Card>
          <Card title="Project timeline" bodyClassName="p-0">
            <Timeline
              clientId={g.client_id}
              engagementId={g.id}
              activities={activities}
              onAdded={(a) => setActivities((x) => [a, ...x])}
              onDeleted={(aid) => setActivities((x) => x.filter((a) => a.id !== aid))}
            />
          </Card>
        </div>
        <div className="space-y-6">
          <Card title="Summary">
            <dl className="space-y-2.5 text-sm">
              {[
                ['Service', g.service],
                ['Project lead', team.find((t) => t.id === g.owner_id)?.full_name],
                ['Priority', PRIORITY[g.priority].label],
                ['Start', g.start_date ? fmtDate(g.start_date) : null],
                ['Due', g.due_date ? fmtDate(g.due_date) : null],
                ['Completed', g.completed_at ? fmtDate(g.completed_at) : null],
                ['Estimated value', g.estimated_value ? formatMoney(Number(g.estimated_value), g.currency) : null],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k as string} className="flex justify-between gap-3">
                    <dt className="text-ink-subtle">{k}</dt>
                    <dd className="text-right font-medium">{v}</dd>
                  </div>
                ))}
            </dl>
          </Card>
          {session.can.documents && (
            <Card title="Documents" bodyClassName="p-0">
              {documents.length === 0 ? (
                <p className="px-5 py-5 text-sm text-ink-subtle">No documents linked yet.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {documents.map((d) => (
                    <li key={d.id}>
                      <Link to={`/admin/documents/${d.id}`} className="flex items-center justify-between gap-2 px-5 py-2.5 hover:bg-slate-50">
                        <span>
                          <span className="font-mono text-[13px] font-semibold text-brand-700">{d.number}</span>
                          <span className="block text-[12px] text-ink-subtle">{typeMap.get(d.type_code)?.label}</span>
                        </span>
                        <DocStatusBadge status={d.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      </div>

      {dialog === 'edit' && (
        <EngagementDialog
          engagement={g}
          clients={clients.length ? clients : g.client ? ([{ id: g.client_id, name: g.client.name }] as Client[]) : []}
          stages={stages}
          team={team}
          onClose={() => setDialog(null)}
          onSaved={(e) => {
            setG(e);
            setDialog(null);
          }}
        />
      )}
      {(dialog === 'task' || editTask) && (
        <TaskDialog
          task={editTask}
          team={team}
          defaults={{ engagement_id: g.id, client_id: g.client_id }}
          onClose={() => {
            setDialog(null);
            setEditTask(null);
          }}
          onSaved={(t) => {
            setTasks((x) => (x.some((y) => y.id === t.id) ? x.map((y) => (y.id === t.id ? t : y)) : [...x, t]));
            setDialog(null);
            setEditTask(null);
          }}
        />
      )}
      {dialog === 'doc' && <NewDocumentDialog types={types} query={`client=${g.client_id}&engagement=${g.id}`} onClose={() => setDialog(null)} />}
    </div>
  );
};

export default AdminEngagementsPage;
