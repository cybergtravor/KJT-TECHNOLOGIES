/**
 * KJT CMS — media components
 *  - MediaPickerModal : browse/search the library, upload, pick one or many
 *  - ImageField       : one image (cover/hero) with preview, replace, remove, alt text
 *  - GalleryField     : many images with progress, drag/arrow reordering, alt text
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, GripVertical, ImagePlus, Images, Library, Trash2, Upload, X } from 'lucide-react';
import { Alert, Btn, EmptyState, IconBtn, Pagination, SearchInput, Spinner, cx, fmtBytes, inputClass } from '../ui';
import { ACCEPT_ATTR, type MediaItem, listMedia, uploadImage, validateImageFile } from '../lib/media';
import { useToast } from '../ui/feedback';

export interface ImageValue {
  url: string;
  alt: string;
  mediaId?: string | null;
  caption?: string;
}

export type Folder = 'projects' | 'articles' | 'website' | 'general';

// ---------------------------------------------------------------------
// Upload queue hook — shared by every upload control
// ---------------------------------------------------------------------
interface QueueItem {
  key: string;
  name: string;
  progress: number;
  stage: string;
  error?: string;
  preview: string;
}

export function useUploader(folder: Folder) {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const upload = useCallback(
    async (files: File[], onDone: (m: MediaItem) => void) => {
      const accepted: Array<{ file: File; key: string }> = [];
      const rejected: QueueItem[] = [];
      for (const file of files) {
        const key = `${file.name}-${file.size}-${Math.random()}`;
        const err = validateImageFile(file);
        if (err) rejected.push({ key, name: file.name, progress: 0, stage: 'failed', error: err, preview: '' });
        else accepted.push({ file, key });
      }
      setQueue((q) => [
        ...q.filter((x) => !x.error),
        ...rejected,
        ...accepted.map(({ file, key }) => ({ key, name: file.name, progress: 0, stage: 'waiting', preview: URL.createObjectURL(file) })),
      ]);
      const patch = (key: string, p: Partial<QueueItem>) => setQueue((q) => q.map((x) => (x.key === key ? { ...x, ...p } : x)));
      // Sequential uploads keep progress readable and are kind to slow connections.
      for (const { file, key } of accepted) {
        try {
          const media = await uploadImage(file, {
            folder,
            altText: '',
            onProgress: (progress) => patch(key, { progress }),
            onStage: (stage) => patch(key, { stage }),
          });
          onDone(media);
          setQueue((q) => {
            const item = q.find((x) => x.key === key);
            if (item?.preview) URL.revokeObjectURL(item.preview);
            return q.filter((x) => x.key !== key);
          });
        } catch (e: any) {
          patch(key, { stage: 'failed', error: e?.message || 'Upload failed.' });
        }
      }
    },
    [folder]
  );
  const dismiss = (key: string) => setQueue((q) => q.filter((x) => x.key !== key));
  return { queue, upload, dismiss };
}

export const UploadQueue: React.FC<{ queue: QueueItem[]; onDismiss: (k: string) => void }> = ({ queue, onDismiss }) =>
  queue.length === 0 ? null : (
    <ul className="mt-3 space-y-2" aria-label="Uploads">
      {queue.map((q) => (
        <li key={q.key} className={cx('flex items-center gap-3 rounded-md border p-2', q.error ? 'border-red-200 bg-red-50' : 'border-line bg-white')}>
          {q.preview ? <img src={q.preview} alt="" className="h-10 w-10 flex-shrink-0 rounded object-cover" /> : <div className="h-10 w-10 flex-shrink-0 rounded bg-red-100" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-navy-900">{q.name}</p>
            {q.error ? (
              <p className="text-[12px] text-red-700">{q.error}</p>
            ) : (
              <>
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-100" role="progressbar" aria-valuenow={q.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${q.name}`}>
                  <div className="h-full bg-brand-600 transition-all" style={{ width: `${q.progress}%` }} />
                </div>
                <p className="mt-0.5 text-[11px] capitalize text-ink-subtle">
                  {q.stage === 'uploading' ? `Uploading ${q.progress}%` : q.stage === 'optimising' ? 'Optimising for the web…' : q.stage === 'saving' ? 'Saving to library…' : 'Waiting…'}
                </p>
              </>
            )}
          </div>
          {q.error && (
            <IconBtn label="Dismiss" onClick={() => onDismiss(q.key)}>
              <X className="h-4 w-4" />
            </IconBtn>
          )}
        </li>
      ))}
    </ul>
  );

export const DropZone: React.FC<{ multiple?: boolean; onFiles: (f: File[]) => void; compact?: boolean; label?: string }> = ({ multiple, onFiles, compact, label }) => {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setOver(true);
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setOver(false);
        onFiles(Array.from(e.dataTransfer.files));
      }}
      className={cx(
        'flex flex-col items-center justify-center rounded-md border-2 border-dashed text-center transition-colors',
        compact ? 'px-4 py-5' : 'px-6 py-9',
        over ? 'border-brand-600 bg-brand-50' : 'border-slate-300 bg-slate-50/60'
      )}
    >
      <Upload className="h-6 w-6 text-brand-600" aria-hidden="true" />
      <p className="mt-2 text-sm text-navy-900">
        <button type="button" onClick={() => input.current?.click()} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
          {label || (multiple ? 'Choose images' : 'Choose an image')}
        </button>{' '}
        or drag and drop
      </p>
      <p className="mt-1 text-xs text-ink-subtle">JPG, PNG, WebP, AVIF or GIF · up to 10 MB · large images are optimised automatically</p>
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </div>
  );
};

// ---------------------------------------------------------------------
// Media picker modal
// ---------------------------------------------------------------------
export const MediaPickerModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSelect: (items: MediaItem[]) => void;
  multiple?: boolean;
  folder?: Folder;
  title?: string;
}> = ({ open, onClose, onSelect, multiple, folder = 'general', title = 'Media library' }) => {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<MediaItem[]>([]);
  const { queue, upload, dismiss } = useUploader(folder as Folder);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await listMedia({ search, page, pageSize: 18 });
      setItems(r.items);
      setTotal(r.total);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(load, search ? 250 : 0);
    return () => window.clearTimeout(t);
  }, [open, load, search]);
  useEffect(() => {
    if (open) setSelected([]);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const toggle = (m: MediaItem) => {
    if (!multiple) return setSelected([m]);
    setSelected((s) => (s.some((x) => x.id === m.id) ? s.filter((x) => x.id !== m.id) : [...s, m]));
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-stretch justify-center bg-navy-950/50 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-full w-full max-w-5xl flex-col bg-white shadow-xl sm:max-h-[90vh] sm:rounded-lg"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-semibold text-navy-900">{title}</h2>
          <IconBtn label="Close" onClick={onClose}>
            <X className="h-5 w-5" />
          </IconBtn>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <DropZone
            compact
            multiple
            label="Upload new images"
            onFiles={(files) =>
              upload(files, (m) => {
                setItems((x) => [m, ...x]);
                setTotal((t) => t + 1);
                setSelected((s) => (multiple ? [...s, m] : [m]));
              })
            }
          />
          <UploadQueue queue={queue} onDismiss={dismiss} />
          <div className="mt-5 mb-4">
            <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by file name or alt text" />
          </div>
          {error && <Alert>{error}</Alert>}
          {loading ? (
            <Spinner label="Loading images…" />
          ) : items.length === 0 ? (
            <EmptyState icon={<Images className="h-6 w-6" />} title={search ? 'No images match your search' : 'Your media library is empty'}>
              Upload an image above to get started.
            </EmptyState>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {items.map((m) => {
                const on = selected.some((s) => s.id === m.id);
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => toggle(m)}
                      aria-pressed={on}
                      className={cx('group relative block w-full overflow-hidden rounded-md border-2 text-left', on ? 'border-brand-600' : 'border-transparent hover:border-slate-300')}
                    >
                      <img src={m.url} alt={m.altText || m.name} loading="lazy" className="aspect-square w-full bg-slate-100 object-cover" />
                      {on && (
                        <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-white">
                          <Check className="h-4 w-4" />
                        </span>
                      )}
                      <span className="block truncate px-1 pt-1 text-[11px] text-ink-muted">{m.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Pagination page={page} pageSize={18} total={total} onPage={setPage} />
        <div className="flex flex-col-reverse gap-2 border-t border-line bg-slate-50 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-[13px] text-ink-subtle">{selected.length ? `${selected.length} selected` : multiple ? 'Select one or more images' : 'Select an image'}</span>
          <div className="flex gap-2">
            <Btn onClick={onClose}>Cancel</Btn>
            <Btn variant="primary" disabled={!selected.length} onClick={() => { onSelect(selected); onClose(); }}>
              {multiple ? 'Add selected' : 'Use image'}
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Single image field
// ---------------------------------------------------------------------
export const ImageField: React.FC<{
  id: string;
  value: ImageValue | null;
  onChange: (v: ImageValue | null) => void;
  folder?: Folder;
  error?: string;
  aspect?: string;
}> = ({ id, value, onChange, folder = 'general', error, aspect = 'aspect-[16/9]' }) => {
  const { queue, upload, dismiss } = useUploader(folder as Folder);
  const [picker, setPicker] = useState(false);
  const toast = useToast();
  const fromMedia = (m: MediaItem) => onChange({ url: m.url, alt: value?.alt || m.altText || '', mediaId: m.id });

  return (
    <div>
      {value?.url ? (
        <div className="overflow-hidden rounded-md border border-line">
          <div className={cx('relative bg-slate-100', aspect)}>
            <img src={value.url} alt={value.alt || 'Selected image preview'} className="absolute inset-0 h-full w-full object-cover" />
          </div>
          <div className="space-y-3 p-3">
            <div>
              <label htmlFor={`${id}-alt`} className="text-[13px] font-medium text-navy-900">
                Alternative text <span className="font-normal text-ink-subtle">— describes the image for screen readers and search engines</span>
              </label>
              <input
                id={`${id}-alt`}
                className={cx(inputClass, 'mt-1')}
                value={value.alt}
                maxLength={300}
                placeholder="e.g. Technician installing a CCTV camera at a school entrance"
                onChange={(e) => onChange({ ...value, alt: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <ReplaceButton folder={folder} onUploaded={fromMedia} upload={upload} />
              <Btn size="sm" icon={<Library className="h-4 w-4" />} onClick={() => setPicker(true)}>
                Choose from library
              </Btn>
              <Btn size="sm" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-700" icon={<Trash2 className="h-4 w-4" />} onClick={() => onChange(null)}>
                Remove
              </Btn>
            </div>
          </div>
        </div>
      ) : (
        <>
          <DropZone onFiles={(files) => upload(files.slice(0, 1), (m) => { fromMedia(m); toast.success('Image uploaded', 'Add alternative text below the preview.'); })} />
          <div className="mt-2">
            <Btn size="sm" variant="ghost" className="!h-auto !whitespace-normal text-left" icon={<Library className="h-4 w-4" />} onClick={() => setPicker(true)}>
              Or choose an existing image from the media library
            </Btn>
          </div>
        </>
      )}
      <UploadQueue queue={queue} onDismiss={dismiss} />
      {error && <p className="mt-1.5 text-[13px] text-red-700">{error}</p>}
      <MediaPickerModal open={picker} onClose={() => setPicker(false)} folder={folder} onSelect={(s) => s[0] && fromMedia(s[0])} />
    </div>
  );
};

const ReplaceButton: React.FC<{ folder: Folder; onUploaded: (m: MediaItem) => void; upload: ReturnType<typeof useUploader>['upload'] }> = ({ onUploaded, upload }) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Btn size="sm" icon={<ImagePlus className="h-4 w-4" />} onClick={() => input.current?.click()}>
        Replace image
      </Btn>
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) upload([f], onUploaded);
        }}
      />
    </>
  );
};

// ---------------------------------------------------------------------
// Gallery field
// ---------------------------------------------------------------------
export const GalleryField: React.FC<{
  id: string;
  value: ImageValue[];
  onChange: (v: ImageValue[]) => void;
  folder?: Folder;
  max?: number;
}> = ({ id, value, onChange, folder = 'general', max = 30 }) => {
  const { queue, upload, dismiss } = useUploader(folder as Folder);
  const [picker, setPicker] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const latest = useRef(value);
  latest.current = value;

  const add = (items: ImageValue[]) => {
    const existing = new Set(latest.current.map((v) => v.url));
    const next = [...latest.current, ...items.filter((i) => !existing.has(i.url))].slice(0, max);
    latest.current = next;
    onChange(next);
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };
  const patch = (i: number, p: Partial<ImageValue>) => onChange(value.map((v, j) => (j === i ? { ...v, ...p } : v)));

  return (
    <div>
      {value.length > 0 && (
        <ol className="mb-3 space-y-2" aria-label="Gallery images in display order">
          {value.map((img, i) => (
            <li
              key={img.url}
              draggable
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => {
                if (dragIndex !== null) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null) move(dragIndex, i);
                setDragIndex(null);
              }}
              onDragEnd={() => setDragIndex(null)}
              className={cx('flex flex-col gap-3 rounded-md border bg-white p-2.5 sm:flex-row sm:items-start', dragIndex === i ? 'border-brand-600 opacity-60' : 'border-line')}
            >
              <div className="flex items-center gap-2">
                <GripVertical className="hidden h-5 w-5 cursor-grab text-slate-400 sm:block" aria-hidden="true" />
                <span className="w-5 text-center text-xs font-semibold tabular-nums text-ink-subtle">{i + 1}</span>
                <img src={img.url} alt={img.alt || `Gallery image ${i + 1}`} className="h-20 w-28 flex-shrink-0 rounded object-cover bg-slate-100" />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  aria-label={`Alternative text for gallery image ${i + 1}`}
                  className={inputClass}
                  placeholder="Alternative text (describe what the image shows)"
                  value={img.alt}
                  maxLength={300}
                  onChange={(e) => patch(i, { alt: e.target.value })}
                />
                <input
                  aria-label={`Caption for gallery image ${i + 1}`}
                  className={inputClass}
                  placeholder="Caption (optional, shown under the image)"
                  value={img.caption || ''}
                  maxLength={300}
                  onChange={(e) => patch(i, { caption: e.target.value })}
                />
              </div>
              <div className="flex gap-1 sm:flex-col">
                <IconBtn label={`Move image ${i + 1} up`} onClick={() => move(i, i - 1)} disabled={i === 0}>
                  <ArrowUp className="h-4 w-4" />
                </IconBtn>
                <IconBtn label={`Move image ${i + 1} down`} onClick={() => move(i, i + 1)} disabled={i === value.length - 1}>
                  <ArrowDown className="h-4 w-4" />
                </IconBtn>
                <IconBtn label={`Remove image ${i + 1} from gallery`} className="hover:bg-red-50 hover:text-red-700" onClick={() => onChange(value.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4" />
                </IconBtn>
              </div>
            </li>
          ))}
        </ol>
      )}
      {value.length < max ? (
        <>
          <DropZone multiple compact={value.length > 0} label="Upload gallery images" onFiles={(files) => upload(files, (m) => add([{ url: m.url, alt: m.altText, mediaId: m.id }]))} />
          <div className="mt-2">
            <Btn size="sm" variant="ghost" icon={<Library className="h-4 w-4" />} onClick={() => setPicker(true)}>
              Add from media library
            </Btn>
          </div>
        </>
      ) : (
        <p className="text-[13px] text-ink-subtle">Maximum of {max} gallery images reached.</p>
      )}
      <UploadQueue queue={queue} onDismiss={dismiss} />
      <MediaPickerModal
        open={picker}
        multiple
        folder={folder}
        title="Add gallery images"
        onClose={() => setPicker(false)}
        onSelect={(items) => add(items.map((m) => ({ url: m.url, alt: m.altText, mediaId: m.id })))}
      />
      <p id={`${id}-help`} className="sr-only">
        Drag images or use the arrow buttons to change the order.
      </p>
    </div>
  );
};

export { fmtBytes };
