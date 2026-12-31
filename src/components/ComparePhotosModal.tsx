import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  RotateCcw,
  Star,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes, longDate } from '../utils/compression';

interface ComparePhotosModalProps {
  open: boolean;
  photos: PhotoItem[];
  onClose: () => void;
  onToggleFav: (photoId: number) => void;
  onTrash: (photoId: number) => void;
  onKeepOnly: (keepId: number, trashIds: number[]) => void;
}

export function ComparePhotosModal({
  open,
  photos,
  onClose,
  onToggleFav,
  onTrash,
  onKeepOnly,
}: ComparePhotosModalProps) {
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    if (!open) {
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open || photos.length === 0) return null;

  const items = photos.slice(0, 4);
  const gridClass =
    items.length === 1
      ? 'grid-cols-1'
      : items.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : items.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-2 grid-rows-2';

  const resetView = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const adjustZoom = (delta: number) => {
    setZoom((z) => {
      const next = Math.max(1, Math.min(5, Number((z + delta).toFixed(2))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-black text-white">
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#0a0b0e] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Columns2 className="h-5 w-5 text-[#2d8cff]" />
          <div>
            <h2 className="font-display text-sm font-semibold">Side-by-Side Compare</h2>
            <p className="text-[11px] text-[var(--tx2)]">
              Synced zoom &amp; drag across {items.length} photos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => adjustZoom(-0.5)}
            disabled={zoom <= 1}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.08] hover:bg-white/[0.15] disabled:opacity-35"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="font-mono-num min-w-[42px] text-center text-xs text-[#7ab8ff]">
            {zoom.toFixed(1)}×
          </span>
          <button
            onClick={() => adjustZoom(0.5)}
            disabled={zoom >= 5}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.08] hover:bg-white/[0.15] disabled:opacity-35"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            onClick={resetView}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.08] hover:bg-white/[0.15]"
            aria-label="Reset zoom"
            title="Reset zoom"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onClose}
            className="ml-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.1] hover:bg-white/[0.2]"
            aria-label="Close compare"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Synced Panes */}
      <div className={`grid flex-1 gap-2 overflow-hidden p-2 ${gridClass}`}>
        {items.map((p) => {
          const otherIds = items.filter((x) => x.id !== p.id).map((x) => x.id);
          return (
            <div
              key={p.id}
              className="relative flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#070709]"
            >
              <div
                className={`relative flex-1 overflow-hidden ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
                onWheel={(e) => {
                  e.preventDefault();
                  adjustZoom(e.deltaY < 0 ? 0.35 : -0.35);
                }}
                onDoubleClick={() => (zoom > 1 ? resetView() : setZoom(2.5))}
                onPointerDown={(e) => {
                  if (zoom <= 1) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
                }}
                onPointerMove={(e) => {
                  if (!dragRef.current || zoom <= 1) return;
                  setOffset({
                    x: dragRef.current.ox + (e.clientX - dragRef.current.x),
                    y: dragRef.current.oy + (e.clientY - dragRef.current.y),
                  });
                }}
                onPointerUp={() => {
                  dragRef.current = null;
                }}
                onPointerCancel={() => {
                  dragRef.current = null;
                }}
              >
                <img
                  src={p.origSrc || p.src}
                  alt={p.name}
                  draggable={false}
                  className="h-full w-full select-none object-contain transition-transform duration-75"
                  style={{
                    transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                  }}
                />
              </div>

              {/* Info & Actions Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/80 px-3 py-2 text-[11px]">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-white">{p.name}</div>
                  <div className="font-mono-num truncate text-[var(--tx2)]">
                    {p.width}×{p.height} · {formatBytes(p.originalSize || p.compressedSize)} ·{' '}
                    {longDate(p.date)}
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onToggleFav(p.id)}
                    className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                      p.fav
                        ? 'bg-amber-400/20 text-amber-300'
                        : 'bg-white/[0.08] text-[var(--tx2)] hover:text-white'
                    }`}
                    title={p.fav ? 'Remove favourite' : 'Favourite'}
                    aria-label="Toggle favourite"
                  >
                    <Star className={`h-3.5 w-3.5 ${p.fav ? 'fill-amber-300' : ''}`} />
                  </button>
                  {otherIds.length > 0 && (
                    <button
                      onClick={() => onKeepOnly(p.id, otherIds)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#2d8cff]/20 px-2 text-[11px] font-semibold text-[#7ab8ff] hover:bg-[#2d8cff]/35"
                      title="Keep this one and move the others to Trash"
                    >
                      <Check className="h-3 w-3" />
                      <span>Keep</span>
                    </button>
                  )}
                  <button
                    onClick={() => onTrash(p.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/30"
                    title="Move to Trash"
                    aria-label="Move to Trash"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
