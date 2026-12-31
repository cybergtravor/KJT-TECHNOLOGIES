/** ADMIN — preview the saved founder-profile DRAFT exactly as visitors would see it. */
import React, { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Alert, Badge, Btn, PageHeader, Spinner, fmtDate } from '../../admin/ui';
import { useAdminSession } from '../../admin/session';
import { type FounderAdminState, loadFounderAdmin } from '../../admin/lib/founder';
import { type FounderRelated, fetchFounderRelated } from '../../lib/founder';
import { FounderView } from '../../components/founder/FounderView';

export const AdminFounderPreviewPage: React.FC = () => {
  const session = useAdminSession();
  const [state, setState] = useState<FounderAdminState | null>(null);
  const [related, setRelated] = useState<FounderRelated | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session.can.manager) return;
    loadFounderAdmin()
      .then(async (s) => {
        setState(s);
        setRelated(await fetchFounderRelated(s.draft));
      })
      .catch((e) => setError(e.message));
  }, [session.can.manager]);

  if (!session.can.manager) return <Alert tone="amber" title="Administrators only">Only administrators can preview the founder profile.</Alert>;
  if (error) return <Alert>{error}</Alert>;
  if (!state || !related) return <Spinner label="Loading preview…" />;
  return (
    <div>
      <PageHeader
        title="Founder profile — draft preview"
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Founder profile', to: '/admin/founder' }, { label: 'Preview' }]}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Saved draft from {state.draftUpdatedAt ? fmtDate(state.draftUpdatedAt, true) : '—'}.
            {state.isPublished ? (state.hasUnpublishedChanges ? <Badge tone="blue">Differs from the published page</Badge> : <Badge tone="green">Same as published</Badge>) : <Badge tone="amber">Not published</Badge>}
          </span>
        }
        actions={<Btn variant="primary" to="/admin/founder" icon={<Pencil className="h-4 w-4" />}>Back to editor</Btn>}
      />
      <div className="overflow-hidden rounded-lg border border-line bg-white">
        <FounderView content={state.draft} related={related} preview />
      </div>
    </div>
  );
};
