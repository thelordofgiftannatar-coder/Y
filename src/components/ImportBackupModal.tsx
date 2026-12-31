import { useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  ArchiveRestore,
  CheckCircle2,
  FolderArchive,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes } from '../utils/compression';

interface ImportBackupModalProps {
  open: boolean;
  onClose: () => void;
  existingPhotos: PhotoItem[];
  onImportRestoredFiles: (
    entries: Array<{ file: File; folder: string; zipDateMs?: number }>
  ) => Promise<{ added: number; skipped: number }>;
}

interface ParsedZipPreview {
  zipName: string;
  zipSize: number;
  entries: Array<{ name: string; folder: string; size: number; zipDateMs?: number; obj: JSZip.JSZipObject }>;
  albums: string[];
  duplicateEstimate: number;
}

const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|tiff?|svg)$/i;
const VIDEO_EXT_RE = /\.(mp4|mov|webm|mkv|m4v|avi)$/i;

function guessMime(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) return 'image/heic';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.webm')) return 'video/webm';
  return 'image/jpeg';
}

export function ImportBackupModal({
  open,
  onClose,
  existingPhotos,
  onImportRestoredFiles,
}: ImportBackupModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [skipDupes, setSkipDupes] = useState(true);
  const [includeVideos, setIncludeVideos] = useState(false);
  const [preview, setPreview] = useState<ParsedZipPreview | null>(null);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const existingKeys = new Set(
    existingPhotos
      .filter((p) => !p.del)
      .map((p) => `${(p.name || '').toLowerCase()}::${p.originalSize || p.compressedSize || 0}`)
  );

  const handlePickZip = async (file: File | undefined) => {
    if (!file) return;
    setParsing(true);
    setError(null);
    setResultMsg(null);
    setPreview(null);
    try {
      const zip = await JSZip.loadAsync(file);
      const entries: ParsedZipPreview['entries'] = [];
      const albumSet = new Set<string>();
      let dupes = 0;

      zip.forEach((relPath, obj) => {
        if (obj.dir) return;
        const clean = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
        if (!clean || clean.startsWith('__MACOSX/') || clean.includes('/.')) return;
        const parts = clean.split('/');
        const name = parts[parts.length - 1];
        if (!IMAGE_EXT_RE.test(name) && !VIDEO_EXT_RE.test(name)) return;
        if (VIDEO_EXT_RE.test(name) && !includeVideos) return;
        const folder = parts.length > 1 ? parts.slice(0, -1).join(' / ') : 'Restored Backup';
        albumSet.add(folder);
        const rawData = obj as JSZip.JSZipObject & { _data?: { uncompressedSize?: number } };
        const size = rawData._data?.uncompressedSize || 0;
        if (size > 0 && existingKeys.has(`${name.toLowerCase()}::${size}`)) dupes++;
        const zipDateMs = obj.date ? obj.date.getTime() : undefined;
        entries.push({ name, folder, size, zipDateMs, obj });
      });

      if (entries.length === 0) {
        setError('No supported photos found inside that ZIP file.');
        return;
      }

      setPreview({
        zipName: file.name,
        zipSize: file.size,
        entries,
        albums: Array.from(albumSet).sort(),
        duplicateEstimate: dupes,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read ZIP backup.');
    } finally {
      setParsing(false);
    }
  };

  const handleRestore = async () => {
    if (!preview || importing) return;
    setImporting(true);
    setError(null);
    setResultMsg(null);
    setProgress({ done: 0, total: preview.entries.length });

    try {
      const batch: Array<{ file: File; folder: string; zipDateMs?: number }> = [];
      for (let i = 0; i < preview.entries.length; i++) {
        const entry = preview.entries[i];
        if (skipDupes && entry.size > 0 && existingKeys.has(`${entry.name.toLowerCase()}::${entry.size}`)) {
          setProgress({ done: i + 1, total: preview.entries.length });
          continue;
        }
        const blob = await entry.obj.async('blob');
        if (skipDupes && existingKeys.has(`${entry.name.toLowerCase()}::${blob.size}`)) {
          setProgress({ done: i + 1, total: preview.entries.length });
          continue;
        }
        const file = new File([blob], entry.name, {
          type: blob.type || guessMime(entry.name),
          lastModified: entry.zipDateMs && entry.zipDateMs > 631152000000 ? entry.zipDateMs : Date.now(),
        });
        batch.push({ file, folder: entry.folder, zipDateMs: entry.zipDateMs });
        setProgress({ done: i + 1, total: preview.entries.length });
        if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0));
      }

      const res = await onImportRestoredFiles(batch);
      setResultMsg(
        `Restored ${res.added} ${res.added === 1 ? 'item' : 'items'}${
          res.skipped > 0 ? ` · skipped ${res.skipped} duplicate${res.skipped === 1 ? '' : 's'}` : ''
        }.`
      );
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Restore failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !importing && !parsing && onClose()}
    >
      <div
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <ArchiveRestore className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Restore Backup (.zip)</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Bring back albums &amp; original creation dates from a backup ZIP
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={importing || parsing}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white disabled:opacity-40"
            aria-label="Close restore backup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <span>
              <span className="block text-xs font-semibold text-white">Skip duplicates</span>
              <span className="block text-[11px] text-[var(--tx2)]">
                Ignore photos already in your library
              </span>
            </span>
            <input
              type="checkbox"
              checked={skipDupes}
              onChange={(e) => setSkipDupes(e.target.checked)}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <span>
              <span className="block text-xs font-semibold text-white">Include videos in ZIP</span>
              <span className="block text-[11px] text-[var(--tx2)]">
                Off by default (photos only)
              </span>
            </span>
            <input
              type="checkbox"
              checked={includeVideos}
              onChange={(e) => setIncludeVideos(e.target.checked)}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>

          {!preview && (
            <button
              type="button"
              disabled={parsing || importing}
              onClick={() => inputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.03] px-4 py-8 text-center transition hover:border-[#2d8cff]/60 hover:bg-[#2d8cff]/10 disabled:opacity-50"
            >
              {parsing ? (
                <Loader2 className="h-7 w-7 animate-spin text-[#2d8cff]" />
              ) : (
                <FolderArchive className="h-7 w-7 text-[#7ab8ff]" />
              )}
              <span className="text-sm font-semibold text-white">
                {parsing ? 'Reading ZIP backup…' : 'Choose Backup .zip File'}
              </span>
              <span className="text-[11px] text-[var(--tx2)]">
                Works with backups exported from Settings → Backup (.zip)
              </span>
            </button>
          )}

          {preview && (
            <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-black/50 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="truncate font-semibold text-white">{preview.zipName}</span>
                <span className="font-mono-num shrink-0 text-[var(--tx2)]">
                  {formatBytes(preview.zipSize)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="rounded-xl bg-white/[0.04] p-2">
                  <div className="font-mono-num text-sm font-bold text-white">
                    {preview.entries.length}
                  </div>
                  <div className="text-[10px] text-[var(--tx2)]">Files</div>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-2">
                  <div className="font-mono-num text-sm font-bold text-white">
                    {preview.albums.length}
                  </div>
                  <div className="text-[10px] text-[var(--tx2)]">Albums</div>
                </div>
                <div className="rounded-xl bg-white/[0.04] p-2">
                  <div className="font-mono-num text-sm font-bold text-[#7ab8ff]">
                    {preview.duplicateEstimate}
                  </div>
                  <div className="text-[10px] text-[var(--tx2)]">Duplicates</div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => inputRef.current?.click()}
                  className="flex-1 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs font-semibold text-white hover:bg-white/[0.09] disabled:opacity-40"
                >
                  Change ZIP
                </button>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleRestore()}
                  className="flex flex-[2] items-center justify-center gap-2 rounded-xl bg-[#2d8cff] py-2.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
                >
                  {importing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  <span>{importing ? `Restoring ${progress.done}/${progress.total}…` : 'Restore Library'}</span>
                </button>
              </div>
            </div>
          )}

          {resultMsg && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{resultMsg}</span>
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => {
            void handlePickZip(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
