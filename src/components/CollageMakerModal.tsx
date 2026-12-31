import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, Download, LayoutGrid, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface CollageMakerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
  onSaveCopy: (file: File, folder: string, dateMs: number) => Promise<void>;
}

type AspectPreset = '1:1' | '4:5' | '9:16' | '16:9';
type LayoutPreset = '2h' | '2v' | '3hero' | '4grid' | '6grid' | '9grid';

interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}

const LAYOUT_OPTIONS: Array<{ id: LayoutPreset; label: string; count: number }> = [
  { id: '2h', label: '2 Side', count: 2 },
  { id: '2v', label: '2 Stack', count: 2 },
  { id: '3hero', label: '3 Hero', count: 3 },
  { id: '4grid', label: '2×2', count: 4 },
  { id: '6grid', label: '3×2', count: 6 },
  { id: '9grid', label: '3×3', count: 9 },
];

const ASPECT_DIMS: Record<AspectPreset, { w: number; h: number }> = {
  '1:1': { w: 1440, h: 1440 },
  '4:5': { w: 1200, h: 1500 },
  '9:16': { w: 1080, h: 1920 },
  '16:9': { w: 1920, h: 1080 },
};

const BG_SWATCHES = ['#000000', '#121318', '#ffffff', '#f5efe6', '#1e293b', '#271a1c'];

function computeCells(layout: LayoutPreset, W: number, H: number, gap: number): Cell[] {
  const innerW = W - gap * 2;
  const innerH = H - gap * 2;
  const cells: Cell[] = [];

  if (layout === '2h') {
    const cw = (innerW - gap) / 2;
    cells.push({ x: gap, y: gap, w: cw, h: innerH });
    cells.push({ x: gap * 2 + cw, y: gap, w: cw, h: innerH });
  } else if (layout === '2v') {
    const ch = (innerH - gap) / 2;
    cells.push({ x: gap, y: gap, w: innerW, h: ch });
    cells.push({ x: gap, y: gap * 2 + ch, w: innerW, h: ch });
  } else if (layout === '3hero') {
    const leftW = (innerW - gap) * 0.58;
    const rightW = innerW - gap - leftW;
    const halfH = (innerH - gap) / 2;
    cells.push({ x: gap, y: gap, w: leftW, h: innerH });
    cells.push({ x: gap * 2 + leftW, y: gap, w: rightW, h: halfH });
    cells.push({ x: gap * 2 + leftW, y: gap * 2 + halfH, w: rightW, h: halfH });
  } else if (layout === '4grid') {
    const cw = (innerW - gap) / 2;
    const ch = (innerH - gap) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        cells.push({ x: gap + c * (cw + gap), y: gap + r * (ch + gap), w: cw, h: ch });
      }
    }
  } else if (layout === '6grid') {
    const cw = (innerW - gap * 2) / 3;
    const ch = (innerH - gap) / 2;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({ x: gap + c * (cw + gap), y: gap + r * (ch + gap), w: cw, h: ch });
      }
    }
  } else {
    const cw = (innerW - gap * 2) / 3;
    const ch = (innerH - gap * 2) / 3;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({ x: gap + c * (cw + gap), y: gap + r * (ch + gap), w: cw, h: ch });
      }
    }
  }
  return cells;
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
  ctx.clip();

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const cellRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > cellRatio) {
    sw = img.naturalHeight * cellRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / cellRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

export function CollageMakerModal({
  open,
  onClose,
  photos,
  selectedIds,
  onSaveCopy,
}: CollageMakerModalProps) {
  const candidates = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [layout, setLayout] = useState<LayoutPreset>('4grid');
  const [aspect, setAspect] = useState<AspectPreset>('1:1');
  const [gap, setGap] = useState(18);
  const [radius, setRadius] = useState(18);
  const [bg, setBg] = useState('#000000');
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const requiredCount = LAYOUT_OPTIONS.find((l) => l.id === layout)?.count ?? 4;

  useEffect(() => {
    if (!open) return;
    setStatus(null);
    const initial =
      selectedIds && selectedIds.size > 0
        ? candidates.filter((p) => selectedIds.has(p.id)).map((p) => p.id)
        : candidates.slice(0, 9).map((p) => p.id);
    setPickedIds(initial.slice(0, 9));
  }, [open, candidates, selectedIds]);

  const activePhotos = useMemo(() => {
    const byId = new Map(candidates.map((p) => [p.id, p]));
    return pickedIds.map((id) => byId.get(id)).filter((p): p is PhotoItem => Boolean(p)).slice(0, requiredCount);
  }, [candidates, pickedIds, requiredCount]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    const renderPreview = async () => {
      const dims = ASPECT_DIMS[aspect];
      const scale = 540 / Math.max(dims.w, dims.h);
      const W = Math.round(dims.w * scale);
      const H = Math.round(dims.h * scale);
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const cells = computeCells(layout, W, H, gap * scale);
      const imgs = await Promise.all(
        activePhotos.map(
          (p) =>
            new Promise<HTMLImageElement | null>((resolve) => {
              const el = new Image();
              el.crossOrigin = 'anonymous';
              el.onload = () => resolve(el);
              el.onerror = () => resolve(null);
              el.src = p.src || p.thumbSrc;
            })
        )
      );
      if (cancelled) return;

      cells.forEach((cell, i) => {
        const img = imgs[i];
        if (img) {
          drawCover(ctx, img, cell.x, cell.y, cell.w, cell.h, radius * scale);
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.beginPath();
          ctx.roundRect(cell.x, cell.y, cell.w, cell.h, Math.min(radius * scale, cell.w / 2, cell.h / 2));
          ctx.fill();
        }
      });
    };
    void renderPreview();
    return () => {
      cancelled = true;
    };
  }, [open, activePhotos, layout, aspect, gap, radius, bg]);

  if (!open) return null;

  const togglePick = (id: number) => {
    setPickedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= requiredCount) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const renderFullBlob = async (): Promise<Blob | null> => {
    const dims = ASPECT_DIMS[aspect];
    const c = document.createElement('canvas');
    c.width = dims.w;
    c.height = dims.h;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, dims.w, dims.h);

    const cells = computeCells(layout, dims.w, dims.h, gap);
    const imgs = await Promise.all(
      activePhotos.map(
        (p) =>
          new Promise<HTMLImageElement | null>((resolve) => {
            const el = new Image();
            el.crossOrigin = 'anonymous';
            el.onload = () => resolve(el);
            el.onerror = () => resolve(null);
            el.src = p.origSrc || p.src;
          })
      )
    );
    cells.forEach((cell, i) => {
      const img = imgs[i];
      if (img) drawCover(ctx, img, cell.x, cell.y, cell.w, cell.h, radius);
    });
    return new Promise((r) => c.toBlob(r, 'image/png'));
  };

  const handleDownload = async () => {
    if (!activePhotos.length) return;
    setBusy(true);
    setStatus(null);
    const blob = await renderFullBlob();
    setBusy(false);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `collage-${layout}-${aspect.replace(':', 'x')}.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    setStatus('Collage downloaded');
  };

  const handleSave = async () => {
    if (!activePhotos.length) return;
    setBusy(true);
    setStatus(null);
    const blob = await renderFullBlob();
    if (blob) {
      const file = new File([blob], `collage-${Date.now()}.png`, { type: 'image/png' });
      const first = activePhotos[0];
      await onSaveCopy(file, first.folder || 'Collages', first.ts || Date.now());
      setStatus('Saved collage to library');
    }
    setBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10">
              <LayoutGrid className="h-5 w-5 text-[#7ab8ff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Collage Maker</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Combine {requiredCount} photos into a custom grid
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close collage maker"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex items-center justify-center rounded-2xl border border-white/[0.08] bg-black/60 p-3">
          <canvas ref={canvasRef} className="max-h-64 w-auto rounded-lg" />
        </div>

        <div className="space-y-3">
          <div>
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              Layout
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setLayout(opt.id)}
                  className={`rounded-xl border px-1.5 py-2 text-[11px] font-medium transition ${
                    layout === opt.id
                      ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                      : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                Aspect
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(['1:1', '4:5', '9:16', '16:9'] as AspectPreset[]).map((a) => (
                  <button
                    key={a}
                    onClick={() => setAspect(a)}
                    className={`rounded-lg border py-1.5 text-[11px] font-medium transition ${
                      aspect === a
                        ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                        : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)]'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                Background
              </div>
              <div className="flex items-center gap-2">
                {BG_SWATCHES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setBg(c)}
                    style={{ backgroundColor: c }}
                    className={`h-7 w-7 rounded-full border transition ${
                      bg === c ? 'scale-110 border-[#2d8cff] ring-2 ring-[#2d8cff]/40' : 'border-white/20'
                    }`}
                    aria-label={`Background ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-[11px] text-[var(--tx2)]">
              Gap: <span className="font-mono-num text-white">{gap}px</span>
              <input
                type="range"
                min={0}
                max={48}
                value={gap}
                onChange={(e) => setGap(Number(e.target.value))}
                className="mt-1 w-full accent-[#2d8cff]"
              />
            </label>
            <label className="text-[11px] text-[var(--tx2)]">
              Corners: <span className="font-mono-num text-white">{radius}px</span>
              <input
                type="range"
                min={0}
                max={64}
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="mt-1 w-full accent-[#2d8cff]"
              />
            </label>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              <span>Pick Photos ({activePhotos.length}/{requiredCount})</span>
            </div>
            <div className="grid max-h-32 grid-cols-6 gap-1.5 overflow-y-auto pr-1">
              {candidates.slice(0, 60).map((p) => {
                const pos = pickedIds.indexOf(p.id);
                const active = pos >= 0 && pos < requiredCount;
                return (
                  <button
                    key={p.id}
                    onClick={() => togglePick(p.id)}
                    className={`relative aspect-square overflow-hidden rounded-lg border ${
                      active ? 'border-[#2d8cff] ring-1 ring-[#2d8cff]' : 'border-white/10 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={p.thumbSrc || p.src} alt="" className="h-full w-full object-cover" />
                    {active && (
                      <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#2d8cff] text-[9px] font-bold text-white">
                        {pos + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {status && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              {status}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              disabled={busy || activePhotos.length === 0}
              onClick={() => void handleDownload()}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] py-2.5 text-xs font-semibold text-white transition hover:bg-white/[0.12] disabled:opacity-40"
            >
              <Download className="h-4 w-4" />
              Download PNG
            </button>
            <button
              disabled={busy || activePhotos.length === 0}
              onClick={() => void handleSave()}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#2d8cff] py-2.5 text-xs font-semibold text-white transition hover:bg-[#1e7ae6] disabled:opacity-40"
            >
              <Check className="h-4 w-4" />
              Save to Library
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
