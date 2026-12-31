import { useMemo, useState } from 'react';
import { CheckCircle2, Gauge, Loader2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes, isVideoMedia } from '../utils/compression';

interface StorageOptimizerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onApplyOptimized: (
    updates: Array<{
      id: number;
      blob: Blob;
      compressedSize: number;
      compressedFormat: string;
      compressionRatio: number;
      width: number;
      height: number;
    }>
  ) => Promise<void>;
}

async function reencodePhoto(
  sourceBlob: Blob,
  mime: 'image/webp' | 'image/jpeg',
  quality: number,
  maxDim: number
): Promise<{ blob: Blob; width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(sourceBlob);
    const img = new Image();
    img.onload = () => {
      try {
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (maxDim > 0 && Math.max(w, h) > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          return resolve(null);
        }
        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (out) => {
            URL.revokeObjectURL(url);
            if (!out) return resolve(null);
            resolve({ blob: out, width: w, height: h });
          },
          mime,
          quality
        );
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export function StorageOptimizerModal({
  open,
  onClose,
  photos,
  onApplyOptimized,
}: StorageOptimizerModalProps) {
  const [minSizeMb, setMinSizeMb] = useState(1);
  const [format, setFormat] = useState<'image/webp' | 'image/jpeg'>('image/webp');
  const [quality, setQuality] = useState(0.82);
  const [maxDim, setMaxDim] = useState(2560);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, savedBytes: 0 });
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const candidates = useMemo(() => {
    const threshold = minSizeMb * 1024 * 1024;
    return photos.filter(
      (p) =>
        !p.del &&
        !isVideoMedia(p) &&
        (p.compressedSize || p.originalSize || 0) >= threshold
    );
  }, [minSizeMb, photos]);

  const totalCurrentBytes = useMemo(
    () => candidates.reduce((s, p) => s + (p.compressedSize || p.originalSize || 0), 0),
    [candidates]
  );

  if (!open) return null;

  const handleOptimize = async () => {
    if (busy || candidates.length === 0) return;
    setBusy(true);
    setDoneMsg(null);
    setProgress({ done: 0, total: candidates.length, savedBytes: 0 });

    const updates: Array<{
      id: number;
      blob: Blob;
      compressedSize: number;
      compressedFormat: string;
      compressionRatio: number;
      width: number;
      height: number;
    }> = [];
    let savedTotal = 0;

    for (let i = 0; i < candidates.length; i++) {
      const p = candidates[i];
      const srcBlob = p.ob || p.blob;
      if (!srcBlob) continue;
      const curSize = p.compressedSize || srcBlob.size;
      const res = await reencodePhoto(srcBlob, format, quality, maxDim);
      if (res && res.blob.size < curSize * 0.95) {
        savedTotal += curSize - res.blob.size;
        const orig = p.originalSize || srcBlob.size;
        updates.push({
          id: p.id,
          blob: res.blob,
          compressedSize: res.blob.size,
          compressedFormat: format === 'image/webp' ? 'WEBP' : 'JPEG',
          compressionRatio: orig > 0 ? Math.max(0, 1 - res.blob.size / orig) : 0,
          width: res.width,
          height: res.height,
        });
      }
      setProgress({ done: i + 1, total: candidates.length, savedBytes: savedTotal });
    }

    if (updates.length > 0) {
      await onApplyOptimized(updates);
      setDoneMsg(
        `Optimized ${updates.length} ${updates.length === 1 ? 'photo' : 'photos'} · reclaimed ${formatBytes(savedTotal)} (original dates preserved).`
      );
    } else {
      setDoneMsg('All matching photos are already well optimized.');
    }
    setBusy(false);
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
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <Gauge className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Storage Optimizer</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Re-encode oversized photos while preserving exact creation dates
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close storage optimizer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {[0.5, 1, 2].map((mb) => (
              <button
                key={mb}
                onClick={() => setMinSizeMb(mb)}
                className={`rounded-xl border py-2 text-xs font-semibold transition ${
                  minSizeMb === mb
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                &gt; {mb} MB
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Format</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as 'image/webp' | 'image/jpeg')}
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
              >
                <option value="image/webp">WebP (smallest)</option>
                <option value="image/jpeg">JPEG (universal)</option>
              </select>
            </label>
            <label className="space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Max edge</span>
              <select
                value={maxDim}
                onChange={(e) => setMaxDim(Number(e.target.value))}
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
              >
                <option value={0}>Original size</option>
                <option value={2560}>2560 px (QHD+)</option>
                <option value={1920}>1920 px (HD)</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--tx2)]">Quality</span>
              <span className="font-mono-num font-semibold text-white">
                {Math.round(quality * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={0.95}
              step={0.01}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full accent-[#2d8cff]"
            />
          </label>

          <div className="rounded-2xl border border-white/[0.07] bg-black/45 px-4 py-3 text-xs text-[var(--tx2)]">
            Found <strong className="font-mono-num text-white">{candidates.length}</strong>{' '}
            oversized {candidates.length === 1 ? 'photo' : 'photos'} ({formatBytes(totalCurrentBytes)}).
            Original embedded timestamps are kept intact.
          </div>

          {busy && (
            <div className="rounded-2xl border border-[#2d8cff]/35 bg-[#2d8cff]/10 p-3.5 text-xs">
              <div className="mb-2 flex items-center justify-between text-white">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2d8cff]" />
                  Optimizing {progress.done}/{progress.total}…
                </span>
                <span className="font-mono-num text-emerald-300">
                  -{formatBytes(progress.savedBytes)}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-[#2d8cff]"
                  style={{
                    width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          )}

          {doneMsg && !busy && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{doneMsg}</span>
            </div>
          )}

          <button
            onClick={() => void handleOptimize()}
            disabled={busy || candidates.length === 0}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Optimizing…</span>
              </>
            ) : (
              <>
                <Gauge className="h-4 w-4" />
                <span>Optimize {candidates.length} Photos</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
