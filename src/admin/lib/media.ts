/**
 * =====================================================================
 * KJT CMS — MEDIA SERVICE
 * =====================================================================
 * Images are stored in Supabase Storage (bucket "cms-media", public read,
 * administrator-only write) and catalogued in public.media_files.
 * Nothing is ever stored as base64 inside database records.
 *
 * Upload pipeline
 *  1. Validate type (JPG/PNG/WebP/AVIF/GIF) and size (≤ 10 MB) in the
 *     browser — Storage enforces the same rules again on the server.
 *  2. Optimise: large JPG/PNG/WebP images are resized to at most 2400 px
 *     and re-encoded as WebP (quality 0.86). The original is kept when the
 *     optimised version would not be smaller.
 *  3. Upload with XMLHttpRequest so real progress can be shown.
 *  4. Record the file in media_files. If that fails, the uploaded object is
 *     removed again so no orphaned files are left behind.
 * =====================================================================
 */
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../lib/supabase';
import { db, check, friendlyError } from './db';

export const MEDIA_BUCKET = 'cms-media';
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
export const ACCEPT_ATTR = '.jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif';
const MAX_DIMENSION = 2400;

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  altText: string;
  caption: string;
  sizeBytes: number | null;
  mimeType: string | null;
  width: number | null;
  height: number | null;
  folder: string;
  storageBucket: string | null;
  storagePath: string | null;
  createdAt: string;
}

export interface MediaUsage {
  entity_type: 'project' | 'project_gallery' | 'article' | 'website_content';
  entity_id: string;
  label: string;
  is_public: boolean;
}

const rowToMedia = (r: any): MediaItem => ({
  id: r.id,
  name: r.name,
  url: r.url,
  altText: r.alt_text || '',
  caption: r.caption || '',
  sizeBytes: r.size_bytes ?? null,
  mimeType: r.mime_type ?? null,
  width: r.width ?? null,
  height: r.height ?? null,
  folder: r.folder || 'general',
  storageBucket: r.storage_bucket ?? null,
  storagePath: r.storage_path ?? null,
  createdAt: r.created_at,
});

export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type.toLowerCase())) {
    return `"${file.name}" is not a supported image. Use JPG, PNG, WebP, AVIF or GIF.`;
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `"${file.name}" is ${(file.size / 1048576).toFixed(1)} MB — the limit is 10 MB.`;
  }
  return null;
}

async function readDimensions(blob: Blob): Promise<{ width: number; height: number } | null> {
  try {
    const bmp = await createImageBitmap(blob);
    const d = { width: bmp.width, height: bmp.height };
    bmp.close();
    return d;
  } catch {
    return null;
  }
}

/** Resize/re-encode large raster images for the web; returns the original when that is better. */
export async function optimiseImage(file: File): Promise<{ blob: Blob; type: string; ext: string; width: number | null; height: number | null }> {
  const type = file.type.toLowerCase();
  const extOf = (t: string) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif' } as Record<string, string>)[t] || 'img';
  const dims = await readDimensions(file);
  const original = { blob: file as Blob, type, ext: extOf(type), width: dims?.width ?? null, height: dims?.height ?? null };

  // GIF (may be animated) and AVIF (already efficient) are uploaded unchanged.
  if (!dims || !['image/jpeg', 'image/png', 'image/webp'].includes(type)) return original;
  const needsResize = Math.max(dims.width, dims.height) > MAX_DIMENSION;
  if (!needsResize && file.size < 400 * 1024) return original;

  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(dims.width, dims.height));
    const w = Math.round(dims.width * scale);
    const h = Math.round(dims.height * scale);
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return original;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.86));
    if (!blob || blob.type !== 'image/webp') return original;
    if (!needsResize && blob.size >= file.size) return original;
    return { blob, type: 'image/webp', ext: 'webp', width: w, height: h };
  } catch {
    return original;
  }
}

function safeBaseName(name: string): string {
  return (
    name
      .replace(/\.[^.]+$/, '')
      .normalize('NFKD')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
      .slice(0, 60) || 'image'
  );
}

function uploadWithProgress(path: string, blob: Blob, contentType: string, token: string, onProgress?: (p: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${MEDIA_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('cache-control', 'max-age=31536000');
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        let message = `Upload failed (HTTP ${xhr.status}).`;
        try {
          const body = JSON.parse(xhr.responseText);
          message = body.message || body.error || message;
        } catch {
          /* keep default */
        }
        reject(new Error(friendlyError({ message })));
      }
    };
    xhr.onerror = () => reject(new Error('Network error — the image could not be uploaded.'));
    xhr.send(blob);
  });
}

export interface UploadOptions {
  folder?: 'projects' | 'articles' | 'website' | 'general';
  altText?: string;
  onProgress?: (percent: number) => void;
  onStage?: (stage: 'optimising' | 'uploading' | 'saving') => void;
}

export async function uploadImage(file: File, opts: UploadOptions = {}): Promise<MediaItem> {
  const invalid = validateImageFile(file);
  if (invalid) throw new Error(invalid);
  const client = db();
  const { data: sess } = await client.auth.getSession();
  const token = sess.session?.access_token;
  if (!token) throw new Error('Your session has expired. Please sign in again.');

  opts.onStage?.('optimising');
  const opt = await optimiseImage(file);
  if (opt.blob.size > MAX_UPLOAD_BYTES) throw new Error(`"${file.name}" is still larger than 10 MB after optimisation.`);

  const folder = opts.folder || 'general';
  const now = new Date();
  const rand = crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 10);
  const path = `${folder}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${safeBaseName(file.name)}-${rand}.${opt.ext}`;

  opts.onStage?.('uploading');
  await uploadWithProgress(path, opt.blob, opt.type, token, opts.onProgress);
  const publicUrl = client.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;

  opts.onStage?.('saving');
  const id = `media-${crypto.randomUUID()}`;
  const res = await client
    .from('media_files')
    .insert({
      id,
      name: `${safeBaseName(file.name)}.${opt.ext}`,
      url: publicUrl,
      alt_text: (opts.altText || '').slice(0, 300),
      size_bytes: opt.blob.size,
      mime_type: opt.type,
      width: opt.width,
      height: opt.height,
      folder,
      storage_bucket: MEDIA_BUCKET,
      storage_path: path,
      uploaded_by: sess.session?.user.id,
    })
    .select()
    .single();
  if (res.error) {
    await client.storage.from(MEDIA_BUCKET).remove([path]).catch(() => undefined);
    throw new Error(friendlyError(res.error, 'The image was uploaded but could not be added to the media library.'));
  }
  return rowToMedia(res.data);
}

export interface MediaQuery {
  search?: string;
  folder?: string;
  page?: number;
  pageSize?: number;
}

export async function listMedia(q: MediaQuery = {}): Promise<{ items: MediaItem[]; total: number }> {
  const page = q.page || 1;
  const size = q.pageSize || 24;
  let query = db().from('media_files').select('*', { count: 'exact' }).order('created_at', { ascending: false });
  if (q.search?.trim()) {
    const s = q.search.trim().replace(/[%,()]/g, ' ');
    query = query.or(`name.ilike.%${s}%,alt_text.ilike.%${s}%`);
  }
  if (q.folder && q.folder !== 'all') query = query.eq('folder', q.folder);
  const res = await query.range((page - 1) * size, page * size - 1);
  const data = check(res);
  return { items: (data || []).map(rowToMedia), total: res.count || 0 };
}

export async function updateMediaDetails(id: string, patch: { altText?: string; caption?: string; name?: string }): Promise<MediaItem> {
  const update: Record<string, unknown> = {};
  if (patch.altText !== undefined) update.alt_text = patch.altText.slice(0, 300);
  if (patch.caption !== undefined) update.caption = patch.caption;
  if (patch.name !== undefined) update.name = patch.name.slice(0, 255);
  const data = check(await db().from('media_files').update(update).eq('id', id).select().single());
  return rowToMedia(data);
}

export async function getMediaUsage(item: Pick<MediaItem, 'id' | 'url'>): Promise<MediaUsage[]> {
  return (check(await db().rpc('media_usage', { p_url: item.url, p_media_id: item.id })) as MediaUsage[]) || [];
}

/**
 * Deletes a library image. The database refuses if the image is still used
 * (trigger media_files_prevent_delete_in_use), so content can never break.
 * The storage object is removed only after the record is gone.
 */
export async function deleteMedia(item: MediaItem): Promise<void> {
  check(await db().from('media_files').delete().eq('id', item.id));
  if (item.storageBucket && item.storagePath) {
    const { error } = await db().storage.from(item.storageBucket).remove([item.storagePath]);
    if (error) console.warn('[media] record deleted but storage object remains:', error.message);
  }
}
