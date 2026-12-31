import { useMemo, useRef, useState } from 'react';
import { SplitSquareHorizontal, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes, isVideoMedia } from '../utils/compression';

interface BeforeAfterModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
}

export function BeforeAfterModal({ open, onClose, photos, selectedIds }: BeforeAfterModalProps) {
  const candidates = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [idx, setIdx] = useState(0);
  const [splitPct, setSplitPct] = useState(50);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const active = useMemo(() => {
    if (selectedIds && selectedIds.size > 0) {
      const sel = candidates.filter((p) => selectedIds.has(p.id));
      if (sel.length) return sel[idx % sel.length];
    }
    return candidates[idx % Math.max(1, candidates.length)] || null;
  }, [candidates, idx, selectedIds]);

  if (!open) return null;

  const updateSplit = (clientX: number) => {
    const el = boxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(2, Math.min(98, ((clientX - rect.left) / Math.max(1, rect.width)) * 100));
    setSplitPct(pct);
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
              <SplitSquareHorizontal className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Before / After Split</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Drag the divider to compare untouched original vs. optimized copy
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close split compare"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {active ? (
          <div className="space-y-3">
            <div
              ref={boxRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateSplit(e.clientX);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) updateSplit(e.clientX);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
              className="relative aspect-[4/3] w-full cursor-ew-resize touch-none overflow-hidden rounded-2xl border border-white/10 bg-black select-none"
            >
              {/* Optimized (Right / Base) */}
              <img
                src={active.src || active.thumbSrc}
                alt="Optimized"
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain"
              />
              {/* Original (Left Clipped) */}
              <img
                src={active.origSrc || active.src}
                alt="Original"
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain"
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              />
              {/* Labels */}
              <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                Original · {formatBytes(active.originalSize)}
              </span>
              <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-[#2d8cff]/80 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                Saved · {formatBytes(active.compressedSize)}
              </span>
              {/* Handle Line */}
              <div
                className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.8)]"
                style={{ left: `${splitPct}%` }}
              >
                <span className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-lg">
                  <SplitSquareHorizontal className="h-4 w-4" />
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="truncate font-semibold text-white">{active.name}</div>
                <div className="font-mono-num text-[11px] text-[var(--tx2)]">
                  {active.width}×{active.height} · {active.format} → {active.compressedFormat}
                </div>
              </div>
              <button
                onClick={() => setIdx((i) => i + 1)}
                className="shrink-0 rounded-xl bg-white/[0.08] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/[0.15]"
              >
                Next Photo
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
            Import a photo first to compare original vs. optimized versions.
          </div>
        )}
      </div>
    </div>
  );
}
