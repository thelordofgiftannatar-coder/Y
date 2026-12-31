import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Check, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface HistogramModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
}

interface AnalysisStats {
  meanLuma: number;
  clippedShadowsPct: number;
  clippedHighlightsPct: number;
  swatches: string[];
}

export function HistogramModal({ open, onClose, photos, selectedIds }: HistogramModalProps) {
  const candidates = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [idx, setIdx] = useState(0);
  const [stats, setStats] = useState<AnalysisStats | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const active = useMemo(() => {
    if (selectedIds && selectedIds.size > 0) {
      const sel = candidates.filter((p) => selectedIds.has(p.id));
      if (sel.length) return sel[idx % sel.length];
    }
    return candidates[idx % Math.max(1, candidates.length)] || null;
  }, [candidates, idx, selectedIds]);

  useEffect(() => {
    if (!open || !active || !canvasRef.current) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const s = 180;
      const tmp = document.createElement('canvas');
      tmp.width = s;
      tmp.height = s;
      const tctx = tmp.getContext('2d', { willReadFrequently: true });
      if (!tctx) return;
      tctx.drawImage(img, 0, 0, s, s);
      const { data } = tctx.getImageData(0, 0, s, s);

      const rH = new Uint32Array(256);
      const gH = new Uint32Array(256);
      const bH = new Uint32Array(256);
      const lH = new Uint32Array(256);
      const colorBuckets = new Map<string, number>();

      let sumL = 0;
      let dark = 0;
      let bright = 0;
      const total = s * s;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const l = Math.min(255, Math.round(0.299 * r + 0.587 * g + 0.114 * b));
        rH[r]++;
        gH[g]++;
        bH[b]++;
        lH[l]++;
        sumL += l;
        if (l <= 5) dark++;
        if (l >= 250) bright++;

        const qr = Math.round(r / 32) * 32;
        const qg = Math.round(g / 32) * 32;
        const qb = Math.round(b / 32) * 32;
        const hex = `#${[qr, qg, qb]
          .map((v) => Math.min(255, v).toString(16).padStart(2, '0'))
          .join('')}`;
        colorBuckets.set(hex, (colorBuckets.get(hex) || 0) + 1);
      }

      const maxVal = Math.max(1, ...Array.from(rH), ...Array.from(gH), ...Array.from(bH), ...Array.from(lH));
      const c = canvasRef.current;
      if (c) {
        c.width = 512;
        c.height = 170;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#07080a';
          ctx.fillRect(0, 0, c.width, c.height);

          const drawLine = (hist: Uint32Array, stroke: string, fill: string) => {
            ctx.beginPath();
            ctx.moveTo(0, c.height);
            for (let x = 0; x < 256; x++) {
              const px = (x / 255) * c.width;
              const py = c.height - (hist[x] / maxVal) * (c.height - 12);
              ctx.lineTo(px, py);
            }
            ctx.lineTo(c.width, c.height);
            ctx.closePath();
            ctx.fillStyle = fill;
            ctx.fill();
            ctx.strokeStyle = stroke;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          };
          drawLine(rH, 'rgba(239,68,68,0.85)', 'rgba(239,68,68,0.18)');
          drawLine(gH, 'rgba(34,197,94,0.85)', 'rgba(34,197,94,0.18)');
          drawLine(bH, 'rgba(59,130,246,0.9)', 'rgba(59,130,246,0.2)');
          drawLine(lH, 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0.06)');
        }
      }

      const swatches = Array.from(colorBuckets.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([hex]) => hex);

      setStats({
        meanLuma: Math.round((sumL / total / 255) * 100),
        clippedShadowsPct: Number(((dark / total) * 100).toFixed(1)),
        clippedHighlightsPct: Number(((bright / total) * 100).toFixed(1)),
        swatches,
      });
    };
    img.src = active.thumbSrc || active.src;
  }, [active, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <BarChart3 className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Histogram &amp; Exposure</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                RGB curves, clipping alerts &amp; copyable hex palette
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close histogram"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {active ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img
                src={active.thumbSrc || active.src}
                alt={active.name}
                className="h-14 w-14 rounded-xl bg-black object-cover ring-1 ring-white/10"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-white">{active.name}</div>
                <div className="font-mono-num text-[11px] text-[var(--tx2)]">
                  {active.width}×{active.height} · {active.format}
                </div>
              </div>
              <button
                onClick={() => setIdx((i) => i + 1)}
                className="rounded-xl bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/[0.14]"
              >
                Next
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-black p-2">
              <canvas ref={canvasRef} className="h-36 w-full" />
            </div>

            {stats && (
              <>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-white/[0.04] p-2.5">
                    <div className="font-mono-num font-bold text-white">{stats.meanLuma}%</div>
                    <div className="text-[10px] text-[var(--tx2)]">Brightness</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] p-2.5">
                    <div className="font-mono-num font-bold text-sky-300">
                      {stats.clippedShadowsPct}%
                    </div>
                    <div className="text-[10px] text-[var(--tx2)]">Crushed Dark</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.04] p-2.5">
                    <div className="font-mono-num font-bold text-amber-300">
                      {stats.clippedHighlightsPct}%
                    </div>
                    <div className="text-[10px] text-[var(--tx2)]">Blown Bright</div>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                    Dominant Palette (click to copy hex)
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {stats.swatches.map((hex) => (
                      <button
                        key={hex}
                        onClick={() => {
                          try {
                            void navigator.clipboard?.writeText(hex);
                            setCopied(hex);
                            window.setTimeout(() => setCopied(null), 1500);
                          } catch {
                            // ignore
                          }
                        }}
                        className="flex flex-col items-center gap-1"
                        title={`Copy ${hex}`}
                      >
                        <span
                          className="flex h-9 w-full items-center justify-center rounded-xl ring-1 ring-white/20"
                          style={{ backgroundColor: hex }}
                        >
                          {copied === hex && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                        </span>
                        <span className="font-mono-num text-[9px] text-[var(--tx2)]">{hex}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
            Import a photo first to analyze its histogram.
          </div>
        )}
      </div>
    </div>
  );
}
