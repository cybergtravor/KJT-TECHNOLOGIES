/**
 * KJT CMS — project portfolio administration (create, edit, publish,
 * unpublish, archive, recycle bin, restore, permanent delete).
 * Every write is authorised by Row Level Security (is_admin()).
 */
import { db, check, friendlyError } from './db';
import {
  PROJECT_COLUMNS,
  rowToProject,
  type Project,
  type ProjectCategory,
  type ProjectGalleryImage,
  type ProjectVisibility,
  type ProjectWorkStatus,
} from '../../lib/projectsPublic';

export type { Project, ProjectCategory, ProjectGalleryImage };

export interface ProjectInput {
  title: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  categoryId: string | null;
  clientName: string;
  showClient: boolean;
  location: string;
  completionDate: string | null;
  projectStatus: ProjectWorkStatus;
  visibility: ProjectVisibility;
  technologies: string[];
  services: string[];
  challenges: string;
  solution: string;
  outcomes: string;
  isFeatured: boolean;
  coverMediaId: string | null;
  coverImageUrl: string;
  coverImageAlt: string;
  externalUrl: string;
  repositoryUrl: string;
  seoTitle: string;
  seoDescription: string;
  gallery: ProjectGalleryImage[];
}

export type ProjectListView = 'active' | 'trash';
export interface ProjectListQuery {
  view: ProjectListView;
  search?: string;
  categoryId?: string;
  status?: 'all' | 'published' | 'draft' | ProjectWorkStatus;
  sort?: 'newest' | 'oldest' | 'updated' | 'title';
  page: number;
  pageSize: number;
}

export async function listProjectCategories(): Promise<ProjectCategory[]> {
  const data = check(await db().from('project_categories').select('id,name,slug,sort_order').order('sort_order').order('name'));
  return (data || []).map((c: any) => ({ id: c.id, name: c.name, slug: c.slug, sortOrder: c.sort_order }));
}

export async function createProjectCategory(name: string): Promise<ProjectCategory> {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 120);
  const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (clean.length < 2 || !slug) throw new Error('Enter a category name of at least 2 characters.');
  const data = check(await db().from('project_categories').insert({ name: clean, slug, sort_order: 999 }).select().single());
  return { id: data.id, name: data.name, slug: data.slug, sortOrder: data.sort_order };
}

export async function listProjects(q: ProjectListQuery): Promise<{ items: Project[]; total: number }> {
  let query = db().from('projects').select(PROJECT_COLUMNS, { count: 'exact' });
  query = q.view === 'trash' ? query.not('deleted_at', 'is', null) : query.is('deleted_at', null);
  if (q.search?.trim()) {
    const s = q.search.trim().replace(/[%,()]/g, ' ');
    query = query.or(`title.ilike.%${s}%,client_name.ilike.%${s}%,slug.ilike.%${s}%`);
  }
  if (q.categoryId && q.categoryId !== 'all') query = query.eq('category_id', q.categoryId);
  if (q.status === 'published' || q.status === 'draft') query = query.eq('visibility', q.status);
  else if (q.status && q.status !== 'all') query = query.eq('project_status', q.status);
  switch (q.sort) {
    case 'oldest':
      query = query.order('created_at', { ascending: true });
      break;
    case 'updated':
      query = query.order('updated_at', { ascending: false });
      break;
    case 'title':
      query = query.order('title', { ascending: true });
      break;
    default:
      query = query.order('created_at', { ascending: false });
  }
  const res = await query.range((q.page - 1) * q.pageSize, q.page * q.pageSize - 1);
  const data = check(res);
  return { items: (data || []).map(rowToProject), total: res.count || 0 };
}

export async function getProject(id: string): Promise<Project | null> {
  const data = check(await db().from('projects').select(PROJECT_COLUMNS).eq('id', id).maybeSingle());
  return data ? rowToProject(data) : null;
}

export async function isSlugTaken(slug: string, exceptId?: string): Promise<boolean> {
  let q = db().from('projects').select('id').eq('slug', slug);
  if (exceptId) q = q.neq('id', exceptId);
  const data = check(await q.limit(1));
  return (data || []).length > 0;
}

const toRow = (p: ProjectInput) => ({
  title: p.title.trim(),
  slug: p.slug.trim(),
  short_description: p.shortDescription.trim(),
  full_description: p.fullDescription.trim(),
  category_id: p.categoryId || null,
  client_name: p.clientName.trim() || null,
  show_client: p.showClient && Boolean(p.clientName.trim()),
  location: p.location.trim() || null,
  completion_date: p.completionDate || null,
  project_status: p.projectStatus,
  visibility: p.visibility,
  technologies: p.technologies,
  services: p.services,
  challenges: p.challenges.trim() || null,
  solution: p.solution.trim() || null,
  outcomes: p.outcomes.trim() || null,
  is_featured: p.isFeatured,
  cover_media_id: p.coverMediaId || null,
  cover_image_url: p.coverImageUrl || null,
  cover_image_alt: p.coverImageAlt.trim() || null,
  external_url: p.externalUrl.trim() || null,
  repository_url: p.repositoryUrl.trim() || null,
  seo_title: p.seoTitle.trim() || null,
  seo_description: p.seoDescription.trim() || null,
});

/** Insert or update a project and replace its gallery. Returns the saved project. */
export async function saveProject(input: ProjectInput, id?: string): Promise<Project> {
  const client = db();
  const row = toRow(input);
  let savedId = id;
  if (id) {
    check(await client.from('projects').update(row).eq('id', id).select('id').single(), 'The project could not be saved.');
  } else {
    const data = check(await client.from('projects').insert(row).select('id').single(), 'The project could not be created.');
    savedId = data.id;
  }
  const gallery = input.gallery.map((g) => ({
    image_url: g.url,
    alt_text: g.alt.trim(),
    caption: (g.caption || '').trim(),
    media_id: g.mediaId || '',
  }));
  const { error } = await client.rpc('replace_project_gallery', { p_project_id: savedId, p_images: gallery });
  if (error) throw new Error(`The project was saved, but the gallery could not be updated: ${friendlyError(error)}`);
  const saved = await getProject(savedId!);
  if (!saved) throw new Error('The project was saved but could not be reloaded.');
  return saved;
}

export async function setVisibility(id: string, visibility: ProjectVisibility): Promise<void> {
  check(await db().from('projects').update({ visibility }).eq('id', id).select('id').single());
}

export async function setWorkStatus(id: string, projectStatus: ProjectWorkStatus): Promise<void> {
  check(await db().from('projects').update({ project_status: projectStatus }).eq('id', id).select('id').single());
}

export async function setFeatured(id: string, isFeatured: boolean): Promise<void> {
  check(await db().from('projects').update({ is_featured: isFeatured }).eq('id', id).select('id').single());
}

/** Move to the recycle bin (also unpublishes so it can never reappear by accident). */
export async function trashProject(id: string): Promise<void> {
  check(await db().from('projects').update({ deleted_at: new Date().toISOString(), visibility: 'draft' }).eq('id', id).select('id').single());
}

/** Restore from the recycle bin as a draft — publish again deliberately. */
export async function restoreProject(id: string): Promise<void> {
  check(await db().from('projects').update({ deleted_at: null }).eq('id', id).select('id').single());
}

/** Permanently delete (only allowed from the recycle bin). Gallery rows cascade; library images stay. */
export async function deleteProjectPermanently(id: string): Promise<void> {
  check(await db().from('projects').delete().eq('id', id).not('deleted_at', 'is', null).select('id').single(), 'Only projects in the recycle bin can be deleted permanently.');
}

export const emptyProject = (): ProjectInput => ({
  title: '',
  slug: '',
  shortDescription: '',
  fullDescription: '',
  categoryId: null,
  clientName: '',
  showClient: false,
  location: '',
  completionDate: null,
  projectStatus: 'completed',
  visibility: 'draft',
  technologies: [],
  services: [],
  challenges: '',
  solution: '',
  outcomes: '',
  isFeatured: false,
  coverMediaId: null,
  coverImageUrl: '',
  coverImageAlt: '',
  externalUrl: '',
  repositoryUrl: '',
  seoTitle: '',
  seoDescription: '',
  gallery: [],
});

export const projectToInput = (p: Project): ProjectInput => ({
  title: p.title,
  slug: p.slug,
  shortDescription: p.shortDescription,
  fullDescription: p.fullDescription,
  categoryId: p.categoryId,
  clientName: p.clientName,
  showClient: p.showClient,
  location: p.location,
  completionDate: p.completionDate,
  projectStatus: p.projectStatus,
  visibility: p.visibility,
  technologies: p.technologies,
  services: p.services,
  challenges: p.challenges,
  solution: p.solution,
  outcomes: p.outcomes,
  isFeatured: p.isFeatured,
  coverMediaId: p.coverMediaId,
  coverImageUrl: p.coverImageUrl,
  coverImageAlt: p.coverImageAlt,
  externalUrl: p.externalUrl,
  repositoryUrl: p.repositoryUrl,
  seoTitle: p.seoTitle,
  seoDescription: p.seoDescription,
  gallery: p.gallery.map((g) => ({ url: g.url, alt: g.alt, caption: g.caption, mediaId: g.mediaId })),
});
