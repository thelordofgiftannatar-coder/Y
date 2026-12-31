import { useMemo, useState } from 'react';
import { Palette, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface ColorExplorerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onOpenPhoto: (list: PhotoItem[], index: number) => void;
}

const COLOR_BUCKETS = [
  { key: 'red', label: 'Red', hex: '#ef4444' },
  { key: 'orange', label: 'Orange', hex: '#f97316' },
  { key: 'yellow', label: 'Yellow', hex: '#eab308' },
  { key: 'green', label: 'Green', hex: '#22c55e' },
  { key: 'cyan', label: 'Cyan', hex: '#06b6d4' },
  { key: 'blue', label: 'Blue', hex: '#3b82f6' },
  { key: 'purple', label: 'Purple', hex: '#a855f7' },
  { key: 'pink', label: 'Pink', hex: '#ec4899' },
  { key: 'dark', label: 'Dark', hex: '#27272a' },
  { key: 'light', label: 'Bright', hex: '#e4e4e7' },
];

export function ColorExplorerModal({
  open,
  onClose,
  photos,
  onOpenPhoto,
}: ColorExplorerModalProps) {
  const [selectedColor, setSelectedColor] = useState<string>('blue');

  const live = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);

  const counts = useMemo(() => {
    const map: Record<string, PhotoItem[]> = {};
    for (const c of COLOR_BUCKETS) map[c.key] = [];
    for (const p of live) {
      const tags = new Set([...(p.tags || []), ...(p.preTags || [])].map((t) => t.toLowerCase()));
      for (const c of COLOR_BUCKETS) {
        if (tags.has(c.key) || (c.key === 'dark' && tags.has('black')) || (c.key === 'light' && tags.has('white'))) {
          map[c.key].push(p);
        }
      }
    }
    return map;
  }, [live]);

  if (!open) return null;

  const activeList = counts[selectedColor] || [];

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#0d0e12] text-[var(--tx)] shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] p-5 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-fuchsia-500/15 ring-1 ring-fuchsia-500/35">
              <Palette className="h-5 w-5 text-fuchsia-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Color &amp; Mood Explorer</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Browse your gallery by dominant color palette
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close color explorer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-2 p-5 pb-3">
          {COLOR_BUCKETS.map((c) => {
            const active = selectedColor === c.key;
            const n = (counts[c.key] || []).length;
            return (
              <button
                key={c.key}
                onClick={() => setSelectedColor(c.key)}
                className={`flex flex-col items-center gap-1 rounded-2xl border px-2 py-2.5 transition ${
                  active
                    ? 'border-white/50 bg-white/[0.1]'
                    : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.06]'
                }`}
              >
                <span
                  className="h-6 w-6 rounded-full ring-1 ring-white/25"
                  style={{ backgroundColor: c.hex }}
                />
                <span className="text-[10px] font-medium text-white">{c.label}</span>
                <span className="font-mono-num text-[10px] text-[var(--tx2)]">{n}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          {activeList.length > 0 ? (
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
              {activeList.slice(0, 120).map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onClose();
                    onOpenPhoto(activeList, idx);
                  }}
                  className="aspect-square overflow-hidden rounded-xl bg-black ring-1 ring-white/10 transition hover:scale-[1.03]"
                >
                  <img
                    src={p.thumbSrc || p.src}
                    alt={p.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
              No photos matched this dominant color yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
