import { useMemo, useState } from 'react';
import { Download, LayoutGrid, Loader2, Printer, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface ContactSheetModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  folders: string[];
  selectedIds?: Set<number>;
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function ContactSheetModal({
  open,
  onClose,
  photos,
  folders,
  selectedIds,
}: ContactSheetModalProps) {
  const live = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const hasSelection = Boolean(selectedIds && selectedIds.size > 0);

  const [scope, setScope] = useState<'selected' | 'folder' | 'latest'>(
    hasSelection ? 'selected' : 'latest'
  );
  const [folder, setFolder] = useState(folders[0] || '');
  const [grid, setGrid] = useState<2 | 3 | 4 | 5>(3);
  const [paper, setPaper] = useState<'white' | 'black'>('black');
  const [showCaptions, setShowCaptions] = useState(true);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);

  const targets = useMemo(() => {
    const maxItems = grid * grid;
    const base =
      scope === 'selected' && hasSelection && selectedIds
        ? live.filter((p) => selectedIds.has(p.id))
        : scope === 'folder'
          ? live.filter((p) => p.folder === (folder || folders[0]))
          : live;
    return base.slice(0, maxItems);
  }, [folder, folders, grid, hasSelection, live, scope, selectedIds]);

  if (!open) return null;

  const buildSheetDataUrl = async (): Promise<string | null> => {
    if (targets.length === 0) return null;
    const cols = grid;
    const rows = Math.ceil(targets.length / cols);
    const W = 2400;
    const margin = 90;
    const gap = 36;
    const headerH = title.trim() ? 110 : 0;
    const captionH = showCaptions ? 46 : 0;
    const cellW = Math.floor((W - margin * 2 - gap * (cols - 1)) / cols);
    const cellH = cellW;
    const H = margin * 2 + headerH + rows * (cellH + captionH) + Math.max(0, rows - 1) * gap;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = paper === 'white' ? '#fafaf8' : '#050507';
    ctx.fillRect(0, 0, W, H);

    const fg = paper === 'white' ? '#111113' : '#f4f4f5';
    const sub = paper === 'white' ? '#52525b' : '#a1a1aa';

    if (title.trim()) {
      ctx.fillStyle = fg;
      ctx.font = '700 54px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText(title.trim(), margin, margin);
    }

    for (let i = 0; i < targets.length; i++) {
      const p = targets[i];
      const img = await loadImg(p.src || p.thumbSrc);
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = margin + c * (cellW + gap);
      const y = margin + headerH + r * (cellH + captionH + gap);

      ctx.fillStyle = paper === 'white' ? '#e4e4e7' : '#141418';
      ctx.fillRect(x, y, cellW, cellH);

      if (img) {
        const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;
        let sx = 0;
        let sy = 0;
        if (ir > 1) {
          sw = sh;
          sx = (img.naturalWidth - sw) / 2;
        } else if (ir < 1) {
          sh = sw;
          sy = (img.naturalHeight - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, x, y, cellW, cellH);
      }

      if (showCaptions) {
        ctx.fillStyle = sub;
        ctx.font = '500 22px system-ui, -apple-system, sans-serif';
        ctx.textBaseline = 'top';
        const cap = `${p.date || ''} · ${p.name}`.slice(0, 32);
        ctx.fillText(cap, x, y + cellH + 10);
      }
    }

    return canvas.toDataURL('image/png');
  };

  const handleDownload = async () => {
    setBusy(true);
    const dataUrl = await buildSheetDataUrl();
    if (dataUrl) {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `contact-sheet-${grid}x${grid}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setBusy(false);
  };

  const handlePrint = async () => {
    setBusy(true);
    const dataUrl = await buildSheetDataUrl();
    if (dataUrl) {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      document.body.appendChild(iframe);
      const doc = iframe.contentDocument;
      if (doc) {
        doc.open();
        doc.write(
          `<html><head><title>Contact Sheet</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;background:${paper};}img{max-width:100%;height:auto;}</style></head><body><img src="${dataUrl}" onload="window.print();setTimeout(()=>window.parent.document.body.removeChild(window.frameElement),1000)"/></body></html>`
        );
        doc.close();
      }
    }
    setBusy(false);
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
              <LayoutGrid className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Contact Sheet &amp; Print</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                High-res printable grid poster (2400px wide)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close contact sheet builder"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div className={`grid gap-2 ${hasSelection ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {hasSelection && (
              <button
                onClick={() => setScope('selected')}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  scope === 'selected'
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                Selected ({selectedIds?.size})
              </button>
            )}
            <button
              onClick={() => setScope('latest')}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                scope === 'latest'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              Latest {grid * grid}
            </button>
            <button
              onClick={() => setScope('folder')}
              className={`rounded-xl border py-2 text-xs font-semibold ${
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
              className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none"
            >
              {folders.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          )}

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Optional sheet heading (e.g. Summer 2026)"
            className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
          />

          <div className="grid grid-cols-4 gap-2">
            {([2, 3, 4, 5] as const).map((g) => (
              <button
                key={g}
                onClick={() => setGrid(g)}
                className={`font-mono-num rounded-xl border py-2 text-xs font-semibold ${
                  grid === g
                    ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                }`}
              >
                {g}×{g}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setPaper('black')}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                paper === 'black'
                  ? 'border-[#2d8cff] bg-black text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              Studio Black
            </button>
            <button
              onClick={() => setPaper('white')}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                paper === 'white'
                  ? 'border-[#2d8cff] bg-[#fafaf8] text-black'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              Gallery White
            </button>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-xs">
            <span className="font-semibold text-white">Show date &amp; filename captions</span>
            <input
              type="checkbox"
              checked={showCaptions}
              onChange={(e) => setShowCaptions(e.target.checked)}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>

          <div className="flex gap-2 pt-1">
            <button
              onClick={() => void handlePrint()}
              disabled={busy || targets.length === 0}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-white/[0.05] text-xs font-semibold text-white hover:bg-white/[0.1] disabled:opacity-40"
            >
              <Printer className="h-4 w-4" />
              <span>Print</span>
            </button>
            <button
              onClick={() => void handleDownload()}
              disabled={busy || targets.length === 0}
              className="flex h-11 flex-[2] items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              <span>{busy ? 'Rendering…' : `Export PNG (${targets.length})`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
