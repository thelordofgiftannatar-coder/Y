import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Film, Loader2, Play, RotateCcw, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface GifMakerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
}

export function GifMakerModal({
  open,
  onClose,
  photos,
  selectedIds,
}: GifMakerModalProps) {
  const frames = useMemo(() => {
    const live = photos.filter((p) => !p.del && !isVideoMedia(p));
    if (selectedIds && selectedIds.size >= 2) {
      return live.filter((p) => selectedIds.has(p.id)).slice(0, 40);
    }
    return live.slice(0, 12);
  }, [photos, selectedIds]);

  const [fps, setFps] = useState(4);
  const [size, setSize] = useState<480 | 720>(720);
  const [reversed, setReversed] = useState(false);
  const [boomerang, setBoomerang] = useState(false);
  const [frameIdx, setFrameIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const sequence = useMemo(() => {
    const base = reversed ? [...frames].reverse() : [...frames];
    if (boomerang && base.length > 2) {
      return [...base, ...base.slice(1, -1).reverse()];
    }
    return base;
  }, [boomerang, frames, reversed]);

  useEffect(() => {
    if (!open || sequence.length === 0) return;
    const id = window.setInterval(() => {
      setFrameIdx((i) => (i + 1) % sequence.length);
    }, Math.round(1000 / Math.max(1, fps)));
    return () => window.clearInterval(id);
  }, [fps, open, sequence.length]);

  useEffect(() => {
    if (!open || !previewRef.current || sequence.length === 0) return;
    const p = sequence[frameIdx % sequence.length];
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = previewRef.current;
      if (!c) return;
      c.width = 480;
      c.height = 360;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, c.width, c.height);
      const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
      const cr = c.width / c.height;
      let dw = c.width;
      let dh = c.height;
      if (ir > cr) dh = c.width / ir;
      else dw = c.height * ir;
      ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    };
    img.src = p.thumbSrc || p.src;
  }, [frameIdx, open, sequence]);

  if (!open) return null;

  const handleExportVideo = async () => {
    if (busy || sequence.length < 2) return;
    if (typeof MediaRecorder === 'undefined') {
      setError('This browser does not support video encoding (MediaRecorder).');
      return;
    }
    setBusy(true);
    setError(null);
    setDoneMsg(null);
    try {
      const w = size;
      const h = Math.round((size * 3) / 4);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');

      const loaded: HTMLImageElement[] = [];
      for (const p of sequence) {
        const img = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.crossOrigin = 'anonymous';
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = p.src || p.thumbSrc;
        });
        if (img) loaded.push(img);
      }
      if (loaded.length < 2) throw new Error('Need at least 2 readable photos.');

      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const stream = canvas.captureStream(fps);
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      const done = new Promise<Blob>((resolve) => {
        rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      });
      rec.start();

      const delay = Math.round(1000 / Math.max(1, fps));
      for (const img of loaded) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
        const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
        const cr = w / h;
        let dw = w;
        let dh = h;
        if (ir > cr) dh = w / ir;
        else dw = h * ir;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        await new Promise((r) => setTimeout(r, delay));
      }
      rec.stop();
      const outBlob = await done;
      const url = URL.createObjectURL(outBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stopmotion-${fps}fps.webm`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDoneMsg(`Exported stop-motion animation (${loaded.length} frames @ ${fps} fps).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export animation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 ring-1 ring-indigo-500/35">
              <Film className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Stop-Motion &amp; Loop Maker</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Turn {frames.length} photos into a smooth looping WebM clip
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close stop-motion maker"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black">
          {sequence.length >= 2 ? (
            <canvas ref={previewRef} className="h-full w-full object-contain" />
          ) : (
            <div className="px-6 text-center text-xs text-[var(--tx2)]">
              Select at least 2 photos in your gallery to build a stop-motion animation.
            </div>
          )}
        </div>

        <div className="space-y-3">
          <label className="block space-y-1 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--tx2)]">Speed (FPS)</span>
              <span className="font-mono-num font-semibold text-white">{fps} fps</span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              value={fps}
              onChange={(e) => setFps(Number(e.target.value))}
              className="w-full accent-[#2d8cff]"
            />
          </label>

          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setReversed((r) => !r)}
              className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-semibold ${
                reversed
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reverse</span>
            </button>
            <button
              onClick={() => setBoomerang((b) => !b)}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                boomerang
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              Boomerang
            </button>
            <button
              onClick={() => setSize((s) => (s === 480 ? 720 : 480))}
              className="font-mono-num rounded-xl border border-white/10 bg-white/[0.03] py-2 text-xs font-semibold text-white"
            >
              {size}p
            </button>
          </div>

          {doneMsg && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{doneMsg}</span>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            onClick={() => void handleExportVideo()}
            disabled={busy || sequence.length < 2}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            <span>{busy ? 'Recording clip…' : 'Export Looping WebM'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
