import { ArrowLeft, ArrowRight, Check, Image as ImageIcon, Pin, RotateCcw, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';

interface AlbumCoverModalProps {
  open: boolean;
  albumName: string;
  items: PhotoItem[];
  currentCoverId?: number;
  isPinned: boolean;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onClose: () => void;
  onTogglePin: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onSelectCover: (photoId: number | null) => void;
}

export function AlbumCoverModal({
  open,
  albumName,
  items,
  currentCoverId,
  isPinned,
  canMoveLeft,
  canMoveRight,
  onClose,
  onTogglePin,
  onMoveLeft,
  onMoveRight,
  onSelectCover,
}: AlbumCoverModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[86vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display truncate text-base font-semibold text-white">
              {albumName}
            </h2>
            <p className="text-[11px] text-[var(--tx2)]">
              Pin, reorder, or choose a cover photo
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close album options"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pin & Reorder Controls */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            onClick={onTogglePin}
            className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
              isPinned
                ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-[#7ab8ff]'
                : 'border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.09]'
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
            <span>{isPinned ? 'Pinned to top' : 'Pin to top'}</span>
          </button>

          <button
            onClick={onMoveLeft}
            disabled={!canMoveLeft}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-white transition hover:bg-white/[0.09] disabled:opacity-35"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Move earlier</span>
          </button>

          <button
            onClick={onMoveRight}
            disabled={!canMoveRight}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-white transition hover:bg-white/[0.09] disabled:opacity-35"
          >
            <span>Move later</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          {currentCoverId !== undefined && (
            <button
              onClick={() => onSelectCover(null)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-[var(--tx2)] transition hover:bg-white/[0.09] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset cover</span>
            </button>
          )}
        </div>

        {/* Cover Picker Grid */}
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
          <ImageIcon className="h-3.5 w-3.5" />
          <span>Choose Cover Photo</span>
        </div>

        {items.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
            No photos in this album yet.
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {items.slice(0, 60).map((item) => {
              const active = currentCoverId === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectCover(item.id);
                    onClose();
                  }}
                  className={`relative aspect-square overflow-hidden rounded-xl bg-black ring-2 transition ${
                    active ? 'ring-[#2d8cff]' : 'ring-white/10 hover:ring-white/35'
                  }`}
                >
                  <img
                    src={item.thumbSrc || item.src}
                    alt={item.name}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  {active && (
                    <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#2d8cff] text-white shadow">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
