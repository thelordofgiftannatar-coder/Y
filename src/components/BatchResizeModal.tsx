import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { CheckCircle2, Crop, Download, Loader2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatIsoDate, isVideoMedia } from '../utils/compression';

interface BatchResizeModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  folders: string[];
  selectedIds?: Set<number>;
  onSaveCopies: (files: Array<{ file: File; folder: string; dateMs: number }>) => Promise<number>;
}

const PRESETS: Array<{ key: string; label: string; w: number; h: number }> = [
  { key: '16x9', label: '16:9 Wallpaper', w: 1920, h: 1080 },
  { key: '9x16', label: '9:16 Phone', w: 1080, h: 1920 },
  { key: '1x1', label: '1:1 Square', w: 1080, h: 1080 },
  { key: '4x5', label: '4:5 Portrait', w: 1080, h: 1350 },
  { key: '3x2', label: '3:2 Print', w: 1800, h: 1200 },
  { key: 'custom', label: 'Custom px', w: 1280, h: 720 },
];

function renderResized(
  src: string,
  targetW: number,
  targetH: number,
  mode: 'cover' | 'contain',
  mime: 'image/jpeg' | 'image/webp' | 'image/png',
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
      const tr = targetW / Math.max(1, targetH);
      if (mode === 'cover') {
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        if (ir > tr) {
          sw = sh * tr;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = sw / tr;
          sy = (img.naturalHeight - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
      } else {
        let dw = targetW;
        let dh = targetH;
        if (ir > tr) dh = targetW / ir;
        else dw = targetH * ir;
        const dx = (targetW - dw) / 2;
        const dy = (targetH - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
      }
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function BatchResizeModal({
  open,
  onClose,
  photos,
  folders,
  selectedIds,
  onSaveCopies,
}: BatchResizeModalProps) {
  const live = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const hasSelection = Boolean(selectedIds && selectedIds.size > 0);

  const [scope, setScope] = useState<'selected' | 'folder' | 'latest'>(
    hasSelection ? 'selected' : 'latest'
  );
  const [folder, setFolder] = useState(folders[0] || '');
  const [presetKey, setPresetKey] = useState('16x9');
  const [customW, setCustomW] = useState(1280);
  const [customH, setCustomH] = useState(720);
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [mime, setMime] = useState<'image/jpeg' | 'image/webp' | 'image/png'>('image/jpeg');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (!open) return null;

  const activePreset = PRESETS.find((p) => p.key === presetKey) || PRESETS[0];
  const outW = presetKey === 'custom' ? Math.max(64, Math.min(4096, customW || 1280)) : activePreset.w;
  const outH = presetKey === 'custom' ? Math.max(64, Math.min(4096, customH || 720)) : activePreset.h;
  const ext = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';

  const targets =
    scope === 'selected' && hasSelection && selectedIds
      ? live.filter((p) => selectedIds.has(p.id))
      : scope === 'folder'
        ? live.filter((p) => p.folder === (folder || folders[0]))
        : live.slice(0, 10);

  const run = async (mode: 'zip' | 'library') => {
    if (busy || targets.length === 0) return;
    setBusy(true);
    setDoneMsg(null);
    setProgress({ done: 0, total: targets.length });

    const zip = mode === 'zip' ? new JSZip() : null;
    const saved: Array<{ file: File; folder: string; dateMs: number }> = [];

    for (let i = 0; i < targets.length; i++) {
      const p = targets[i];
      const blob = await renderResized(p.origSrc || p.src, outW, outH, fitMode, mime, 0.9);
      if (blob) {
        const stem = p.name.replace(/\.[^.]+$/, '');
        const fname = `${stem}_${outW}x${outH}.${ext}`;
        if (zip) {
          zip.file(fname, blob, { date: p.ts ? new Date(p.ts) : new Date() });
        } else {
          saved.push({
            file: new File([blob], fname, { type: mime, lastModified: p.ts || Date.now() }),
            folder: p.folder || 'Resized',
            dateMs: p.ts || Date.now(),
          });
        }
      }
      setProgress({ done: i + 1, total: targets.length });
    }

    if (zip) {
      const zBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
      const url = URL.createObjectURL(zBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `resized-${outW}x${outH}-${formatIsoDate(new Date())}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDoneMsg(`Exported ${targets.length} resized photos (${outW}×${outH}) as ZIP.`);
    } else if (saved.length > 0) {
      const added = await onSaveCopies(saved);
      setDoneMsg(`Saved ${added} resized copies (${outW}×${outH}) to your library.`);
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
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <Crop className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Batch Crop &amp; Resize</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Export wallpapers, social formats, or custom dimensions
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close batch resize"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className={`grid gap-2 ${hasSelection ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {hasSelection && (
              <button
                onClick={() => setScope('selected')}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  scope === 'selected'
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                Selected ({selectedIds?.size})
              </button>
            )}
            <button
              onClick={() => setScope('latest')}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                scope === 'latest'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              Latest 10
            </button>
            <button
              onClick={() => setScope('folder')}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                scope === 'folder'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              One Album
            </button>
          </div>

          {scope === 'folder' && (
            <select
              value={folder || folders[0] || ''}
              onChange={(e) => setFolder(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none"
            >
              {folders.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          )}

          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPresetKey(p.key)}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                  presetKey === p.key
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                <div className="font-semibold">{p.label}</div>
                {p.key !== 'custom' && (
                  <div className="font-mono-num text-[10px] opacity-75">{p.w}×{p.h}</div>
                )}
              </button>
            ))}
          </div>

          {presetKey === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[11px] text-[var(--tx2)]">
                <span>Width (px)</span>
                <input
                  type="number"
                  value={customW}
                  onChange={(e) => setCustomW(Number(e.target.value) || 1280)}
                  className="font-mono-num w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--tx2)]">
                <span>Height (px)</span>
                <input
                  type="number"
                  value={customH}
                  onChange={(e) => setCustomH(Number(e.target.value) || 720)}
                  className="font-mono-num w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <select
              value={fitMode}
              onChange={(e) => setFitMode(e.target.value as 'cover' | 'contain')}
              className="rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="cover">Smart Fill Crop</option>
              <option value="contain">Fit (Letterbox)</option>
            </select>
            <select
              value={mime}
              onChange={(e) => setMime(e.target.value as 'image/jpeg' | 'image/webp' | 'image/png')}
              className="rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none"
            >
              <option value="image/jpeg">JPEG</option>
              <option value="image/webp">WebP</option>
              <option value="image/png">PNG</option>
            </select>
          </div>

          {doneMsg && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{doneMsg}</span>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => void run('library')}
              disabled={busy || targets.length === 0}
              className="flex h-11 flex-1 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.05] text-xs font-semibold text-white hover:bg-white/[0.1] disabled:opacity-40"
            >
              Save Copies
            </button>
            <button
              onClick={() => void run('zip')}
              disabled={busy || targets.length === 0}
              className="flex h-11 flex-[1.5] items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span>{busy ? `${progress.done}/${progress.total}…` : `Export ZIP (${targets.length})`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
