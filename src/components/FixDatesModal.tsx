import { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatIsoDate, resolvePhotoTimestamp } from '../utils/compression';

interface FixDatesModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  folders: string[];
  selectedIds?: Set<number>;
  onAutoRescanFlagged: (ids: number[]) => Promise<{ scanned: number; fixed: number }>;
  onBatchSetDate: (ids: number[], baseDate: Date, stepMinutes: number) => Promise<void>;
}

function isSuspiciousDate(p: PhotoItem): boolean {
  const ts = resolvePhotoTimestamp(p);
  if (!ts || ts <= 631152000000) return true;
  if (ts > Date.now() + 2 * 86_400_000) return true;
  const src = (p.dsrc || '').toLowerCase();
  if (src === 'file lastmodified' || src === 'upload' || !src) return true;
  return false;
}

export function FixDatesModal({
  open,
  onClose,
  photos,
  folders,
  selectedIds,
  onAutoRescanFlagged,
  onBatchSetDate,
}: FixDatesModalProps) {
  const live = useMemo(() => photos.filter((p) => !p.del), [photos]);
  const flagged = useMemo(() => live.filter(isSuspiciousDate), [live]);

  const hasSelection = Boolean(selectedIds && selectedIds.size > 0);
  const [scope, setScope] = useState<'selected' | 'flagged' | 'folder'>(
    hasSelection ? 'selected' : 'flagged'
  );
  const [folder, setFolder] = useState<string>(folders[0] || '');
  const [dateStr, setDateStr] = useState(() => formatIsoDate(new Date()));
  const [timeStr, setTimeStr] = useState('12:00');
  const [stepMinutes, setStepMinutes] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!open) return null;

  const targetPhotos =
    scope === 'selected' && selectedIds && selectedIds.size > 0
      ? live.filter((p) => selectedIds.has(p.id))
      : scope === 'folder'
        ? live.filter((p) => p.folder === (folder || folders[0]))
        : flagged;

  const handleAutoRescan = async () => {
    if (busy || flagged.length === 0) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await onAutoRescanFlagged(flagged.map((p) => p.id));
      setMessage(
        `Scanned ${res.scanned} ${res.scanned === 1 ? 'photo' : 'photos'} · updated ${res.fixed} with original embedded/filename dates.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApplyBatch = async () => {
    if (busy || targetPhotos.length === 0 || !dateStr) return;
    const [yr, mo, dy] = dateStr.split('-').map(Number);
    const [hr, mn] = (timeStr || '12:00').split(':').map(Number);
    const base = new Date(yr, (mo || 1) - 1, dy || 1, hr || 0, mn || 0, 0);
    if (Number.isNaN(base.getTime())) return;

    setBusy(true);
    setMessage(null);
    try {
      await onBatchSetDate(
        targetPhotos.map((p) => p.id),
        base,
        stepMinutes
      );
      setMessage(
        `Updated dates for ${targetPhotos.length} ${targetPhotos.length === 1 ? 'photo' : 'photos'}.`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <CalendarClock className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Auto-Fix Missing Dates</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Rescan metadata or batch-correct photo creation dates
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close date fixer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Auto-Rescan Section */}
        <div className="mb-4 rounded-2xl border border-white/[0.08] bg-black/45 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--tx2)]">Photos with fallback / missing dates</span>
            <span className="font-mono-num font-semibold text-white">{flagged.length}</span>
          </div>
          <button
            onClick={() => void handleAutoRescan()}
            disabled={busy || flagged.length === 0}
            className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2d8cff]/18 text-xs font-semibold text-[#7ab8ff] ring-1 ring-[#2d8cff]/35 transition hover:bg-[#2d8cff]/28 disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Auto-Rescan Metadata &amp; Filenames</span>
          </button>
        </div>

        {/* Batch Set Custom Date */}
        <div className="space-y-3">
          <div className="text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
            Batch Set Date &amp; Time
          </div>

          <div className={`grid gap-2 ${hasSelection ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {hasSelection && (
              <button
                onClick={() => setScope('selected')}
                className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                  scope === 'selected'
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                Selected ({selectedIds?.size})
              </button>
            )}
            <button
              onClick={() => setScope('flagged')}
              className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                scope === 'flagged'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              Missing ({flagged.length})
            </button>
            <button
              onClick={() => setScope('folder')}
              className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                scope === 'folder'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              By Album
            </button>
          </div>

          {scope === 'folder' && (
            <select
              value={folder || folders[0] || ''}
              onChange={(e) => setFolder(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Date</span>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Start Time</span>
              <input
                type="time"
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
              />
            </label>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-2.5 text-xs text-[var(--tx2)]">
            <span>Offset each photo (+minutes)</span>
            <input
              type="number"
              min={0}
              max={1440}
              value={stepMinutes}
              onChange={(e) => setStepMinutes(Math.max(0, Number(e.target.value) || 0))}
              className="font-mono-num w-16 rounded-lg border border-white/12 bg-black/50 px-2 py-1 text-right text-xs text-white outline-none focus:border-[#2d8cff]"
            />
          </label>

          {message && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{message}</span>
            </div>
          )}

          <button
            onClick={() => void handleApplyBatch()}
            disabled={busy || targetPhotos.length === 0}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CalendarClock className="h-4 w-4" />
            )}
            <span>
              Apply Date to {targetPhotos.length} {targetPhotos.length === 1 ? 'Photo' : 'Photos'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
