import type {
  DynamicAlbum,
  GifBgOptions,
  LayoutMode,
  PhotoItem,
  ThemeConfig,
  UserProfile,
} from '../types/gallery';
import { formatIsoDate, resolvePhotoTimestamp } from './compression';

const DB_NAME = 'bill-world-gallery';
const DB_VERSION = 2;
const STORE_KV = 'kv';
const STORE_PHOTOS = 'photos';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
          db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted) {
      const already = await navigator.storage.persisted();
      if (already) return true;
    }
    if (navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore unsupported environments
  }
  return false;
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

export async function kvSet<T>(key: string, value: T): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function kvDelete(key: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface StoredPhotoRecord {
  id: number;
  profileId: string;
  name: string;
  folder: string;
  date: string;
  time: string;
  ts: number;
  uploadedAt?: number;
  lastModified?: number;
  dsrc: string;
  place: string;
  desc?: string;
  fav: boolean;
  del: boolean;
  archived?: boolean;
  locked?: boolean;
  backedUp: boolean;
  a: number;
  width: number;
  height: number;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  compressionMs: number;
  compressionPreset: 'balanced' | 'compact' | 'lossless';
  format: string;
  compressedFormat: string;
  duration?: number;
  ob: Blob;
  blob: Blob;
  thumbBlob?: Blob;
  E?: PhotoItem['E'];
  tags: string[];
  preTags?: string[];
  preTagged?: boolean;
  ai?: boolean;
  dHash?: string;
  exif?: PhotoItem['exif'];
}

function toStoredRecord(p: PhotoItem): StoredPhotoRecord {
  return {
    id: p.id,
    profileId: p.profileId,
    name: p.name,
    folder: p.folder,
    date: p.date,
    time: p.time,
    ts: p.ts,
    uploadedAt: p.uploadedAt,
    lastModified: p.lastModified,
    dsrc: p.dsrc,
    place: p.place,
    desc: p.desc,
    fav: p.fav,
    del: p.del,
    archived: p.archived,
    locked: p.locked,
    backedUp: p.backedUp,
    a: p.a,
    width: p.width,
    height: p.height,
    originalSize: p.originalSize,
    compressedSize: p.compressedSize,
    compressionRatio: p.compressionRatio,
    compressionMs: p.compressionMs,
    compressionPreset: p.compressionPreset,
    format: p.format,
    compressedFormat: p.compressedFormat,
    duration: p.duration,
    ob: p.ob,
    blob: p.blob,
    thumbBlob: p.thumbBlob,
    E: p.E,
    tags: p.tags,
    preTags: p.preTags,
    preTagged: p.preTagged,
    ai: p.ai,
    dHash: p.dHash,
    exif: p.exif,
  };
}

function hydrateRecord(r: StoredPhotoRecord): PhotoItem {
  const safeOrig = r.ob || r.blob;
  const safeDisplay = r.blob || r.ob;
  const origUrl = URL.createObjectURL(safeOrig);
  const displayUrl = safeDisplay === safeOrig ? origUrl : URL.createObjectURL(safeDisplay);
  const thumbUrl = r.thumbBlob ? URL.createObjectURL(r.thumbBlob) : displayUrl;
  const normalizedTs = resolvePhotoTimestamp(r);
  const d = new Date(normalizedTs);
  return {
    ...r,
    profileId: r.profileId || 'profile-1',
    name: r.name || `photo-${r.id}.jpg`,
    folder: r.folder || 'Camera',
    ts: normalizedTs,
    uploadedAt: r.uploadedAt || r.lastModified || r.exif?.originalLastModified || normalizedTs,
    lastModified: r.lastModified || r.exif?.originalLastModified || normalizedTs,
    date: r.date || formatIsoDate(d),
    time: r.time || d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    backedUp: Boolean(r.backedUp),
    width: r.width || 1600,
    height: r.height || 1200,
    originalSize: r.originalSize || safeOrig?.size || 0,
    compressedSize: r.compressedSize || safeDisplay?.size || 0,
    compressionRatio: r.compressionRatio || 0,
    compressionMs: r.compressionMs || 0,
    compressionPreset: r.compressionPreset || 'balanced',
    format: r.format || 'JPEG',
    compressedFormat: r.compressedFormat || 'WebP',
    src: displayUrl,
    thumbSrc: thumbUrl,
    origSrc: origUrl,
  };
}

/**
 * Commit individual photo/video records atomically so large uploads persist immediately
 * without rewriting every existing multi-MB video blob.
 */
export async function putPhotosToDb(photos: PhotoItem[]): Promise<boolean> {
  if (photos.length === 0) return true;
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      const store = tx.objectStore(STORE_PHOTOS);
      for (const p of photos) {
        store.put(toStoredRecord(p));
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function deletePhotosFromDb(ids: number[]): Promise<boolean> {
  if (ids.length === 0) return true;
  const db = await openDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      const store = tx.objectStore(STORE_PHOTOS);
      for (const id of ids) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Synchronize the full photo list into the per-record IndexedDB store and remove
 * any deleted IDs that are no longer in the list.
 */
export async function savePhotosToDb(photos: PhotoItem[]): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;

  const existingIds = await new Promise<number[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const req = tx.objectStore(STORE_PHOTOS).getAllKeys();
      req.onsuccess = () => resolve((req.result as number[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  const keepIds = new Set(photos.map((p) => p.id));
  const removeIds = existingIds.filter((id) => !keepIds.has(id));

  // Write individually in a single clean readwrite transaction
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PHOTOS, 'readwrite');
      const store = tx.objectStore(STORE_PHOTOS);
      for (const id of removeIds) {
        store.delete(id);
      }
      for (const p of photos) {
        store.put(toStoredRecord(p));
      }
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadPhotosFromDb(): Promise<PhotoItem[]> {
  const db = await openDb();
  if (!db) return [];

  // 1. Read from dedicated v2 per-record photos store
  const v2Records = await new Promise<StoredPhotoRecord[]>((resolve) => {
    try {
      const tx = db.transaction(STORE_PHOTOS, 'readonly');
      const req = tx.objectStore(STORE_PHOTOS).getAll();
      req.onsuccess = () => resolve((req.result as StoredPhotoRecord[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });

  if (v2Records.length > 0) {
    return v2Records
      .map(hydrateRecord)
      .sort((a, b) => resolvePhotoTimestamp(b) - resolvePhotoTimestamp(a) || b.id - a.id);
  }

  // 2. One-time automatic migration from legacy single-key kv['photos'] array
  const legacyRecords = await kvGet<StoredPhotoRecord[]>('photos');
  if (legacyRecords && Array.isArray(legacyRecords) && legacyRecords.length > 0) {
    const hydrated = legacyRecords
      .map(hydrateRecord)
      .sort((a, b) => resolvePhotoTimestamp(b) - resolvePhotoTimestamp(a) || b.id - a.id);
    const ok = await putPhotosToDb(hydrated);
    if (ok) {
      await kvDelete('photos');
    }
    return hydrated;
  }

  return [];
}

export interface PersistedSettings {
  homeFolder: string;
  albums: DynamicAlbum[];
  shortcuts: string[];
  customFolders: string[];
  showLayoutBar: boolean;
  showTitleFilter: boolean;
  layoutMode: LayoutMode;
  zoomMode: import('../types/gallery').ZoomMode;
  stackSimilar: boolean;
  sortMode: import('../types/gallery').SortMode;
  themeKey: string;
  diyTheme: ThemeConfig | null;
  gifOpt: GifBgOptions;
  activeProfileId: string;
  mainOpenerForProfiles: boolean;
}

const SETTINGS_KEY = 'bw-app-settings-v2';

export function loadSettings(): Partial<PersistedSettings> {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') as Partial<PersistedSettings>;
  } catch {
    return {};
  }
}

export function saveSettings(settings: Partial<PersistedSettings>): void {
  try {
    const prev = loadSettings();
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...prev, ...settings }));
  } catch {
    // ignore quota errors
  }
}

export async function saveProfilesToDb(profiles: UserProfile[]): Promise<void> {
  await kvSet('profiles', profiles);
}

export async function loadProfilesFromDb(): Promise<UserProfile[]> {
  const data = await kvGet<UserProfile[]>('profiles');
  return Array.isArray(data) ? data : [];
}
