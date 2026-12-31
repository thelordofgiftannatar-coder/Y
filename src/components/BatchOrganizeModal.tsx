import { useMemo, useState } from 'react';
import { CheckCircle2, FolderTree, PencilLine, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { resolvePhotoTimestamp } from '../utils/compression';

interface BatchOrganizeModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  folders: string[];
  selectedIds?: Set<number>;
  onBatchRename: (updates: Array<{ id: number; name: string }>) => Promise<void>;
  onBatchOrganize: (updates: Array<{ id: number; folder: string }>) => Promise<void>;
}

const MONTH_NAMES = [
  '01 Jan', '02 Feb', '03 Mar', '04 Apr', '05 May', '06 Jun',
  '07 Jul', '08 Aug', '09 Sep', '10 Oct', '11 Nov', '12 Dec',
];

function extOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot) : '.jpg';
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function BatchOrganizeModal({
  open,
  onClose,
  photos,
  folders,
  selectedIds,
  onBatchRename,
  onBatchOrganize,
}: BatchOrganizeModalProps) {
  const live = useMemo(() => photos.filter((p) => !p.del), [photos]);
  const hasSelection = Boolean(selectedIds && selectedIds.size > 0);

  const [tab, setTab] = useState<'rename' | 'organize'>('rename');
  const [scope, setScope] = useState<'selected' | 'folder' | 'all'>(
    hasSelection ? 'selected' : 'all'
  );
  const [folder, setFolder] = useState(folders[0] || '');
  const [pattern, setPattern] = useState('{YYYY}-{MM}-{DD}_{seq}');
  const [startSeq, setStartSeq] = useState(1);
  const [orgMode, setOrgMode] = useState<'year' | 'year-month'>('year-month');
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const targets = useMemo(() => {
    const base =
      scope === 'selected' && hasSelection && selectedIds
        ? live.filter((p) => selectedIds.has(p.id))
        : scope === 'folder'
          ? live.filter((p) => p.folder === (folder || folders[0]))
          : live;
    return [...base].sort((a, b) => resolvePhotoTimestamp(a) - resolvePhotoTimestamp(b));
  }, [folder, folders, hasSelection, live, scope, selectedIds]);

  const renamePreview = useMemo(() => {
    const safePattern = pattern.trim() || '{YYYY}-{MM}-{DD}_{seq}';
    const used = new Set<string>();
    return targets.map((p, i) => {
      const d = new Date(resolvePhotoTimestamp(p) || Date.now());
      const seq = String(startSeq + i).padStart(3, '0');
      const album = (p.folder || 'Photos').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
      const ext = extOf(p.name);
      let stem = safePattern
        .replace(/\{YYYY\}/g, String(d.getFullYear()))
        .replace(/\{MM\}/g, pad2(d.getMonth() + 1))
        .replace(/\{DD\}/g, pad2(d.getDate()))
        .replace(/\{HH\}/g, pad2(d.getHours()))
        .replace(/\{mm\}/g, pad2(d.getMinutes()))
        .replace(/\{album\}/g, album)
        .replace(/\{seq\}/g, seq)
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
      let finalName = `${stem}${ext}`;
      let n = 2;
      while (used.has(finalName.toLowerCase())) {
        finalName = `${stem}_${n++}${ext}`;
      }
      used.add(finalName.toLowerCase());
      return { id: p.id, oldName: p.name, name: finalName };
    });
  }, [pattern, startSeq, targets]);

  const organizePreview = useMemo(() => {
    const counts = new Map<string, number>();
    const updates = targets.map((p) => {
      const d = new Date(resolvePhotoTimestamp(p) || Date.now());
      const dest =
        orgMode === 'year'
          ? String(d.getFullYear())
          : `${d.getFullYear()} - ${MONTH_NAMES[d.getMonth()]}`;
      counts.set(dest, (counts.get(dest) || 0) + 1);
      return { id: p.id, folder: dest };
    });
    return {
      updates,
      summary: Array.from(counts.entries()).sort((a, b) => b[0].localeCompare(a[0])),
    };
  }, [orgMode, targets]);

  if (!open) return null;

  const handleApply = async () => {
    if (busy || targets.length === 0) return;
    setBusy(true);
    setDoneMsg(null);
    try {
      if (tab === 'rename') {
        await onBatchRename(renamePreview.map((r) => ({ id: r.id, name: r.name })));
        setDoneMsg(`Renamed ${renamePreview.length} ${renamePreview.length === 1 ? 'photo' : 'photos'}.`);
      } else {
        await onBatchOrganize(organizePreview.updates);
        setDoneMsg(
          `Organized ${organizePreview.updates.length} ${organizePreview.updates.length === 1 ? 'photo' : 'photos'} into ${organizePreview.summary.length} albums.`
        );
      }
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
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              {tab === 'rename' ? (
                <PencilLine className="h-5 w-5 text-[#2d8cff]" />
              ) : (
                <FolderTree className="h-5 w-5 text-[#2d8cff]" />
              )}
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Rename &amp; Organize</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Clean filenames &amp; Year/Month album sorting
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close rename and organize"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Toggle */}
        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-white/[0.04] p-1">
          <button
            onClick={() => {
              setTab('rename');
              setDoneMsg(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'rename' ? 'bg-[#2d8cff] text-white' : 'text-[var(--tx2)] hover:text-white'
            }`}
          >
            Batch Rename
          </button>
          <button
            onClick={() => {
              setTab('organize');
              setDoneMsg(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              tab === 'organize' ? 'bg-[#2d8cff] text-white' : 'text-[var(--tx2)] hover:text-white'
            }`}
          >
            Auto-Organize
          </button>
        </div>

        {/* Scope Picker */}
        <div className={`mb-3 grid gap-2 ${hasSelection ? 'grid-cols-3' : 'grid-cols-2'}`}>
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
            onClick={() => setScope('all')}
            className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
              scope === 'all'
                ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
            }`}
          >
            All ({live.length})
          </button>
          <button
            onClick={() => setScope('folder')}
            className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
              scope === 'folder'
                ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
            }`}
          >
            One Album
          </button>
        </div>

        {scope === 'folder' && (
          <select
            value={folder || folders[0] || ''}
            onChange={(e) => setFolder(e.target.value)}
            className="mb-3 w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
          >
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        )}

        {tab === 'rename' ? (
          <div className="space-y-3">
            <label className="block space-y-1 text-[11px] text-[var(--tx2)]">
              <span>Filename pattern</span>
              <input
                type="text"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                className="font-mono-num w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {[
                ['Date + #', '{YYYY}-{MM}-{DD}_{seq}'],
                ['DateTime', '{YYYY}{MM}{DD}_{HH}{mm}_{seq}'],
                ['Album + #', '{album}_{seq}'],
              ].map(([label, pat]) => (
                <button
                  key={pat}
                  onClick={() => setPattern(pat)}
                  className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#7ab8ff] hover:bg-white/[0.12]"
                >
                  {label}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-1.5 text-[11px] text-[var(--tx2)]">
                <span>Start #</span>
                <input
                  type="number"
                  min={1}
                  value={startSeq}
                  onChange={(e) => setStartSeq(Math.max(1, Number(e.target.value) || 1))}
                  className="font-mono-num w-14 rounded-lg border border-white/12 bg-black/50 px-2 py-1 text-right text-xs text-white outline-none focus:border-[#2d8cff]"
                />
              </label>
            </div>

            {renamePreview.length > 0 && (
              <div className="space-y-1 rounded-2xl border border-white/[0.07] bg-black/45 p-3 text-[11px]">
                <div className="mb-1 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                  Preview
                </div>
                {renamePreview.slice(0, 4).map((r) => (
                  <div key={r.id} className="flex items-center gap-2 truncate">
                    <span className="max-w-[42%] truncate text-[var(--tx2)]">{r.oldName}</span>
                    <span className="text-white/40">→</span>
                    <span className="font-mono-num truncate text-[#7ab8ff]">{r.name}</span>
                  </div>
                ))}
                {renamePreview.length > 4 && (
                  <div className="pt-0.5 text-[10px] text-[var(--tx2)]">
                    +{renamePreview.length - 4} more…
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setOrgMode('year-month')}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  orgMode === 'year-month'
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                Year &amp; Month
              </button>
              <button
                onClick={() => setOrgMode('year')}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  orgMode === 'year'
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                Year Only
              </button>
            </div>

            {organizePreview.summary.length > 0 && (
              <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-2xl border border-white/[0.07] bg-black/45 p-3 text-xs">
                {organizePreview.summary.map(([album, count]) => (
                  <div key={album} className="flex items-center justify-between">
                    <span className="truncate text-white">{album}</span>
                    <span className="font-mono-num text-[var(--tx2)]">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {doneMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{doneMsg}</span>
          </div>
        )}

        <button
          onClick={() => void handleApply()}
          disabled={busy || targets.length === 0}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
        >
          <span>
            {tab === 'rename'
              ? `Rename ${targets.length} ${targets.length === 1 ? 'Photo' : 'Photos'}`
              : `Organize ${targets.length} ${targets.length === 1 ? 'Photo' : 'Photos'}`}
          </span>
        </button>
      </div>
    </div>
  );
}
