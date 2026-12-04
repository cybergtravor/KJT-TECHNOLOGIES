/**
 * =====================================================================
 * ADMIN — MEDIA LIBRARY
 * =====================================================================
 * Every image uploaded through the CMS (projects, articles, website
 * content) lives in Supabase Storage with a record in public.media_files.
 * From here administrators can upload, search, inspect, edit alt text and
 * captions, see where an image is used, and delete unused images.
 * Deleting an image that is still in use is refused by the database, so
 * published content can never lose its images.
 * =====================================================================
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, ImageIcon, Trash2, Upload, X } from 'lucide-react';
import {
  Alert,
  Badge,
  Btn,
  Card,
  EmptyState,
  Field,
  IconBtn,
  PageHeader,
  Pagination,
  SearchInput,
  SelectInput,
  Spinner,
  cx,
  fmtBytes,
  fmtDate,
  inputClass,
} from '../../admin/ui';
import { useConfirm, useToast } from '../../admin/ui/feedback';
import { DropZone, UploadQueue, useUploader, type Folder } from '../../admin/components/media';
import { type MediaItem, type MediaUsage, deleteMedia, getMediaUsage, listMedia, updateMediaDetails } from '../../admin/lib/media';

const PAGE_SIZE = 24;
const FOLDERS = [
  { value: 'all', label: 'All folders' },
  { value: 'projects', label: 'Projects' },
  { value: 'articles', label: 'Articles' },
  { value: 'website', label: 'Website content' },
  { value: 'general', label: 'General' },
];

const usageLink = (u: MediaUsage) =>
  u.entity_type === 'project' || u.entity_type === 'project_gallery'
    ? `/admin/projects/${u.entity_id}/edit`
    : u.entity_type === 'article'
    ? `/admin/articles/edit/${u.entity_id}`
    : '/admin/content';

const usageKind: Record<MediaUsage['entity_type'], string> = {
  project: 'Project cover',
  project_gallery: 'Project gallery',
  article: 'Article',
  website_content: 'Website content',
};

// ---------------------------------------------------------------------
// Details panel
// ---------------------------------------------------------------------
const DetailsPanel: React.FC<{ item: MediaItem; onClose: () => void; onChanged: (m: MediaItem) => void; onDeleted: (id: string) => void }> = ({
  item,
  onClose,
  onChanged,
  onDeleted,
}) => {
  const toast = useToast();
  const confirm = useConfirm();
  const [alt, setAlt] = useState(item.altText);
  const [caption, setCaption] = useState(item.caption);
  const [saving, setSaving] = useState(false);
  const [usage, setUsage] = useState<MediaUsage[] | null>(null);
  const [usageError, setUsageError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setAlt(item.altText);
    setCaption(item.caption);
    setUsage(null);
    setUsageError('');
    getMediaUsage(item)
      .then(setUsage)
      .catch((e) => setUsageError(e.message));
  }, [item]);

  const dirty = alt !== item.altText || caption !== item.caption;

  const save = async () => {
    setSaving(true);
    try {
      onChanged(await updateMediaDetails(item.id, { altText: alt.trim(), caption: caption.trim() }));
      toast.success('Image details saved');
    } catch (e: any) {
      toast.error('Could not save', e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'Delete this image?',
      message: `“${item.name}” will be removed from the library and from storage. This cannot be undone.`,
      confirmLabel: 'Delete image',
      tone: 'danger',
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await deleteMedia(item);
      toast.success('Image deleted');
      onDeleted(item.id);
    } catch (e: any) {
      toast.error('Image not deleted', e.message);
      getMediaUsage(item).then(setUsage).catch(() => undefined);
    } finally {
      setDeleting(false);
    }
  };

  const inUse = (usage?.length || 0) > 0;

  return (
    <Card
      title="Image details"
      actions={
        <IconBtn label="Close details" onClick={onClose}>
          <X className="h-4 w-4" />
        </IconBtn>
      }
    >
      <div className="space-y-5">
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-md border border-line bg-[repeating-conic-gradient(#f1f5f9_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
          <img src={item.url} alt={item.altText} className="mx-auto max-h-64 w-auto object-contain" />
        </a>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
          <dt className="text-ink-subtle">File name</dt>
          <dd className="min-w-0 break-all text-navy-900">{item.name}</dd>
          <dt className="text-ink-subtle">Dimensions</dt>
          <dd className="text-navy-900">{item.width && item.height ? `${item.width} × ${item.height} px` : 'Unknown'}</dd>
          <dt className="text-ink-subtle">File size</dt>
          <dd className="text-navy-900">{item.sizeBytes ? fmtBytes(item.sizeBytes) : 'Unknown'}</dd>
          <dt className="text-ink-subtle">Type</dt>
          <dd className="text-navy-900">{item.mimeType || 'Unknown'}</dd>
          <dt className="text-ink-subtle">Folder</dt>
          <dd className="capitalize text-navy-900">{item.folder}</dd>
          <dt className="text-ink-subtle">Uploaded</dt>
          <dd className="text-navy-900">{fmtDate(item.createdAt, true)}</dd>
        </dl>
        <div className="flex flex-wrap gap-2">
          <Btn
            size="sm"
            icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            onClick={() => {
              navigator.clipboard?.writeText(item.url).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
          >
            {copied ? 'Copied' : 'Copy link'}
          </Btn>
          <Btn size="sm" icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open(item.url, '_blank', 'noopener')}>Open</Btn>
        </div>

        <Field label="Alternative text" htmlFor="m-alt" help="Describe the image for people using screen readers and for search engines. Used as the default when this image is chosen.">
          <textarea id="m-alt" rows={2} className={inputClass} value={alt} maxLength={300} onChange={(e) => setAlt(e.target.value)} />
        </Field>
        <Field label="Caption" htmlFor="m-caption" optional>
          <input id="m-caption" className={inputClass} value={caption} onChange={(e) => setCaption(e.target.value)} />
        </Field>
        <Btn variant="primary" size="sm" disabled={!dirty} loading={saving} onClick={save}>Save details</Btn>

        <div className="border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-navy-900">Where this image is used</h3>
          {usageError ? (
            <p className="mt-2 text-[13px] text-red-700">{usageError}</p>
          ) : usage === null ? (
            <p className="mt-2 text-[13px] text-ink-subtle">Checking…</p>
          ) : usage.length === 0 ? (
            <p className="mt-2 text-[13px] text-ink-subtle">Not used in any project, article or website section.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {usage.map((u, i) => (
                <li key={`${u.entity_type}-${u.entity_id}-${i}`} className="flex flex-wrap items-center gap-2 text-[13px]">
                  <Badge tone={u.is_public ? 'green' : 'neutral'}>{u.is_public ? 'Live' : 'Not public'}</Badge>
                  <span className="text-ink-subtle">{usageKind[u.entity_type]}:</span>
                  <Link to={usageLink(u)} className="font-medium text-brand-700 hover:underline">{u.label}</Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-line pt-4">
          {inUse && (
            <p className="mb-2 text-[13px] text-ink-muted">This image cannot be deleted while it is in use. Remove it from the content listed above first.</p>
          )}
          <Btn variant="danger" size="sm" icon={<Trash2 className="h-4 w-4" />} disabled={usage === null || inUse} loading={deleting} onClick={remove}>
            Delete image
          </Btn>
        </div>
      </div>
    </Card>
  );
};

// ---------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------
export const MediaLibraryPage: React.FC = () => {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState('all');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploadFolder, setUploadFolder] = useState<Folder>('general');
  const { queue, upload, dismiss } = useUploader(uploadFolder);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await listMedia({ search, folder, page, pageSize: PAGE_SIZE });
      setItems(r.items);
      setTotal(r.total);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [search, folder, page]);

  useEffect(() => {
    const t = setTimeout(load, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, search]);

  return (
    <div>
      <PageHeader
        title="Media library"
        description="Images used in projects, articles and website content. Images are optimised for the web when uploaded."
        breadcrumbs={[{ label: 'Dashboard', to: '/admin/dashboard' }, { label: 'Media library' }]}
        actions={
          <Btn variant="primary" icon={<Upload className="h-4 w-4" />} onClick={() => setShowUpload((s) => !s)}>
            Upload images
          </Btn>
        }
      />

      {showUpload && (
        <Card className="mb-6" title="Upload images">
          <div className="mb-4 max-w-xs">
            <Field label="Save to folder" htmlFor="m-upload-folder">
              <SelectInput id="m-upload-folder" value={uploadFolder} onChange={(e) => setUploadFolder(e.target.value as Folder)} options={FOLDERS.filter((f) => f.value !== 'all')} />
            </Field>
          </div>
          <DropZone
            multiple
            onFiles={(files) =>
              upload(files, (m) => {
                setItems((list) => (page === 1 && (folder === 'all' || folder === m.folder) ? [m, ...list] : list));
                setTotal((t) => t + 1);
              })
            }
          />
          <UploadQueue queue={queue} onDismiss={dismiss} />
        </Card>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput
          className="sm:max-w-sm"
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by file name or alt text"
        />
        <SelectInput
          label="Filter by folder"
          className="sm:w-48"
          value={folder}
          onChange={(e) => {
            setFolder(e.target.value);
            setPage(1);
          }}
          options={FOLDERS}
        />
      </div>

      {error && <Alert className="mb-4" title="The media library could not be loaded">{error}</Alert>}

      <div className={cx('grid gap-6', selected && 'lg:grid-cols-[minmax(0,1fr)_360px]')}>
        <div className="min-w-0">
          {loading && items.length === 0 ? (
            <Spinner label="Loading images…" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<ImageIcon className="h-6 w-6" />}
              title={search || folder !== 'all' ? 'No images match your filters' : 'No images yet'}
              action={!search && folder === 'all' ? <Btn variant="primary" onClick={() => setShowUpload(true)}>Upload images</Btn> : undefined}
            >
              {search || folder !== 'all' ? 'Try a different search or folder.' : 'Upload images here, or add them while editing a project or article.'}
            </EmptyState>
          ) : (
            <>
              <ul className={cx('grid grid-cols-2 gap-3 sm:grid-cols-3', selected ? 'xl:grid-cols-4' : 'md:grid-cols-4 xl:grid-cols-6')} aria-label="Images">
                {items.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(m)}
                      aria-pressed={selected?.id === m.id}
                      aria-label={`Image details: ${m.name}`}
                      className={cx(
                        'group block w-full overflow-hidden rounded-md border bg-white text-left focus-visible:outline-2 focus-visible:outline-brand-600',
                        selected?.id === m.id ? 'border-brand-600 ring-2 ring-brand-600/30' : 'border-line hover:border-slate-400'
                      )}
                    >
                      <div className="aspect-square bg-slate-100">
                        <img src={m.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                      </div>
                      <div className="px-2 py-1.5">
                        <p className="truncate text-[12px] font-medium text-navy-900">{m.name}</p>
                        <p className="text-[11px] text-ink-subtle">
                          {m.width && m.height ? `${m.width}×${m.height}` : '—'} · {m.sizeBytes ? fmtBytes(m.sizeBytes) : '—'}
                          {!m.altText && <span className="ml-1 text-amber-700">· no alt text</span>}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
            </>
          )}
        </div>
        {selected && (
          <div className="lg:sticky lg:top-24 lg:self-start">
            <DetailsPanel
              item={selected}
              onClose={() => setSelected(null)}
              onChanged={(m) => {
                setSelected(m);
                setItems((list) => list.map((x) => (x.id === m.id ? m : x)));
              }}
              onDeleted={(id) => {
                setSelected(null);
                setItems((list) => list.filter((x) => x.id !== id));
                setTotal((t) => Math.max(0, t - 1));
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
