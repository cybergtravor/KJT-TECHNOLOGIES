/**
 * ADMIN — TASKS. "My tasks" for everyone; project managers and
 * administrators also see the whole team's open work.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ListChecks, Plus } from 'lucide-react';
import { Alert, Btn, Card, EmptyState, PageHeader, SkeletonRows, Tabs } from '../../admin/ui';
import { useAdminSession } from '../../admin/session';
import { TaskDialog, TaskList } from '../../admin/components/BusinessForms';
import { type Engagement, type Task, type TeamMember, listEngagements, listTasks, listTeam } from '../../admin/lib/business';

export const AdminTasksPage: React.FC = () => {
  const session = useAdminSession();
  const lead = session.can.projects || session.can.finance;
  const [tab, setTab] = useState(lead ? 'open' : 'mine');
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(false);
  const [edit, setEdit] = useState<Task | null>(null);

  useEffect(() => {
    listTeam().then(setTeam).catch(() => undefined);
    listEngagements({ status: 'active' }).then(setEngagements).catch(() => undefined);
  }, []);
  useEffect(() => {
    setTasks(null);
    listTasks({ assignedTo: tab === 'mine' ? session.userId : undefined, open: tab !== 'done' })
      .then((t) => setTasks(tab === 'done' ? t.filter((x) => x.status === 'done') : t))
      .catch((e) => {
        setTasks([]);
        setError(e.message);
      });
  }, [tab, session.userId]);

  const overdue = useMemo(() => (tasks || []).filter((t) => t.due_at && new Date(t.due_at).getTime() < Date.now() && t.status !== 'done').length, [tasks]);

  return (
    <div>
      <PageHeader
        title="Tasks"
        description={overdue ? `${overdue} overdue` : 'Meetings, deliverables, approvals and deadlines across client projects.'}
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Tasks' }]}
        actions={
          lead && (
            <Btn variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setDialog(true)}>
              New task
            </Btn>
          )
        }
      />
      {error && <Alert className="mb-4">{error}</Alert>}
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'mine', label: 'My tasks' },
          ...(lead ? [{ id: 'open', label: 'All open' }] : []),
          { id: 'done', label: 'Completed' },
        ]}
      />
      <Card bodyClassName="p-0">
        {tasks === null ? (
          <SkeletonRows rows={5} />
        ) : tasks.length === 0 ? (
          <EmptyState icon={<ListChecks className="h-6 w-6" />} title={tab === 'mine' ? 'Nothing assigned to you' : 'No tasks'}>
            Tasks are added from a client project or client profile, or here.
          </EmptyState>
        ) : (
          <TaskList
            tasks={tasks}
            team={team}
            showContext
            onChange={(t) => setTasks((x) => (x || []).map((y) => (y.id === t.id ? t : y)))}
            onEdit={setEdit}
            onDeleted={(id) => setTasks((x) => (x || []).filter((y) => y.id !== id))}
          />
        )}
      </Card>
      {(dialog || edit) && (
        <TaskDialog
          task={edit}
          team={team}
          engagements={engagements}
          onClose={() => {
            setDialog(false);
            setEdit(null);
          }}
          onSaved={(t) => {
            setTasks((x) => ((x || []).some((y) => y.id === t.id) ? (x || []).map((y) => (y.id === t.id ? t : y)) : [...(x || []), t]));
            setDialog(false);
            setEdit(null);
          }}
        />
      )}
    </div>
  );
};

export default AdminTasksPage;
