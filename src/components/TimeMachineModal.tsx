import { useMemo, useState } from 'react';
import { CalendarDays, Play, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { resolvePhotoTimestamp } from '../utils/compression';

interface TimeMachineModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onOpenPhoto: (list: PhotoItem[], index: number) => void;
  onPlaySlideshow: (list: PhotoItem[]) => void;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function TimeMachineModal({
  open,
  onClose,
  photos,
  onOpenPhoto,
  onPlaySlideshow,
}: TimeMachineModalProps) {
  const live = useMemo(() => photos.filter((p) => !p.del), [photos]);

  const now = new Date();
  const todayMonth = now.getMonth();
  const todayDay = now.getDate();

  const onThisDay = useMemo(() => {
    return live.filter((p) => {
      const ts = resolvePhotoTimestamp(p);
      if (!ts) return false;
      const d = new Date(ts);
      return (
        d.getMonth() === todayMonth &&
        d.getDate() === todayDay &&
        d.getFullYear() < now.getFullYear()
      );
    });
  }, [live, now, todayDay, todayMonth]);

  const yearBuckets = useMemo(() => {
    const map = new Map<number, { items: PhotoItem[]; months: number[] }>();
    for (const p of live) {
      const ts = resolvePhotoTimestamp(p);
      if (!ts) continue;
      const d = new Date(ts);
      const y = d.getFullYear();
      if (y < 1990 || y > now.getFullYear() + 1) continue;
      let b = map.get(y);
      if (!b) {
        b = { items: [], months: Array(12).fill(0) };
        map.set(y, b);
      }
      b.items.push(p);
      b.months[d.getMonth()]++;
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [live, now]);

  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  if (!open) return null;

  const activeYearEntry =
    selectedYear !== null
      ? yearBuckets.find(([y]) => y === selectedYear)
      : yearBuckets[0];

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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <CalendarDays className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Time Machine</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                On This Day memories &amp; Year-in-Review heatmap
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close time machine"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5 pb-[max(20px,env(safe-area-inset-bottom))]">
          {/* On This Day */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                On This Day ({MONTH_SHORT[todayMonth]} {todayDay})
              </span>
              {onThisDay.length > 0 && (
                <button
                  onClick={() => {
                    onClose();
                    onPlaySlideshow(onThisDay);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#2d8cff]/18 px-2.5 py-1 text-[10px] font-semibold text-[#7ab8ff] hover:bg-[#2d8cff]/30"
                >
                  <Play className="h-2.5 w-2.5" />
                  <span>Replay</span>
                </button>
              )}
            </div>
            {onThisDay.length > 0 ? (
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
                {onThisDay.slice(0, 15).map((p, idx) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      onClose();
                      onOpenPhoto(onThisDay, idx);
                    }}
                    className="relative aspect-square overflow-hidden rounded-xl bg-black ring-1 ring-white/10"
                  >
                    <img
                      src={p.thumbSrc || p.src}
                      alt={p.name}
                      className="h-full w-full object-cover"
                    />
                    <span className="font-mono-num absolute bottom-1 left-1 rounded bg-black/70 px-1 text-[9px] text-white">
                      {new Date(resolvePhotoTimestamp(p)).getFullYear()}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs text-[var(--tx2)]">
                No memories from previous years on {MONTH_SHORT[todayMonth]} {todayDay} yet.
              </div>
            )}
          </section>

          {/* Year Chips */}
          {yearBuckets.length > 0 && (
            <section className="space-y-3">
              <div className="text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                Year in Review
              </div>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {yearBuckets.map(([yr, b]) => {
                  const isActive = activeYearEntry?.[0] === yr;
                  return (
                    <button
                      key={yr}
                      onClick={() => setSelectedYear(yr)}
                      className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        isActive
                          ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                          : 'border-white/10 bg-white/[0.03] text-[var(--tx2)] hover:text-white'
                      }`}
                    >
                      <span className="font-mono-num">{yr}</span>{' '}
                      <span className="text-[10px] opacity-70">({b.items.length})</span>
                    </button>
                  );
                })}
              </div>

              {activeYearEntry && (() => {
                const [yr, bucket] = activeYearEntry;
                const maxM = Math.max(1, ...bucket.months);
                return (
                  <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-black/50 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-mono-num text-lg font-bold text-white">{yr}</div>
                        <div className="text-[11px] text-[var(--tx2)]">
                          {bucket.items.length} {bucket.items.length === 1 ? 'memory' : 'memories'}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          onClose();
                          onPlaySlideshow(bucket.items);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2d8cff] px-3.5 text-xs font-semibold text-white hover:brightness-110"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Play {yr}</span>
                      </button>
                    </div>

                    {/* 12-Month Heatmap Bars */}
                    <div className="grid h-20 grid-cols-12 items-end gap-1.5 pt-2">
                      {bucket.months.map((count, mIdx) => {
                        const pct = count > 0 ? Math.max(10, Math.round((count / maxM) * 100)) : 4;
                        return (
                          <div key={mIdx} className="flex h-full flex-col items-center justify-end gap-1">
                            <div
                              className={`w-full rounded-t-md transition-all ${
                                count > 0 ? 'bg-[#2d8cff]' : 'bg-white/[0.07]'
                              }`}
                              style={{ height: `${pct}%` }}
                              title={`${MONTH_SHORT[mIdx]} ${yr}: ${count}`}
                            />
                            <span className="text-[9px] text-[var(--tx2)]">{MONTH_SHORT[mIdx][0]}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
