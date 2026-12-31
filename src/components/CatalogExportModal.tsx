import { useMemo, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, FileJson, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatIsoDate, resolvePhotoTimestamp } from '../utils/compression';

interface CatalogExportModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  ratings: Record<number, number>;
  notes: Record<number, string>;
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function CatalogExportModal({
  open,
  onClose,
  photos,
  ratings,
  notes,
}: CatalogExportModalProps) {
  const [includeTrash, setIncludeTrash] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const items = useMemo(
    () => (includeTrash ? photos : photos.filter((p) => !p.del)),
    [includeTrash, photos]
  );

  if (!open) return null;

  const buildRecords = () =>
    items.map((p) => ({
      id: p.id,
      name: p.name,
      album: p.folder,
      date: p.date,
      time: p.time,
      timestamp: resolvePhotoTimestamp(p),
      dateSource: p.dsrc,
      width: p.width,
      height: p.height,
      format: p.format,
      originalBytes: p.originalSize || 0,
      compressedBytes: p.compressedSize || 0,
      savedPct: Math.round((p.compressionRatio || 0) * 100),
      place: p.place || '',
      lat: p.exif?.lat ?? '',
      lng: p.exif?.lng ?? '',
      cameraMake: p.exif?.make || '',
      cameraModel: p.exif?.model || '',
      favourite: Boolean(p.fav),
      archived: Boolean(p.archived),
      locked: Boolean(p.locked),
      trashed: Boolean(p.del),
      rating: ratings[p.id] || 0,
      note: notes[p.id] || '',
      tags: (p.tags || []).join('; '),
    }));

  const downloadFile = (content: string, mime: string, name: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
    setDoneMsg(`Exported ${items.length} records to ${name}.`);
  };

  const handleExportCsv = () => {
    const records = buildRecords();
    if (records.length === 0) return;
    const headers = Object.keys(records[0]);
    const lines = [
      headers.map(csvCell).join(','),
      ...records.map((r) => headers.map((h) => csvCell((r as Record<string, unknown>)[h])).join(',')),
    ];
    downloadFile(lines.join('\n'), 'text/csv;charset=utf-8', `gallery-catalog-${formatIsoDate(new Date())}.csv`);
  };

  const handleExportJson = () => {
    const records = buildRecords();
    if (records.length === 0) return;
    downloadFile(
      JSON.stringify(records, null, 2),
      'application/json',
      `gallery-catalog-${formatIsoDate(new Date())}.json`
    );
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <FileSpreadsheet className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Export Metadata Catalog</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Spreadsheet CSV or JSON index of dates, EXIF, GPS, tags &amp; ratings
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close catalog export"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-white/[0.07] bg-black/45 px-4 py-3 text-xs text-[var(--tx2)]">
            Ready to export <strong className="font-mono-num text-white">{items.length}</strong>{' '}
            library entries with dates, dimensions, file sizes, GPS, ratings &amp; notes.
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-xs">
            <span className="font-semibold text-white">Include items in Trash</span>
            <input
              type="checkbox"
              checked={includeTrash}
              onChange={(e) => setIncludeTrash(e.target.checked)}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>

          {doneMsg && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{doneMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleExportCsv}
              disabled={items.length === 0}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handleExportJson}
              disabled={items.length === 0}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/12 bg-white/[0.06] text-xs font-semibold text-white hover:bg-white/[0.12] disabled:opacity-45"
            >
              <FileJson className="h-4 w-4 text-[#7ab8ff]" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
