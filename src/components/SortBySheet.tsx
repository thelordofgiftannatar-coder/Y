import type { SortMode } from '../types/gallery';

export const SORT_OPTIONS: ReadonlyArray<{ id: SortMode; label: string }> = [
  { id: 'newest', label: 'Newest date first' },
  { id: 'oldest', label: 'Oldest date first' },
  { id: 'largest', label: 'Largest first' },
  { id: 'smallest', label: 'Smallest first' },
  { id: 'name_asc', label: 'Name A → Z' },
  { id: 'name_desc', label: 'Name Z → A' },
];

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
      <div className="w-full max-w-md rounded-t-3xl bg-[var(--sf)] px-5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-3xl sm:pb-5">
        {/* Drag Handle */}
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
                className="flex min-h-[52px] w-full items-center justify-between rounded-2xl px-2 py-2.5 text-left text-base transition hover:bg-white/5 active:bg-white/10"
              >
                <span className={active ? 'font-medium text-[var(--tx)]' : 'text-[var(--tx)]/90'}>
                  {opt.label}
                </span>

                {/* Radio indicator matching screenshot */}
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
