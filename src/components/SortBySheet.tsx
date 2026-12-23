import type { SortMode } from '../types/gallery';

export const SORT_OPTIONS: ReadonlyArray<{
  id: SortMode;
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  {
    id: 'newest',
    label: 'Date created · Newest first',
    shortLabel: 'Created: Newest',
    hint: 'Youngest on top, oldest below',
  },
  {
    id: 'oldest',
    label: 'Date created · Oldest first',
    shortLabel: 'Created: Oldest',
    hint: 'Oldest on top, youngest below',
  },
  {
    id: 'uploaded_newest',
    label: 'Date uploaded · Newest first',
    shortLabel: 'Uploaded: Newest',
    hint: 'Recently added on top',
  },
  {
    id: 'uploaded_oldest',
    label: 'Date uploaded · Oldest first',
    shortLabel: 'Uploaded: Oldest',
    hint: 'Earliest added on top',
  },
  {
    id: 'largest',
    label: 'Largest file first',
    shortLabel: 'Largest first',
    hint: 'Biggest original size on top',
  },
  {
    id: 'smallest',
    label: 'Smallest file first',
    shortLabel: 'Smallest first',
    hint: 'Smallest original size on top',
  },
  {
    id: 'name_asc',
    label: 'Name A → Z',
    shortLabel: 'Name A–Z',
    hint: 'Alphabetical ascending',
  },
  {
    id: 'name_desc',
    label: 'Name Z → A',
    shortLabel: 'Name Z–A',
    hint: 'Alphabetical descending',
  },
];

export function getOppositeSortMode(mode: SortMode): SortMode {
  switch (mode) {
    case 'newest':
      return 'oldest';
    case 'oldest':
      return 'newest';
    case 'uploaded_newest':
      return 'uploaded_oldest';
    case 'uploaded_oldest':
      return 'uploaded_newest';
    case 'largest':
      return 'smallest';
    case 'smallest':
      return 'largest';
    case 'name_asc':
      return 'name_desc';
    case 'name_desc':
      return 'name_asc';
  }
}

interface SortBySheetProps {
  open: boolean;
  value: SortMode;
  onSelect: (mode: SortMode) => void;
  onClose: () => void;
}

export function SortBySheet({ open, value, onSelect, onClose }: SortBySheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Sort by"
    >
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-[var(--sf)] px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-3xl sm:pb-5">
        <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-[var(--tx2)]/45 sm:hidden" />

        <div className="mb-3 px-1 text-sm font-medium text-[var(--tx2)]">Sort by</div>

        <div role="radiogroup" aria-label="Sort order" className="space-y-1">
          {SORT_OPTIONS.map((opt) => {
            const active = value === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  onSelect(opt.id);
                  onClose();
                }}
                className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl px-2.5 py-2.5 text-left transition hover:bg-white/5 active:bg-white/10"
              >
                <div className="min-w-0">
                  <div
                    className={`text-[15px] leading-snug ${
                      active ? 'font-semibold text-[var(--tx)]' : 'font-normal text-[var(--tx)]/90'
                    }`}
                  >
                    {opt.label}
                  </div>
                  <div className="text-xs text-[var(--tx2)]">{opt.hint}</div>
                </div>

                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                    active ? 'border-[var(--ac)]' : 'border-[var(--tx2)]/70'
                  }`}
                >
                  {active && <span className="h-3 w-3 rounded-full bg-[var(--ac)]" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
