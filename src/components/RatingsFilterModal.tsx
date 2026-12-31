import { useMemo, useState } from 'react';
import { Filter, Star, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';

interface RatingsFilterModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  ratings: Record<number, number>;
  notes: Record<number, string>;
  selectedIds?: Set<number>;
  onBatchRate: (ids: number[], stars: number) => void;
  onSetNote: (photoId: number, note: string) => void;
  onOpenPhoto: (list: PhotoItem[], index: number) => void;
}

type QuickFilter =
  | 'all'
  | '5star'
  | '4star'
  | 'unrated'
  | 'notes'
  | 'gps'
  | 'edited'
  | 'portrait'
  | 'landscape'
  | 'square';

export function RatingsFilterModal({
  open,
  onClose,
  photos,
  ratings,
  notes,
  selectedIds,
  onBatchRate,
  onSetNote,
  onOpenPhoto,
}: RatingsFilterModalProps) {
  const [filter, setFilter] = useState<QuickFilter>('all');
  const [draftNote, setDraftNote] = useState('');
  const [noteTargetId, setNoteTargetId] = useState<number | null>(null);

  const live = useMemo(() => photos.filter((p) => !p.del), [photos]);

  const filtered = useMemo(() => {
    return live.filter((p) => {
      const r = ratings[p.id] || 0;
      const n = (notes[p.id] || '').trim();
      const ratio = p.a || (p.width && p.height ? p.width / p.height : 1);
      switch (filter) {
        case '5star': return r === 5;
        case '4star': return r >= 4;
        case 'unrated': return r === 0;
        case 'notes': return n.length > 0;
        case 'gps': return p.exif?.lat !== undefined && p.exif?.lng !== undefined;
        case 'edited': return Boolean(p.E) || p.dsrc === 'your edit';
        case 'portrait': return ratio < 0.92;
        case 'landscape': return ratio > 1.08;
        case 'square': return ratio >= 0.92 && ratio <= 1.08;
        case 'all':
        default: return true;
      }
    });
  }, [filter, live, notes, ratings]);

  if (!open) return null;

  const hasSelection = Boolean(selectedIds && selectedIds.size > 0);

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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 ring-1 ring-amber-500/35">
              <Filter className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Ratings, Notes &amp; Filters</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Rate 1–5 stars, add private notes &amp; filter by shape or GPS
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close ratings hub"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Batch Star Rating Bar */}
        {hasSelection && selectedIds && (
          <div className="mx-5 mt-3 flex items-center justify-between rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-amber-200">
              Rate {selectedIds.size} selected:
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  onClick={() => onBatchRate(Array.from(selectedIds), s)}
                  className="rounded-lg p-1 text-amber-300 hover:bg-amber-400/20"
                  aria-label={`Rate ${s} stars`}
                >
                  <Star className="h-4 w-4 fill-amber-300" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Filter Chips */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-5 py-3">
          {(
            [
              ['all', 'All'],
              ['5star', '5★'],
              ['4star', '4★+'],
              ['unrated', 'Unrated'],
              ['notes', 'Has Notes'],
              ['gps', 'Has GPS'],
              ['edited', 'Edited'],
              ['portrait', 'Portrait'],
              ['landscape', 'Landscape'],
              ['square', 'Square'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                filter === k
                  ? 'border-[#2d8cff] bg-[#2d8cff] text-white'
                  : 'border-white/10 bg-white/[0.04] text-[var(--tx2)] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Matching Photos Grid */}
        <div className="flex-1 overflow-y-auto px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
              No photos match this filter yet.
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.slice(0, 60).map((p, idx) => {
                const r = ratings[p.id] || 0;
                const n = notes[p.id] || '';
                const isEditingNote = noteTargetId === p.id;
                return (
                  <div
                    key={p.id}
                    className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-2.5"
                  >
                    <button
                      onClick={() => {
                        onClose();
                        onOpenPhoto(filtered, idx);
                      }}
                      className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-black"
                    >
                      <img
                        src={p.thumbSrc || p.src}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-white">{p.name}</span>
                        <div className="flex shrink-0 items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <button
                              key={s}
                              onClick={() => onBatchRate([p.id], r === s ? 0 : s)}
                              className="p-0.5"
                              aria-label={`${s} stars`}
                            >
                              <Star
                                className={`h-3 w-3 ${
                                  s <= r ? 'fill-amber-400 text-amber-400' : 'text-white/25'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      {isEditingNote ? (
                        <div className="mt-1.5 flex gap-1.5">
                          <input
                            autoFocus
                            type="text"
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onSetNote(p.id, draftNote);
                                setNoteTargetId(null);
                              }
                            }}
                            placeholder="Write a note…"
                            className="flex-1 rounded-lg border border-[#2d8cff] bg-black px-2 py-1 text-[11px] text-white outline-none"
                          />
                          <button
                            onClick={() => {
                              onSetNote(p.id, draftNote);
                              setNoteTargetId(null);
                            }}
                            className="rounded-lg bg-[#2d8cff] px-2 text-[10px] font-semibold text-white"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setNoteTargetId(p.id);
                            setDraftNote(n);
                          }}
                          className="mt-1 block max-w-full truncate text-left text-[11px] text-[var(--tx2)] hover:text-[#7ab8ff]"
                        >
                          {n || 'Tap to add a private note…'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
