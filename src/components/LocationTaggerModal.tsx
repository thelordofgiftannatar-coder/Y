import { useMemo, useState } from 'react';
import { CheckCircle2, MapPin, Trash2, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';

interface LocationTaggerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  folders: string[];
  selectedIds?: Set<number>;
  onApplyLocation: (
    ids: number[],
    place: string,
    lat?: number,
    lng?: number
  ) => Promise<void>;
}

const CITY_PRESETS = [
  { label: 'New York', lat: 40.7128, lng: -74.006 },
  { label: 'London', lat: 51.5074, lng: -0.1278 },
  { label: 'Tokyo', lat: 35.6762, lng: 139.6503 },
  { label: 'Paris', lat: 48.8566, lng: 2.3522 },
  { label: 'Los Angeles', lat: 34.0522, lng: -118.2437 },
  { label: 'Miami', lat: 25.7617, lng: -80.1918 },
];

export function LocationTaggerModal({
  open,
  onClose,
  photos,
  folders,
  selectedIds,
  onApplyLocation,
}: LocationTaggerModalProps) {
  const live = useMemo(() => photos.filter((p) => !p.del), [photos]);
  const hasSelection = Boolean(selectedIds && selectedIds.size > 0);

  const [scope, setScope] = useState<'selected' | 'folder' | 'missing'>(
    hasSelection ? 'selected' : 'missing'
  );
  const [folder, setFolder] = useState(folders[0] || '');
  const [place, setPlace] = useState('');
  const [latStr, setLatStr] = useState('');
  const [lngStr, setLngStr] = useState('');
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (!open) return null;

  const targets =
    scope === 'selected' && hasSelection && selectedIds
      ? live.filter((p) => selectedIds.has(p.id))
      : scope === 'folder'
        ? live.filter((p) => p.folder === (folder || folders[0]))
        : live.filter((p) => !p.place && p.exif?.lat === undefined);

  const handleApply = async () => {
    if (targets.length === 0) return;
    const lat = latStr.trim() ? Number(latStr) : undefined;
    const lng = lngStr.trim() ? Number(lngStr) : undefined;
    await onApplyLocation(
      targets.map((p) => p.id),
      place.trim(),
      Number.isFinite(lat) ? lat : undefined,
      Number.isFinite(lng) ? lng : undefined
    );
    setDoneMsg(`Updated location on ${targets.length} ${targets.length === 1 ? 'photo' : 'photos'}.`);
  };

  const handleClear = async () => {
    if (targets.length === 0) return;
    await onApplyLocation(targets.map((p) => p.id), '', undefined, undefined);
    setDoneMsg(`Cleared location tags from ${targets.length} photos.`);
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 ring-1 ring-emerald-500/35">
              <MapPin className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">GPS Location Tagger</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Tag places &amp; coordinates for your Places Map
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close location tagger"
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
              onClick={() => setScope('missing')}
              className={`rounded-xl border py-2 text-xs font-semibold ${
                scope === 'missing'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              No Location ({live.filter((p) => !p.place && p.exif?.lat === undefined).length})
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
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            placeholder="Place name (e.g. Kyoto, Japan)"
            className="w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#2d8cff]"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={latStr}
              onChange={(e) => setLatStr(e.target.value)}
              placeholder="Latitude (optional)"
              className="font-mono-num rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
            />
            <input
              type="text"
              value={lngStr}
              onChange={(e) => setLngStr(e.target.value)}
              placeholder="Longitude (optional)"
              className="font-mono-num rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-[#2d8cff]"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CITY_PRESETS.map((c) => (
              <button
                key={c.label}
                onClick={() => {
                  setPlace(c.label);
                  setLatStr(String(c.lat));
                  setLngStr(String(c.lng));
                }}
                className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#7ab8ff] hover:bg-white/[0.12]"
              >
                {c.label}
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
              onClick={() => void handleClear()}
              disabled={targets.length === 0}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
            <button
              onClick={() => void handleApply()}
              disabled={targets.length === 0 || (!place.trim() && !latStr.trim())}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45"
            >
              <MapPin className="h-4 w-4" />
              <span>Tag {targets.length} {targets.length === 1 ? 'Photo' : 'Photos'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
