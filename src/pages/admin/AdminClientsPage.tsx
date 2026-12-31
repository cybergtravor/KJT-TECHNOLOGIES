/**
 * =====================================================================
 * ADMIN — CLIENTS (list + client profile)
 * =====================================================================
 * The client database used by projects and every business document.
 * The profile shows contact details, client projects, documents with
 * balances, open tasks and one timeline of notes, stage changes,
 * documents and payments (written automatically by the database).
 * =====================================================================
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Building2, FilePlus2, FolderPlus, ListPlus, Mail, Pencil, Phone, Plus, User, Users } from 'lucide-react';
import { Alert, Badge, Btn, Card, EmptyState, PageHeader, SearchInput, SelectInput, SkeletonRows, Spinner, cx, fmtDate } from '../../admin/ui';
import { useConfirm, useToast } from '../../admin/ui/feedback';
import { useAdminSession } from '../../admin/session';
import { ClientFormDialog } from '../../admin/components/ClientForm';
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
  archiveClient,
  getClient,
  listActivities,
  listClients,
  listDocumentTypes,
  listEngagements,
  listStages,
  listTasks,
  listTeam,
} from '../../admin/lib/business';
import { type DocumentRow, listDocuments } from '../../admin/lib/documents';
import { formatMoney } from '../../documents/model';
import { DocStatusBadge, NewDocumentDialog } from './AdminDocumentsPage';

const statusTone = { prospect: 'amber', active: 'green', inactive: 'neutral' } as const;

export const AdminClientsPage: React.FC = () => {
  const session = useAdminSession();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Client[] | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [dialog, setDialog] = useState(false);
  const canEdit = session.can.finance || session.can.projects;

  useEffect(() => {
    const t = window.setTimeout(() => {
      listClients({ search, status })
        .then((r) => {
          setRows(r);
          setError('');
        })
        .catch((e) => {
          setRows([]);
          setError(e.message);
        });
    }, 250);
    return () => window.clearTimeout(t);
  }, [search, status]);

  return (
    <div>
      <PageHeader
        title="Clients"
        description="Organisations and individuals KJT works with. Documents keep a frozen copy of the client details from the day they were issued."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Clients' }]}
        actions={
          canEdit && (
            <Btn variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog(true)}>
              New client
            </Btn>
          )
        }
      />
      {error && (
        <Alert className="mb-4" title="Clients could not be loaded">
          {error}
        </Alert>
      )}
      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-2 border-b border-line p-4 sm:flex-row">
          <SearchInput value={search} onChange={setSearch} placeholder="Name, email, phone or reference…" className="sm:max-w-sm sm:flex-1" />
          <SelectInput
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="sm:w-48"
            options={[
              { value: '', label: 'All statuses' },
              { value: 'prospect', label: 'Prospects' },
              { value: 'active', label: 'Active clients' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
        {rows === null ? (
          <SkeletonRows rows={6} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title={search || status ? 'No clients match' : 'No clients yet'} action={canEdit && <Btn variant="primary" onClick={() => setDialog(true)}>Add the first client</Btn>}>
            Clients are used for quotations, invoices, receipts and client projects.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((c) => (
              <li key={c.id}>
                <Link to={`/admin/clients/${c.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-slate-50 sm:px-5">
                  <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                    {c.kind === 'organisation' ? <Building2 className="h-5 w-5" /> : <User className="h-5 w-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-navy-900">{c.name}</span>
                      <Badge tone={statusTone[c.status]}>{c.status === 'active' ? 'Active' : c.status === 'prospect' ? 'Prospect' : 'Inactive'}</Badge>
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-ink-subtle">
                      {[c.contact_person, c.email, c.phone].filter(Boolean).join(' · ') || 'No contact details'}
                    </span>
                  </span>
                  <span className="hidden font-mono text-[12px] text-ink-subtle sm:block">{c.reference}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {dialog && (
        <ClientFormDialog
          onClose={() => setDialog(false)}
          onSaved={(c) => {
            setDialog(false);
            navigate(`/admin/clients/${c.id}`);
          }}
        />
      )}
    </div>
  );
};

export const AdminClientDetailPage: React.FC = () => {
  const { id = '' } = useParams();
  const session = useAdminSession();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [client, setClient] = useState<Client | null>(null);
  const [error, setError] = useState('');
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [types, setTypes] = useState<DocumentType[]>([]);
  const [dialog, setDialog] = useState<'edit' | 'project' | 'task' | 'doc' | null>(null);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const canEdit = session.can.finance || session.can.projects;

  useEffect(() => {
    getClient(id)
      .then(setClient)
      .catch((e) => setError(e.message));
    listEngagements({ clientId: id }).then(setEngagements).catch(() => undefined);
    listTasks({ clientId: id }).then(setTasks).catch(() => undefined);
    listActivities({ clientId: id }).then(setActivities).catch(() => undefined);
    listStages().then(setStages).catch(() => undefined);
    listTeam().then(setTeam).catch(() => undefined);
    if (session.can.documents) {
      listDocuments({ clientId: id, pageSize: 100 }).then((r) => setDocuments(r.rows)).catch(() => undefined);
      listDocumentTypes().then(setTypes).catch(() => undefined);
    }
  }, [id, session.can.documents]);

  const typeMap = useMemo(() => new Map(types.map((t) => [t.code, t])), [types]);
  const balance = documents
    .filter((d) => typeMap.get(d.type_code)?.accepts_payments && ['issued', 'sent', 'viewed', 'partially_paid', 'overdue'].includes(d.status))
    .reduce((s, d) => s + Number(d.balance), 0);
  const stageLabel = (code: string) => stages.find((s) => s.code === code)?.label || code;

  if (error) return <Alert title="Client not found">{error}</Alert>;
  if (!client) return <Spinner label="Loading client…" />;

  return (
    <div>
      <PageHeader
        title={client.name}
        breadcrumbs={[{ label: 'Clients', to: '/admin/clients' }, { label: client.reference }]}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone[client.status]}>{client.status}</Badge>
            <span className="font-mono">{client.reference}</span>
            {client.deleted_at && <Badge tone="red">Removed</Badge>}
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
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Card
            title="Client projects"
            actions={
              canEdit && (
                <Btn size="sm" icon={<FolderPlus className="h-4 w-4" />} onClick={() => setDialog('project')}>
                  New project
                </Btn>
              )
            }
            bodyClassName="p-0"
          >
            {engagements.length === 0 ? (
              <p className="px-5 py-6 text-sm text-ink-subtle">No projects yet. Create one to track this client from enquiry to receipt.</p>
            ) : (
              <ul className="divide-y divide-line">
                {engagements.map((g) => (
                  <li key={g.id}>
                    <Link to={`/admin/engagements/${g.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50">
                      <span>
                        <span className="block text-sm font-semibold text-navy-900">{g.title}</span>
                        <span className="text-[13px] text-ink-subtle">
                          {g.reference} · {stageLabel(g.stage)}
                          {g.due_date ? ` · due ${fmtDate(g.due_date)}` : ''}
                        </span>
                      </span>
                      <Badge tone={ENGAGEMENT_STATUS[g.status].tone}>{ENGAGEMENT_STATUS[g.status].label}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {session.can.documents && (
            <Card title="Documents" description={balance > 0 ? `Outstanding: ${formatMoney(balance, 'UGX')}` : undefined} bodyClassName="p-0">
              {documents.length === 0 ? (
                <p className="px-5 py-6 text-sm text-ink-subtle">No documents for this client.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {documents.map((d) => (
                    <li key={d.id}>
                      <Link to={`/admin/documents/${d.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50">
                        <span>
                          <span className="font-mono text-[13px] font-semibold text-brand-700">{d.number}</span>
                          <span className="block text-[13px] text-ink-subtle">
                            {typeMap.get(d.type_code)?.label} · {fmtDate(d.issue_date)}
                            {d.title ? ` · ${d.title}` : ''}
                          </span>
                        </span>
                        <span className="flex items-center gap-3">
                          {typeMap.get(d.type_code)?.is_financial && <span className="text-sm tabular-nums">{formatMoney(Number(d.total), d.currency)}</span>}
                          <DocStatusBadge status={d.status} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Card title="Timeline" description="Notes, calls and meetings, plus project, document and payment events recorded automatically." bodyClassName="p-0">
            <Timeline
              clientId={client.id}
              activities={activities}
              onAdded={(a) => setActivities((x) => [a, ...x])}
              onDeleted={(aid) => setActivities((x) => x.filter((a) => a.id !== aid))}
            />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Contact details">
            <dl className="space-y-3 text-sm">
              {client.contact_person && (
                <div>
                  <dt className="text-[12px] text-ink-subtle">Contact person</dt>
                  <dd className="font-medium">{client.contact_person}</dd>
                </div>
              )}
              {client.email && (
                <div>
                  <dt className="text-[12px] text-ink-subtle">Email</dt>
                  <dd>
                    <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 break-all text-brand-700 hover:underline">
                      <Mail className="h-3.5 w-3.5" /> {client.email}
                    </a>
                  </dd>
                </div>
              )}
              {(client.phone || client.alt_phone) && (
                <div>
                  <dt className="text-[12px] text-ink-subtle">Phone</dt>
                  {[client.phone, client.alt_phone].filter(Boolean).map((p) => (
                    <dd key={p}>
                      <a href={`tel:${p}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline">
                        <Phone className="h-3.5 w-3.5" /> {p}
                      </a>
                    </dd>
                  ))}
                </div>
              )}
              {(client.address || client.city) && (
                <div>
                  <dt className="text-[12px] text-ink-subtle">Address</dt>
                  <dd>{[client.address, client.city, client.country].filter(Boolean).join(', ')}</dd>
                </div>
              )}
              {client.tax_number && (
                <div>
                  <dt className="text-[12px] text-ink-subtle">TIN</dt>
                  <dd>{client.tax_number}</dd>
                </div>
              )}
              {client.industry && (
                <div>
                  <dt className="text-[12px] text-ink-subtle">Industry</dt>
                  <dd>{client.industry}</dd>
                </div>
              )}
              {client.notes && (
                <div>
                  <dt className="text-[12px] text-ink-subtle">Internal notes</dt>
                  <dd className="whitespace-pre-line">{client.notes}</dd>
                </div>
              )}
              <div>
                <dt className="text-[12px] text-ink-subtle">Added</dt>
                <dd>{fmtDate(client.created_at)}</dd>
              </div>
            </dl>
          </Card>
          <Card
            title="Tasks"
            actions={
              (session.can.projects || session.can.finance) && (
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
              showContext
              onChange={(t) => setTasks((x) => x.map((y) => (y.id === t.id ? t : y)))}
              onEdit={(t) => setEditTask(t)}
              onDeleted={(tid) => setTasks((x) => x.filter((y) => y.id !== tid))}
            />
          </Card>
          {session.can.manager && !client.deleted_at && (
            <Card title="Remove client">
              <p className="text-[13px] text-ink-subtle">Hides the client from lists. Existing documents keep their client details and numbers.</p>
              <Btn
                className={cx('mt-3 text-red-700')}
                variant="ghost"
                onClick={async () => {
                  if (!(await confirm({ title: `Remove ${client.name}?`, message: 'The client is hidden from lists. You can restore it later from the database.', confirmLabel: 'Remove', tone: 'danger' }))) return;
                  try {
                    await archiveClient(client.id);
                    toast.success('Client removed');
                    navigate('/admin/clients');
                  } catch (e) {
                    toast.error('Not removed', (e as Error).message);
                  }
                }}
              >
                Remove client
              </Btn>
            </Card>
          )}
        </div>
      </div>

      {dialog === 'edit' && (
        <ClientFormDialog
          client={client}
          onClose={() => setDialog(null)}
          onSaved={(c) => {
            setClient(c);
            setDialog(null);
          }}
        />
      )}
      {dialog === 'project' && (
        <EngagementDialog
          clients={[client]}
          stages={stages}
          team={team}
          defaults={{ client_id: client.id }}
          onClose={() => setDialog(null)}
          onSaved={(g) => {
            setDialog(null);
            navigate(`/admin/engagements/${g.id}`);
          }}
        />
      )}
      {(dialog === 'task' || editTask) && (
        <TaskDialog
          task={editTask}
          team={team}
          engagements={engagements}
          defaults={{ client_id: client.id }}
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
      {dialog === 'doc' && <NewDocumentDialog types={types} query={`client=${client.id}`} onClose={() => setDialog(null)} />}
    </div>
  );
};

export default AdminClientsPage;
