import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  HardDrive,
  Loader2,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes, isVideoMedia } from '../utils/compression';

interface LibraryHealthModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onEmptyTrash: () => Promise<number>;
  onRepairThumbs: () => Promise<{ repaired: number }>;
}

export function LibraryHealthModal({
  open,
  onClose,
  photos,
  onEmptyTrash,
  onRepairThumbs,
}: LibraryHealthModalProps) {
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !navigator.storage?.estimate) return;
    void navigator.storage
      .estimate()
      .then((est) => {
        setQuota({ usage: est.usage || 0, quota: est.quota || 0 });
      })
      .catch(() => {});
  }, [open]);

  const stats = useMemo(() => {
    const live = photos.filter((p) => !p.del);
    const trashed = photos.filter((p) => p.del);
    const videos = live.filter(isVideoMedia);
    const images = live.filter((p) => !isVideoMedia(p));
    const exactDates = live.filter((p) => p.exif?.hasEmbeddedMetadata || p.dsrc === 'camera EXIF' || p.dsrc === 'file name' || p.dsrc === 'your edit');
    const missingThumbs = images.filter((p) => !p.thumbBlob && !p.thumbSrc);
    const zeroBytes = live.filter((p) => (p.blob?.size || 0) === 0 && (p.ob?.size || 0) === 0);
    const withGps = live.filter((p) => p.exif?.lat !== undefined && p.exif?.lng !== undefined);
    const origBytes = live.reduce((s, p) => s + (p.originalSize || 0), 0);
    const compBytes = live.reduce((s, p) => s + (p.compressedSize || p.originalSize || 0), 0);
    const trashBytes = trashed.reduce((s, p) => s + (p.compressedSize || p.originalSize || 0), 0);
    const datePct = live.length ? Math.round((exactDates.length / live.length) * 100) : 100;
    return {
      liveCount: live.length,
      imageCount: images.length,
      videoCount: videos.length,
      trashedCount: trashed.length,
      missingThumbs: missingThumbs.length,
      zeroBytes: zeroBytes.length,
      withGps: withGps.length,
      origBytes,
      compBytes,
      trashBytes,
      savedPct: origBytes > 0 ? Math.max(0, Math.round((1 - compBytes / origBytes) * 100)) : 0,
      datePct,
    };
  }, [photos]);

  if (!open) return null;

  const usagePct =
    quota && quota.quota > 0 ? Math.min(100, Math.round((quota.usage / quota.quota) * 100)) : 0;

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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 ring-1 ring-emerald-500/35">
              <Activity className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Library Health Audit</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Storage quota, date accuracy &amp; integrity repair
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close health audit"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          {quota && quota.quota > 0 && (
            <div className="rounded-2xl border border-white/[0.08] bg-black/50 p-4 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-white">
                  <HardDrive className="h-3.5 w-3.5 text-[#7ab8ff]" />
                  Device Storage Quota
                </span>
                <span className="font-mono-num text-[var(--tx2)]">
                  {formatBytes(quota.usage)} / {formatBytes(quota.quota)} ({usagePct}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full ${usagePct > 85 ? 'bg-rose-500' : 'bg-[#2d8cff]'}`}
                  style={{ width: `${usagePct}%` }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3">
              <div className="text-[10px] text-[var(--tx2)] uppercase">Exact Dates</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-emerald-400">
                {stats.datePct}%
              </div>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3">
              <div className="text-[10px] text-[var(--tx2)] uppercase">Space Saved</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-[#7ab8ff]">
                {stats.savedPct}%
              </div>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3">
              <div className="text-[10px] text-[var(--tx2)] uppercase">Library Items</div>
              <div className="font-mono-num mt-1 text-sm font-bold text-white">
                {stats.imageCount} photos · {stats.videoCount} videos
              </div>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3">
              <div className="text-[10px] text-[var(--tx2)] uppercase">Issues Found</div>
              <div className="font-mono-num mt-1 text-sm font-bold text-white">
                {stats.missingThumbs} thumbs · {stats.zeroBytes} empty
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-black/45 px-4 py-3 text-[11px] text-[var(--tx2)]">
            Original total: <strong className="font-mono-num text-white">{formatBytes(stats.origBytes)}</strong> ·
            Optimized: <strong className="font-mono-num text-white">{formatBytes(stats.compBytes)}</strong> ·
            GPS-tagged: <strong className="font-mono-num text-white">{stats.withGps}</strong>
          </div>

          {msg && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{msg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                const res = await onRepairThumbs();
                setMsg(`Verified library · repaired ${res.repaired} missing thumbnails.`);
                setBusy(false);
              }}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-white/[0.05] text-xs font-semibold text-white hover:bg-white/[0.1] disabled:opacity-45"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wrench className="h-3.5 w-3.5 text-[#7ab8ff]" />}
              <span>Repair Thumbs</span>
            </button>
            <button
              disabled={busy || stats.trashedCount === 0}
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                const removed = await onEmptyTrash();
                setMsg(`Permanently deleted ${removed} trashed items (${formatBytes(stats.trashBytes)} freed).`);
                setBusy(false);
              }}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-rose-600/85 text-xs font-semibold text-white hover:bg-rose-600 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Empty Trash ({stats.trashedCount})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
