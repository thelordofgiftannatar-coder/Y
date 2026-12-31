import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { CheckCircle2, Download, FolderArchive, Loader2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes, formatIsoDate, resolvePhotoTimestamp } from '../utils/compression';

interface ExportBackupModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  folders: string[];
}

export function ExportBackupModal({
  open,
  onClose,
  photos,
  folders,
}: ExportBackupModalProps) {
  const [scope, setScope] = useState<'all' | 'favs' | 'folder'>('all');
  const [selectedFolder, setSelectedFolder] = useState<string>(folders[0] || '');
  const [preserveFolders, setPreserveFolders] = useState(true);
  const [includeOriginals, setIncludeOriginals] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, pct: 0 });
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const live = useMemo(() => photos.filter((p) => !p.del), [photos]);

  const targets = useMemo(() => {
    if (scope === 'favs') return live.filter((p) => p.fav);
    if (scope === 'folder') {
      const f = selectedFolder || folders[0] || '';
      return live.filter((p) => p.folder === f);
    }
    return live;
  }, [folders, live, scope, selectedFolder]);

  const estBytes = useMemo(
    () =>
      targets.reduce(
        (sum, p) => sum + (includeOriginals ? p.originalSize || p.compressedSize : p.compressedSize),
        0
      ),
    [includeOriginals, targets]
  );

  if (!open) return null;

  const sanitizeName = (s: string) =>
    (s || 'item').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim() || 'item';

  const handleExport = async () => {
    if (busy || targets.length === 0) return;
    setBusy(true);
    setError(null);
    setDoneMsg(null);
    setProgress({ done: 0, total: targets.length, pct: 0 });

    try {
      const zip = new JSZip();
      const usedPaths = new Set<string>();

      for (let i = 0; i < targets.length; i++) {
        const p = targets[i];
        const blob = includeOriginals ? p.ob || p.blob : p.blob || p.ob;
        if (!blob) continue;

        const cleanFolder = sanitizeName(p.folder || 'Photos');
        const cleanName = sanitizeName(p.name || `photo-${p.id}.jpg`);
        let entryPath = preserveFolders ? `${cleanFolder}/${cleanName}` : cleanName;

        if (usedPaths.has(entryPath.toLowerCase())) {
          const dot = cleanName.lastIndexOf('.');
          const stem = dot > 0 ? cleanName.slice(0, dot) : cleanName;
          const ext = dot > 0 ? cleanName.slice(dot) : '';
          let n = 2;
          while (usedPaths.has(entryPath.toLowerCase())) {
            const alt = `${stem}_${n++}${ext}`;
            entryPath = preserveFolders ? `${cleanFolder}/${alt}` : alt;
          }
        }
        usedPaths.add(entryPath.toLowerCase());

        const ts = resolvePhotoTimestamp(p);
        zip.file(entryPath, blob, {
          date: ts > 0 ? new Date(ts) : new Date(),
          binary: true,
        });

        setProgress({
          done: i + 1,
          total: targets.length,
          pct: Math.round(((i + 1) / targets.length) * 50),
        });
        if (i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
      }

      const zipBlob = await zip.generateAsync(
        { type: 'blob', compression: 'STORE' },
        (meta) => {
          setProgress((prev) => ({
            ...prev,
            pct: Math.min(100, 50 + Math.round(meta.percent * 0.5)),
          }));
        }
      );

      const stamp = formatIsoDate(new Date());
      const suffix =
        scope === 'favs'
          ? 'favourites'
          : scope === 'folder'
            ? sanitizeName(selectedFolder || folders[0] || 'album').toLowerCase()
            : 'backup';
      const zipName = `gallery-${suffix}-${stamp}.zip`;
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = zipName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);

      setDoneMsg(`Exported ${targets.length} ${targets.length === 1 ? 'item' : 'items'} to ${zipName} (${formatBytes(zipBlob.size)}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create ZIP backup.');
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
              <FolderArchive className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Export / Backup</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Save as a .zip with original creation dates preserved
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white disabled:opacity-40"
            aria-label="Close export dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['all', 'All Library'],
                ['favs', 'Favourites'],
                ['folder', 'One Album'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setScope(k)}
                className={`rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                  scope === k
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)] hover:bg-white/[0.07]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {scope === 'folder' && (
            <select
              value={selectedFolder || folders[0] || ''}
              onChange={(e) => setSelectedFolder(e.target.value)}
              className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
            >
              {folders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          )}

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <span>
              <span className="block text-xs font-semibold text-white">Keep album folders</span>
              <span className="block text-[11px] text-[var(--tx2)]">
                Sort files into subfolders matching their albums
              </span>
            </span>
            <input
              type="checkbox"
              checked={preserveFolders}
              onChange={(e) => setPreserveFolders(e.target.checked)}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <span>
              <span className="block text-xs font-semibold text-white">Original full quality</span>
              <span className="block text-[11px] text-[var(--tx2)]">
                Export untouched original files (larger ZIP)
              </span>
            </span>
            <input
              type="checkbox"
              checked={includeOriginals}
              onChange={(e) => setIncludeOriginals(e.target.checked)}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>

          <div className="rounded-2xl border border-white/[0.07] bg-black/45 px-4 py-3 text-xs text-[var(--tx2)]">
            Ready to export <strong className="text-white">{targets.length}</strong>{' '}
            {targets.length === 1 ? 'item' : 'items'} (~{formatBytes(estBytes)}).
          </div>

          {busy && (
            <div className="rounded-2xl border border-[#2d8cff]/35 bg-[#2d8cff]/10 p-3.5 text-xs">
              <div className="mb-2 flex items-center justify-between text-white">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2d8cff]" />
                  Building ZIP ({progress.done}/{progress.total})…
                </span>
                <span className="font-mono-num text-[#7ab8ff]">{progress.pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#2d8cff] transition-all duration-150"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
            </div>
          )}

          {doneMsg && !busy && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{doneMsg}</span>
            </div>
          )}

          {error && !busy && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            onClick={() => void handleExport()}
            disabled={busy || targets.length === 0}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Packing Backup…</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Download ZIP Backup</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
