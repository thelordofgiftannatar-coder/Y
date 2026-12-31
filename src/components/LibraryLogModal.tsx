import { useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, FolderArchive, History, X } from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes, isVideoMedia, longDate } from '../utils/compression';

interface LibraryLogModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onOpenBackup: () => void;
}

const LAST_BACKUP_KEY = 'bw-last-backup-ts';

export function LibraryLogModal({
  open,
  onClose,
  photos,
  onOpenBackup,
}: LibraryLogModalProps) {
  const [lastBackupTs, setLastBackupTs] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(LAST_BACKUP_KEY) || 0);
    } catch {
      return 0;
    }
  });

  const stats = useMemo(() => {
    const live = photos.filter((p) => !p.del);
    const favs = live.filter((p) => p.fav).length;
    const locked = live.filter((p) => p.locked).length;
    const archived = live.filter((p) => p.archived).length;
    const videos = live.filter(isVideoMedia).length;
    const images = live.length - videos;
    const origBytes = live.reduce((s, p) => s + (p.originalSize || 0), 0);
    const compBytes = live.reduce((s, p) => s + (p.compressedSize || p.originalSize || 0), 0);
    const savedBytes = Math.max(0, origBytes - compBytes);
    const newestUpload = live.reduce((m, p) => Math.max(m, p.uploadedAt || 0), 0);
    return {
      total: live.length,
      images,
      videos,
      favs,
      locked,
      archived,
      savedBytes,
      newestUpload,
      needsBackup: !lastBackupTs || Date.now() - lastBackupTs > 14 * 86_400_000,
    };
  }, [lastBackupTs, photos]);

  if (!open) return null;

  const markBackedUp = () => {
    const now = Date.now();
    try {
      localStorage.setItem(LAST_BACKUP_KEY, String(now));
    } catch {
      // ignore
    }
    setLastBackupTs(now);
  };

  const backupAgeText = lastBackupTs
    ? `Last backed up ${new Date(lastBackupTs).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })}`
    : 'Never marked as backed up';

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
              <History className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Backup Log &amp; Summary</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Track backup reminders &amp; lifetime library milestones
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close backup log"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div
            className={`rounded-2xl border p-4 text-xs ${
              stats.needsBackup
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-100'
                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{stats.needsBackup ? 'Backup Recommended' : 'Library Backed Up'}</span>
            </div>
            <div className="mt-1 opacity-85">{backupAgeText}</div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-xl bg-white/[0.04] p-2.5">
              <div className="font-mono-num text-base font-bold text-white">{stats.images}</div>
              <div className="text-[10px] text-[var(--tx2)]">Photos</div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-2.5">
              <div className="font-mono-num text-base font-bold text-white">{stats.videos}</div>
              <div className="text-[10px] text-[var(--tx2)]">Videos</div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-2.5">
              <div className="font-mono-num text-base font-bold text-emerald-400">
                {formatBytes(stats.savedBytes)}
              </div>
              <div className="text-[10px] text-[var(--tx2)]">Saved</div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-2.5">
              <div className="font-mono-num text-base font-bold text-amber-300">{stats.favs}</div>
              <div className="text-[10px] text-[var(--tx2)]">Favourites</div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-2.5">
              <div className="font-mono-num text-base font-bold text-white">{stats.locked}</div>
              <div className="text-[10px] text-[var(--tx2)]">Locked</div>
            </div>
            <div className="rounded-xl bg-white/[0.04] p-2.5">
              <div className="font-mono-num text-base font-bold text-white">{stats.archived}</div>
              <div className="text-[10px] text-[var(--tx2)]">Archived</div>
            </div>
          </div>

          {stats.newestUpload > 0 && (
            <div className="rounded-2xl border border-white/[0.06] bg-black/45 px-4 py-2.5 text-[11px] text-[var(--tx2)]">
              Last import:{' '}
              <strong className="text-white">
                {longDate(new Date(stats.newestUpload).toISOString().slice(0, 10))}
              </strong>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={markBackedUp}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/12 bg-white/[0.05] text-xs font-semibold text-white hover:bg-white/[0.1]"
            >
              <ClipboardCheck className="h-4 w-4 text-emerald-400" />
              <span>Mark Backed Up</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenBackup();
              }}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#2d8cff] text-xs font-semibold text-white hover:brightness-110"
            >
              <FolderArchive className="h-4 w-4" />
              <span>Backup Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
