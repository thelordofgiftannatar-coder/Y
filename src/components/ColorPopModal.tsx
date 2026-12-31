import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, Download, Sparkles, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface ColorPopModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
  onSaveCopy: (file: File, folder: string, dateMs: number) => Promise<void>;
}

type Mode = 'bokeh' | 'splash' | 'duotone';

const DUOTONES: Array<{ id: string; label: string; dark: [number, number, number]; light: [number, number, number] }> = [
  { id: 'cyber', label: 'Cyber', dark: [15, 23, 66], light: [56, 224, 240] },
  { id: 'gold', label: 'Noir Gold', dark: [14, 14, 18], light: [245, 200, 108] },
  { id: 'crimson', label: 'Crimson', dark: [22, 6, 12], light: [255, 76, 108] },
  { id: 'emerald', label: 'Void Mint', dark: [6, 28, 22], light: [104, 245, 190] },
  { id: 'sunset', label: 'Sunset', dark: [48, 16, 62], light: [255, 148, 86] },
];

function rgbToHue(r: number, g: number, b: number): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  if (d === 0) return 0;
  let h = 0;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return (h * 60 + 360) % 360;
}

export function ColorPopModal({
  open,
  onClose,
  photos,
  selectedIds,
  onSaveCopy,
}: ColorPopModalProps) {
  const candidates = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<Mode>('bokeh');
  const [focusX, setFocusX] = useState(0.5);
  const [focusY, setFocusY] = useState(0.45);
  const [radiusPct, setRadiusPct] = useState(30);
  const [blurPx, setBlurPx] = useState(10);
  const [targetHue, setTargetHue] = useState(10);
  const [tolerance, setTolerance] = useState(32);
  const [duoId, setDuoId] = useState('cyber');
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const active = useMemo(() => {
    if (selectedIds && selectedIds.size > 0) {
      const sel = candidates.filter((p) => selectedIds.has(p.id));
      if (sel.length) return sel[idx % sel.length];
    }
    return candidates[idx % Math.max(1, candidates.length)] || null;
  }, [candidates, idx, selectedIds]);

  const paint = (canvas: HTMLCanvasElement, img: HTMLImageElement, maxW?: number) => {
    const scale = maxW ? Math.min(1, maxW / Math.max(1, img.naturalWidth)) : 1;
    const W = Math.max(1, Math.round(img.naturalWidth * scale));
    const H = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (mode === 'bokeh') {
      const scaledBlur = Math.max(1, Math.round(blurPx * scale * 1.4));
      ctx.save();
      ctx.filter = `blur(${scaledBlur}px)`;
      ctx.drawImage(img, 0, 0, W, H);
      ctx.restore();

      const off = document.createElement('canvas');
      off.width = W;
      off.height = H;
      const octx = off.getContext('2d');
      if (!octx) return;
      octx.drawImage(img, 0, 0, W, H);
      octx.globalCompositeOperation = 'destination-in';
      const cx = focusX * W;
      const cy = focusY * H;
      const rOuter = (Math.max(W, H) * (radiusPct + 22)) / 100;
      const rInner = (Math.max(W, H) * Math.max(8, radiusPct)) / 100;
      const grad = octx.createRadialGradient(cx, cy, rInner * 0.55, cx, cy, rOuter);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      octx.fillStyle = grad;
      octx.fillRect(0, 0, W, H);
      ctx.drawImage(off, 0, 0);
    } else if (mode === 'splash') {
      ctx.drawImage(img, 0, 0, W, H);
      const idata = ctx.getImageData(0, 0, W, H);
      const d = idata.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;
        const hue = rgbToHue(r, g, b);
        const diff = Math.min(Math.abs(hue - targetHue), 360 - Math.abs(hue - targetHue));
        if (diff > tolerance || sat < 0.14) {
          const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          d[i] = lum;
          d[i + 1] = lum;
          d[i + 2] = lum;
        }
      }
      ctx.putImageData(idata, 0, 0);
    } else {
      const preset = DUOTONES.find((x) => x.id === duoId) || DUOTONES[0];
      ctx.drawImage(img, 0, 0, W, H);
      const idata = ctx.getImageData(0, 0, W, H);
      const d = idata.data;
      for (let i = 0; i < d.length; i += 4) {
        const t = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        d[i] = Math.round(preset.dark[0] + (preset.light[0] - preset.dark[0]) * t);
        d[i + 1] = Math.round(preset.dark[1] + (preset.light[1] - preset.dark[1]) * t);
        d[i + 2] = Math.round(preset.dark[2] + (preset.light[2] - preset.dark[2]) * t);
      }
      ctx.putImageData(idata, 0, 0);
    }
  };

  useEffect(() => {
    if (!open || !active || !previewRef.current) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (previewRef.current) paint(previewRef.current, img, 640);
    };
    img.src = active.src || active.thumbSrc;
  });

  if (!open) return null;

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!previewRef.current || !active) return;
    const rect = previewRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    if (mode === 'bokeh') {
      setFocusX(nx);
      setFocusY(ny);
    } else if (mode === 'splash') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 64;
        c.height = 64;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 64, 64);
        const px = ctx.getImageData(
          Math.min(63, Math.floor(nx * 64)),
          Math.min(63, Math.floor(ny * 64)),
          1,
          1
        ).data;
        setTargetHue(Math.round(rgbToHue(px[0], px[1], px[2])));
      };
      img.src = active.src || active.thumbSrc;
    }
  };

  const renderFull = async (): Promise<Blob | null> => {
    if (!active) return null;
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = active.origSrc || active.src;
    });
    if (!img) return null;
    const c = document.createElement('canvas');
    paint(c, img);
    return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10">
              <Sparkles className="h-5 w-5 text-fuchsia-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Bokeh &amp; Color Pop</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Depth blur, selective color splash &amp; duotone
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close Bokeh & Color Pop"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {(
            [
              ['bokeh', 'Radial Bokeh'],
              ['splash', 'Color Splash'],
              ['duotone', 'Duotone'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              className={`rounded-xl border py-2 text-xs font-medium transition ${
                mode === id
                  ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                  : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mb-3 flex items-center justify-center rounded-2xl border border-white/[0.08] bg-black/60 p-2">
          {active ? (
            <canvas
              ref={previewRef}
              onClick={handleCanvasClick}
              className="max-h-64 w-auto cursor-crosshair rounded-lg"
            />
          ) : (
            <div className="py-12 text-xs text-[var(--tx2)]">No photos available</div>
          )}
        </div>

        {mode === 'bokeh' && (
          <div className="mb-3 space-y-2 text-[11px] text-[var(--tx2)]">
            <div className="text-center text-[10px]">Tap anywhere on the photo to move focus</div>
            <label className="block">
              Focus Radius: <span className="font-mono-num text-white">{radiusPct}%</span>
              <input
                type="range"
                min={10}
                max={60}
                value={radiusPct}
                onChange={(e) => setRadiusPct(Number(e.target.value))}
                className="w-full accent-[#2d8cff]"
              />
            </label>
            <label className="block">
              Blur Strength: <span className="font-mono-num text-white">{blurPx}px</span>
              <input
                type="range"
                min={2}
                max={24}
                value={blurPx}
                onChange={(e) => setBlurPx(Number(e.target.value))}
                className="w-full accent-[#2d8cff]"
              />
            </label>
          </div>
        )}

        {mode === 'splash' && (
          <div className="mb-3 space-y-2 text-[11px] text-[var(--tx2)]">
            <div className="text-center text-[10px]">Tap a color on the photo to isolate it</div>
            <label className="block">
              Target Hue: <span className="font-mono-num text-white">{targetHue}°</span>
              <input
                type="range"
                min={0}
                max={359}
                value={targetHue}
                onChange={(e) => setTargetHue(Number(e.target.value))}
                className="w-full accent-[#2d8cff]"
              />
            </label>
            <label className="block">
              Color Range: <span className="font-mono-num text-white">±{tolerance}°</span>
              <input
                type="range"
                min={8}
                max={80}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-full accent-[#2d8cff]"
              />
            </label>
          </div>
        )}

        {mode === 'duotone' && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {DUOTONES.map((d) => (
              <button
                key={d.id}
                onClick={() => setDuoId(d.id)}
                className={`rounded-xl border px-3 py-1.5 text-[11px] font-medium transition ${
                  duoId === d.id
                    ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        )}

        <div className="mb-3 flex items-center justify-between gap-2 text-xs text-[var(--tx2)]">
          <button
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 hover:text-white"
          >
            Prev
          </button>
          <span className="truncate text-[11px]">{active?.name || '—'}</span>
          <button
            onClick={() => setIdx((i) => i + 1)}
            className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 hover:text-white"
          >
            Next
          </button>
        </div>

        {doneMsg && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {doneMsg}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            disabled={busy || !active}
            onClick={async () => {
              setBusy(true);
              const blob = await renderFull();
              setBusy(false);
              if (!blob) return;
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${mode}-${Date.now()}.jpg`;
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 1500);
              setDoneMsg('Downloaded edited photo');
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] py-2.5 text-xs font-semibold text-white hover:bg-white/[0.12] disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Download
          </button>
          <button
            disabled={busy || !active}
            onClick={async () => {
              if (!active) return;
              setBusy(true);
              const blob = await renderFull();
              if (blob) {
                const file = new File([blob], `${mode}-${active.name || Date.now()}.jpg`, {
                  type: 'image/jpeg',
                });
                await onSaveCopy(file, active.folder || 'Edits', active.ts || Date.now());
                setDoneMsg('Saved copy to library');
              }
              setBusy(false);
            }}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#2d8cff] py-2.5 text-xs font-semibold text-white hover:bg-[#1e7ae6] disabled:opacity-40"
          >
            <Check className="h-4 w-4" />
            Save Copy
          </button>
        </div>
      </div>
    </div>
  );
}
