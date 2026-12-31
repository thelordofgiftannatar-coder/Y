import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { CheckCircle2, Columns3, Download, Loader2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface CarouselSlicerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
}

export function CarouselSlicerModal({
  open,
  onClose,
  photos,
  selectedIds,
}: CarouselSlicerModalProps) {
  const candidates = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [idx, setIdx] = useState(0);
  const [slices, setSlices] = useState<2 | 3 | 4 | 5>(3);
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const active = useMemo(() => {
    if (selectedIds && selectedIds.size > 0) {
      const sel = candidates.filter((p) => selectedIds.has(p.id));
      if (sel.length) return sel[idx % sel.length];
    }
    return candidates[idx % Math.max(1, candidates.length)] || null;
  }, [candidates, idx, selectedIds]);

  if (!open) return null;

  const handleSliceZip = async () => {
    if (!active || busy) return;
    setBusy(true);
    setDoneMsg(null);
    try {
      const img = await new Promise<HTMLImageElement | null>((resolve) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => resolve(null);
        el.src = active.origSrc || active.src;
      });
      if (!img) return;
      const zip = new JSZip();
      const sliceW = Math.floor(img.naturalWidth / slices);
      const sliceH = img.naturalHeight;
      const stem = active.name.replace(/\.[^.]+$/, '');

      for (let i = 0; i < slices; i++) {
        const c = document.createElement('canvas');
        c.width = sliceW;
        c.height = sliceH;
        const ctx = c.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(img, i * sliceW, 0, sliceW, sliceH, 0, 0, sliceW, sliceH);
        const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.94));
        if (blob) {
          zip.file(`${stem}_slide_${i + 1}_of_${slices}.jpg`, blob);
        }
      }

      const zBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
      const url = URL.createObjectURL(zBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stem}-carousel-${slices}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setDoneMsg(`Exported ${slices} seamless slides as ZIP.`);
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
              <Columns3 className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Panorama / Carousel Slicer</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Cut wide shots into seamless swipeable slides
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close slicer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {active ? (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black">
              <img
                src={active.src || active.thumbSrc}
                alt={active.name}
                className="max-h-56 w-full object-cover"
              />
              {/* Cut Line Overlays */}
              <div className="pointer-events-none absolute inset-0 flex">
                {Array.from({ length: slices }).map((_, i) => (
                  <div
                    key={i}
                    className={`flex flex-1 items-end justify-center pb-2 ${
                      i > 0 ? 'border-l border-dashed border-white/80' : ''
                    }`}
                  >
                    <span className="font-mono-num rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {i + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {([2, 3, 4, 5] as const).map((n) => (
                <button
                  key={n}
                  onClick={() => setSlices(n)}
                  className={`font-mono-num rounded-xl border py-2 text-xs font-semibold ${
                    slices === n
                      ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                      : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
                  }`}
                >
                  {n} Slides
                </button>
              ))}
            </div>

            {doneMsg && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{doneMsg}</span>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => setIdx((i) => i + 1)}
                className="h-11 rounded-2xl border border-white/12 bg-white/[0.05] px-4 text-xs font-semibold text-white hover:bg-white/[0.1]"
              >
                Next Photo
              </button>
              <button
                onClick={() => void handleSliceZip()}
                disabled={busy}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                <span>{busy ? 'Slicing…' : `Download ${slices} Slides (.zip)`}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
            Import a wide photo first to slice it into slides.
          </div>
        )}
      </div>
    </div>
  );
}
