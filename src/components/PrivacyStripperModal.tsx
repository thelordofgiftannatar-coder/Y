import { useMemo, useState } from 'react';
import { CheckCircle2, EyeOff, Loader2, MapPinOff, Shield, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia } from '../utils/compression';

interface PrivacyStripperModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onStripMetadata: (ids: number[], keepDate: boolean) => Promise<{ stripped: number }>;
}

export function PrivacyStripperModal({
  open,
  onClose,
  photos,
  onStripMetadata,
}: PrivacyStripperModalProps) {
  const [keepDate, setKeepDate] = useState(true);
  const [scope, setScope] = useState<'gps' | 'all_meta'>('gps');
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const live = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const withGps = useMemo(
    () => live.filter((p) => p.exif?.lat !== undefined && p.exif?.lng !== undefined),
    [live]
  );
  const withAnyMeta = useMemo(
    () =>
      live.filter(
        (p) =>
          p.exif?.hasEmbeddedMetadata ||
          p.exif?.make ||
          p.exif?.model ||
          p.exif?.software ||
          p.exif?.lat !== undefined
      ),
    [live]
  );

  if (!open) return null;

  const targets = scope === 'gps' ? withGps : withAnyMeta;

  const handleStrip = async () => {
    if (busy || targets.length === 0) return;
    setBusy(true);
    setDoneMsg(null);
    const res = await onStripMetadata(
      targets.map((p) => p.id),
      keepDate
    );
    setDoneMsg(
      `Stripped EXIF/GPS privacy tags from ${res.stripped} ${res.stripped === 1 ? 'photo' : 'photos'}${
        keepDate ? ' (creation dates preserved)' : ''
      }.`
    );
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 ring-1 ring-amber-500/35">
              <EyeOff className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">EXIF Privacy Stripper</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Remove GPS locations, camera serials &amp; device tags locally
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close privacy stripper"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl border border-white/[0.07] bg-black/50 p-3 text-center">
            <div className="font-mono-num text-xl font-bold text-amber-300">{withGps.length}</div>
            <div className="mt-0.5 text-[11px] text-[var(--tx2)]">With GPS Coordinates</div>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-black/50 p-3 text-center">
            <div className="font-mono-num text-xl font-bold text-white">{withAnyMeta.length}</div>
            <div className="mt-0.5 text-[11px] text-[var(--tx2)]">With Camera / EXIF</div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setScope('gps')}
              className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                scope === 'gps'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              GPS Only ({withGps.length})
            </button>
            <button
              onClick={() => setScope('all_meta')}
              className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                scope === 'all_meta'
                  ? 'border-[#2d8cff] bg-[#2d8cff]/18 text-white'
                  : 'border-white/10 bg-white/[0.03] text-[var(--tx2)]'
              }`}
            >
              All EXIF ({withAnyMeta.length})
            </button>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <span>
              <span className="block text-xs font-semibold text-white">Keep timeline creation date</span>
              <span className="block text-[11px] text-[var(--tx2)]">
                Strips embedded file tags while keeping your gallery date sorted
              </span>
            </span>
            <input
              type="checkbox"
              checked={keepDate}
              onChange={(e) => setKeepDate(e.target.checked)}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>

          {doneMsg && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{doneMsg}</span>
            </div>
          )}

          <button
            onClick={() => void handleStrip()}
            disabled={busy || targets.length === 0}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-45"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : scope === 'gps' ? (
              <MapPinOff className="h-4 w-4" />
            ) : (
              <Shield className="h-4 w-4" />
            )}
            <span>
              {busy
                ? 'Stripping metadata…'
                : `Strip Metadata from ${targets.length} ${targets.length === 1 ? 'Photo' : 'Photos'}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
