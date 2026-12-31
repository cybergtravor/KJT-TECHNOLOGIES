/**
 * KJT CMS — dialogs and small widgets shared by Clients, Client projects
 * and Tasks: project (engagement) form, task form, task list, timeline.
 */
import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CheckCircle2, Circle, FileText, MessageSquare, Phone, Trash2, Users, Wallet, X, Workflow, Mail } from 'lucide-react';
import { Alert, Badge, Btn, Field, SelectInput, cx, fmtDate, inputClass, timeAgo } from '../ui';
import { useConfirm, useToast } from '../ui/feedback';
import { useAdminSession } from '../session';
import {
  type Activity,
  type Client,
  type Engagement,
  type EngagementInput,
  type Stage,
  type Task,
  type TaskInput,
  type TeamMember,
  PRIORITY,
  TASK_KINDS,
  TASK_STATUS,
  addActivity,
  deleteActivity,
  deleteTask,
  saveEngagement,
  saveTask,
  setTaskStatus,
} from '../lib/business';

export const Dialog: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode; wide?: boolean; onSubmit?: () => void }> = ({
  title,
  onClose,
  children,
  footer,
  wide,
  onSubmit,
}) => {
  const id = useId();
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={id}>
      <div className="absolute inset-0 bg-navy-950/50" onClick={onClose} />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.();
        }}
        className={cx('relative max-h-[92vh] w-full overflow-y-auto rounded-t-xl bg-white shadow-xl sm:rounded-xl', wide ? 'max-w-2xl' : 'max-w-lg')}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-5 py-4">
          <h2 id={id} className="text-base font-semibold text-navy-900">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1.5 text-ink-muted hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-5">{children}</div>
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-line bg-white px-5 py-3">{footer}</div>
      </form>
    </div>
  );
};

// ---------------------------------------------------------------------
// Engagement (client project) form
// ---------------------------------------------------------------------
export const EngagementDialog: React.FC<{
  engagement?: Engagement | null;
  clients: Client[];
  stages: Stage[];
  team: TeamMember[];
  defaults?: Partial<EngagementInput>;
  onClose: () => void;
  onSaved: (e: Engagement) => void;
}> = ({ engagement, clients, stages, team, defaults, onClose, onSaved }) => {
  const toast = useToast();
  const [f, setF] = useState<EngagementInput>({
    client_id: engagement?.client_id || defaults?.client_id || '',
    title: engagement?.title || defaults?.title || '',
    description: engagement?.description || defaults?.description || '',
    service: engagement?.service || defaults?.service || '',
    stage: engagement?.stage || defaults?.stage || stages[0]?.code || 'enquiry',
    status: engagement?.status || 'active',
    priority: engagement?.priority || 'normal',
    owner_id: engagement?.owner_id || null,
    start_date: engagement?.start_date || null,
    due_date: engagement?.due_date || null,
    estimated_value: engagement?.estimated_value ?? null,
    currency: engagement?.currency || 'UGX',
    source_enquiry_id: engagement?.source_enquiry_id || defaults?.source_enquiry_id || null,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof EngagementInput>(k: K, v: EngagementInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    setError('');
    if (!f.client_id) return setError('Choose the client.');
    if (!f.title.trim()) return setError('Enter a project title.');
    if (f.due_date && f.start_date && f.due_date < f.start_date) return setError('The due date is before the start date.');
    setBusy(true);
    try {
      const e = await saveEngagement(f, engagement?.id);
      toast.success(engagement ? 'Project updated' : `Project ${e.reference} created`);
      onSaved(e);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog
      wide
      title={engagement ? `Edit ${engagement.reference}` : 'New client project'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn type="submit" variant="primary" loading={busy}>
            {engagement ? 'Save changes' : 'Create project'}
          </Btn>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Client" htmlFor="eng-client" required className="sm:col-span-2">
          <SelectInput id="eng-client" value={f.client_id} onChange={(e) => set('client_id', e.target.value)} options={[{ value: '', label: '— Choose a client —' }, ...clients.map((c) => ({ value: c.id, label: c.name }))]} />
        </Field>
        <Field label="Project title" htmlFor="eng-title" required className="sm:col-span-2">
          <input id="eng-title" className={inputClass} value={f.title} maxLength={250} onChange={(e) => set('title', e.target.value)} />
        </Field>
        <Field label="Service" htmlFor="eng-service" optional>
          <input id="eng-service" className={inputClass} value={f.service || ''} onChange={(e) => set('service', e.target.value)} placeholder="e.g. Website development" />
        </Field>
        <Field label="Stage" htmlFor="eng-stage">
          <SelectInput id="eng-stage" value={f.stage} onChange={(e) => set('stage', e.target.value)} options={stages.filter((s) => s.is_active || s.code === f.stage).map((s) => ({ value: s.code, label: s.label }))} />
        </Field>
        <Field label="Status" htmlFor="eng-status">
          <SelectInput
            id="eng-status"
            value={f.status}
            onChange={(e) => set('status', e.target.value as EngagementInput['status'])}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'on_hold', label: 'On hold' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </Field>
        <Field label="Priority" htmlFor="eng-priority">
          <SelectInput id="eng-priority" value={f.priority} onChange={(e) => set('priority', e.target.value as EngagementInput['priority'])} options={Object.entries(PRIORITY).map(([value, p]) => ({ value, label: p.label }))} />
        </Field>
        <Field label="Project lead" htmlFor="eng-owner" optional>
          <SelectInput id="eng-owner" value={f.owner_id || ''} onChange={(e) => set('owner_id', e.target.value || null)} options={[{ value: '', label: '— Unassigned —' }, ...team.filter((t) => t.is_active).map((t) => ({ value: t.id, label: t.full_name }))]} />
        </Field>
        <Field label="Estimated value" htmlFor="eng-value" optional>
          <div className="flex gap-2">
            <input id="eng-value" type="number" min="0" step="any" className={inputClass} value={f.estimated_value ?? ''} onChange={(e) => set('estimated_value', e.target.value === '' ? null : Number(e.target.value))} />
            <SelectInput aria-label="Currency" value={f.currency} onChange={(e) => set('currency', e.target.value)} options={['UGX', 'USD', 'KES', 'EUR', 'GBP'].map((c) => ({ value: c, label: c }))} className="w-24" />
          </div>
        </Field>
        <Field label="Start date" htmlFor="eng-start" optional>
          <input id="eng-start" type="date" className={inputClass} value={f.start_date || ''} onChange={(e) => set('start_date', e.target.value || null)} />
        </Field>
        <Field label="Due date" htmlFor="eng-due" optional>
          <input id="eng-due" type="date" className={inputClass} value={f.due_date || ''} onChange={(e) => set('due_date', e.target.value || null)} />
        </Field>
        <Field label="Description" htmlFor="eng-desc" optional className="sm:col-span-2">
          <textarea id="eng-desc" rows={4} className={inputClass} value={f.description || ''} onChange={(e) => set('description', e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
};

// ---------------------------------------------------------------------
// Task form
// ---------------------------------------------------------------------
export const TaskDialog: React.FC<{
  task?: Task | null;
  team: TeamMember[];
  engagements?: Engagement[];
  defaults?: Partial<TaskInput>;
  onClose: () => void;
  onSaved: (t: Task) => void;
}> = ({ task, team, engagements = [], defaults, onClose, onSaved }) => {
  const toast = useToast();
  const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
  const [f, setF] = useState<TaskInput>({
    engagement_id: task?.engagement_id ?? defaults?.engagement_id ?? null,
    client_id: task?.client_id ?? defaults?.client_id ?? null,
    title: task?.title || '',
    description: task?.description || '',
    kind: task?.kind || defaults?.kind || 'task',
    status: task?.status || 'todo',
    priority: task?.priority || 'normal',
    due_at: task?.due_at || null,
    assigned_to: task?.assigned_to ?? defaults?.assigned_to ?? null,
  });
  const [due, setDue] = useState(toLocal(task?.due_at || null));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof TaskInput>(k: K, v: TaskInput[K]) => setF((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    setError('');
    if (!f.title.trim()) return setError('Enter what needs to be done.');
    setBusy(true);
    try {
      const saved = await saveTask({ ...f, due_at: due ? new Date(due).toISOString() : null }, task?.id);
      toast.success(task ? 'Task updated' : 'Task added');
      onSaved(saved);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={task ? 'Edit task' : 'New task'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn type="submit" variant="primary" loading={busy}>
            {task ? 'Save' : 'Add task'}
          </Btn>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}
      <Field label="Title" htmlFor="task-title" required>
        <input id="task-title" className={inputClass} value={f.title} maxLength={250} onChange={(e) => set('title', e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="task-kind">
          <SelectInput id="task-kind" value={f.kind} onChange={(e) => set('kind', e.target.value as TaskInput['kind'])} options={TASK_KINDS.map((k) => ({ value: k.value, label: k.label }))} />
        </Field>
        <Field label="Priority" htmlFor="task-priority">
          <SelectInput id="task-priority" value={f.priority} onChange={(e) => set('priority', e.target.value as TaskInput['priority'])} options={Object.entries(PRIORITY).map(([value, p]) => ({ value, label: p.label }))} />
        </Field>
        <Field label={f.kind === 'meeting' ? 'Date and time' : 'Due'} htmlFor="task-due" optional>
          <input id="task-due" type="datetime-local" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
        <Field label="Assigned to" htmlFor="task-assignee" optional>
          <SelectInput id="task-assignee" value={f.assigned_to || ''} onChange={(e) => set('assigned_to', e.target.value || null)} options={[{ value: '', label: '— Unassigned —' }, ...team.filter((t) => t.is_active).map((t) => ({ value: t.id, label: t.full_name }))]} />
        </Field>
        {engagements.length > 0 && (
          <Field label="Client project" htmlFor="task-eng" optional className="sm:col-span-2">
            <SelectInput id="task-eng" value={f.engagement_id || ''} onChange={(e) => set('engagement_id', e.target.value || null)} options={[{ value: '', label: '— None —' }, ...engagements.map((g) => ({ value: g.id, label: `${g.reference} · ${g.title}` }))]} />
          </Field>
        )}
        {task && (
          <Field label="Status" htmlFor="task-status">
            <SelectInput id="task-status" value={f.status} onChange={(e) => set('status', e.target.value as TaskInput['status'])} options={Object.entries(TASK_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
          </Field>
        )}
      </div>
      <Field label="Details" htmlFor="task-desc" optional>
        <textarea id="task-desc" rows={3} className={inputClass} value={f.description || ''} onChange={(e) => set('description', e.target.value)} />
      </Field>
    </Dialog>
  );
};

// ---------------------------------------------------------------------
// Task list
// ---------------------------------------------------------------------
export const TaskList: React.FC<{ tasks: Task[]; team: TeamMember[]; onChange: (t: Task) => void; onEdit?: (t: Task) => void; onDeleted?: (id: string) => void; showContext?: boolean }> = ({
  tasks,
  team,
  onChange,
  onEdit,
  onDeleted,
  showContext,
}) => {
  const toast = useToast();
  const confirm = useConfirm();
  const session = useAdminSession();
  const name = (id: string | null) => team.find((t) => t.id === id)?.full_name;
  if (tasks.length === 0) return <p className="px-5 py-6 text-sm text-ink-subtle">No tasks.</p>;
  return (
    <ul className="divide-y divide-line">
      {tasks.map((t) => {
        const done = t.status === 'done';
        const overdue = !done && t.status !== 'cancelled' && t.due_at && new Date(t.due_at).getTime() < Date.now();
        const mayToggle = session.can.projects || session.can.finance || t.assigned_to === session.userId;
        return (
          <li key={t.id} className="flex items-start gap-3 px-5 py-3">
            <button
              type="button"
              disabled={!mayToggle}
              aria-label={done ? `Mark “${t.title}” as not done` : `Mark “${t.title}” as done`}
              className="mt-0.5 text-slate-400 hover:text-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={async () => {
                try {
                  onChange(await setTaskStatus(t.id, done ? 'todo' : 'done'));
                } catch (e) {
                  toast.error('Task not updated', (e as Error).message);
                }
              }}
            >
              {done ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5" />}
            </button>
            <div className="min-w-0 flex-1">
              <p className={cx('text-sm font-medium', done ? 'text-ink-subtle line-through' : 'text-navy-900')}>
                {onEdit && (session.can.projects || session.can.finance) ? (
                  <button type="button" className="text-left hover:text-brand-700 hover:underline" onClick={() => onEdit(t)}>
                    {t.title}
                  </button>
                ) : (
                  t.title
                )}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-subtle">
                <span className="capitalize">{t.kind}</span>
                {t.due_at && (
                  <span className={cx('inline-flex items-center gap-1', overdue && 'font-semibold text-red-700')}>
                    <CalendarClock className="h-3.5 w-3.5" /> {fmtDate(t.due_at, true)}
                  </span>
                )}
                {name(t.assigned_to) && <span>· {name(t.assigned_to)}</span>}
                {t.priority !== 'normal' && <Badge tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Badge>}
                {t.status === 'in_progress' && <Badge tone="blue">In progress</Badge>}
                {showContext && t.engagement && (
                  <Link to={`/admin/engagements/${t.engagement.id}`} className="text-brand-700 hover:underline">
                    {t.engagement.reference}
                  </Link>
                )}
                {showContext && t.client && !t.engagement && (
                  <Link to={`/admin/clients/${t.client.id}`} className="text-brand-700 hover:underline">
                    {t.client.name}
                  </Link>
                )}
              </p>
            </div>
            {onDeleted && session.can.projects && (
              <button
                type="button"
                aria-label={`Delete task “${t.title}”`}
                className="rounded p-1 text-slate-400 hover:text-red-600"
                onClick={async () => {
                  if (!(await confirm({ title: 'Delete this task?', confirmLabel: 'Delete', tone: 'danger' }))) return;
                  try {
                    await deleteTask(t.id);
                    onDeleted(t.id);
                  } catch (e) {
                    toast.error('Not deleted', (e as Error).message);
                  }
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
};

// ---------------------------------------------------------------------
// Timeline with note composer
// ---------------------------------------------------------------------
const activityIcon: Record<Activity['kind'], React.ComponentType<{ className?: string }>> = {
  note: MessageSquare,
  call: Phone,
  email: Mail,
  meeting: Users,
  stage_change: Workflow,
  document: FileText,
  payment: Wallet,
  system: Workflow,
};

export const Timeline: React.FC<{ clientId: string; engagementId?: string | null; activities: Activity[]; onAdded: (a: Activity) => void; onDeleted: (id: number) => void }> = ({
  clientId,
  engagementId,
  activities,
  onAdded,
  onDeleted,
}) => {
  const toast = useToast();
  const session = useAdminSession();
  const [kind, setKind] = useState<'note' | 'call' | 'email' | 'meeting'>('note');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async () => {
    if (!body.trim()) return;
    setBusy(true);
    try {
      onAdded(await addActivity({ client_id: clientId, engagement_id: engagementId || null, kind, body }));
      setBody('');
    } catch (e) {
      toast.error('Note not saved', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="border-b border-line p-4">
        <label htmlFor={`note-${clientId}`} className="sr-only">
          Add a note
        </label>
        <textarea id={`note-${clientId}`} rows={2} className={inputClass} placeholder="Add a note, call summary or meeting outcome…" value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <SelectInput
            aria-label="Note type"
            value={kind}
            onChange={(e) => setKind(e.target.value as typeof kind)}
            className="w-40"
            options={[
              { value: 'note', label: 'Note' },
              { value: 'call', label: 'Phone call' },
              { value: 'email', label: 'Email' },
              { value: 'meeting', label: 'Meeting' },
            ]}
          />
          <Btn size="sm" variant="primary" loading={busy} disabled={!body.trim()} onClick={add}>
            Add to timeline
          </Btn>
        </div>
      </div>
      {activities.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ink-subtle">Nothing recorded yet.</p>
      ) : (
        <ol className="relative px-5 py-4">
          {activities.map((a) => {
            const Icon = activityIcon[a.kind] || MessageSquare;
            const manual = ['note', 'call', 'email', 'meeting'].includes(a.kind);
            return (
              <li key={a.id} className="relative flex gap-3 pb-5 last:pb-0">
                <span className={cx('flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full', manual ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-600')}>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-line break-words text-sm text-ink">{a.body}</p>
                  <p className="mt-0.5 text-[12px] text-ink-subtle">
                    {a.created_by_name || 'System'} · <time dateTime={a.created_at} title={fmtDate(a.created_at, true)}>{timeAgo(a.created_at)}</time>
                  </p>
                </div>
                {manual && session.can.manager && (
                  <button
                    type="button"
                    aria-label="Delete note"
                    className="self-start rounded p-1 text-slate-400 hover:text-red-600"
                    onClick={() =>
                      deleteActivity(a.id).then(
                        () => onDeleted(a.id),
                        (e) => toast.error('Not deleted', e.message)
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};
