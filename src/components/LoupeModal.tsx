import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface LoupeModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
}

export function LoupeModal({ open, onClose, photos, selectedIds }: LoupeModalProps) {
  const candidates = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState<4 | 8>(4);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [pixelHex, setPixelHex] = useState('#000000');
  const [pixelRgb, setPixelRgb] = useState('0, 0, 0');
  const [copied, setCopied] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const samplerRef = useRef<HTMLCanvasElement | null>(null);

  const active = useMemo(() => {
    if (selectedIds && selectedIds.size > 0) {
      const sel = candidates.filter((p) => selectedIds.has(p.id));
      if (sel.length) return sel[idx % sel.length];
    }
    return candidates[idx % Math.max(1, candidates.length)] || null;
  }, [candidates, idx, selectedIds]);

  useEffect(() => {
    if (!open || !active) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (ctx) ctx.drawImage(img, 0, 0);
      samplerRef.current = c;
    };
    img.src = active.origSrc || active.src;
  }, [active, open]);

  if (!open) return null;

  const sampleAt = (clientX: number, clientY: number) => {
    const stage = stageRef.current;
    const sampler = samplerRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const ry = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    setCursor({ x: rx * 100, y: ry * 100 });
    if (sampler) {
      const px = Math.min(sampler.width - 1, Math.floor(rx * sampler.width));
      const py = Math.min(sampler.height - 1, Math.floor(ry * sampler.height));
      const ctx = sampler.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        const [r, g, b] = ctx.getImageData(px, py, 1, 1).data;
        const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
        setPixelHex(hex);
        setPixelRgb(`${r}, ${g}, ${b}`);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/85 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <Search className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Focus Loupe &amp; Eyedropper</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Hover or drag to magnify {zoom}× and pick exact pixel colors
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close loupe"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {active ? (
          <div className="space-y-3">
            <div
              ref={stageRef}
              onPointerMove={(e) => sampleAt(e.clientX, e.clientY)}
              onPointerDown={(e) => sampleAt(e.clientX, e.clientY)}
              onPointerLeave={() => setCursor(null)}
              onClick={() => {
                try {
                  void navigator.clipboard?.writeText(pixelHex);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1400);
                } catch {
                  // ignore
                }
              }}
              className="relative aspect-[4/3] w-full cursor-crosshair overflow-hidden rounded-2xl border border-white/10 bg-black select-none"
            >
              <img
                src={active.origSrc || active.src}
                alt={active.name}
                draggable={false}
                className="h-full w-full object-fill"
              />
              {cursor && (
                <div
                  className="pointer-events-none absolute h-28 w-28 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-2 border-white shadow-2xl"
                  style={{
                    left: `${cursor.x}%`,
                    top: `${cursor.y}%`,
                    backgroundImage: `url(${active.origSrc || active.src})`,
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: `${zoom * 100}% ${zoom * 100}%`,
                    backgroundPosition: `${cursor.x}% ${cursor.y}%`,
                  }}
                >
                  <span className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/90 bg-transparent shadow" />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-8 w-8 rounded-lg ring-1 ring-white/25"
                  style={{ backgroundColor: pixelHex }}
                />
                <div>
                  <div className="font-mono-num flex items-center gap-1.5 font-semibold text-white">
                    <span>{pixelHex.toUpperCase()}</span>
                    {copied && <Check className="h-3.5 w-3.5 text-emerald-400" />}
                  </div>
                  <div className="font-mono-num text-[10px] text-[var(--tx2)]">
                    RGB({pixelRgb})
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setZoom((z) => (z === 4 ? 8 : 4))}
                  className="font-mono-num rounded-xl bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-[#7ab8ff] hover:bg-white/[0.15]"
                >
                  {zoom}×
                </button>
                <button
                  onClick={() => setIdx((i) => i + 1)}
                  className="rounded-xl bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.15]"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
            Import a photo to inspect it with the loupe.
          </div>
        )}
      </div>
    </div>
  );
}
