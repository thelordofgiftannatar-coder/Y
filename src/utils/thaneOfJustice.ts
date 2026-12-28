import { isSupportedMediaFile, isVideoFile } from './compression';
import { kvGet, kvSet } from './storage';

export type ThanePlatformMode = 'android-native' | 'web-fs-access' | 'fallback-picker';
export type ThanePermissionState = 'granted' | 'partial' | 'denied' | 'prompt';

export interface ThaneNativeMediaItem {
  id: string;
  uri: string;
  displayName: string;
  mimeType: string;
  size: number;
  dateTakenMs: number;
  dateModifiedMs: number;
  dateAddedMs: number;
  bucketName: string;
  width: number;
  height: number;
  durationMs: number;
  isVideo: boolean;
}

export interface ThaneDiscoveredItem {
  file?: File;
  native?: ThaneNativeMediaItem;
  folder: string;
  dateTakenMs?: number;
  key: string;
  name: string;
  size: number;
  isVideo: boolean;
}

export interface ThaneScanResult {
  items: ThaneDiscoveredItem[];
  albums: string[];
  rootLabel: string;
}

interface ThaneCapacitorPlugin {
  checkPermission(): Promise<{ state: ThanePermissionState }>;
  requestPermission(): Promise<{ state: ThanePermissionState }>;
  scanMedia(opts?: { includeVideos?: boolean; limit?: number }): Promise<{
    items: ThaneNativeMediaItem[];
  }>;
  readMediaItem(opts: { uri: string }): Promise<{
    base64?: string;
    mimeType?: string;
    skippedTooLarge?: boolean;
  }>;
}

interface FsHandleWithPerm extends FileSystemDirectoryHandle {
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

const DIR_HANDLE_KEY = 'thane-dir-handle';
const AUTOSYNC_KEY = 'bw-thane-autosync';
const INCLUDE_VIDEOS_KEY = 'bw-thane-include-videos';
const LAST_SYNC_KEY = 'bw-thane-last-sync';

const SKIP_DIRS = new Set([
  '.thumbnails',
  '.trash',
  '.trashed',
  '.git',
  'node_modules',
  '$recycle.bin',
  'system volume information',
  'android/data',
]);

function getNativePlugin(): ThaneCapacitorPlugin | null {
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: { ThaneOfJustice?: ThaneCapacitorPlugin };
    };
  }).Capacitor;
  if (cap?.Plugins?.ThaneOfJustice && (cap.isNativePlatform?.() !== false)) {
    return cap.Plugins.ThaneOfJustice;
  }
  return null;
}

export function getThanePlatformMode(): ThanePlatformMode {
  if (typeof window === 'undefined') return 'fallback-picker';
  if (getNativePlugin()) return 'android-native';
  if (typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function') {
    return 'web-fs-access';
  }
  return 'fallback-picker';
}

export function getThaneAutoSync(): boolean {
  try {
    return localStorage.getItem(AUTOSYNC_KEY) === '1';
  } catch {
    return false;
  }
}

export function setThaneAutoSync(enabled: boolean): void {
  try {
    if (enabled) localStorage.setItem(AUTOSYNC_KEY, '1');
    else localStorage.removeItem(AUTOSYNC_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getThaneIncludeVideos(): boolean {
  try {
    return localStorage.getItem(INCLUDE_VIDEOS_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setThaneIncludeVideos(enabled: boolean): void {
  try {
    localStorage.setItem(INCLUDE_VIDEOS_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function getThaneLastSync(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SYNC_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function markThaneSynced(): number {
  const now = Date.now();
  try {
    localStorage.setItem(LAST_SYNC_KEY, String(now));
  } catch {
    // ignore storage errors
  }
  return now;
}

export async function getSavedDirectoryName(): Promise<string | null> {
  try {
    const handle = await kvGet<FsHandleWithPerm>(DIR_HANDLE_KEY);
    return handle?.name || null;
  } catch {
    return null;
  }
}

export async function forgetSavedDirectory(): Promise<void> {
  try {
    await kvSet(DIR_HANDLE_KEY, null);
  } catch {
    // ignore
  }
}

export async function checkThanePermission(): Promise<{
  mode: ThanePlatformMode;
  state: ThanePermissionState;
  rootLabel: string | null;
}> {
  const mode = getThanePlatformMode();
  if (mode === 'android-native') {
    const plugin = getNativePlugin();
    if (!plugin) return { mode, state: 'prompt', rootLabel: 'Internal Storage' };
    try {
      const res = await plugin.checkPermission();
      return {
        mode,
        state: res.state || 'prompt',
        rootLabel: 'Internal Storage',
      };
    } catch {
      return { mode, state: 'prompt', rootLabel: 'Internal Storage' };
    }
  }

  if (mode === 'web-fs-access') {
    try {
      const handle = await kvGet<FsHandleWithPerm>(DIR_HANDLE_KEY);
      if (!handle) return { mode, state: 'prompt', rootLabel: null };
      if (handle.queryPermission) {
        const perm = await handle.queryPermission({ mode: 'read' });
        return {
          mode,
          state: perm === 'granted' ? 'granted' : perm === 'denied' ? 'denied' : 'prompt',
          rootLabel: handle.name || 'Selected Folder',
        };
      }
      return { mode, state: 'prompt', rootLabel: handle.name || 'Selected Folder' };
    } catch {
      return { mode, state: 'prompt', rootLabel: null };
    }
  }

  return { mode, state: 'prompt', rootLabel: null };
}

export async function requestThaneAccess(forcePickNewFolder = false): Promise<{
  mode: ThanePlatformMode;
  state: ThanePermissionState;
  rootLabel: string | null;
  cancelled?: boolean;
}> {
  const mode = getThanePlatformMode();

  if (mode === 'android-native') {
    const plugin = getNativePlugin();
    if (!plugin) return { mode, state: 'denied', rootLabel: 'Internal Storage' };
    const res = await plugin.requestPermission();
    return {
      mode,
      state: res.state || 'denied',
      rootLabel: 'Internal Storage',
    };
  }

  if (mode === 'web-fs-access') {
    if (!forcePickNewFolder) {
      const saved = await kvGet<FsHandleWithPerm>(DIR_HANDLE_KEY);
      if (saved) {
        try {
          const perm = saved.requestPermission
            ? await saved.requestPermission({ mode: 'read' })
            : 'granted';
          if (perm === 'granted') {
            return { mode, state: 'granted', rootLabel: saved.name || 'Selected Folder' };
          }
          return { mode, state: 'denied', rootLabel: saved.name || null };
        } catch {
          // fall through to new picker
        }
      }
    }

    try {
      const picker = (window as unknown as {
        showDirectoryPicker: (opts?: { id?: string; mode?: 'read' }) => Promise<FsHandleWithPerm>;
      }).showDirectoryPicker;
      const handle = await picker({ id: 'thane-of-justice-storage', mode: 'read' });
      await kvSet(DIR_HANDLE_KEY, handle);
      return { mode, state: 'granted', rootLabel: handle.name || 'Internal Storage' };
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'AbortError') {
        return { mode, state: 'prompt', rootLabel: await getSavedDirectoryName(), cancelled: true };
      }
      return { mode, state: 'denied', rootLabel: null };
    }
  }

  return { mode, state: 'prompt', rootLabel: null };
}

function normalizeAlbumName(raw: string, isVideo: boolean): string {
  const clean = (raw || '').trim();
  if (!clean || clean === '.' || clean === '/') return isVideo ? 'Videos' : 'Internal Storage';
  if (/^camera$/i.test(clean)) return 'Camera';
  if (/^screenshots?$/i.test(clean)) return 'Screenshots';
  if (/^downloads?$/i.test(clean)) return 'Downloads';
  if (/^whatsapp\s*(images|video)?$/i.test(clean)) return 'WhatsApp';
  return clean.slice(0, 48);
}

async function walkDirectory(
  dir: FileSystemDirectoryHandle,
  relPath: string,
  includeVideos: boolean,
  out: ThaneDiscoveredItem[],
  albums: Set<string>,
  onDiscovered?: (count: number, currentFolder: string) => void
): Promise<void> {
  const iter = (dir as unknown as {
    entries: () => AsyncIterableIterator<[string, FileSystemHandle]>;
  }).entries();

  for await (const [name, entry] of iter) {
    if (name.startsWith('.') && name.length > 1) continue;
    const lower = name.toLowerCase();
    if (entry.kind === 'directory') {
      if (SKIP_DIRS.has(lower)) continue;
      const nextRel = relPath ? `${relPath}/${name}` : name;
      if (SKIP_DIRS.has(nextRel.toLowerCase())) continue;
      if (out.length >= 2500) return;
      onDiscovered?.(out.length, name);
      await walkDirectory(entry as FileSystemDirectoryHandle, nextRel, includeVideos, out, albums, onDiscovered);
    } else if (entry.kind === 'file') {
      if (out.length >= 2500) return;
      try {
        const file = await (entry as FileSystemFileHandle).getFile();
        if (!isSupportedMediaFile(file)) continue;
        const vid = isVideoFile(file);
        if (vid && !includeVideos) continue;
        const topFolder = relPath ? relPath.split('/').pop() || dir.name : dir.name;
        const folder = normalizeAlbumName(topFolder, vid);
        albums.add(folder);
        out.push({
          file,
          folder,
          key: `${file.name.toLowerCase()}|${file.size}`,
          name: file.name,
          size: file.size,
          isVideo: vid,
        });
        if (out.length % 15 === 0) onDiscovered?.(out.length, folder);
      } catch {
        // skip unreadable file
      }
    }
  }
}

export async function scanThaneStorage(options: {
  includeVideos: boolean;
  onDiscovered?: (count: number, currentFolder: string) => void;
}): Promise<ThaneScanResult> {
  const mode = getThanePlatformMode();

  if (mode === 'android-native') {
    const plugin = getNativePlugin();
    if (!plugin) return { items: [], albums: [], rootLabel: 'Internal Storage' };
    options.onDiscovered?.(0, 'Scanning MediaStore…');
    const res = await plugin.scanMedia({ includeVideos: options.includeVideos, limit: 2500 });
    const albums = new Set<string>();
    const items: ThaneDiscoveredItem[] = [];
    for (const raw of res.items || []) {
      const folder = normalizeAlbumName(raw.bucketName || (raw.isVideo ? 'Videos' : 'Camera'), raw.isVideo);
      albums.add(folder);
      const validTaken =
        raw.dateTakenMs && raw.dateTakenMs > 631152000000 && raw.dateTakenMs <= Date.now() + 2 * 86_400_000
          ? raw.dateTakenMs
          : undefined;
      items.push({
        native: raw,
        folder,
        dateTakenMs: validTaken,
        key: `${(raw.displayName || '').toLowerCase()}|${raw.size || 0}`,
        name: raw.displayName || `media-${raw.id}`,
        size: raw.size || 0,
        isVideo: Boolean(raw.isVideo),
      });
    }
    options.onDiscovered?.(items.length, 'Internal Storage');
    return {
      items,
      albums: Array.from(albums).sort(),
      rootLabel: 'Internal Storage',
    };
  }

  if (mode === 'web-fs-access') {
    const handle = await kvGet<FsHandleWithPerm>(DIR_HANDLE_KEY);
    if (!handle) return { items: [], albums: [], rootLabel: '' };
    const items: ThaneDiscoveredItem[] = [];
    const albums = new Set<string>();
    await walkDirectory(handle, '', options.includeVideos, items, albums, options.onDiscovered);
    // Keep newest files first using OS lastModified before full EXIF extraction
    items.sort((a, b) => (b.file?.lastModified || 0) - (a.file?.lastModified || 0));
    return {
      items,
      albums: Array.from(albums).sort(),
      rootLabel: handle.name || 'Selected Folder',
    };
  }

  return { items: [], albums: [], rootLabel: '' };
}

export async function materializeThaneNativeFile(item: ThaneNativeMediaItem): Promise<File | null> {
  const plugin = getNativePlugin();
  if (!plugin) return null;
  const res = await plugin.readMediaItem({ uri: item.uri });
  if (res.skippedTooLarge || !res.base64) return null;
  const binary = atob(res.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const bestLm = item.dateTakenMs || item.dateModifiedMs || item.dateAddedMs || Date.now();
  return new File([bytes], item.displayName || `media-${item.id}`, {
    type: res.mimeType || item.mimeType || (item.isVideo ? 'video/mp4' : 'image/jpeg'),
    lastModified: bestLm,
  });
}

export function discoverItemsFromFileList(fileList: FileList, includeVideos: boolean): ThaneScanResult {
  const items: ThaneDiscoveredItem[] = [];
  const albums = new Set<string>();
  let rootLabel = 'Selected Folder';

  for (const file of Array.from(fileList)) {
    if (!isSupportedMediaFile(file)) continue;
    const vid = isVideoFile(file);
    if (vid && !includeVideos) continue;
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const parts = rel ? rel.split('/').filter(Boolean) : [];
    if (parts.length > 0 && rootLabel === 'Selected Folder') {
      rootLabel = parts[0];
    }
    const rawFolder = parts.length >= 2 ? parts[parts.length - 2] : parts[0] || '';
    const folder = normalizeAlbumName(rawFolder, vid);
    albums.add(folder);
    items.push({
      file,
      folder,
      key: `${file.name.toLowerCase()}|${file.size}`,
      name: file.name,
      size: file.size,
      isVideo: vid,
    });
  }
  items.sort((a, b) => (b.file?.lastModified || 0) - (a.file?.lastModified || 0));
  return {
    items,
    albums: Array.from(albums).sort(),
    rootLabel,
  };
}
