import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import {
  CheckCircle2,
  FolderSync,
  HardDrive,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  checkThanePermission,
  discoverItemsFromFileList,
  forgetSavedDirectory,
  getThaneAutoSync,
  getThaneIncludeVideos,
  getThaneLastSync,
  getThanePlatformMode,
  markThaneSynced,
  requestThaneAccess,
  scanThaneStorage,
  setThaneAutoSync,
  setThaneIncludeVideos,
  type ThaneDiscoveredItem,
  type ThanePermissionState,
  type ThanePlatformMode,
} from '../utils/thaneOfJustice';

export interface ThaneSyncSummary {
  added: number;
  skipped: number;
  failed: number;
  albums: string[];
}

interface ThaneOfJusticeModalProps {
  open: boolean;
  onClose: () => void;
  onSyncItems: (
    items: ThaneDiscoveredItem[],
    onProgress: (done: number, total: number, currentName: string) => void
  ) => Promise<ThaneSyncSummary>;
}

export function ThaneOfJusticeModal({
  open,
  onClose,
  onSyncItems,
}: ThaneOfJusticeModalProps) {
  const [mode, setMode] = useState<ThanePlatformMode>(() => getThanePlatformMode());
  const [permState, setPermState] = useState<ThanePermissionState>('prompt');
  const [rootLabel, setRootLabel] = useState<string | null>(null);
  const [autoSync, setAutoSyncState] = useState<boolean>(() => getThaneAutoSync());
  const [includeVideos, setIncludeVideosState] = useState<boolean>(() => getThaneIncludeVideos());
  const [lastSync, setLastSync] = useState<number | null>(() => getThaneLastSync());

  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [summary, setSummary] = useState<ThaneSyncSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dirInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    void checkThanePermission().then((res) => {
      setMode(res.mode);
      setPermState(res.state);
      setRootLabel(res.rootLabel);
    });
  }, [open]);

  if (!open) return null;

  const runSyncWithItems = async (items: ThaneDiscoveredItem[], albums: string[], label: string) => {
    if (!items.length) {
      setSummary({ added: 0, skipped: 0, failed: 0, albums });
      setPhase('');
      setBusy(false);
      setLastSync(markThaneSynced());
      return;
    }
    setPhase(`Syncing from ${label}…`);
    setProgress({ done: 0, total: items.length });
    const res = await onSyncItems(items, (done, total, currentName) => {
      setProgress({ done, total });
      if (currentName) setPhase(`Syncing ${currentName}`);
    });
    setSummary({
      added: res.added,
      skipped: res.skipped,
      failed: res.failed,
      albums: res.albums.length ? res.albums : albums,
    });
    setLastSync(markThaneSynced());
    setPhase('');
    setBusy(false);
  };

  const handleGrantAndScan = async (forcePickNew = false) => {
    if (busy) return;
    setError(null);
    setSummary(null);

    if (mode === 'fallback-picker') {
      dirInputRef.current?.click();
      return;
    }

    setBusy(true);
    setPhase('Requesting storage permission…');
    try {
      const access = await requestThaneAccess(forcePickNew);
      setMode(access.mode);
      setPermState(access.state);
      setRootLabel(access.rootLabel);

      if (access.cancelled) {
        setBusy(false);
        setPhase('');
        return;
      }

      if (access.state !== 'granted' && access.state !== 'partial') {
        setError(
          mode === 'android-native'
            ? 'Storage permission was denied. Allow Photos & Videos access in Android app settings to let THANE OF JUSTICE scan automatically.'
            : 'Folder permission was denied. Choose a photo folder (like Pictures or DCIM) and click Allow.'
        );
        setBusy(false);
        setPhase('');
        return;
      }

      setPhase('Scanning all folders for photos & videos…');
      setProgress({ done: 0, total: 0 });
      const discovered = await scanThaneStorage({
        includeVideos,
        onDiscovered: (count, currentFolder) => {
          setPhase(`Found ${count} items in ${currentFolder}…`);
        },
      });
      setRootLabel(discovered.rootLabel || access.rootLabel);
      await runSyncWithItems(
        discovered.items,
        discovered.albums,
        discovered.rootLabel || 'Internal Storage'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan storage.');
      setBusy(false);
      setPhase('');
    }
  };

  const handleFallbackFiles = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length) return;
    setBusy(true);
    setError(null);
    setSummary(null);
    setPhase('Reading selected folders…');
    try {
      const discovered = discoverItemsFromFileList(fileList, includeVideos);
      setPermState('granted');
      setRootLabel(discovered.rootLabel);
      await runSyncWithItems(discovered.items, discovered.albums, discovered.rootLabel);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read selected folder.');
      setBusy(false);
      setPhase('');
    }
  };

  const handleForget = async () => {
    await forgetSavedDirectory();
    setPermState('prompt');
    setRootLabel(null);
    setSummary(null);
    setAutoSyncState(false);
    setThaneAutoSync(false);
  };

  const pct =
    progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-[#0e0f13] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl ring-1 ring-white/10 sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <ShieldCheck className="h-6 w-6 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-white uppercase">
                THANE OF JUSTICE
              </h2>
              <p className="mt-0.5 text-xs text-[var(--tx2)]">
                One-permission automatic access to all photos &amp; videos
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] transition hover:bg-white/[0.14] disabled:opacity-40"
            aria-label="Close THANE OF JUSTICE"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Status Card */}
        <div className="mb-4 rounded-2xl border border-white/[0.08] bg-black/50 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-xs font-medium text-[var(--tx2)]">
              <HardDrive className="h-4 w-4 text-[#2d8cff]" />
              {mode === 'android-native'
                ? 'Android Internal Storage'
                : mode === 'electron-desktop'
                  ? 'Windows 11 PC Gallery'
                  : mode === 'web-fs-access'
                    ? 'Desktop / PC Storage Access'
                    : 'Folder Storage Picker'}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                permState === 'granted'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : permState === 'partial'
                    ? 'bg-amber-500/15 text-amber-300'
                    : permState === 'denied'
                      ? 'bg-rose-500/15 text-rose-400'
                      : 'bg-white/[0.08] text-[var(--tx2)]'
              }`}
            >
              {permState === 'granted'
                ? 'Granted'
                : permState === 'partial'
                  ? 'Partial access'
                  : permState === 'denied'
                    ? 'Denied'
                    : 'Permission needed'}
            </span>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[var(--tx2)]">
            {mode === 'android-native'
              ? 'Asks Android once for internal storage photo & video permission, then scans DCIM, Camera, Pictures, Screenshots, Downloads, and WhatsApp while keeping each file’s original creation date.'
              : mode === 'electron-desktop'
                ? 'Automatically scans Pictures, Camera Roll, Screenshots, Videos, Downloads, Desktop, and OneDrive folders on this PC while keeping every file’s original creation date.'
                : mode === 'web-fs-access'
                  ? 'Grant read permission once to your Pictures, DCIM, or drive folder. THANE OF JUSTICE remembers the folder so you can sync all nested albums automatically.'
                  : 'Select your Pictures or photo folder to scan every image and video inside. For one-tap full internal storage permission, use the Bill World Android APK or Windows 11 PC app.'}
          </p>

          {(rootLabel || lastSync) && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] text-[var(--tx2)]">
              <span>
                Source: <strong className="text-[var(--tx)]">{rootLabel || 'Internal Storage'}</strong>
              </span>
              {lastSync && (
                <span>Last sync: {new Date(lastSync).toLocaleString()}</span>
              )}
            </div>
          )}
        </div>

        {/* Options */}
        <div className="mb-4 space-y-2">
          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <span>
              <span className="block text-sm font-medium text-[var(--tx)]">Auto-sync on app launch</span>
              <span className="block text-[11px] text-[var(--tx2)]">
                Automatically checks for new photos once permission is granted
              </span>
            </span>
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => {
                setAutoSyncState(e.target.checked);
                setThaneAutoSync(e.target.checked);
              }}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
            <span>
              <span className="block text-sm font-medium text-[var(--tx)]">Include videos</span>
              <span className="block text-[11px] text-[var(--tx2)]">
                Sync MP4, MOV, WebM, and MKV videos alongside photos
              </span>
            </span>
            <input
              type="checkbox"
              checked={includeVideos}
              onChange={(e) => {
                setIncludeVideosState(e.target.checked);
                setThaneIncludeVideos(e.target.checked);
              }}
              className="h-4 w-4 accent-[#2d8cff]"
            />
          </label>
        </div>

        {/* Progress */}
        {busy && (
          <div className="mb-4 rounded-2xl border border-[#2d8cff]/30 bg-[#2d8cff]/10 p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-2 font-medium text-white">
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#2d8cff]" />
                <span className="truncate">{phase || 'Scanning…'}</span>
              </span>
              {progress.total > 0 && (
                <span className="font-mono-num shrink-0 text-[#7ab8ff]">
                  {progress.done}/{progress.total}
                </span>
              )}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#2d8cff] transition-all duration-200"
                style={{ width: `${progress.total > 0 ? pct : 35}%` }}
              />
            </div>
          </div>
        )}

        {/* Partial access warning */}
        {permState === 'partial' && !busy && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Android granted access to selected photos only. Choose <strong>Allow all</strong> to give THANE OF JUSTICE full internal storage access.
            </span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Summary */}
        {summary && !busy && (
          <div className="mb-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 text-xs text-emerald-100">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              <span>Sync complete</span>
            </div>
            <p className="mt-1.5 text-[var(--tx)]">
              Added <strong>{summary.added}</strong> new{' '}
              {summary.added === 1 ? 'item' : 'items'}
              {summary.skipped > 0 ? ` · ${summary.skipped} already saved` : ''}
              {summary.failed > 0 ? ` · ${summary.failed} skipped (too large or unreadable)` : ''}.
            </p>
            {summary.albums.length > 0 && (
              <p className="mt-1 text-[11px] text-[var(--tx2)]">
                Albums: {summary.albums.slice(0, 6).join(', ')}
                {summary.albums.length > 6 ? ` +${summary.albums.length - 6} more` : ''}
              </p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            onClick={() => void handleGrantAndScan(false)}
            disabled={busy}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2d8cff] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Scanning storage…</span>
              </>
            ) : mode === 'electron-desktop' ? (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>Upload All PC Gallery Now</span>
              </>
            ) : permState === 'granted' && rootLabel ? (
              <>
                <RefreshCw className="h-4 w-4" />
                <span>Sync All Photos Now</span>
              </>
            ) : (
              <>
                <FolderSync className="h-4 w-4" />
                <span>Grant Permission &amp; Scan All</span>
              </>
            )}
          </button>

          {mode === 'web-fs-access' && rootLabel && !busy && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => void handleGrantAndScan(true)}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-medium text-[var(--tx)] transition hover:bg-white/[0.09]"
              >
                <FolderSync className="h-3.5 w-3.5 text-[#2d8cff]" />
                <span>Change folder</span>
              </button>
              <button
                onClick={() => void handleForget()}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-medium text-[var(--tx2)] transition hover:bg-rose-500/15 hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Forget folder</span>
              </button>
            </div>
          )}
        </div>

        <input
          ref={dirInputRef}
          type="file"
          {...({ webkitdirectory: '' } as InputHTMLAttributes<HTMLInputElement>)}
          multiple
          className="hidden"
          onChange={(e) => {
            void handleFallbackFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
