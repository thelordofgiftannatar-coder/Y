import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Layers, Trash2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface BurstFinderModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onTrashIds: (ids: number[]) => Promise<void>;
}

async function computeSharpness(src: string): Promise<number> {
  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = src;
  });
  if (!img) return 0;
  const w = 96;
  const h = Math.max(1, Math.round((img.naturalHeight / Math.max(1, img.naturalWidth)) * w));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return 0;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    gray[i] = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
  }
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const lap = -4 * gray[idx] + gray[idx - 1] + gray[idx + 1] + gray[idx - w] + gray[idx + w];
      sum += lap;
      sumSq += lap * lap;
      count++;
    }
  }
  if (!count) return 0;
  const mean = sum / count;
  return Math.max(0, sumSq / count - mean * mean);
}

export function BurstFinderModal({ open, onClose, photos, onTrashIds }: BurstFinderModalProps) {
  const [windowSec, setWindowSec] = useState(5);
  const [sharpScores, setSharpScores] = useState<Record<number, number>>({});
  const [keepIds, setKeepIds] = useState<Set<number>>(new Set());
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const bursts = useMemo(() => {
    const sorted = photos
      .filter((p) => !p.del && !isVideoMedia(p) && p.ts > 0)
      .sort((a, b) => a.ts - b.ts);
    const groups: PhotoItem[][] = [];
    let current: PhotoItem[] = [];
    for (const p of sorted) {
      if (!current.length) {
        current = [p];
      } else if (p.ts - current[current.length - 1].ts <= windowSec * 1000) {
        current.push(p);
      } else {
        if (current.length >= 2) groups.push(current);
        current = [p];
      }
    }
    if (current.length >= 2) groups.push(current);
    return groups.reverse().slice(0, 40);
  }, [photos, windowSec]);

  useEffect(() => {
    if (!open) return;
    setDoneMsg(null);
    let cancelled = false;
    const run = async () => {
      const nextScores: Record<number, number> = {};
      const allItems = bursts.flat();
      for (const p of allItems.slice(0, 120)) {
        if (cancelled) return;
        nextScores[p.id] = await computeSharpness(p.thumbSrc || p.src);
      }
      if (cancelled) return;
      setSharpScores(nextScores);
      const best = new Set<number>();
      for (const g of bursts) {
        let winner = g[0];
        let bestScore = nextScores[g[0].id] ?? 0;
        for (const item of g) {
          const s = nextScores[item.id] ?? 0;
          if (s > bestScore) {
            bestScore = s;
            winner = item;
          }
        }
        best.add(winner.id);
      }
      setKeepIds(best);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [open, bursts]);

  if (!open) return null;

  const trashList = bursts.flat().filter((p) => !keepIds.has(p.id)).map((p) => p.id);

  const toggleKeep = (id: number) => {
    setKeepIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10">
              <Layers className="h-5 w-5 text-[#7ab8ff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Burst Cleaner</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Auto-group rapid shots &amp; keep the sharpest frame
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close burst cleaner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {[2, 5, 15, 60].map((sec) => (
              <button
                key={sec}
                onClick={() => setWindowSec(sec)}
                className={`rounded-xl border px-3 py-1.5 text-[11px] font-medium transition ${
                  windowSec === sec
                    ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                {sec}s gap
              </button>
            ))}
          </div>
          <span className="font-mono-num text-[11px] text-[var(--tx2)]">
            {bursts.length} groups
          </span>
        </div>

        {doneMsg && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {doneMsg}
          </div>
        )}

        {bursts.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] py-10 text-center text-xs text-[var(--tx2)]">
            No burst sequences found within {windowSec}s.
          </div>
        ) : (
          <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {bursts.map((g, gi) => {
              const bestId = g.reduce((best, item) =>
                (sharpScores[item.id] ?? 0) > (sharpScores[best.id] ?? 0) ? item : best
              ).id;
              return (
                <div
                  key={gi}
                  className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3"
                >
                  <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--tx2)]">
                    <span>{g[0].date} • {g[0].time}</span>
                    <span className="font-mono-num">{g.length} shots</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {g.map((p) => {
                      const kept = keepIds.has(p.id);
                      const isBest = p.id === bestId && (sharpScores[p.id] ?? 0) > 0;
                      return (
                        <button
                          key={p.id}
                          onClick={() => toggleKeep(p.id)}
                          className={`relative aspect-square overflow-hidden rounded-xl border transition ${
                            kept
                              ? 'border-emerald-400 ring-1 ring-emerald-400/50'
                              : 'border-red-500/40 opacity-50 grayscale'
                          }`}
                        >
                          <img src={p.thumbSrc || p.src} alt="" className="h-full w-full object-cover" />
                          {isBest && (
                            <span className="absolute bottom-1 left-1 rounded-full bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold text-black">
                              Sharpest
                            </span>
                          )}
                          <span
                            className={`absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full ${
                              kept ? 'bg-emerald-500 text-black' : 'bg-red-500/80 text-white'
                            }`}
                          >
                            {kept ? <Check className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {bursts.length > 0 && (
          <button
            disabled={trashList.length === 0}
            onClick={async () => {
              await onTrashIds(trashList);
              setDoneMsg(`Moved ${trashList.length} extra burst shots to Trash`);
            }}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-red-500/90 py-3 text-xs font-semibold text-white transition hover:bg-red-500 disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
            Trash {trashList.length} Unchecked Shot{trashList.length === 1 ? '' : 's'}
          </button>
        )}
      </div>
    </div>
  );
}
