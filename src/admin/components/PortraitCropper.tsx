/**
 * KJT CMS — portrait upload with crop, zoom and position.
 *
 * The administrator chooses a photo (upload or media library), then frames
 * it twice: a 4:5 portrait for the founder hero and a 1:1 square for
 * avatars and structured data. Each crop is rendered on a canvas at a fixed
 * size, encoded as WebP and uploaded to the cms-media bucket through the
 * normal media pipeline (validation, media-library record, RLS).
 * Nothing is generated: only the photo the administrator supplies is used.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crop, ImagePlus, Library, Move, Trash2, ZoomIn } from 'lucide-react';
import { Alert, Btn, cx, inputClass } from '../ui';
import { ACCEPT_ATTR, type MediaItem, uploadImage, validateImageFile } from '../lib/media';
import { MediaPickerModal } from './media';
import { useToast } from '../ui/feedback';
import type { FounderPortrait } from '../../lib/founder';

type Aspect = 'portrait' | 'square';
const SPEC: Record<Aspect, { w: number; h: number; outW: number; outH: number; label: string }> = {
  portrait: { w: 288, h: 360, outW: 960, outH: 1200, label: 'Portrait 4:5 (hero)' },
  square: { w: 300, h: 300, outW: 800, outH: 800, label: 'Square 1:1 (avatar, search results)' },
};
interface CropState { zoom: number; x: number; y: number }

function coverBase(img: HTMLImageElement, a: Aspect) {
  const s = SPEC[a];
  return Math.max(s.w / img.naturalWidth, s.h / img.naturalHeight);
}
function clamp(img: HTMLImageElement, a: Aspect, c: CropState): CropState {
  const s = SPEC[a];
  const scale = coverBase(img, a) * c.zoom;
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  return { zoom: c.zoom, x: Math.min(0, Math.max(s.w - dw, c.x)), y: Math.min(0, Math.max(s.h - dh, c.y)) };
}
function centred(img: HTMLImageElement, a: Aspect, zoom = 1): CropState {
  const s = SPEC[a];
  const scale = coverBase(img, a) * zoom;
  // Portraits usually have the face in the upper third: bias the start position upwards.
  return clamp(img, a, { zoom, x: (s.w - img.naturalWidth * scale) / 2, y: (s.h - img.naturalHeight * scale) * 0.3 });
}

async function renderCrop(img: HTMLImageElement, a: Aspect, c: CropState): Promise<Blob> {
  const s = SPEC[a];
  const scale = coverBase(img, a) * c.zoom;
  const canvas = document.createElement('canvas');
  canvas.width = s.outW;
  canvas.height = s.outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser could not prepare the image.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -c.x / scale, -c.y / scale, s.w / scale, s.h / scale, 0, 0, s.outW, s.outH);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.88));
  if (!blob) throw new Error('Your browser could not encode the cropped image.');
  return blob;
}

const Frame: React.FC<{ img: HTMLImageElement; src: string; aspect: Aspect; crop: CropState; onChange: (c: CropState) => void }> = ({ img, src, aspect, crop, onChange }) => {
  const s = SPEC[aspect];
  const scale = coverBase(img, aspect) * crop.zoom;
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const move = (dx: number, dy: number) => onChange(clamp(img, aspect, { ...crop, x: crop.x + dx, y: crop.y + dy }));
  return (
    <div className="space-y-3">
      <div
        role="application"
        aria-label={`${s.label}. Drag or use the arrow keys to position the photo.`}
        tabIndex={0}
        className="relative mx-auto cursor-grab touch-none overflow-hidden rounded-lg bg-slate-200 outline-none ring-brand-600 focus-visible:ring-2 active:cursor-grabbing"
        style={{ width: s.w, height: s.h, maxWidth: '100%' }}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          drag.current = { px: e.clientX, py: e.clientY, x: crop.x, y: crop.y };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          onChange(clamp(img, aspect, { ...crop, x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 20 : 5;
          const map: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
          if (map[e.key]) {
            e.preventDefault();
            move(...map[e.key]!);
          }
        }}
      >
        <img src={src} alt="" draggable={false} className="pointer-events-none absolute max-w-none select-none"
          style={{ left: crop.x, top: crop.y, width: img.naturalWidth * scale, height: img.naturalHeight * scale }} />
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/10" aria-hidden="true" />
      </div>
      <label className="mx-auto flex max-w-xs items-center gap-3 text-[13px] text-ink-muted">
        <ZoomIn className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
        <span className="sr-only">Zoom</span>
        <input type="range" min={1} max={3} step={0.01} value={crop.zoom} className="w-full accent-[#0756A8]"
          onChange={(e) => {
            const zoom = Number(e.target.value);
            // Zoom around the frame centre.
            const k = zoom / crop.zoom;
            const cx0 = s.w / 2, cy0 = s.h / 2;
            onChange(clamp(img, aspect, { zoom, x: cx0 - (cx0 - crop.x) * k, y: cy0 - (cy0 - crop.y) * k }));
          }} />
      </label>
    </div>
  );
};

export const PortraitCropper: React.FC<{
  value: FounderPortrait | null;
  onChange: (v: FounderPortrait | null) => void;
  personName: string;
}> = ({ value, onChange, personName }) => {
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<{ src: string; img: HTMLImageElement; name: string; mediaId?: string | null; revoke?: boolean } | null>(null);
  const [crops, setCrops] = useState<Record<Aspect, CropState> | null>(null);
  const [tab, setTab] = useState<Aspect>('portrait');
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => () => { if (source?.revoke) URL.revokeObjectURL(source.src); }, [source]);

  const load = useCallback((src: string, name: string, opts: { revoke?: boolean; mediaId?: string | null } = {}) => {
    setError('');
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth < 400 || img.naturalHeight < 400) {
        setError('This photo is too small. Use an image at least 800 × 1000 pixels for a sharp result.');
        return;
      }
      setSource({ src, img, name, mediaId: opts.mediaId, revoke: opts.revoke });
      setCrops({ portrait: centred(img, 'portrait'), square: centred(img, 'square') });
      setTab('portrait');
    };
    img.onerror = () => setError('The image could not be opened. Try a JPEG, PNG or WebP file.');
    img.src = src;
  }, []);

  const onFile = (f: File | undefined) => {
    if (!f) return;
    const invalid = validateImageFile(f);
    if (invalid) return setError(invalid);
    load(URL.createObjectURL(f), f.name, { revoke: true });
  };

  const save = async () => {
    if (!source || !crops) return;
    setError('');
    try {
      const base = (personName || 'portrait').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'portrait';
      const alt = value?.alt || `Portrait of ${personName}`;
      setBusy('Preparing the portrait crop…');
      const pBlob = await renderCrop(source.img, 'portrait', crops.portrait);
      setBusy('Uploading the portrait…');
      const p: MediaItem = await uploadImage(new File([pBlob], `${base}-portrait.webp`, { type: 'image/webp' }), { folder: 'website', altText: alt });
      setBusy('Preparing the square crop…');
      const sBlob = await renderCrop(source.img, 'square', crops.square);
      setBusy('Uploading the square image…');
      const sq: MediaItem = await uploadImage(new File([sBlob], `${base}-square.webp`, { type: 'image/webp' }), { folder: 'website', altText: alt });
      onChange({ url: p.url, squareUrl: sq.url, alt, mediaId: p.id });
      setSource(null);
      setCrops(null);
      toast.success('Portrait ready', 'Save the draft, then publish to show it on the website.');
    } catch (e: any) {
      setError(e?.message?.includes('tainted') ? 'This library image cannot be cropped in the browser. Upload the original file instead.' : e?.message || 'The portrait could not be uploaded.');
    } finally {
      setBusy('');
    }
  };

  if (source && crops) {
    return (
      <div className="rounded-lg border border-line p-4">
        <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Crop">
          {(Object.keys(SPEC) as Aspect[]).map((a) => (
            <button key={a} type="button" role="tab" aria-selected={tab === a} onClick={() => setTab(a)}
              className={cx('rounded-md px-3 py-1.5 text-[13px] font-medium', tab === a ? 'bg-brand-600 text-white' : 'bg-slate-100 text-ink-muted hover:text-navy-900')}>
              {SPEC[a].label}
            </button>
          ))}
        </div>
        <Frame img={source.img} src={source.src} aspect={tab} crop={crops[tab]} onChange={(c) => setCrops({ ...crops, [tab]: c })} />
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[13px] text-ink-subtle">
          <Move className="h-3.5 w-3.5" aria-hidden="true" /> Drag to position, use the slider to zoom. Check both crops before saving.
        </p>
        {error && <Alert tone="red" className="mt-3">{error}</Alert>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <Btn onClick={() => { setSource(null); setCrops(null); }} disabled={!!busy}>Cancel</Btn>
          <Btn variant="primary" icon={<Crop className="h-4 w-4" />} loading={!!busy} onClick={save}>
            {busy || 'Use these crops'}
          </Btn>
        </div>
      </div>
    );
  }

  return (
    <div>
      {value?.url ? (
        <div className="flex flex-col gap-4 sm:flex-row">
          <img src={value.url} alt={value.alt || 'Portrait preview'} className="aspect-[4/5] w-40 rounded-lg object-cover ring-1 ring-line" />
          <img src={value.squareUrl || value.url} alt="" className="aspect-square w-24 self-start rounded-full object-cover ring-1 ring-line" />
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <label htmlFor="portrait-alt" className="text-[13px] font-medium text-navy-900">Alternative text</label>
              <input id="portrait-alt" className={cx(inputClass, 'mt-1')} maxLength={300} value={value.alt}
                onChange={(e) => onChange({ ...value, alt: e.target.value })} placeholder={`Portrait of ${personName}`} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn size="sm" icon={<Crop className="h-4 w-4" />} onClick={() => load(value.url, 'current', { mediaId: value.mediaId })}>Re-crop</Btn>
              <Btn size="sm" icon={<ImagePlus className="h-4 w-4" />} onClick={() => fileInput.current?.click()}>Replace photo</Btn>
              <Btn size="sm" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-700" icon={<Trash2 className="h-4 w-4" />} onClick={() => onChange(null)}>Remove</Btn>
            </div>
            <p className="text-[13px] text-ink-subtle">Re-cropping an already cropped image reduces its area; for big changes, upload the original photo again.</p>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border-2 border-dashed border-slate-300 p-6 text-center">
          <p className="text-sm text-ink-muted">No portrait yet. Visitors see the initials monogram until a real photo is added.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Btn variant="primary" icon={<ImagePlus className="h-4 w-4" />} onClick={() => fileInput.current?.click()}>Upload a photo</Btn>
            <Btn icon={<Library className="h-4 w-4" />} onClick={() => setPicker(true)}>Choose from library</Btn>
          </div>
          <p className="mt-3 text-[13px] text-ink-subtle">JPEG, PNG or WebP, at least 800 × 1000 pixels, up to 10 MB.</p>
        </div>
      )}
      <input ref={fileInput} type="file" accept={ACCEPT_ATTR} className="sr-only" tabIndex={-1} aria-label="Choose a portrait photo"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; onFile(f); }} />
      {error && <Alert tone="red" className="mt-3">{error}</Alert>}
      <MediaPickerModal open={picker} onClose={() => setPicker(false)} folder="website" onSelect={(s) => s[0] && load(s[0].url, s[0].name, { mediaId: s[0].id })} />
    </div>
  );
};
