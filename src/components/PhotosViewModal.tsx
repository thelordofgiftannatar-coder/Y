import { useState } from 'react';
import { ArrowLeft, ArrowUpDown } from 'lucide-react';
import type { LayoutMode, SortMode, ZoomMode } from '../types/gallery';
import { SORT_OPTIONS } from './SortBySheet';

export type PhotosLayoutChoice = 'comfortable' | 'day' | 'month';

interface PhotosViewModalProps {
  open: boolean;
  layoutMode: LayoutMode;
  zoomMode: ZoomMode;
  stackSimilar: boolean;
  sortMode: SortMode;
  onClose: () => void;
  onSelectLayoutChoice: (choice: PhotosLayoutChoice) => void;
  onToggleStackSimilar: (enabled: boolean) => void;
  onOpenSortSheet: () => void;
}

export function PhotosViewModal({
  open,
  layoutMode,
  zoomMode,
  stackSimilar,
  sortMode,
  onClose,
  onSelectLayoutChoice,
  onToggleStackSimilar,
  onOpenSortSheet,
}: PhotosViewModalProps) {
  const [showLearnMore, setShowLearnMore] = useState(false);

  if (!open) return null;

  const activeChoice: PhotosLayoutChoice =
    zoomMode === 'month'
      ? 'month'
      : layoutMode === 'large'
        ? 'comfortable'
        : 'day';

  const activeSortLabel =
    SORT_OPTIONS.find((o) => o.id === sortMode)?.label || 'Newest date first';

  return (
    <div
      className="fixed inset-0 z-[72] overflow-y-auto bg-[var(--bg)] px-4 pt-[max(12px,env(safe-area-inset-top))] pb-16 text-[var(--tx)]"
      role="dialog"
      aria-modal="true"
      aria-label="Photos view"
    >
      <div className="mx-auto max-w-xl">
        {/* Top App Bar matching screenshot */}
        <header className="mb-6 flex h-14 items-center gap-3">
          <button
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-[var(--sf)]"
            aria-label="Back"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <h2 className="font-display text-xl font-medium">Photos view</h2>
        </header>

        {/* Layout Section */}
        <section className="mb-8">
          <div className="mb-3 px-1 text-sm font-medium text-[var(--tx2)]">Layout</div>

          <div className="grid grid-cols-3 rounded-3xl bg-[var(--sf)] p-1.5">
            {/* 1. Comfortable */}
            <button
              type="button"
              onClick={() => {
                onSelectLayoutChoice('comfortable');
                onClose();
              }}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl py-6 transition ${
                activeChoice === 'comfortable'
                  ? 'bg-white/5 text-[var(--ac)]'
                  : 'text-[var(--tx2)] hover:text-[var(--tx)]'
              }`}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="12" y1="4" x2="12" y2="20" />
                <line x1="12" y1="12" x2="21" y2="12" />
              </svg>
              <span
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  activeChoice === 'comfortable'
                    ? 'bg-[var(--ac)] text-slate-950'
                    : 'text-[var(--tx2)]'
                }`}
              >
                Comfortable
              </span>
            </button>

            {/* 2. Day */}
            <button
              type="button"
              onClick={() => {
                onSelectLayoutChoice('day');
                onClose();
              }}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl py-6 transition ${
                activeChoice === 'day'
                  ? 'bg-white/5 text-[var(--ac)]'
                  : 'text-[var(--tx2)] hover:text-[var(--tx)]'
              }`}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="4" y="4" width="6.5" height="6.5" rx="1.2" />
                <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" />
                <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" />
                <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" />
              </svg>
              <span
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  activeChoice === 'day'
                    ? 'bg-[var(--ac)] text-slate-950'
                    : 'text-[var(--tx2)]'
                }`}
              >
                Day
              </span>
            </button>

            {/* 3. Month */}
            <button
              type="button"
              onClick={() => {
                onSelectLayoutChoice('month');
                onClose();
              }}
              className={`flex flex-col items-center justify-center gap-3 rounded-2xl py-6 transition ${
                activeChoice === 'month'
                  ? 'bg-white/5 text-[var(--ac)]'
                  : 'text-[var(--tx2)] hover:text-[var(--tx)]'
              }`}
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3.5" y="3.5" width="17" height="17" rx="1.8" />
                <line x1="9.2" y1="3.5" x2="9.2" y2="20.5" />
                <line x1="14.8" y1="3.5" x2="14.8" y2="20.5" />
                <line x1="3.5" y1="9.2" x2="20.5" y2="9.2" />
                <line x1="3.5" y1="14.8" x2="20.5" y2="14.8" />
              </svg>
              <span
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  activeChoice === 'month'
                    ? 'bg-[var(--ac)] text-slate-950'
                    : 'text-[var(--tx2)]'
                }`}
              >
                Month
              </span>
            </button>
          </div>
        </section>

        {/* Stack Similar Photos Row */}
        <section className="mb-6">
          <div className="flex items-start justify-between gap-4 px-1">
            <div className="space-y-1">
              <h3 className="text-base font-medium text-[var(--tx)]">Stack similar photos</h3>
              <p className="text-sm leading-relaxed text-[var(--tx2)]">
                Automatically group similar photos that were taken together.{' '}
                <button
                  type="button"
                  onClick={() => setShowLearnMore((v) => !v)}
                  className="underline decoration-[var(--tx2)] underline-offset-2 hover:text-[var(--tx)]"
                >
                  Learn more
                </button>
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={stackSimilar}
              aria-label="Stack similar photos"
              onClick={() => onToggleStackSimilar(!stackSimilar)}
              className={`relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 transition-colors ${
                stackSimilar
                  ? 'border-[var(--ac)] bg-[var(--ac)]'
                  : 'border-[var(--ln)] bg-[var(--sf)]'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 rounded-full transition-transform ${
                  stackSimilar
                    ? 'translate-x-6 bg-slate-950'
                    : 'translate-x-0.5 bg-[var(--tx2)]'
                }`}
              />
            </button>
          </div>

          {showLearnMore && (
            <div className="mt-3 rounded-2xl border border-[var(--ln)]/30 bg-[var(--sf)] p-4 text-xs leading-relaxed text-[var(--tx2)]">
              Photo stacks group burst captures taken within 3 minutes or visually matching frames
              using perceptual hashing. All original files and embedded EXIF/XMP metadata remain
              untouched—tap any stack to inspect or swipe through every shot in the Main Photo
              Opener.
            </div>
          )}
        </section>

        {/* Sort Order Quick Trigger */}
        <section className="border-t border-[var(--ln)]/25 pt-5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSortSheet();
            }}
            className="flex w-full items-center justify-between rounded-2xl bg-[var(--sf)] px-4 py-3.5 text-left transition hover:bg-white/10"
          >
            <div>
              <div className="text-sm font-medium text-[var(--tx)]">Sort order</div>
              <div className="text-xs text-[var(--tx2)]">
                Sorted using original file metadata timestamps
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ac)]">
              {activeSortLabel}
              <ArrowUpDown className="h-3.5 w-3.5" />
            </span>
          </button>
        </section>
      </div>
    </div>
  );
}
