import { useMemo, useState } from 'react';
import { Camera, CheckCircle2, FolderInput, Heart, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';

interface CameraInsightsModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onBatchAction: (ids: number[], action: { fav?: boolean; folder?: string }) => Promise<void>;
}

type GroupKey = 'camera' | 'lens' | 'aperture' | 'iso' | 'focal' | 'resolution';

function bucketIso(iso?: number): string {
  if (!iso) return 'Unknown ISO';
  if (iso <= 100) return 'ISO ≤ 100';
  if (iso <= 400) return 'ISO 101–400';
  if (iso <= 800) return 'ISO 401–800';
  if (iso <= 1600) return 'ISO 801–1600';
  return 'ISO > 1600';
}

function bucketRes(w: number, h: number): string {
  const mp = (w * h) / 1_000_000;
  if (mp <= 0) return 'Unknown';
  if (mp < 2) return '< 2 MP (Web/Chat)';
  if (mp < 6) return '2–6 MP (HD)';
  if (mp < 12) return '6–12 MP (Standard)';
  if (mp < 24) return '12–24 MP (High-Res)';
  return '24+ MP (Pro)';
}

function getLabel(p: PhotoItem, key: GroupKey): string {
  const ex = p.exif;
  if (key === 'camera') {
    const label = [ex?.make, ex?.model].filter(Boolean).join(' ').trim();
    return label || 'No camera tag';
  }
  if (key === 'lens') return ex?.lens?.trim() || 'No lens tag';
  if (key === 'aperture') return ex?.aperture ? `f/${ex.aperture.replace(/^f\/?/i, '')}` : 'No aperture';
  if (key === 'iso') return bucketIso(ex?.iso);
  if (key === 'focal') return ex?.focalLength?.trim() || 'No focal length';
  return bucketRes(p.width, p.height);
}

export function CameraInsightsModal({
  open,
  onClose,
  photos,
  onBatchAction,
}: CameraInsightsModalProps) {
  const [groupKey, setGroupKey] = useState<GroupKey>('camera');
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);
  const [targetFolder, setTargetFolder] = useState('');
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const activePhotos = useMemo(() => photos.filter((p) => !p.del), [photos]);

  const groups = useMemo(() => {
    const map = new Map<string, PhotoItem[]>();
    for (const p of activePhotos) {
      const k = getLabel(p, groupKey);
      const list = map.get(k) || [];
      list.push(p);
      map.set(k, list);
    }
    return Array.from(map.entries())
      .map(([label, items]) => ({ label, items }))
      .sort((a, b) => b.items.length - a.items.length);
  }, [activePhotos, groupKey]);

  const maxCount = Math.max(1, groups[0]?.items.length || 1);
  const activeGroup = groups.find((g) => g.label === selectedLabel) || null;

  if (!open) return null;

  const tabs: Array<{ id: GroupKey; label: string }> = [
    { id: 'camera', label: 'Camera' },
    { id: 'lens', label: 'Lens' },
    { id: 'aperture', label: 'Aperture' },
    { id: 'iso', label: 'ISO' },
    { id: 'focal', label: 'Focal' },
    { id: 'resolution', label: 'Megapixels' },
  ];

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10">
              <Camera className="h-5 w-5 text-[#7ab8ff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Camera &amp; Gear Stats</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Real EXIF breakdown across {activePhotos.length} items
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close camera stats"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setGroupKey(t.id);
                setSelectedLabel(null);
                setDoneMsg(null);
              }}
              className={`rounded-xl border px-3 py-1.5 text-[11px] font-medium transition ${
                groupKey === t.id
                  ? 'border-[#2d8cff] bg-[#2d8cff]/20 text-white'
                  : 'border-white/[0.08] bg-white/[0.03] text-[var(--tx2)] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {doneMsg && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {doneMsg}
          </div>
        )}

        <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
          {groups.map((g) => {
            const pct = Math.round((g.items.length / maxCount) * 100);
            const active = selectedLabel === g.label;
            return (
              <button
                key={g.label}
                onClick={() => {
                  setSelectedLabel(active ? null : g.label);
                  setDoneMsg(null);
                }}
                className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                  active
                    ? 'border-[#2d8cff] bg-[#2d8cff]/12'
                    : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.07]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-white">{g.label}</span>
                  <span className="font-mono-num shrink-0 text-[var(--tx2)]">{g.items.length}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#2d8cff]"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {activeGroup && (
          <div className="mt-4 space-y-3 rounded-2xl border border-white/[0.08] bg-black/40 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="truncate font-semibold text-white">{activeGroup.label}</span>
              <span className="font-mono-num text-[var(--tx2)]">
                {activeGroup.items.length} items
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {activeGroup.items.slice(0, 12).map((p) => (
                <img
                  key={p.id}
                  src={p.thumbSrc || p.src}
                  alt=""
                  className="aspect-square w-full rounded-lg object-cover"
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  const ids = activeGroup.items.map((p) => p.id);
                  await onBatchAction(ids, { fav: true });
                  setDoneMsg(`Favourited ${ids.length} items`);
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-medium text-white hover:bg-white/[0.12]"
              >
                <Heart className="h-3.5 w-3.5 text-pink-400" />
                Fav all
              </button>
              <input
                value={targetFolder}
                onChange={(e) => setTargetFolder(e.target.value)}
                placeholder="Move to album…"
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
              />
              <button
                disabled={!targetFolder.trim()}
                onClick={async () => {
                  const ids = activeGroup.items.map((p) => p.id);
                  await onBatchAction(ids, { folder: targetFolder.trim() });
                  setDoneMsg(`Moved ${ids.length} items to "${targetFolder.trim()}"`);
                  setTargetFolder('');
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#2d8cff] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                <FolderInput className="h-3.5 w-3.5" />
                Move
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
