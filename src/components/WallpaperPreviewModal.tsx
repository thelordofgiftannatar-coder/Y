import { useMemo, useState } from 'react';
import { Download, Monitor, Smartphone, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface WallpaperPreviewModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  selectedIds?: Set<number>;
}

type DeviceTarget = 'phone' | 'desktop' | 'ultrawide';

const TARGETS: Record<DeviceTarget, { label: string; w: number; h: number; previewClass: string }> = {
  phone: { label: 'Phone Lock', w: 1080, h: 2340, previewClass: 'aspect-[9/19.5] w-44' },
  desktop: { label: 'Desktop 16:9', w: 2560, h: 1440, previewClass: 'aspect-video w-full' },
  ultrawide: { label: 'Ultrawide', w: 3440, h: 1440, previewClass: 'aspect-[21/9] w-full' },
};

export function WallpaperPreviewModal({
  open,
  onClose,
  photos,
  selectedIds,
}: WallpaperPreviewModalProps) {
  const candidates = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [idx, setIdx] = useState(0);
  const [device, setDevice] = useState<DeviceTarget>('phone');
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);
  const [showClock, setShowClock] = useState(true);

  const active = useMemo(() => {
    if (selectedIds && selectedIds.size > 0) {
      const sel = candidates.filter((p) => selectedIds.has(p.id));
      if (sel.length) return sel[idx % sel.length];
    }
    return candidates[idx % Math.max(1, candidates.length)] || null;
  }, [candidates, idx, selectedIds]);

  if (!open) return null;

  const spec = TARGETS[device];
  const now = new Date();
  const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  const handleExportWallpaper = async () => {
    if (!active) return;
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = active.origSrc || active.src;
    });
    if (!img) return;
    const c = document.createElement('canvas');
    c.width = spec.w;
    c.height = spec.h;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
    const tr = spec.w / spec.h;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (ir > tr) {
      sw = sh * tr;
      sx = ((img.naturalWidth - sw) * posX) / 100;
    } else {
      sh = sw / tr;
      sy = ((img.naturalHeight - sh) * posY) / 100;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, spec.w, spec.h);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wallpaper-${device}-${spec.w}x${spec.h}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/85 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              {device === 'phone' ? (
                <Smartphone className="h-5 w-5 text-[#2d8cff]" />
              ) : (
                <Monitor className="h-5 w-5 text-[#2d8cff]" />
              )}
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Wallpaper Studio</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Preview &amp; export exact lock screen or monitor wallpapers
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close wallpaper studio"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {(['phone', 'desktop', 'ultrawide'] as const).map((k) => (
            <button
              key={k}
              onClick={() => setDevice(k)}
              className={`rounded-xl border py-2 text-xs font-semibold transition ${
                device === k
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              {TARGETS[k].label}
            </button>
          ))}
        </div>

        {active ? (
          <div className="space-y-3">
            <div className="flex items-center justify-center rounded-2xl bg-black p-3">
              <div
                className={`relative overflow-hidden rounded-[22px] border border-white/20 bg-black shadow-2xl ${spec.previewClass}`}
              >
                <img
                  src={active.origSrc || active.src}
                  alt={active.name}
                  className="h-full w-full object-cover"
                  style={{ objectPosition: `${posX}% ${posY}%` }}
                />
                {showClock && (
                  <div className="pointer-events-none absolute inset-x-0 top-6 flex flex-col items-center text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                    <span className="text-[10px] font-medium opacity-90">{dateStr}</span>
                    <span className="font-display text-3xl leading-tight font-semibold tracking-tight">
                      {clockStr}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3 text-[11px]">
              <label className="space-y-1">
                <span className="text-[var(--tx2)]">Horizontal {posX}%</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={posX}
                  onChange={(e) => setPosX(Number(e.target.value))}
                  className="w-full accent-[#2d8cff]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[var(--tx2)]">Vertical {posY}%</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={posY}
                  onChange={(e) => setPosY(Number(e.target.value))}
                  className="w-full accent-[#2d8cff]"
                />
              </label>
            </div>

            <label className="flex cursor-pointer items-center justify-between px-1 text-xs text-[var(--tx2)]">
              <span>Show preview clock overlay</span>
              <input
                type="checkbox"
                checked={showClock}
                onChange={(e) => setShowClock(e.target.checked)}
                className="h-4 w-4 accent-[#2d8cff]"
              />
            </label>

            <div className="flex gap-2">
              <button
                onClick={() => setIdx((i) => i + 1)}
                className="h-11 rounded-2xl border border-white/12 bg-white/[0.05] px-4 text-xs font-semibold text-white hover:bg-white/[0.1]"
              >
                Next Photo
              </button>
              <button
                onClick={() => void handleExportWallpaper()}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110"
              >
                <Download className="h-4 w-4" />
                <span>Download {spec.w}×{spec.h}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
            Import a photo first to preview wallpapers.
          </div>
        )}
      </div>
    </div>
  );
}
