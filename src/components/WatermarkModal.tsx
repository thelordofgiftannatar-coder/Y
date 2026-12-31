import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, Loader2, Stamp, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface WatermarkModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  folders: string[];
  selectedIds?: Set<number>;
  onSaveCopies: (files: Array<{ file: File; folder: string; dateMs: number }>) => Promise<number>;
}

type Position = 'br' | 'bl' | 'tr' | 'tl' | 'center' | 'tile';
type FrameStyle = 'none' | 'white' | 'black' | 'polaroid';

export function WatermarkModal({
  open,
  onClose,
  photos,
  folders,
  selectedIds,
  onSaveCopies,
}: WatermarkModalProps) {
  const live = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const hasSelection = Boolean(selectedIds && selectedIds.size > 0);

  const [scope, setScope] = useState<'selected' | 'folder' | 'single'>(
    hasSelection ? 'selected' : 'single'
  );
  const [folder, setFolder] = useState(folders[0] || '');
  const [text, setText] = useState('© Studio Archive');
  const [opacity, setOpacity] = useState(0.55);
  const [fontSizePct, setFontSizePct] = useState(4.2);
  const [color, setColor] = useState('#ffffff');
  const [position, setPosition] = useState<Position>('br');
  const [frame, setFrame] = useState<FrameStyle>('none');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const targets = useMemo(() => {
    if (scope === 'selected' && hasSelection && selectedIds) {
      return live.filter((p) => selectedIds.has(p.id));
    }
    if (scope === 'folder') {
      return live.filter((p) => p.folder === (folder || folders[0]));
    }
    return live.slice(0, 1);
  }, [folder, folders, hasSelection, live, scope, selectedIds]);

  const drawStyled = (
    canvas: HTMLCanvasElement,
    img: HTMLImageElement,
    maxW?: number
  ) => {
    const baseW = maxW ? Math.min(maxW, img.naturalWidth) : img.naturalWidth;
    const scale = baseW / Math.max(1, img.naturalWidth);
    const iw = Math.max(1, Math.round(img.naturalWidth * scale));
    const ih = Math.max(1, Math.round(img.naturalHeight * scale));

    const pad = frame === 'none' ? 0 : Math.round(Math.min(iw, ih) * 0.055);
    const extraBottom = frame === 'polaroid' ? Math.round(Math.min(iw, ih) * 0.14) : pad;

    canvas.width = iw + pad * 2;
    canvas.height = ih + pad + extraBottom;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (frame === 'white' || frame === 'polaroid') {
      ctx.fillStyle = '#f8f8f6';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else if (frame === 'black') {
      ctx.fillStyle = '#070709';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.drawImage(img, pad, pad, iw, ih);

    const trimmed = text.trim();
    if (trimmed) {
      ctx.save();
      ctx.globalAlpha = opacity;
      const px = Math.max(12, Math.round((iw * fontSizePct) / 100));
      ctx.font = `600 ${px}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = color;
      ctx.shadowColor = color === '#000000' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = Math.max(2, Math.round(px * 0.25));

      const margin = Math.max(12, Math.round(iw * 0.03));
      if (position === 'tile') {
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((-24 * Math.PI) / 180);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const stepX = Math.max(120, ctx.measureText(trimmed).width + px * 2.4);
        const stepY = Math.max(80, px * 3.8);
        for (let y = -canvas.height; y < canvas.height; y += stepY) {
          for (let x = -canvas.width; x < canvas.width; x += stepX) {
            ctx.fillText(trimmed, x, y);
          }
        }
      } else {
        let tx = pad + iw - margin;
        let ty = pad + ih - margin;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        if (position === 'bl') {
          tx = pad + margin;
          ctx.textAlign = 'left';
        } else if (position === 'tr') {
          ty = pad + margin;
          ctx.textBaseline = 'top';
        } else if (position === 'tl') {
          tx = pad + margin;
          ty = pad + margin;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
        } else if (position === 'center') {
          tx = pad + iw / 2;
          ty = pad + ih / 2;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
        }
        ctx.fillText(trimmed, tx, ty);
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!open || !previewRef.current || targets.length === 0) return;
    const p = targets[0];
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (previewRef.current) drawStyled(previewRef.current, img, 640);
    };
    img.src = p.src || p.thumbSrc;
  });

  if (!open) return null;

  const renderTargetToBlob = (p: PhotoItem): Promise<Blob | null> =>
    new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        drawStyled(canvas, img);
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92);
      };
      img.onerror = () => resolve(null);
      img.src = p.origSrc || p.src;
    });

  const handleSaveToLibrary = async () => {
    if (busy || targets.length === 0) return;
    setBusy(true);
    setDoneMsg(null);
    setProgress({ done: 0, total: targets.length });
    const out: Array<{ file: File; folder: string; dateMs: number }> = [];
    for (let i = 0; i < targets.length; i++) {
      const p = targets[i];
      const blob = await renderTargetToBlob(p);
      if (blob) {
        const stem = p.name.replace(/\.[^.]+$/, '');
        const f = new File([blob], `${stem}_framed.jpg`, {
          type: 'image/jpeg',
          lastModified: p.ts || Date.now(),
        });
        out.push({ file: f, folder: p.folder || 'Watermarked', dateMs: p.ts || Date.now() });
      }
      setProgress({ done: i + 1, total: targets.length });
    }
    const added = await onSaveCopies(out);
    setDoneMsg(`Saved ${added} watermarked/framed ${added === 1 ? 'copy' : 'copies'} to your library.`);
    setBusy(false);
  };

  const handleDownloadFirst = async () => {
    if (!targets[0]) return;
    setBusy(true);
    const blob = await renderTargetToBlob(targets[0]);
    if (blob) {
      const stem = targets[0].name.replace(/\.[^.]+$/, '');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stem}_framed.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    }
    setBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <Stamp className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Watermark &amp; Frame Studio</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Add signatures, tiled marks, or Polaroid/gallery frames
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close watermark studio"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Preview */}
        <div className="mb-4 flex max-h-56 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black p-2">
          {targets.length > 0 ? (
            <canvas ref={previewRef} className="max-h-52 max-w-full rounded-lg object-contain" />
          ) : (
            <div className="py-10 text-xs text-[var(--tx2)]">Add a photo to preview</div>
          )}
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
              onClick={() => setScope('single')}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                scope === 'single'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              Latest Photo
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
              className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
            >
              {folders.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          )}

          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Watermark text (leave blank for frame only)"
            className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
          />

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Position</span>
              <select
                value={position}
                onChange={(e) => setPosition(e.target.value as Position)}
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="br">Bottom Right</option>
                <option value="bl">Bottom Left</option>
                <option value="tr">Top Right</option>
                <option value="tl">Top Left</option>
                <option value="center">Center</option>
                <option value="tile">Diagonal Tile</option>
              </select>
            </label>
            <label className="space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Frame</span>
              <select
                value={frame}
                onChange={(e) => setFrame(e.target.value as FrameStyle)}
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="none">No Frame</option>
                <option value="white">White Gallery</option>
                <option value="black">Black Border</option>
                <option value="polaroid">Polaroid</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3 text-[11px]">
            <label className="space-y-1">
              <span className="text-[var(--tx2)]">Opacity {Math.round(opacity * 100)}%</span>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-full accent-[#2d8cff]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--tx2)]">Size {fontSizePct.toFixed(1)}%</span>
              <input
                type="range"
                min={2}
                max={10}
                step={0.2}
                value={fontSizePct}
                onChange={(e) => setFontSizePct(Number(e.target.value))}
                className="w-full accent-[#2d8cff]"
              />
            </label>
            <label className="flex flex-col items-center justify-center gap-1">
              <span className="text-[var(--tx2)]">Ink</span>
              <div className="flex gap-1.5">
                {['#ffffff', '#000000', '#2d8cff'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`h-5 w-5 rounded-full ring-2 ${color === c ? 'ring-[#2d8cff]' : 'ring-white/20'}`}
                    style={{ backgroundColor: c }}
                    aria-label={`Color ${c}`}
                  />
                ))}
              </div>
            </label>
          </div>

          {doneMsg && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{doneMsg}</span>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={() => void handleDownloadFirst()}
              disabled={busy || targets.length === 0}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-white/[0.05] text-xs font-semibold text-white hover:bg-white/[0.1] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
            <button
              onClick={() => void handleSaveToLibrary()}
              disabled={busy || targets.length === 0}
              className="flex h-11 flex-[2] items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Stamp className="h-4 w-4" />
              )}
              <span>
                {busy ? `Applying ${progress.done}/${progress.total}…` : `Save ${targets.length} Copies`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
