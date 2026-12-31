/**
 * =====================================================================
 * PROJECTS — PUBLIC DATA ACCESS
 * =====================================================================
 * Reads the portfolio from public.projects. Visibility is enforced by
 * Row Level Security: visitors only ever receive projects that are
 * published, not archived and not in the recycle bin. The same filters are
 * applied here explicitly so a signed-in administrator browsing the public
 * site also sees exactly what visitors see.
 * =====================================================================
 */
import { supabase, isSupabaseConfigured } from './supabase';

export type ProjectVisibility = 'draft' | 'published';
export type ProjectWorkStatus = 'completed' | 'in_progress' | 'archived';

export interface ProjectCategory {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
}

export interface ProjectGalleryImage {
  id?: string;
  url: string;
  alt: string;
  caption?: string;
  mediaId?: string | null;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  categoryId: string | null;
  category: ProjectCategory | null;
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
  /** Public source-code link (e.g. GitHub), if any. */
  repositoryUrl: string;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  gallery: ProjectGalleryImage[];
}

export const PROJECT_COLUMNS =
  '*, category:project_categories(id,name,slug,sort_order), gallery:project_images(id,image_url,alt_text,caption,media_id,sort_order)';

export function rowToProject(r: any): Project {
  const gallery = Array.isArray(r.gallery)
    ? [...r.gallery]
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((g) => ({ id: g.id, url: g.image_url, alt: g.alt_text || '', caption: g.caption || '', mediaId: g.media_id }))
    : [];
  return {
    id: r.id,
    title: r.title || '',
    slug: r.slug || '',
    shortDescription: r.short_description || '',
    fullDescription: r.full_description || '',
    categoryId: r.category_id ?? null,
    category: r.category ? { id: r.category.id, name: r.category.name, slug: r.category.slug, sortOrder: r.category.sort_order ?? 0 } : null,
    clientName: r.client_name || '',
    showClient: Boolean(r.show_client),
    location: r.location || '',
    completionDate: r.completion_date ?? null,
    projectStatus: r.project_status || 'completed',
    visibility: r.visibility || 'draft',
    technologies: Array.isArray(r.technologies) ? r.technologies : [],
    services: Array.isArray(r.services) ? r.services : [],
    challenges: r.challenges || '',
    solution: r.solution || '',
    outcomes: r.outcomes || '',
    isFeatured: Boolean(r.is_featured),
    coverMediaId: r.cover_media_id ?? null,
    coverImageUrl: r.cover_image_url || '',
    coverImageAlt: r.cover_image_alt || '',
    externalUrl: r.external_url || '',
    repositoryUrl: r.repository_url || '',
    seoTitle: r.seo_title || '',
    seoDescription: r.seo_description || '',
    publishedAt: r.published_at ?? null,
    deletedAt: r.deleted_at ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    gallery,
  };
}

/** Published portfolio, featured first, then most recently completed. */
export async function fetchPublishedProjects(): Promise<Project[]> {
  if (!isSupabaseConfigured() || !supabase) return [];
  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_COLUMNS)
    .eq('visibility', 'published')
    .neq('project_status', 'archived')
    .is('deleted_at', null)
    .order('is_featured', { ascending: false })
    .order('completion_date', { ascending: false, nullsFirst: false })
    .order('published_at', { ascending: false });
  if (error) {
    console.warn('[projects] could not load published projects:', error.message);
    return [];
  }
  return (data || []).map(rowToProject);
}

export async function fetchPublishedProjectBySlug(slug: string): Promise<Project | null> {
  if (!isSupabaseConfigured() || !supabase || !/^[a-z0-9-]{1,200}$/.test(slug)) return null;
  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_COLUMNS)
    .eq('slug', slug)
    .eq('visibility', 'published')
    .neq('project_status', 'archived')
    .is('deleted_at', null)
    .maybeSingle();
  if (error) {
    console.warn('[projects] could not load project:', error.message);
    return null;
  }
  return data ? rowToProject(data) : null;
}

/** Outcomes are stored as one result per line. */
export const outcomeLines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);

/** Long text fields are plain text; blank lines separate paragraphs. */
export const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export const formatCompletion = (iso: string | null) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '';
