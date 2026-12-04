/** ADMIN — preview a saved project (including drafts) in the public page layout. */
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Pencil, ExternalLink } from 'lucide-react';
import { Alert, Btn, PageHeader, Spinner } from '../../admin/ui';
import { getProject, type Project } from '../../admin/lib/projects';
import { ProjectDetailView } from '../../components/projects/ProjectDetailView';
import { VisibilityBadge } from './AdminProjectsPage';

export const AdminProjectPreviewPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProject(id!)
      .then((p) => (p ? setProject(p) : setError('Project not found.')))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Spinner label="Loading preview…" />;
  if (error || !project) return <Alert>{error || 'Project not found.'}</Alert>;
  const live = project.visibility === 'published' && project.projectStatus !== 'archived' && !project.deletedAt;

  return (
    <div>
      <PageHeader
        title="Project preview"
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin/dashboard' },
          { label: 'Projects', to: '/admin/projects' },
          { label: 'Preview' },
        ]}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Saved version of “{project.title}”. <VisibilityBadge p={project} />
          </span>
        }
        actions={
          <>
            <Btn variant="primary" to={`/admin/projects/${project.id}/edit`} icon={<Pencil className="h-4 w-4" />}>
              Edit
            </Btn>
            {live && (
              <Btn icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open(`/projects/${project.slug}`, '_blank', 'noopener')}>
                View live
              </Btn>
            )}
          </>
        }
      />
      <div className="overflow-hidden rounded-lg border border-line bg-white">
        <ProjectDetailView project={project} preview />
      </div>
    </div>
  );
};
