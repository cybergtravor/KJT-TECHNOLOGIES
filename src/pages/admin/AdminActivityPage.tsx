/**
 * ADMIN — ACTIVITY LOG. Read-only audit trail written by database
 * triggers (who created, changed or deleted what, and when). What each
 * role can see is decided by Row Level Security.
 */
import React, { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { Alert, Card, EmptyState, PageHeader, Pagination, SelectInput, SkeletonRows, fmtDate, timeAgo } from '../../admin/ui';
import { check, db } from '../../admin/lib/db';

interface LogRow {
  id: number;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_label: string | null;
  created_at: string;
}

const ENTITY: Record<string, string> = {
  article: 'Article',
  project: 'Portfolio project',
  media: 'Media',
  website_content: 'Website content',
  faq: 'FAQ',
  enquiry: 'Enquiry',
  product: 'Product',
  client: 'Client',
  engagement: 'Client project',
  document: 'Document',
  business_profile: 'Business profile',
};
const PAGE = 50;

export const AdminActivityPage: React.FC = () => {
  const [rows, setRows] = useState<LogRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [type, setType] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setRows(null);
    let q = db()
      .from('activity_log')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((page - 1) * PAGE, page * PAGE - 1);
    if (type) q = q.eq('entity_type', type);
    q.then(
      (res) => {
        try {
          setRows((check(res) || []) as LogRow[]);
          setTotal(res.count || 0);
        } catch (e) {
          setRows([]);
          setError((e as Error).message);
        }
      },
      (e) => setError(String(e))
    );
  }, [page, type]);

  return (
    <div>
      <PageHeader
        title="Activity log"
        description="An automatic, tamper-resistant record of changes made in the CMS."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Activity log' }]}
      />
      {error && <Alert className="mb-4">{error}</Alert>}
      <Card bodyClassName="p-0">
        <div className="border-b border-line p-4">
          <SelectInput
            label="Type"
            className="sm:w-60"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            options={[{ value: '', label: 'Everything' }, ...Object.entries(ENTITY).map(([value, label]) => ({ value, label }))]}
          />
        </div>
        {rows === null ? (
          <SkeletonRows rows={8} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<History className="h-6 w-6" />} title="No activity recorded" />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-3 text-sm">
                <span className="min-w-0">
                  <span className="font-medium text-navy-900">{r.actor_email || 'System'}</span> <span className="text-ink-muted">{r.action}</span>{' '}
                  <span className="text-ink-muted">{(ENTITY[r.entity_type] || r.entity_type).toLowerCase()}</span> <span className="font-medium">{r.entity_label}</span>
                </span>
                <time className="text-[12px] text-ink-subtle" dateTime={r.created_at} title={fmtDate(r.created_at, true)}>
                  {timeAgo(r.created_at)}
                </time>
              </li>
            ))}
          </ul>
        )}
        <Pagination page={page} pageSize={PAGE} total={total} onPage={setPage} />
      </Card>
    </div>
  );
};

export default AdminActivityPage;
