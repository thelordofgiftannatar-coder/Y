import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download, Type, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface CaptionStudioModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
  onSaveCopy: (file: File, folder: string, dateMs: number) => Promise<void>;
}

export function CaptionStudioModal({
  open,
  onClose,
  photos,
  selectedIds,
  onSaveCopy,
}: CaptionStudioModalProps) {
  const candidates = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [idx, setIdx] = useState(0);
  const [topText, setTopText] = useState('');
  const [bottomText, setBottomText] = useState('');
  const [style, setStyle] = useState<'outline' | 'pill' | 'bar'>('outline');
  const [sizePct, setSizePct] = useState(7);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const active = useMemo(() => {
    if (selectedIds && selectedIds.size > 0) {
      const sel = candidates.filter((p) => selectedIds.has(p.id));
      if (sel.length) return sel[idx % sel.length];
    }
    return candidates[idx % Math.max(1, candidates.length)] || null;
  }, [candidates, idx, selectedIds]);

  const draw = (c: HTMLCanvasElement, img: HTMLImageElement, maxW?: number) => {
    const scale = maxW ? Math.min(1, maxW / Math.max(1, img.naturalWidth)) : 1;
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, c.width, c.height);

    const fontSize = Math.max(16, Math.round((c.width * sizePct) / 100));
    ctx.font = `800 ${fontSize}px system-ui, Impact, sans-serif`;
    ctx.textAlign = 'center';

    const paintLine = (txt: string, isTop: boolean) => {
      const t = txt.trim();
      if (!t) return;
      const y = isTop ? Math.round(fontSize * 1.15) : c.height - Math.round(fontSize * 0.55);
      const metrics = ctx.measureText(t);
      if (style === 'bar') {
        ctx.fillStyle = 'rgba(0,0,0,0.78)';
        const bh = Math.round(fontSize * 1.5);
        ctx.fillRect(0, isTop ? 0 : c.height - bh, c.width, bh);
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.fillText(t, c.width / 2, isTop ? bh / 2 : c.height - bh / 2);
      } else if (style === 'pill') {
        const pw = Math.min(c.width - 24, metrics.width + fontSize * 0.9);
        const ph = Math.round(fontSize * 1.35);
        const py = isTop ? Math.round(fontSize * 0.35) : c.height - ph - Math.round(fontSize * 0.35);
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.beginPath();
        ctx.roundRect((c.width - pw) / 2, py, pw, ph, Math.round(ph / 2));
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.fillText(t, c.width / 2, py + ph / 2);
      } else {
        ctx.textBaseline = isTop ? 'top' : 'bottom';
        ctx.lineWidth = Math.max(3, Math.round(fontSize * 0.14));
        ctx.strokeStyle = '#000000';
        ctx.strokeText(t, c.width / 2, isTop ? Math.round(fontSize * 0.35) : y);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(t, c.width / 2, isTop ? Math.round(fontSize * 0.35) : y);
      }
    };

    paintLine(topText, true);
    paintLine(bottomText, false);
  };

  useEffect(() => {
    if (!open || !active || !previewRef.current) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (previewRef.current) draw(previewRef.current, img, 640);
    };
    img.src = active.src || active.thumbSrc;
  });

  if (!open) return null;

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
    draw(c, img);
    return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <Type className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Caption &amp; Meme Studio</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Add bold top/bottom text, bars, or clean pill captions
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close caption studio"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {active ? (
          <div className="space-y-3">
            <div className="flex max-h-56 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black p-1">
              <canvas ref={previewRef} className="max-h-52 max-w-full rounded-lg object-contain" />
            </div>

            <input
              type="text"
              value={topText}
              onChange={(e) => setTopText(e.target.value)}
              placeholder="Top caption…"
              className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
            />
            <input
              type="text"
              value={bottomText}
              onChange={(e) => setBottomText(e.target.value)}
              placeholder="Bottom caption…"
              className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
            />

            <div className="grid grid-cols-3 gap-1.5">
              {(['outline', 'pill', 'bar'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStyle(s)}
                  className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                    style === s
                      ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                      : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <label className="block space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Text Size {sizePct}%</span>
              <input
                type="range"
                min={3}
                max={12}
                value={sizePct}
                onChange={(e) => setSizePct(Number(e.target.value))}
                className="w-full accent-[#2d8cff]"
              />
            </label>

            {doneMsg && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{doneMsg}</span>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => setIdx((i) => i + 1)}
                className="h-11 rounded-2xl border border-white/12 bg-white/[0.05] px-3 text-xs font-semibold text-white"
              >
                Next
              </button>
              <button
                onClick={async () => {
                  const blob = await renderFull();
                  if (!blob) return;
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${active.name.replace(/\.[^.]+$/, '')}_captioned.jpg`;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
                }}
                className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-white/[0.05] text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
              <button
                onClick={async () => {
                  const blob = await renderFull();
                  if (!blob) return;
                  const f = new File([blob], `${active.name.replace(/\.[^.]+$/, '')}_captioned.jpg`, {
                    type: 'image/jpeg',
                    lastModified: active.ts || Date.now(),
                  });
                  await onSaveCopy(f, active.folder || 'Captioned', active.ts || Date.now());
                  setDoneMsg('Saved captioned copy to your library.');
                }}
                className="flex h-11 flex-[1.2] items-center justify-center rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110"
              >
                Save Copy
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
            Import a photo first to add captions.
          </div>
        )}
      </div>
    </div>
  );
}
