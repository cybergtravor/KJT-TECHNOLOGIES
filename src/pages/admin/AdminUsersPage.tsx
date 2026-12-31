/**
 * =====================================================================
 * ADMIN — USERS & ROLES (Super Administrator only)
 * =====================================================================
 * Gives existing Supabase Auth accounts a CMS role. Accounts themselves
 * are created in Supabase → Authentication (invite), so no passwords or
 * service keys ever pass through the browser. Rules enforced in the
 * database: only a super administrator can change roles, you cannot
 * demote or deactivate yourself, and one active super administrator
 * must always remain.
 * =====================================================================
 */
import React, { useEffect, useState } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { Alert, Badge, Btn, Card, Field, PageHeader, SelectInput, SkeletonRows, Toggle, inputClass } from '../../admin/ui';
import { useToast } from '../../admin/ui/feedback';
import { type AdminRole, ROLE_OPTIONS, roleDescription, roleLabel, useAdminSession } from '../../admin/session';
import { Dialog } from '../../admin/components/BusinessForms';
import { type TeamMember, addCmsUser, listTeam, updateCmsUser } from '../../admin/lib/business';

const EditDialog: React.FC<{ member: TeamMember | null; onClose: () => void; onSaved: () => void }> = ({ member, onClose, onSaved }) => {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [name, setName] = useState(member?.full_name || '');
  const [title, setTitle] = useState(member?.job_title || '');
  const [role, setRole] = useState(member?.role || 'staff');
  const [active, setActive] = useState(member?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setError('');
    if (!name.trim()) return setError('Enter the person’s full name.');
    if (!member && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Enter a valid email address.');
    setBusy(true);
    try {
      if (member) await updateCmsUser(member.id, role, active, name.trim(), title.trim() || null);
      else await addCmsUser(email.trim().toLowerCase(), name.trim(), role, title.trim() || undefined);
      toast.success(member ? 'User updated' : 'CMS access granted', member ? undefined : `${email} can now sign in to the CMS.`);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={member ? `Edit ${member.full_name}` : 'Give a user CMS access'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn type="submit" variant="primary" loading={busy}>
            {member ? 'Save' : 'Grant access'}
          </Btn>
        </>
      }
    >
      {error && <Alert>{error}</Alert>}
      {!member && (
        <>
          <Alert tone="blue" title="First create the account">
            Invite the person in Supabase → Authentication → Users (“Invite user”). Once the account exists, enter the same email here to give it a CMS role.
          </Alert>
          <Field label="Account email" htmlFor="u-email" required>
            <input id="u-email" type="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          </Field>
        </>
      )}
      {member?.email && <p className="text-sm text-ink-muted">{member.email}</p>}
      <Field label="Full name" htmlFor="u-name" required>
        <input id="u-name" className={inputClass} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Job title" htmlFor="u-title" optional>
        <input id="u-title" className={inputClass} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Role" htmlFor="u-role" help={roleDescription[role as AdminRole]}>
        <SelectInput id="u-role" value={role} onChange={(e) => setRole(e.target.value)} options={ROLE_OPTIONS.map((r) => ({ value: r.value, label: r.label }))} />
      </Field>
      {member && <Toggle checked={active} onChange={setActive} label="Account active" description="Inactive users cannot open the CMS. Their history is kept." />}
    </Dialog>
  );
};

export const AdminUsersPage: React.FC = () => {
  const session = useAdminSession();
  const [rows, setRows] = useState<TeamMember[] | null>(null);
  const [error, setError] = useState('');
  const [edit, setEdit] = useState<TeamMember | null | 'new'>(null);
  const load = () =>
    listTeam()
      .then(setRows)
      .catch((e) => {
        setRows([]);
        setError(e.message);
      });
  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Users & roles"
        description="Who can use the CMS and what each person can do. Permissions are enforced by the database, not only hidden in the menu."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Users & roles' }]}
        actions={
          <Btn variant="primary" icon={<UserPlus className="h-4 w-4" />} onClick={() => setEdit('new')}>
            Add user
          </Btn>
        }
      />
      {error && <Alert className="mb-4">{error}</Alert>}
      <Card bodyClassName="p-0">
        {rows === null ? (
          <SkeletonRows rows={3} />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-4 px-5 py-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 text-sm font-semibold text-white">
                  {m.full_name
                    .split(/\s+/)
                    .map((x) => x[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy-900">{m.full_name}</span>
                    {m.id === session.userId && <Badge tone="blue">You</Badge>}
                    {!m.is_active && <Badge tone="red">Inactive</Badge>}
                  </span>
                  <span className="block truncate text-[13px] text-ink-subtle">{[m.job_title, m.email].filter(Boolean).join(' · ')}</span>
                </span>
                <Badge tone={m.role === 'superadmin' ? 'cyan' : 'neutral'}>{roleLabel[m.role as AdminRole] || m.role}</Badge>
                <Btn size="sm" onClick={() => setEdit(m)}>
                  Edit
                </Btn>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="What each role can do" className="mt-6">
        <ul className="grid gap-3 sm:grid-cols-2">
          {ROLE_OPTIONS.map((r) => (
            <li key={r.value} className="flex gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-600" />
              <span>
                <span className="block text-sm font-semibold text-navy-900">{r.label}</span>
                <span className="text-[13px] text-ink-subtle">{roleDescription[r.value]}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
      {edit && (
        <EditDialog
          member={edit === 'new' ? null : edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            load();
          }}
        />
      )}
    </div>
  );
};

export default AdminUsersPage;
