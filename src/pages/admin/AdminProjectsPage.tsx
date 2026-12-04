/**
 * =====================================================================
 * ADMIN — PROJECTS / PORTFOLIO
 * =====================================================================
 * Table of all projects with search, category/status filters, sorting,
 * pagination and row actions (view, edit, publish, unpublish, archive,
 * feature, recycle bin, restore, permanent delete).
 * =====================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  Eye,
  EyeOff,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  StarOff,
  Trash2,
  Globe,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Btn,
  EmptyState,
  PageHeader,
  Pagination,
  SearchInput,
  SelectInput,
  SkeletonRows,
  Tabs,
  fmtDate,
  timeAgo,
} from '../../admin/ui';
import { ActionMenu } from '../../admin/ui/menu';
import { useConfirm, useToast } from '../../admin/ui/feedback';
import {
  type Project,
  type ProjectCategory,
  type ProjectListQuery,
  deleteProjectPermanently,
  listProjectCategories,
  listProjects,
  restoreProject,
  setFeatured,
  setVisibility,
  setWorkStatus,
  trashProject,
} from '../../admin/lib/projects';

const PAGE_SIZE = 10;

export const VisibilityBadge: React.FC<{ p: Pick<Project, 'visibility' | 'projectStatus' | 'deletedAt'> }> = ({ p }) => {
  if (p.deletedAt) return <Badge tone="red">In recycle bin</Badge>;
  if (p.visibility === 'published' && p.projectStatus !== 'archived') return <Badge tone="green">Published</Badge>;
  if (p.visibility === 'published') return <Badge tone="amber">Published · hidden (archived)</Badge>;
  return <Badge tone="neutral">Draft</Badge>;
};

export const workStatusLabel: Record<Project['projectStatus'], string> = {
  completed: 'Completed',
  in_progress: 'In progress',
  archived: 'Archived',
};

export const AdminProjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [categories, setCategories] = useState<ProjectCategory[]>([]);
  const [query, setQuery] = useState<ProjectListQuery>({ view: 'active', search: '', categoryId: 'all', status: 'all', sort: 'newest', page: 1, pageSize: PAGE_SIZE });
  const [rows, setRows] = useState<Project[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [counts, setCounts] = useState({ active: 0, trash: 0 });

  useEffect(() => {
    listProjectCategories().then(setCategories).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await listProjects(query);
      setRows(r.items);
      setTotal(r.total);
      const [a, t] = await Promise.all([
        listProjects({ view: 'active', page: 1, pageSize: 1 }),
        listProjects({ view: 'trash', page: 1, pageSize: 1 }),
      ]);
      setCounts({ active: a.total, trash: t.total });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = window.setTimeout(load, query.search ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [load, query.search]);

  const set = (p: Partial<ProjectListQuery>) => setQuery((q) => ({ ...q, page: 1, ...p }));

  const run = async (p: Project, fn: () => Promise<void>, success: string, detail?: string) => {
    setBusy(p.id);
    try {
      await fn();
      toast.success(success, detail);
      await load();
    } catch (e: any) {
      toast.error('Action failed', e.message);
    } finally {
      setBusy(null);
    }
  };

  const publish = (p: Project) => {
    if (!p.coverImageUrl || !p.shortDescription) {
      toast.error('Not ready to publish', 'Add a cover image and a short description first (open the project to edit it).');
      return;
    }
    run(p, () => setVisibility(p.id, 'published'), 'Project published', p.projectStatus === 'archived' ? 'It stays hidden while archived.' : 'It is now visible on /projects.');
  };

  const actionsFor = (p: Project) =>
    query.view === 'trash'
      ? [
          { label: 'Restore as draft', icon: <RotateCcw className="h-4 w-4" />, onSelect: () => run(p, () => restoreProject(p.id), 'Project restored', 'It was restored as a draft.') },
          'divider' as const,
          {
            label: 'Delete permanently',
            icon: <Trash2 className="h-4 w-4" />,
            tone: 'danger' as const,
            onSelect: async () => {
              const ok = await confirm({
                title: 'Delete this project permanently?',
                message: (
                  <>
                    <strong>{p.title}</strong> and its gallery list will be removed forever. Images stay in the media library. This cannot be undone.
                  </>
                ),
                confirmLabel: 'Delete permanently',
                tone: 'danger',
                requireText: 'DELETE',
              });
              if (ok) run(p, () => deleteProjectPermanently(p.id), 'Project deleted permanently');
            },
          },
        ]
      : [
          { label: 'Edit', icon: <Pencil className="h-4 w-4" />, onSelect: () => navigate(`/admin/projects/${p.id}/edit`) },
          { label: 'Preview', icon: <Eye className="h-4 w-4" />, onSelect: () => navigate(`/admin/projects/${p.id}/preview`) },
          {
            label: 'View on website',
            icon: <ExternalLink className="h-4 w-4" />,
            hidden: !(p.visibility === 'published' && p.projectStatus !== 'archived'),
            onSelect: () => window.open(`/projects/${p.slug}`, '_blank', 'noopener'),
          },
          'divider' as const,
          { label: 'Publish', icon: <Globe className="h-4 w-4" />, hidden: p.visibility === 'published', onSelect: () => publish(p) },
          {
            label: 'Unpublish',
            icon: <EyeOff className="h-4 w-4" />,
            hidden: p.visibility !== 'published',
            onSelect: () => run(p, () => setVisibility(p.id, 'draft'), 'Project unpublished', 'It no longer appears on the website.'),
          },
          {
            label: p.isFeatured ? 'Remove from featured' : 'Mark as featured',
            icon: p.isFeatured ? <StarOff className="h-4 w-4" /> : <Star className="h-4 w-4" />,
            onSelect: () => run(p, () => setFeatured(p.id, !p.isFeatured), p.isFeatured ? 'Removed from featured' : 'Marked as featured'),
          },
          {
            label: 'Archive',
            icon: <Archive className="h-4 w-4" />,
            hidden: p.projectStatus === 'archived',
            onSelect: () => run(p, () => setWorkStatus(p.id, 'archived'), 'Project archived', 'Archived projects are hidden from the website.'),
          },
          {
            label: 'Unarchive (mark completed)',
            icon: <ArchiveRestore className="h-4 w-4" />,
            hidden: p.projectStatus !== 'archived',
            onSelect: () => run(p, () => setWorkStatus(p.id, 'completed'), 'Project unarchived'),
          },
          'divider' as const,
          {
            label: 'Move to recycle bin',
            icon: <Trash2 className="h-4 w-4" />,
            tone: 'danger' as const,
            onSelect: async () => {
              const ok = await confirm({
                title: 'Move to recycle bin?',
                message: (
                  <>
                    <strong>{p.title}</strong> will be unpublished and moved to the recycle bin. You can restore it later.
                  </>
                ),
                confirmLabel: 'Move to recycle bin',
                tone: 'danger',
              });
              if (ok) run(p, () => trashProject(p.id), 'Moved to recycle bin', 'Restore it from the Recycle bin tab.');
            },
          },
        ];

  const filtersActive = Boolean(query.search) || query.categoryId !== 'all' || query.status !== 'all';

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Publish completed work to the Projects page of the website. Only published projects that are not archived are visible to visitors."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Projects' }]}
        actions={
          <Btn variant="primary" to="/admin/projects/new" icon={<Plus className="h-4 w-4" />}>
            Add project
          </Btn>
        }
      />

      <Tabs
        tabs={[
          { id: 'active', label: 'All projects', count: counts.active },
          { id: 'trash', label: 'Recycle bin', count: counts.trash },
        ]}
        active={query.view}
        onChange={(v) => set({ view: v as ProjectListQuery['view'] })}
      />

      <div className="rounded-lg border border-line bg-white">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-[1fr_200px_200px_180px]">
          <SearchInput value={query.search || ''} onChange={(v) => set({ search: v })} placeholder="Search by title or client" label="Search projects" />
          <SelectInput
            label="Filter by category"
            value={query.categoryId}
            onChange={(e) => set({ categoryId: e.target.value })}
            options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
          />
          <SelectInput
            label="Filter by status"
            value={query.status}
            onChange={(e) => set({ status: e.target.value as ProjectListQuery['status'] })}
            options={[
              { value: 'all', label: 'All statuses' },
              { value: 'published', label: 'Published' },
              { value: 'draft', label: 'Draft' },
              { value: 'completed', label: 'Completed' },
              { value: 'in_progress', label: 'In progress' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
          <SelectInput
            label="Sort"
            value={query.sort}
            onChange={(e) => set({ sort: e.target.value as ProjectListQuery['sort'] })}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
              { value: 'updated', label: 'Recently updated' },
              { value: 'title', label: 'Title A–Z' },
            ]}
          />
        </div>

        {error && <Alert className="m-4">{error}</Alert>}

        {loading && rows.length === 0 ? (
          <SkeletonRows />
        ) : rows.length === 0 ? (
          query.view === 'trash' ? (
            <EmptyState icon={<Trash2 className="h-6 w-6" />} title="The recycle bin is empty">
              Projects you move to the recycle bin appear here and can be restored.
            </EmptyState>
          ) : filtersActive ? (
            <EmptyState icon={<Briefcase className="h-6 w-6" />} title="No projects match these filters" action={<Btn onClick={() => set({ search: '', categoryId: 'all', status: 'all' })}>Clear filters</Btn>} />
          ) : (
            <EmptyState
              icon={<Briefcase className="h-6 w-6" />}
              title="No projects yet"
              action={
                <Btn variant="primary" to="/admin/projects/new" icon={<Plus className="h-4 w-4" />}>
                  Add your first project
                </Btn>
              }
            >
              Add a completed project with photos, the problem you solved and the results. Save it as a draft until you are ready to publish.
            </EmptyState>
          )
        ) : (
          <>
            {/* Desktop table */}
            <div className={`relative hidden overflow-x-auto md:block ${loading ? 'opacity-60' : ''}`}>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-ink-subtle">
                  <tr>
                    <th scope="col" className="px-4 py-3">Project</th>
                    <th scope="col" className="px-4 py-3">Category</th>
                    <th scope="col" className="px-4 py-3">Completed</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Updated</th>
                    <th scope="col" className="px-4 py-3 text-right"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((p) => (
                    <tr key={p.id} className={busy === p.id ? 'opacity-50' : 'hover:bg-slate-50/60'}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {p.coverImageUrl ? (
                            <img src={p.coverImageUrl} alt="" className="h-11 w-16 flex-shrink-0 rounded object-cover bg-slate-100" />
                          ) : (
                            <div className="flex h-11 w-16 flex-shrink-0 items-center justify-center rounded bg-slate-100 text-[10px] text-slate-400">No image</div>
                          )}
                          <div className="min-w-0">
                            <Link to={query.view === 'trash' ? '#' : `/admin/projects/${p.id}/edit`} className="font-medium text-navy-900 hover:text-brand-700 hover:underline">
                              {p.title}
                            </Link>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-subtle">
                              <span className="truncate">/projects/{p.slug}</span>
                              {p.isFeatured && (
                                <span className="inline-flex items-center gap-0.5 text-amber-700">
                                  <Star className="h-3 w-3 fill-current" /> Featured
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-muted">{p.category?.name || '—'}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-ink-muted">{fmtDate(p.completionDate)}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <VisibilityBadge p={p} />
                          <span className="text-xs text-ink-subtle">{workStatusLabel[p.projectStatus]}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-ink-muted" title={fmtDate(p.updatedAt, true)}>
                        {timeAgo(p.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <ActionMenu label={`Actions for ${p.title}`} actions={actionsFor(p)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="divide-y divide-line md:hidden">
              {rows.map((p) => (
                <li key={p.id} className={`flex gap-3 p-4 ${busy === p.id ? 'opacity-50' : ''}`}>
                  {p.coverImageUrl ? (
                    <img src={p.coverImageUrl} alt="" className="h-16 w-20 flex-shrink-0 rounded object-cover bg-slate-100" />
                  ) : (
                    <div className="h-16 w-20 flex-shrink-0 rounded bg-slate-100" />
                  )}
                  <div className="min-w-0 flex-1">
                    <Link to={query.view === 'trash' ? '#' : `/admin/projects/${p.id}/edit`} className="block font-medium leading-snug text-navy-900">
                      {p.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink-subtle">
                      {p.category?.name || 'No category'} · {workStatusLabel[p.projectStatus]}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <VisibilityBadge p={p} />
                      {p.isFeatured && <Badge tone="amber">Featured</Badge>}
                    </div>
                  </div>
                  <ActionMenu label={`Actions for ${p.title}`} actions={actionsFor(p)} />
                </li>
              ))}
            </ul>
            <Pagination page={query.page} pageSize={PAGE_SIZE} total={total} onPage={(page) => setQuery((q) => ({ ...q, page }))} />
          </>
        )}
      </div>
    </div>
  );
};
