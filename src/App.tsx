import { useCallback, useEffect, useMemo, useRef, useState, type InputHTMLAttributes } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'motion/react';
import {
  Archive,
  ArrowLeft,
  ArrowUpDown,
  CalendarClock,
  Check,
  Clock,
  Columns2,
  Download,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  ListPlus,
  Loader2,
  Lock,
  Mic,
  MoreVertical,
  Pin,
  Play,
  PlayCircle,
  Plus,
  Search,
  Settings,
  Share2,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Unlock,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CompressionPreset,
  DynamicAlbum,
  EditState,
  GifBgOptions,
  LayoutMode,
  PhotoItem,
  SearchResult,
  SortMode,
  ThemeConfig,
  UserProfile,
  ViewMode,
  ZoomMode,
} from './types/gallery';
import {
  blobToDataUrl,
  compressImagePipeline,
  computeColorTags,
  computeDHash,
  dayLabel,
  extractExifAndDate,
  folderFromFile,
  formatBytes,
  formatCount,
  formatIsoDate,
  formatVideoDuration,
  createDefaultProfiles,
  DATE_PARSER_VERSION,
  GENERATED_STARTER_FILENAMES,
  isSupportedMediaFile,
  isVideoFile,
  isVideoMedia,
  longDate,
  MONTHS,
  processVideoFile,
  resolvePhotoTimestamp,
  resolveUploadedTimestamp,
} from './utils/compression';
import {
  deletePhotosFromDb,
  kvGet,
  kvSet,
  loadPhotosFromDb,
  loadProfilesFromDb,
  loadSettings,
  putPhotosToDb,
  requestPersistentStorage,
  savePhotosToDb,
  saveProfilesToDb,
  saveSettings,
} from './utils/storage';
import { applyThemeVars } from './utils/themes';
import { ThemeFxCanvas } from './components/ThemeFxCanvas';
import { PhotoOpener } from './components/PhotoOpener';
import { UserProfilesView } from './components/UserProfilesView';
import { PhotoEditor } from './components/PhotoEditor';
import { ImportModal } from './components/ImportModal';
import { ThemeModal } from './components/ThemeModal';
import { CollectionsPanel, type PanelTab } from './components/CollectionsPanel';
import { ReelOverlay } from './components/ReelOverlay';
import { getOppositeSortMode, SORT_OPTIONS, SortBySheet } from './components/SortBySheet';
import { PhotosViewModal, type PhotosLayoutChoice } from './components/PhotosViewModal';
import { AddFolderModal } from './components/AddFolderModal';
import { WindowsOpenerModal } from './components/WindowsOpenerModal';
import { MemoriesCarousel } from './components/MemoriesCarousel';
import { ToolsView } from './components/ToolsView';
import { PaperPlaneEmptyState } from './components/PaperPlaneEmptyState';
import {
  ThaneOfJusticeModal,
  type ThaneSyncSummary,
} from './components/ThaneOfJusticeModal';
import { SettingsModal } from './components/SettingsModal';
import { DateTimelineScrubber } from './components/DateTimelineScrubber';
import { ExportBackupModal } from './components/ExportBackupModal';
import { WifiSyncModal } from './components/WifiSyncModal';
import { FixDatesModal } from './components/FixDatesModal';
import { AlbumCoverModal } from './components/AlbumCoverModal';
import { ImportBackupModal } from './components/ImportBackupModal';
import { ComparePhotosModal } from './components/ComparePhotosModal';
import { BatchOrganizeModal } from './components/BatchOrganizeModal';
import { CleanerModal } from './components/CleanerModal';
import { EncryptedVaultModal } from './components/EncryptedVaultModal';
import { SlideshowModal } from './components/SlideshowModal';
import { StorageOptimizerModal } from './components/StorageOptimizerModal';
import { WatermarkModal } from './components/WatermarkModal';
import { PrivacyStripperModal } from './components/PrivacyStripperModal';
import { ColorExplorerModal } from './components/ColorExplorerModal';
import { TimeMachineModal } from './components/TimeMachineModal';
import { ContactSheetModal } from './components/ContactSheetModal';
import { TagManagerModal } from './components/TagManagerModal';
import { LibraryHealthModal } from './components/LibraryHealthModal';
import { RatingsFilterModal } from './components/RatingsFilterModal';
import { BatchResizeModal } from './components/BatchResizeModal';
import { GifMakerModal } from './components/GifMakerModal';
import { HistogramModal } from './components/HistogramModal';
import { BeforeAfterModal } from './components/BeforeAfterModal';
import { LocationTaggerModal } from './components/LocationTaggerModal';
import { CatalogExportModal } from './components/CatalogExportModal';
import { AlbumManagerModal } from './components/AlbumManagerModal';
import { LoupeModal } from './components/LoupeModal';
import { CarouselSlicerModal } from './components/CarouselSlicerModal';
import { WallpaperPreviewModal } from './components/WallpaperPreviewModal';
import { CaptionStudioModal } from './components/CaptionStudioModal';
import { LibraryLogModal } from './components/LibraryLogModal';
import { CollageMakerModal } from './components/CollageMakerModal';
import { PdfBookModal } from './components/PdfBookModal';
import { BurstFinderModal } from './components/BurstFinderModal';
import { CameraInsightsModal } from './components/CameraInsightsModal';
import { SmartRulesModal } from './components/SmartRulesModal';
import { ColorPopModal } from './components/ColorPopModal';
import {
  checkThanePermission,
  desktopItemsToDiscovered,
  discoverItemsFromFileList,
  getDesktopBridge,
  getThaneAutoSync,
  getThaneIncludeVideos,
  getThanePlatformMode,
  isDesktopPcApp,
  markThaneSynced,
  materializeThaneDesktopFile,
  materializeThaneNativeFile,
  requestThaneAccess,
  scanThaneStorage,
  type ThaneDiscoveredItem,
} from './utils/thaneOfJustice';
import {
  AddToAlbumModal,
  buildPhotoCollageBlob,
  CreateFromSelectionModal,
} from './components/SelectionModals';
import {
  useOnlineStatus,
  usePWAInstall,
  useWindowsFileOpener,
} from './hooks/usePWAInstall';
import { matchAlbumQuery } from './utils/smartAlbums';
import { runLocalPreTaggingInWorker } from './utils/backgroundAnalyzer';

const STOP_WORDS = new Set(
  'photos photo pictures picture of my the from in a an with show me all at on and to did i take where when what which how many'.split(
    ' '
  )
);
const SYNONYMS: Record<string, string> = {
  sea: 'beach',
  lunch: 'food',
  cat: 'pet',
  puppy: 'dog',
  dogs: 'dog',
  birthday: 'party',
  flower: 'flowers',
  snowy: 'snow',
  sunsets: 'sunset',
  favorites: 'fav',
  favorite: 'fav',
  favourites: 'fav',
  favourite: 'fav',
  screenshot: 'screenshots',
};

const SORT_LABEL_BY_MODE: Record<SortMode, string> = Object.fromEntries(
  SORT_OPTIONS.map((o) => [o.id, o.label])
) as Record<SortMode, string>;

const SORT_SHORT_LABEL_BY_MODE: Record<SortMode, string> = Object.fromEntries(
  SORT_OPTIONS.map((o) => [o.id, o.shortLabel])
) as Record<SortMode, string>;

export default function App() {
  const initialSettings = useMemo(() => loadSettings(), []);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string>(
    initialSettings.activeProfileId || 'profile-1'
  );
  const [mainOpenerForProfiles, setMainOpenerForProfiles] = useState<boolean>(
    initialSettings.mainOpenerForProfiles ?? true
  );
  const [hydrated, setHydrated] = useState(false);

  const [view, setView] = useState<ViewMode>('photos');
  const [currentFolder, setCurrentFolder] = useState<string>('');
  const [profileFilterId, setProfileFilterId] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>(() => {
    try {
      if (localStorage.getItem('bw-sort-newest-v1') !== '1') {
        localStorage.setItem('bw-sort-newest-v1', '1');
        return 'newest';
      }
    } catch {
      // ignore storage errors
    }
    return typeof initialSettings.sortMode === 'string' ? initialSettings.sortMode : 'newest';
  });
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  const [photosViewOpen, setPhotosViewOpen] = useState(false);
  const [zoomMode, setZoomMode] = useState<ZoomMode>(initialSettings.zoomMode || 'day');
  const [stackSimilar, setStackSimilar] = useState<boolean>(() => {
    try {
      if (localStorage.getItem('bw-unstack-v1') !== '1') {
        localStorage.setItem('bw-unstack-v1', '1');
        return false;
      }
    } catch {
      // ignore storage errors
    }
    return Boolean(initialSettings.stackSimilar);
  });
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(
    initialSettings.layoutMode || 'comfortable'
  );
  const [showLayoutBar, setShowLayoutBar] = useState<boolean>(
    Boolean(initialSettings.showLayoutBar)
  );
  const [showTitleFilter, setShowTitleFilter] = useState<boolean>(
    Boolean(initialSettings.showTitleFilter)
  );
  const [titleFilterText, setTitleFilterText] = useState('');

  const [homeFolder, setHomeFolder] = useState<string>(initialSettings.homeFolder || '');
  const [albums, setAlbums] = useState<DynamicAlbum[]>(initialSettings.albums || []);
  const [shortcuts, setShortcuts] = useState<string[]>(initialSettings.shortcuts || []);
  const [customFolders, setCustomFolders] = useState<string[]>(
    initialSettings.customFolders || []
  );

  // Search & AI state
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [aiAvailable, setAiAvailable] = useState(false);

  // Selection mode & Locked collection state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [addToAlbumOpen, setAddToAlbumOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [creatingCollage, setCreatingCollage] = useState(false);
  const [sectionMenuKey, setSectionMenuKey] = useState<string | null>(null);
  const [lockedUnlocked, setLockedUnlocked] = useState(false);
  const [lockedPinInput, setLockedPinInput] = useState('');
  const [lockedPinError, setLockedPinError] = useState<string | null>(null);

  // Menus & Modals
  const [menuOpen, setMenuOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [addFolderOpen, setAddFolderOpen] = useState(false);
  const [windowsModalOpen, setWindowsModalOpen] = useState(false);
  const [thaneOpen, setThaneOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [wifiSyncOpen, setWifiSyncOpen] = useState(false);
  const [fixDatesOpen, setFixDatesOpen] = useState(false);
  const [importBackupOpen, setImportBackupOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [batchOrganizeOpen, setBatchOrganizeOpen] = useState(false);
  const [cleanerOpen, setCleanerOpen] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [slideshowModalOpen, setSlideshowModalOpen] = useState(false);
  const [optimizerOpen, setOptimizerOpen] = useState(false);
  const [watermarkOpen, setWatermarkOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [colorExplorerOpen, setColorExplorerOpen] = useState(false);
  const [timeMachineOpen, setTimeMachineOpen] = useState(false);
  const [contactSheetOpen, setContactSheetOpen] = useState(false);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const [batchResizeOpen, setBatchResizeOpen] = useState(false);
  const [gifMakerOpen, setGifMakerOpen] = useState(false);
  const [histogramOpen, setHistogramOpen] = useState(false);
  const [beforeAfterOpen, setBeforeAfterOpen] = useState(false);
  const [locationTaggerOpen, setLocationTaggerOpen] = useState(false);
  const [catalogExportOpen, setCatalogExportOpen] = useState(false);
  const [albumManagerOpen, setAlbumManagerOpen] = useState(false);
  const [loupeOpen, setLoupeOpen] = useState(false);
  const [slicerOpen, setSlicerOpen] = useState(false);
  const [wallpaperOpen, setWallpaperOpen] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [libraryLogOpen, setLibraryLogOpen] = useState(false);
  const [collageOpen, setCollageOpen] = useState(false);
  const [pdfBookOpen, setPdfBookOpen] = useState(false);
  const [burstFinderOpen, setBurstFinderOpen] = useState(false);
  const [cameraInsightsOpen, setCameraInsightsOpen] = useState(false);
  const [smartRulesOpen, setSmartRulesOpen] = useState(false);
  const [colorPopOpen, setColorPopOpen] = useState(false);
  const [photoRatings, setPhotoRatings] = useState<Record<number, number>>({});
  const [photoNotes, setPhotoNotes] = useState<Record<number, string>>({});
  const [slideshowOverride, setSlideshowOverride] = useState<PhotoItem[] | null>(null);
  const [albumOptionsName, setAlbumOptionsName] = useState<string | null>(null);
  const [pinnedFolders, setPinnedFolders] = useState<string[]>([]);
  const [folderOrder, setFolderOrder] = useState<string[]>([]);
  const [folderCovers, setFolderCovers] = useState<Record<string, number>>({});
  const [autoWatchEnabled, setAutoWatchEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bw-pc-autowatch') === '1';
    } catch {
      return false;
    }
  });
  const [backgroundModeEnabled, setBackgroundModeEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('bw-bg-mode');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [startOnLoginEnabled, setStartOnLoginEnabled] = useState<boolean>(false);
  const [uploadAllState, setUploadAllState] = useState<{
    active: boolean;
    phase: string;
    done: number;
    total: number;
    currentName: string;
    summary: ThaneSyncSummary | null;
    error: string | null;
  }>({
    active: false,
    phase: '',
    done: 0,
    total: 0,
    currentName: '',
    summary: null,
    error: null,
  });
  const uploadAllCancelRef = useRef(false);
  const uploadAllDirInputRef = useRef<HTMLInputElement | null>(null);
  const [importPresetDefaults, setImportPresetDefaults] = useState<{
    profileId: string;
    target: 'gallery' | 'avatar' | 'cover';
    preset: CompressionPreset;
    folderOverride?: string;
  }>({ profileId: 'profile-1', target: 'gallery', preset: 'balanced' });
  const [themeOpen, setThemeOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>(null);
  const [reelState, setReelState] = useState<{ photos: PhotoItem[]; title?: string } | null>(null);

  const { isInstallable, isInstalled, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  // Main Photo Opener & Editor state
  const [openerState, setOpenerState] = useState<{
    listIds: number[];
    index: number;
  } | null>(null);
  const [editingPhoto, setEditingPhoto] = useState<PhotoItem | null>(null);
  const [slideshowActive, setSlideshowActive] = useState(false);

  // Theme & FX state
  const [themeKey, setThemeKey] = useState<string>(initialSettings.themeKey || 'dark');
  const [diyTheme, setDiyTheme] = useState<ThemeConfig | null>(
    initialSettings.diyTheme || null
  );
  const [gifBgBlob, setGifBgBlob] = useState<Blob | null>(null);
  const [gifOptions, setGifOptions] = useState<GifBgOptions>(
    initialSettings.gifOpt || { fit: 'cover', blur: 0, dim: 35 }
  );

  // Upload Compression Status Banner
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const nextIdRef = useRef<number>(10);
  const openerReturnScrollRef = useRef<number>(0);
  const lastSelectedIdRef = useRef<number | null>(null);
  const bgWorkerDoneIdsRef = useRef<Set<number>>(new Set());
  const bgGeminiDoneIdsRef = useRef<Set<number>>(new Set());
  const bgWorkerRunningRef = useRef<boolean>(false);
  const unmountedRef = useRef<boolean>(false);
  const photosRef = useRef<PhotoItem[]>([]);
  photosRef.current = photos;
  const [bgWorkerTick, setBgWorkerTick] = useState(0);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const pinchRef = useRef<{ startDist: number; changed: boolean }>({
    startDist: 0,
    changed: false,
  });

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  // Apply theme CSS vars
  const activeThemeConfig = useMemo(
    () => applyThemeVars(themeKey, diyTheme),
    [themeKey, diyTheme]
  );

  // Check backend AI availability
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { aiAvailable?: boolean }) => setAiAvailable(Boolean(d.aiAvailable)))
      .catch(() => setAiAvailable(false));
  }, []);

  // Hydrate IndexedDB photos, profiles, and custom wallpaper on mount
  useEffect(() => {
    let active = true;
    (async () => {
      void requestPersistentStorage();
      const [storedPhotos, storedProfiles, storedGif, storedAlbumPrefs, storedRatings] =
        await Promise.all([
          loadPhotosFromDb(),
          loadProfilesFromDb(),
          kvGet<Blob>('gifbg'),
          kvGet<{
            pinnedFolders?: string[];
            folderOrder?: string[];
            folderCovers?: Record<string, number>;
          }>('bw-album-prefs'),
          kvGet<{
            ratings?: Record<number, number>;
            notes?: Record<number, string>;
          }>('bw-photo-ratings'),
        ]);
      if (!active) return;

      if (storedGif) setGifBgBlob(storedGif);
      if (storedAlbumPrefs) {
        if (Array.isArray(storedAlbumPrefs.pinnedFolders)) {
          setPinnedFolders(storedAlbumPrefs.pinnedFolders);
        }
        if (Array.isArray(storedAlbumPrefs.folderOrder)) {
          setFolderOrder(storedAlbumPrefs.folderOrder);
        }
        if (storedAlbumPrefs.folderCovers && typeof storedAlbumPrefs.folderCovers === 'object') {
          setFolderCovers(storedAlbumPrefs.folderCovers);
        }
      }
      if (storedRatings) {
        if (storedRatings.ratings && typeof storedRatings.ratings === 'object') {
          setPhotoRatings(storedRatings.ratings);
        }
        if (storedRatings.notes && typeof storedRatings.notes === 'object') {
          setPhotoNotes(storedRatings.notes);
        }
      }

      const isGeneratedStarter = (p: PhotoItem) =>
        GENERATED_STARTER_FILENAMES.has(p.name) && p.dsrc === 'camera EXIF';
      const removedStarterIds = storedPhotos.filter(isGeneratedStarter).map((p) => p.id);
      const userPhotos = storedPhotos.filter((p) => !isGeneratedStarter(p));
      if (removedStarterIds.length > 0) {
        void deletePhotosFromDb(removedStarterIds);
      }

      if (userPhotos.length > 0) {
        const maxId = userPhotos.reduce((m, p) => Math.max(m, p.id), 1);
        nextIdRef.current = maxId + 1;
        setPhotos(userPhotos);
      } else {
        nextIdRef.current = 1;
        setPhotos([]);
      }

      if (storedProfiles.length > 0) {
        setProfiles(storedProfiles);
      } else {
        const defaultProfiles = createDefaultProfiles();
        setProfiles(defaultProfiles);
        await saveProfilesToDb(defaultProfiles);
      }

      if (initialSettings.homeFolder && initialSettings.homeFolder !== 'Photos') {
        setView('folder');
        setCurrentFolder(initialSettings.homeFolder);
      }
      setHydrated(true);

      // Re-scan stored original blobs whenever DATE_PARSER_VERSION advances or date came from fallback/filename parsing
      if (userPhotos.length > 0) {
        const candidates = userPhotos.filter(
          (p) =>
            p.ob &&
            p.dsrc !== 'your edit' &&
            p.dsrc !== 'collage' &&
            (p.exif?.dateParserVersion !== DATE_PARSER_VERSION ||
              p.dsrc === 'file lastModified' ||
              p.dsrc === 'file name' ||
              !p.exif?.hasEmbeddedMetadata)
        );
        if (candidates.length > 0) {
          const recovered = new Map<
            number,
            { date: string; time: string; ts: number; dsrc: string; exif: PhotoItem['exif'] }
          >();
          for (const item of candidates) {
            if (!active) return;
            try {
              const virtualFile = new File([item.ob], item.name, {
                type: item.exif?.originalMimeType || item.ob.type || undefined,
                lastModified: item.lastModified || item.exif?.originalLastModified || item.ts,
              });
              const res = await extractExifAndDate(virtualFile);
              const upgradedParser = item.exif?.dateParserVersion !== DATE_PARSER_VERSION;
              const foundBetterDate =
                (res.source !== 'file lastModified' &&
                  (res.exif.hasEmbeddedMetadata || item.dsrc === 'file lastModified')) ||
                (upgradedParser &&
                  (res.source !== item.dsrc || Math.abs(res.date.getTime() - item.ts) > 60_000)) ||
                (res.source === 'file name' &&
                  item.dsrc === 'file name' &&
                  Math.abs(res.date.getTime() - item.ts) > 60_000);
              if (foundBetterDate || upgradedParser) {
                recovered.set(item.id, {
                  date: formatIsoDate(res.date),
                  time: res.date.toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  }),
                  ts: res.date.getTime(),
                  dsrc: res.source,
                  exif: res.exif,
                });
              }
            } catch {
              // ignore unreadable blob
            }
          }
          if (recovered.size > 0 && active) {
            const patchedToPersist: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                const patch = recovered.get(p.id);
                if (!patch) return p;
                const dt = new Date(patch.ts);
                const updated: PhotoItem = {
                  ...p,
                  ...patch,
                  tags: Array.from(
                    new Set([
                      ...p.tags.filter((t) => !/^\d{4}$/.test(t) && !MONTHS.includes(t)),
                      MONTHS[dt.getMonth()],
                      String(dt.getFullYear()),
                    ])
                  ),
                };
                patchedToPersist.push(updated);
                return updated;
              })
            );
            if (patchedToPersist.length > 0) {
              void putPhotosToDb(patchedToPersist);
            }
          }
        }
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist photos with debounce
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      void savePhotosToDb(photos);
    }, 300);
    return () => window.clearTimeout(t);
  }, [photos, hydrated]);

  // Persist profiles
  useEffect(() => {
    if (!hydrated) return;
    void saveProfilesToDb(profiles);
  }, [profiles, hydrated]);

  // Persist settings
  useEffect(() => {
    saveSettings({
      homeFolder,
      albums,
      shortcuts,
      customFolders,
      showLayoutBar,
      showTitleFilter,
      layoutMode,
      zoomMode,
      stackSimilar,
      sortMode,
      themeKey,
      diyTheme,
      gifOpt: gifOptions,
      activeProfileId,
      mainOpenerForProfiles,
    });
  }, [
    homeFolder,
    albums,
    shortcuts,
    customFolders,
    showLayoutBar,
    showTitleFilter,
    layoutMode,
    zoomMode,
    stackSimilar,
    sortMode,
    themeKey,
    diyTheme,
    gifOptions,
    activeProfileId,
    mainOpenerForProfiles,
  ]);

  // Backfill perceptual dHash for any photos missing it so similar-photo stacking works across all items
  useEffect(() => {
    if (!hydrated || !stackSimilar) return;
    const missing = photos.filter((p) => !p.del && !p.dHash);
    if (missing.length === 0) return;
    let cancelled = false;
    (async () => {
      const updates = new Map<number, string>();
      for (const p of missing.slice(0, 24)) {
        const h = await computeDHash(p.thumbSrc || p.src);
        if (cancelled) return;
        if (h) updates.set(p.id, h);
      }
      if (updates.size > 0 && !cancelled) {
        setPhotos((prev) =>
          prev.map((item) => (updates.has(item.id) ? { ...item, dHash: updates.get(item.id) } : item))
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, stackSimilar, photos]);

  // Automatic Background Worker:
  // Triggers on app open (post-hydration) and on newly imported photos:
  // 1) Runs local browser-based object detection inside a dedicated Web Worker to attach preTags
  // 2) Runs full Gemini vision analysis using those preTags before saving final tags & captions
  useEffect(() => {
    if (!hydrated || bgWorkerRunningRef.current) return;

    const pending = photos
      .filter((p) => {
        if (p.del) return false;
        const needsWorker = !p.preTagged && !bgWorkerDoneIdsRef.current.has(p.id);
        const needsGemini = aiAvailable && !p.ai && !bgGeminiDoneIdsRef.current.has(p.id);
        return needsWorker || needsGemini;
      })
      .sort((a, b) => {
        const aUpload = a.dsrc === 'upload' ? 1 : 0;
        const bUpload = b.dsrc === 'upload' ? 1 : 0;
        if (aUpload !== bUpload) return bUpload - aUpload;
        return (b.ts || 0) - (a.ts || 0);
      });

    if (pending.length === 0) return;

    bgWorkerRunningRef.current = true;

    (async () => {
      try {
        for (const target of pending) {
          if (unmountedRef.current) break;

          // Stage 1: Off-thread browser object detection pre-tags
          let detectedPreTags = target.preTags || [];
          if (!target.preTagged && !bgWorkerDoneIdsRef.current.has(target.id)) {
            bgWorkerDoneIdsRef.current.add(target.id);
            detectedPreTags = await runLocalPreTaggingInWorker(target);
            if (unmountedRef.current) break;
            setPhotos((prev) =>
              prev.map((item) =>
                item.id === target.id
                  ? {
                      ...item,
                      preTags: detectedPreTags,
                      preTagged: true,
                      tags: Array.from(new Set([...item.tags, ...detectedPreTags])),
                    }
                  : item
              )
            );
          }

          // Stage 2: Full Gemini analysis informed by local pre-tags
          if (aiAvailable && !target.ai && !bgGeminiDoneIdsRef.current.has(target.id)) {
            bgGeminiDoneIdsRef.current.add(target.id);
            try {
              const cTags = await computeColorTags(
                target.thumbSrc || target.src,
                target.a
              );
              const analysisBlob = isVideoMedia(target)
                ? target.thumbBlob || target.blob
                : target.blob;
              const imageDataUrl = await blobToDataUrl(analysisBlob, 768);
              if (unmountedRef.current) break;
              const resp = await fetch('/api/ai/analyze-photo', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  imageDataUrl,
                  preTags: detectedPreTags,
                }),
              });
              if (resp.ok && !unmountedRef.current) {
                const data = (await resp.json()) as { tags?: string[]; caption?: string };
                const aiTags = data.tags || [];
                setPhotos((prev) =>
                  prev.map((item) =>
                    item.id === target.id
                      ? {
                          ...item,
                          tags: Array.from(
                            new Set([
                              ...item.tags,
                              ...detectedPreTags,
                              ...cTags,
                              ...aiTags,
                            ])
                          ),
                          desc: item.desc || data.caption || item.desc,
                          ai: true,
                        }
                      : item
                  )
                );
              }
            } catch {
              // Keep pre-tags if network/AI request fails
            }
          }

          await new Promise((r) => window.setTimeout(r, 120));
        }
      } finally {
        bgWorkerRunningRef.current = false;
        if (!unmountedRef.current) {
          setBgWorkerTick((t) => t + 1);
        }
      }
    })();
  }, [aiAvailable, bgWorkerTick, hydrated, photos]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || profiles[0],
    [profiles, activeProfileId]
  );

  const newestSort = useCallback(
    (a: PhotoItem, b: PhotoItem) =>
      resolvePhotoTimestamp(b) - resolvePhotoTimestamp(a) ||
      b.date.localeCompare(a.date) ||
      b.id - a.id,
    []
  );

  const uploadedNewestSort = useCallback(
    (a: PhotoItem, b: PhotoItem) =>
      resolveUploadedTimestamp(b) - resolveUploadedTimestamp(a) ||
      resolvePhotoTimestamp(b) - resolvePhotoTimestamp(a) ||
      b.id - a.id,
    []
  );

  const livePhotos = useMemo(
    () => photos.filter((p) => !p.del).sort(newestSort),
    [photos, newestSort]
  );

  const folderSummaries = useMemo(() => {
    const map: Record<string, { name: string; items: PhotoItem[]; size: number }> = {};
    for (const folderName of customFolders) {
      if (folderName && !map[folderName]) {
        map[folderName] = { name: folderName, items: [], size: 0 };
      }
    }
    for (const p of livePhotos) {
      if (!map[p.folder]) map[p.folder] = { name: p.folder, items: [], size: 0 };
      map[p.folder].items.push(p);
      map[p.folder].size += p.originalSize || 0;
    }
    const list = Object.values(map);
    list.forEach((f) => f.items.sort(newestSort));
    const latestTs = (f: { name: string; items: PhotoItem[] }) =>
      f.items[0] ? resolvePhotoTimestamp(f.items[0]) : 0;
    const latestUploadTs = (f: { name: string; items: PhotoItem[] }) =>
      f.items.length ? Math.max(...f.items.map(resolveUploadedTimestamp)) : 0;
    const sorted = (() => {
      switch (sortMode) {
        case 'oldest':
          return list.sort((a, b) => latestTs(a) - latestTs(b) || a.name.localeCompare(b.name));
        case 'uploaded_newest':
          return list.sort((a, b) => latestUploadTs(b) - latestUploadTs(a) || a.name.localeCompare(b.name));
        case 'uploaded_oldest':
          return list.sort((a, b) => latestUploadTs(a) - latestUploadTs(b) || a.name.localeCompare(b.name));
        case 'largest':
          return list.sort((a, b) => b.size - a.size);
        case 'smallest':
          return list.sort((a, b) => a.size - b.size);
        case 'name_asc':
          return list.sort((a, b) => a.name.localeCompare(b.name));
        case 'name_desc':
          return list.sort((a, b) => b.name.localeCompare(a.name));
        case 'newest':
        default:
          return list.sort((a, b) => latestTs(b) - latestTs(a) || a.name.localeCompare(b.name));
      }
    })();

    const pinSet = new Set(pinnedFolders);
    const orderIdx = new Map(folderOrder.map((name, i) => [name, i]));
    return sorted.sort((a, b) => {
      const aPin = pinSet.has(a.name) ? 0 : 1;
      const bPin = pinSet.has(b.name) ? 0 : 1;
      if (aPin !== bPin) return aPin - bPin;
      const aOrd = orderIdx.has(a.name) ? orderIdx.get(a.name)! : Number.MAX_SAFE_INTEGER;
      const bOrd = orderIdx.has(b.name) ? orderIdx.get(b.name)! : Number.MAX_SAFE_INTEGER;
      if (aOrd !== bOrd) return aOrd - bOrd;
      return 0;
    });
  }, [customFolders, folderOrder, livePhotos, newestSort, pinnedFolders, sortMode]);

  const folderNames = useMemo(
    () =>
      Array.from(
        new Set([
          'Camera',
          'Screenshots',
          'Downloads',
          'Pins',
          ...customFolders,
          ...folderSummaries.map((f) => f.name),
        ])
      ),
    [customFolders, folderSummaries]
  );

  // Smart tag chips
  const smartTags = useMemo(() => {
    const counts: Record<string, number> = {};
    const skip = new Set(['upload', 'landscape', 'portrait', 'square', ...MONTHS]);
    for (const p of livePhotos) {
      for (const t of p.tags) {
        if (!skip.has(t) && !/^\d{4}$/.test(t) && t !== p.folder.toLowerCase()) {
          counts[t] = (counts[t] || 0) + 1;
        }
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }, [livePhotos]);

  // High-speed Photo/Video Ingestion Helper (reuses colorTags/dHash from thumbnail canvas — zero extra decode!)
  const processSingleMediaFile = useCallback(
    async (
      file: File,
      cfg: {
        folderOverride?: string;
        folderMap?: Record<string, string>;
        dateTakenMap?: Record<string, number>;
        profileId: string;
        preset: CompressionPreset;
        fastSkipDisplay: boolean;
        knownWidth?: number;
        knownHeight?: number;
        maxDecodeDim?: number;
      }
    ): Promise<PhotoItem> => {
      const isVid = isVideoFile(file);
      const itemKey = `${file.name.toLowerCase()}|${file.size}`;
      const nativeTakenMs = cfg.dateTakenMap?.[itemKey];
      const hasValidNativeTaken =
        typeof nativeTakenMs === 'number' &&
        Number.isFinite(nativeTakenMs) &&
        nativeTakenMs > 631152000000 &&
        nativeTakenMs <= Date.now() + 2 * 86_400_000;

      const [{ date: parsedDate, source: parsedSource, exif }, comp] = await Promise.all([
        extractExifAndDate(file),
        isVid
          ? processVideoFile(file)
          : compressImagePipeline(file, cfg.preset, file.name, {
              fastSkipDisplay: cfg.fastSkipDisplay,
              knownWidth: cfg.knownWidth,
              knownHeight: cfg.knownHeight,
              maxDecodeDim: cfg.maxDecodeDim,
            }),
      ]);

      // When Android MediaStore or Windows filesystem reports an exact date and file lacked EXIF, prefer it
      const useNativeDate =
        hasValidNativeTaken &&
        (!exif.hasEmbeddedMetadata || parsedSource === 'file lastModified' || parsedSource === 'file name');
      const date = useNativeDate ? new Date(nativeTakenMs!) : parsedDate;
      const source = useNativeDate ? 'MediaStore DATE_TAKEN' : parsedSource;

      const id = nextIdRef.current++;
      const folder = cfg.folderMap?.[itemKey] || cfg.folderOverride || folderFromFile(file);
      const origSrc = URL.createObjectURL(comp.origBlob);
      const src =
        comp.displayBlob === comp.origBlob ? origSrc : URL.createObjectURL(comp.displayBlob);
      const thumbSrc = URL.createObjectURL(comp.thumbBlob);

      let colorTags = comp.colorTags;
      let dHash = comp.dHash;
      if (!colorTags || colorTags.length === 0) {
        [colorTags, dHash] = await Promise.all([
          computeColorTags(thumbSrc, comp.aspectRatio),
          computeDHash(thumbSrc),
        ]);
      }

      const creationTs = date.getTime();
      const uploadedAt = Date.now();
      return {
        id,
        profileId: cfg.profileId,
        name: file.name,
        folder,
        date: formatIsoDate(date),
        time: date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        ts: creationTs,
        uploadedAt,
        lastModified: file.lastModified || creationTs,
        dsrc: source,
        place: '',
        fav: false,
        del: false,
        backedUp: false,
        a: Math.max(0.5, Math.min(2.2, comp.aspectRatio)),
        width: comp.width,
        height: comp.height,
        originalSize: comp.originalSize,
        compressedSize: comp.compressedSize,
        compressionRatio: comp.compressionRatio,
        compressionMs: comp.compressionMs,
        compressionPreset: cfg.preset,
        format: comp.format,
        compressedFormat: comp.compressedFormat,
        duration: comp.duration,
        src,
        thumbSrc,
        origSrc,
        ob: comp.origBlob,
        blob: comp.displayBlob,
        thumbBlob: comp.thumbBlob,
        tags: Array.from(
          new Set([
            'upload',
            ...(isVid ? ['video'] : []),
            folder.toLowerCase(),
            MONTHS[date.getMonth()],
            String(date.getFullYear()),
            ...colorTags,
          ])
        ),
        dHash: dHash || undefined,
        exif: {
          ...exif,
          hasEmbeddedMetadata: exif.hasEmbeddedMetadata || useNativeDate,
          dateParserVersion: DATE_PARSER_VERSION,
          originalLastModified: file.lastModified || creationTs,
        },
      };
    },
    []
  );

  // High-Resolution Parallel Upload + Batched Storage Pipeline
  const handleImportFiles = useCallback(
    async (
      files: File[],
      options?: {
        folderOverride?: string;
        folderMap?: Record<string, string>;
        dateTakenMap?: Record<string, number>;
        profileId?: string;
        target?: 'gallery' | 'avatar' | 'cover';
        preset?: CompressionPreset;
        openImmediately?: boolean;
        silent?: boolean;
        fastMode?: boolean;
      }
    ) => {
      const targetProfileId = options?.profileId || activeProfileId;
      const preset =
        options?.preset ||
        profiles.find((p) => p.id === targetProfileId)?.compressionPreset ||
        'balanced';
      const targetRole = options?.target || 'gallery';

      const validFiles = files.filter((f) => isSupportedMediaFile(f));
      if (!validFiles.length) return { added: 0, skipped: 0 };

      // Skip exact files that are already uploaded & saved in the library
      const existingKeys = new Set(
        photosRef.current
          .filter((p) => !p.del)
          .map((p) => {
            const lm = p.exif?.originalLastModified || p.lastModified || 0;
            return `${p.name.toLowerCase()}|${p.originalSize || 0}|${lm}`;
          })
      );
      const existingNameSize = new Set(
        photosRef.current
          .filter((p) => !p.del && (p.originalSize || 0) > 0)
          .map((p) => `${p.name.toLowerCase()}|${p.originalSize}`)
      );

      const newFiles: File[] = [];
      let skippedCount = 0;
      for (const f of validFiles) {
        const exactKey = `${f.name.toLowerCase()}|${f.size}|${f.lastModified || 0}`;
        const nameSizeKey = `${f.name.toLowerCase()}|${f.size}`;
        if (existingKeys.has(exactKey) || (f.size > 0 && existingNameSize.has(nameSizeKey))) {
          skippedCount++;
          continue;
        }
        existingKeys.add(exactKey);
        if (f.size > 0) existingNameSize.add(nameSizeKey);
        newFiles.push(f);
      }

      if (newFiles.length === 0) {
        if (!options?.silent) {
          setUploadStatus(
            skippedCount === 1
              ? 'Already in your library — no need to re-upload.'
              : `All ${skippedCount} items are already in your library.`
          );
          window.setTimeout(() => setUploadStatus(null), 3200);
        }
        return { added: 0, skipped: skippedCount };
      }

      if (!options?.silent) {
        setUploadStatus(
          `Importing ${newFiles.length} ${newFiles.length === 1 ? 'item' : 'items'}...`
        );
      }

      const fastSkipDisplay =
        Boolean(options?.fastMode) || (newFiles.length >= 10 && targetRole === 'gallery');
      const isMobileUa =
        getThanePlatformMode() === 'android-native' ||
        /android|iphone|ipad|ipod/i.test(navigator.userAgent || '');
      const isHugeImport = newFiles.length >= 400;
      const concurrency = Math.min(
        newFiles.length,
        isMobileUa ? 1 : Math.max(2, Math.min(6, navigator.hardwareConcurrency || 4))
      );
      const flushEveryCount = isMobileUa ? (isHugeImport ? 50 : 24) : isHugeImport ? 40 : 16;
      const flushEveryMs = isMobileUa ? 1400 : 450;

      let totalOrig = 0;
      let totalComp = 0;
      const createdItems: PhotoItem[] = [];
      const pendingFlush: PhotoItem[] = [];
      let lastFlushAt = performance.now();
      let cursor = 0;
      let flushPromise = Promise.resolve();

      const flushBatch = (force = false) => {
        if (pendingFlush.length === 0) return;
        if (!force && pendingFlush.length < flushEveryCount && performance.now() - lastFlushAt < flushEveryMs) {
          return;
        }
        const batch = pendingFlush.splice(0, pendingFlush.length);
        lastFlushAt = performance.now();
        flushPromise = flushPromise.then(async () => {
          await putPhotosToDb(batch);
          setPhotos((prev) => [...batch, ...prev].sort(newestSort));
          if (!options?.silent && newFiles.length > 4) {
            setUploadStatus(`Importing ${createdItems.length}/${newFiles.length}…`);
          }
        });
      };

      const runWorker = async () => {
        let processedSinceYield = 0;
        while (true) {
          const idx = cursor++;
          if (idx >= newFiles.length) return;
          const file = newFiles[idx];
          if (!file) continue;
          try {
            const newPhoto = await processSingleMediaFile(file, {
              folderOverride: options?.folderOverride,
              folderMap: options?.folderMap,
              dateTakenMap: options?.dateTakenMap,
              profileId: targetProfileId,
              preset,
              fastSkipDisplay,
            });
            totalOrig += newPhoto.originalSize;
            totalComp += newPhoto.compressedSize;
            createdItems.push(newPhoto);
            pendingFlush.push(newPhoto);
            flushBatch(false);
          } catch {
            // skip unreadable item
          }
          newFiles[idx] = undefined as unknown as File;
          processedSinceYield++;
          if ((isMobileUa && processedSinceYield >= 4) || (isHugeImport && processedSinceYield >= 12)) {
            processedSinceYield = 0;
            if (isMobileUa) await flushPromise;
            await new Promise<void>((r) => window.setTimeout(r, isMobileUa ? 16 : 0));
          }
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
      flushBatch(true);
      await flushPromise;

      if (createdItems.length > 0 && targetRole !== 'gallery') {
        const firstId = createdItems[0].id;
        setProfiles((prev) =>
          prev.map((prof) =>
            prof.id === targetProfileId
              ? {
                  ...prof,
                  ...(targetRole === 'avatar' ? { avatarPhotoId: firstId } : {}),
                  ...(targetRole === 'cover' ? { coverPhotoId: firstId } : {}),
                }
              : prof
          )
        );
      }

      if (options?.openImmediately && createdItems.length > 0) {
        const orderedCreated = [...createdItems].sort(newestSort);
        setSlideshowActive(false);
        setOpenerState({
          listIds: orderedCreated.map((c) => c.id),
          index: 0,
        });
      }

      const pct = totalOrig > 0 ? Math.round((1 - totalComp / totalOrig) * 100) : 0;
      const skipNote = skippedCount > 0 ? ` · skipped ${skippedCount} already saved` : '';
      if (!options?.silent) {
        setUploadStatus(
          `Saved ${createdItems.length} ${createdItems.length === 1 ? 'item' : 'items'} · ${formatBytes(totalOrig)} → ${formatBytes(totalComp)}${pct > 0 ? ` (${pct}% saved)` : ''}${skipNote}`
        );
        window.setTimeout(() => setUploadStatus(null), 4200);
      }
      return { added: createdItems.length, skipped: skippedCount };
    },
    [activeProfileId, newestSort, processSingleMediaFile, profiles]
  );

  // Ultra-fast Parallel Batch Sync for Upload All & THANE OF JUSTICE (Windows PC Electron, Android MediaStore, Web)
  const handleThaneSyncItems = useCallback(
    async (
      items: ThaneDiscoveredItem[],
      onProgress: (done: number, total: number, currentName: string) => void,
      shouldCancel?: () => boolean
    ): Promise<ThaneSyncSummary> => {
      // Build dedupe Set ONCE instead of rebuilding per file (eliminates O(N^2) overhead)
      const existingNameSize = new Set(
        photosRef.current
          .filter((p) => !p.del && (p.originalSize || 0) > 0)
          .map((p) => `${p.name.toLowerCase()}|${p.originalSize}`)
      );

      const albumSet = new Set<string>();
      const queue: ThaneDiscoveredItem[] = [];
      let skipped = 0;

      for (const entry of items) {
        albumSet.add(entry.folder);
        if (entry.size > 0 && existingNameSize.has(entry.key)) {
          skipped++;
          continue;
        }
        if (entry.size > 0) existingNameSize.add(entry.key);
        queue.push(entry);
      }

      const total = items.length;
      if (queue.length === 0) {
        onProgress(total, total, '');
        return { added: 0, skipped, failed: 0, albums: Array.from(albumSet).sort() };
      }

      let added = 0;
      let failed = 0;
      let done = skipped;
      let cursor = 0;
      let lastProgressAt = 0;
      let lastFlushAt = performance.now();
      const pendingFlush: PhotoItem[] = [];
      let flushPromise = Promise.resolve();
      const preset = activeProfile?.compressionPreset || 'balanced';

      const reportProgress = (name: string, force = false) => {
        const now = performance.now();
        if (!force && now - lastProgressAt < 180 && done < total) return;
        lastProgressAt = now;
        onProgress(done, total, name);
      };

      // Adaptive low-RAM mode: Android WebView stays crash-free on 4,000+ photos by
      // running sequentially, downsampling decode straight to thumb size, batching React flushes,
      // and releasing processed File/Blob references immediately after IndexedDB writes.
      const isAndroid = getThanePlatformMode() === 'android-native';
      const isHugeBatch = queue.length >= 400;
      const flushEveryCount = isAndroid ? (isHugeBatch ? 50 : 24) : isHugeBatch ? 40 : 16;
      const flushEveryMs = isAndroid ? 1400 : 450;

      const flushBatch = (force = false) => {
        if (pendingFlush.length === 0) return;
        if (!force && pendingFlush.length < flushEveryCount && performance.now() - lastFlushAt < flushEveryMs) {
          return;
        }
        const batch = pendingFlush.splice(0, pendingFlush.length);
        lastFlushAt = performance.now();
        flushPromise = flushPromise.then(async () => {
          await putPhotosToDb(batch);
          setPhotos((prev) => [...batch, ...prev].sort(newestSort));
        });
      };

      // Parallel worker pool on PC; sequential zero-spike stream on Android to prevent OOM crashes
      const concurrency = Math.min(
        queue.length,
        isAndroid ? 1 : Math.max(4, Math.min(6, navigator.hardwareConcurrency || 6))
      );

      reportProgress(queue[0].name, true);

      const runWorker = async () => {
        let processedSinceYield = 0;
        while (true) {
          if (shouldCancel?.()) return;
          const idx = cursor++;
          if (idx >= queue.length) return;
          const entry = queue[idx];
          if (!entry) continue;
          try {
            let file: File | null = entry.file || null;
            if (!file && entry.desktop) {
              file = await materializeThaneDesktopFile(entry.desktop);
            } else if (!file && entry.native) {
              file = await materializeThaneNativeFile(entry.native);
            }
            if (!file) {
              failed++;
            } else {
              const k = `${file.name.toLowerCase()}|${file.size}`;
              const photo = await processSingleMediaFile(file, {
                folderMap: { [k]: entry.folder },
                dateTakenMap: entry.dateTakenMs ? { [k]: entry.dateTakenMs } : undefined,
                profileId: activeProfileId,
                preset,
                fastSkipDisplay: true,
                knownWidth: entry.native?.width || undefined,
                knownHeight: entry.native?.height || undefined,
                maxDecodeDim: isAndroid || isHugeBatch ? 480 : undefined,
              });
              // Free File reference immediately after ingestion
              file = null;
              pendingFlush.push(photo);
              added++;
              flushBatch(false);
            }
          } catch {
            failed++;
          }
          // Release queue slot so GC can reclaim processed File/MediaStore entries on 4,000-photo runs
          queue[idx] = undefined as unknown as ThaneDiscoveredItem;
          done++;
          reportProgress(entry.name, false);

          // Wait for IndexedDB flush & yield briefly on Android/huge batches so memory never builds up
          processedSinceYield++;
          if ((isAndroid && processedSinceYield >= 4) || (isHugeBatch && processedSinceYield >= 12)) {
            processedSinceYield = 0;
            if (isAndroid) await flushPromise;
            await new Promise<void>((r) => window.setTimeout(r, isAndroid ? 16 : 0));
          }
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
      flushBatch(true);
      await flushPromise;
      reportProgress('', true);

      if (added > 0) {
        setUploadStatus(
          `Uploaded ${added} new ${added === 1 ? 'photo' : 'photos'}${skipped > 0 ? ` · ${skipped} already saved` : ''}`
        );
        window.setTimeout(() => setUploadStatus(null), 4200);
      }

      return {
        added,
        skipped,
        failed,
        albums: Array.from(albumSet).sort(),
      };
    },
    [activeProfile?.compressionPreset, activeProfileId, newestSort, processSingleMediaFile]
  );

  // One-click Upload All for Windows 11 PC App (zero prompts) & PC Browsers (remembers folder) — photos only, ignores videos
  const runUploadAllWithDiscovered = useCallback(
    async (items: ThaneDiscoveredItem[], albums: string[], rootLabel: string) => {
      const photoItems = items.filter((item) => !item.isVideo);
      if (!photoItems.length) {
        setUploadAllState({
          active: false,
          phase: '',
          done: 0,
          total: 0,
          currentName: '',
          summary: { added: 0, skipped: 0, failed: 0, albums },
          error: null,
        });
        return;
      }
      setUploadAllState({
        active: true,
        phase: `Uploading photos from ${rootLabel || 'gallery'}…`,
        done: 0,
        total: photoItems.length,
        currentName: '',
        summary: null,
        error: null,
      });
      const res = await handleThaneSyncItems(
        photoItems,
        (done, total, currentName) => {
          setUploadAllState((prev) => ({
            ...prev,
            phase: `Uploading ${done}/${total}`,
            done,
            total,
            currentName,
          }));
        },
        () => uploadAllCancelRef.current
      );
      markThaneSynced();
      setUploadAllState({
        active: false,
        phase: uploadAllCancelRef.current ? 'Upload stopped' : 'Complete',
        done: res.added + res.skipped + res.failed,
        total: photoItems.length,
        currentName: '',
        summary: {
          ...res,
          albums: res.albums.length ? res.albums : albums,
        },
        error: null,
      });
    },
    [handleThaneSyncItems]
  );

  const handleUploadAllGallery = useCallback(async () => {
    if (uploadAllState.active) return;
    uploadAllCancelRef.current = false;

    const mode = getThanePlatformMode();
    if (mode === 'fallback-picker') {
      uploadAllDirInputRef.current?.click();
      return;
    }

    setUploadAllState({
      active: true,
      phase:
        mode === 'electron-desktop'
          ? 'Scanning all PC gallery folders…'
          : 'Checking gallery access…',
      done: 0,
      total: 0,
      currentName: '',
      summary: null,
      error: null,
    });

    try {
      const access =
        mode === 'electron-desktop'
          ? { mode, state: 'granted' as const, rootLabel: 'PC Gallery', cancelled: false }
          : await requestThaneAccess(false);

      if (access.cancelled) {
        setUploadAllState({
          active: false,
          phase: '',
          done: 0,
          total: 0,
          currentName: '',
          summary: null,
          error: null,
        });
        return;
      }

      if (access.state !== 'granted' && access.state !== 'partial') {
        setUploadAllState({
          active: false,
          phase: '',
          done: 0,
          total: 0,
          currentName: '',
          summary: null,
          error: 'Folder access was denied. Allow read access so Upload All can import your gallery.',
        });
        return;
      }

      const discovered = await scanThaneStorage({
        includeVideos: false,
        onDiscovered: (count, folder) => {
          setUploadAllState((prev) => ({
            ...prev,
            phase: `Found ${count} photos in ${folder}…`,
          }));
        },
      });
      await runUploadAllWithDiscovered(
        discovered.items,
        discovered.albums,
        discovered.rootLabel || access.rootLabel || 'Gallery'
      );
    } catch (err) {
      setUploadAllState({
        active: false,
        phase: '',
        done: 0,
        total: 0,
        currentName: '',
        summary: null,
        error: err instanceof Error ? err.message : 'Unable to scan gallery.',
      });
    }
  }, [runUploadAllWithDiscovered, uploadAllState.active]);

  // Silent auto-sync on launch when THANE OF JUSTICE auto-sync is enabled and permission is already granted
  const thaneAutoRanRef = useRef(false);
  useEffect(() => {
    if (!hydrated || thaneAutoRanRef.current || !getThaneAutoSync()) return;
    thaneAutoRanRef.current = true;
    (async () => {
      try {
        const perm = await checkThanePermission();
        if (perm.state !== 'granted' && perm.state !== 'partial') return;
        const discovered = await scanThaneStorage({
          includeVideos: getThaneIncludeVideos(),
        });
        if (discovered.items.length > 0) {
          await handleThaneSyncItems(discovered.items, () => {});
          markThaneSynced();
        }
      } catch {
        // stay silent on startup auto-sync failure
      }
    })();
  }, [hydrated, handleThaneSyncItems]);

  // Persist album preferences (pins, custom order, custom cover IDs)
  const updateAlbumPrefs = useCallback(
    (
      nextPinned: string[],
      nextOrder: string[],
      nextCovers: Record<string, number>
    ) => {
      setPinnedFolders(nextPinned);
      setFolderOrder(nextOrder);
      setFolderCovers(nextCovers);
      void kvSet('bw-album-prefs', {
        pinnedFolders: nextPinned,
        folderOrder: nextOrder,
        folderCovers: nextCovers,
      });
    },
    []
  );

  // PC Desktop Auto-Watch Folders (Live Sync, photos only) & Wi-Fi Sync receiver
  useEffect(() => {
    try {
      localStorage.setItem('bw-pc-autowatch', autoWatchEnabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    const bridge = getDesktopBridge();
    if (!hydrated || !bridge?.setAutoWatch) return;
    void bridge.setAutoWatch(autoWatchEnabled).catch(() => {});
  }, [autoWatchEnabled, hydrated]);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!hydrated || !bridge) return;
    const unsubWatch = bridge.onNewPhotosDetected?.((rawItems) => {
      const photosOnly = desktopItemsToDiscovered(rawItems).filter((x) => !x.isVideo);
      if (!photosOnly.length) return;
      void handleThaneSyncItems(photosOnly, () => {}).then((res) => {
        if (res.added > 0) {
          setUploadStatus(
            `Auto-imported ${res.added} new photo${res.added === 1 ? '' : 's'}`
          );
          window.setTimeout(() => setUploadStatus(null), 2600);
        }
      });
    });
    const unsubWifi = bridge.onWifiPhotoReceived?.((rawItem) => {
      const discovered = desktopItemsToDiscovered([rawItem]).filter((x) => !x.isVideo);
      if (!discovered.length) return;
      void handleThaneSyncItems(discovered, () => {}).then((res) => {
        if (res.added > 0) {
          setUploadStatus(`Received ${rawItem.name} over Wi-Fi`);
          window.setTimeout(() => setUploadStatus(null), 2600);
        }
      });
    });
    const unsubBg = bridge.onBackgroundSettingChanged?.((patch) => {
      if (typeof patch.keepInBackground === 'boolean') {
        setBackgroundModeEnabled(patch.keepInBackground);
      }
      if (typeof patch.autoWatchEnabled === 'boolean') {
        setAutoWatchEnabled(patch.autoWatchEnabled);
      }
    });
    return () => {
      unsubWatch?.();
      unsubWifi?.();
      unsubBg?.();
    };
  }, [handleThaneSyncItems, hydrated]);

  // Background Upload Mode: Electron tray/close-to-tray + start-on-login sync
  useEffect(() => {
    try {
      localStorage.setItem('bw-bg-mode', backgroundModeEnabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    const bridge = getDesktopBridge();
    if (!hydrated || !bridge?.setBackgroundMode) return;
    void bridge
      .setBackgroundMode(backgroundModeEnabled)
      .then((res) => {
        if (typeof res?.startOnLogin === 'boolean') setStartOnLoginEnabled(res.startOnLogin);
      })
      .catch(() => {});
  }, [backgroundModeEnabled, hydrated]);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!hydrated || !bridge?.getBackgroundMode) return;
    void bridge
      .getBackgroundMode()
      .then((res) => {
        if (typeof res?.startOnLogin === 'boolean') setStartOnLoginEnabled(res.startOnLogin);
      })
      .catch(() => {});
  }, [hydrated]);

  // Keep PC awake & show live tray progress while Upload All is active
  useEffect(() => {
    const bridge = getDesktopBridge();
    if (bridge?.setUploadActive) {
      void bridge
        .setUploadActive({
          active: uploadAllState.active,
          done: uploadAllState.done,
          total: uploadAllState.total,
        })
        .catch(() => {});
    }
  }, [uploadAllState.active, uploadAllState.done, uploadAllState.total]);

  // Screen Wake Lock & leave-tab warning on Web/Android while uploading
  useEffect(() => {
    if (!backgroundModeEnabled || !uploadAllState.active) return;

    let released = false;
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };

    const requestLock = async () => {
      if (released || document.visibilityState !== 'visible' || !nav.wakeLock) return;
      try {
        sentinel = await nav.wakeLock.request('screen');
      } catch {
        // Wake Lock unsupported or denied
      }
    };

    void requestLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void requestLock();
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDesktopPcApp()) return;
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      released = true;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onBeforeUnload);
      if (sentinel) void sentinel.release().catch(() => {});
    };
  }, [backgroundModeEnabled, uploadAllState.active]);

  // Windows 11 PWA File Handler launchQueue consumer
  useWindowsFileOpener(
    useCallback(
      (files: File[]) => {
        void handleImportFiles(files, { openImmediately: true });
      },
      [handleImportFiles]
    )
  );

  // Global drag-and-drop & paste support
  useEffect(() => {
    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      const files = Array.from(e.dataTransfer?.files || []).filter((f) => isSupportedMediaFile(f));
      if (files.length) void handleImportFiles(files);
    };
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || []).filter((f) => isSupportedMediaFile(f));
      if (files.length) void handleImportFiles(files);
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('paste', onPaste);
    };
  }, [handleImportFiles]);

  // Local + Gemini AI search
  const localSearch = useCallback(
    (q: string) => {
      const words = (q.toLowerCase().match(/[a-z0-9]+/g) || [])
        .filter((x) => !STOP_WORDS.has(x))
        .map((x) => SYNONYMS[x] || x);
      if (!words.length) return livePhotos;
      return livePhotos.filter((p) =>
        words.every((w) =>
          w === 'fav'
            ? p.fav
            : p.tags.some((t) => t === w || (w.length > 3 && t.startsWith(w))) ||
              (p.place || '').toLowerCase().includes(w) ||
              p.folder.toLowerCase().includes(w) ||
              p.name.toLowerCase().includes(w)
        )
      );
    },
    [livePhotos]
  );

  const runSearch = useCallback(
    async (rawQuery: string) => {
      const q = rawQuery.trim();
      setView('photos');
      if (!q) {
        setSearchResult(null);
        return;
      }

      setAiStatusMsg('Thinking...');
      if (aiAvailable && livePhotos.length > 0) {
        try {
          const availableTags = Array.from(new Set(livePhotos.flatMap((p) => p.tags)));
          const catalog = livePhotos.map((p) => ({
            id: p.id,
            date: p.date,
            folder: p.folder,
            place: p.place,
            fav: p.fav,
            tags: p.tags,
          }));
          const resp = await fetch('/api/ai/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: q, catalog, availableTags }),
          });
          if (resp.ok) {
            const data = (await resp.json()) as {
              matchedIds?: number[];
              tags?: string[];
              place?: string;
              from?: string;
              to?: string;
              favorites?: boolean;
              answer?: string;
            };
            const matchedSet = new Set(data.matchedIds || []);
            if (matchedSet.size > 0 || data.answer) {
              const label =
                [
                  ...(data.tags || []),
                  data.place,
                  data.from || data.to ? `${data.from || '…'} → ${data.to || '…'}` : '',
                  data.favorites ? 'favourites' : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || q;

              setSearchResult({
                q,
                label,
                ids: matchedSet.size > 0 ? matchedSet : new Set(localSearch(q).map((p) => p.id)),
                ans: data.answer || '',
                ai: true,
              });
              setAiStatusMsg(null);
              return;
            }
          }
        } catch {
          // fallback to local search
        }
      }

      const localMatches = localSearch(q);
      setSearchResult({
        q,
        label: q,
        ids: new Set(localMatches.map((p) => p.id)),
        ans: '',
        ai: false,
      });
      setAiStatusMsg(null);
    },
    [aiAvailable, livePhotos, localSearch]
  );

  // Batch AI library analysis (local worker pre-tags + Gemini deep enrichment)
  const analyzeLibrary = async () => {
    const targets = livePhotos.filter((p) => !p.ai || !p.preTagged);
    if (!targets.length) {
      setAiStatusMsg('All photos are already analyzed.');
      window.setTimeout(() => setAiStatusMsg(null), 2500);
      return;
    }
    let count = 0;
    for (const p of targets) {
      setAiStatusMsg(`Analyzing ${++count}/${targets.length}...`);
      const workerTags = p.preTagged ? p.preTags || [] : await runLocalPreTaggingInWorker(p);
      const cTags = await computeColorTags(p.thumbSrc || p.src, p.a);
      let aiTags: string[] = [];
      let caption = p.desc;

      if (aiAvailable) {
        try {
          const analysisBlob = isVideoMedia(p) ? p.thumbBlob || p.blob : p.blob;
          const imageDataUrl = await blobToDataUrl(analysisBlob, 768);
          const resp = await fetch('/api/ai/analyze-photo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ imageDataUrl, preTags: workerTags }),
          });
          if (resp.ok) {
            const j = (await resp.json()) as { tags?: string[]; caption?: string };
            aiTags = j.tags || [];
            if (!caption && j.caption) caption = j.caption;
          }
        } catch {
          // keep local worker & color tags
        }
      }

      setPhotos((prev) =>
        prev.map((item) =>
          item.id === p.id
            ? {
                ...item,
                preTags: workerTags,
                preTagged: true,
                tags: Array.from(new Set([...item.tags, ...workerTags, ...cTags, ...aiTags])),
                desc: caption,
                ai: true,
              }
            : item
        )
      );
    }
    setAiStatusMsg(null);
  };

  // Duplicate photo scanner (dHash)
  const findDuplicates = async () => {
    setView('photos');
    setAiStatusMsg('Scanning for visual duplicates...');
    const hashes: string[] = [];
    for (const p of livePhotos) {
      hashes.push(await computeDHash(p.thumbSrc || p.src));
    }
    const dupIds = new Set<number>();
    for (let i = 0; i < livePhotos.length; i++) {
      for (let j = i + 1; j < livePhotos.length; j++) {
        if (!hashes[i] || !hashes[j]) continue;
        let diff = 0;
        for (let k = 0; k < 64; k++) {
          if (hashes[i][k] !== hashes[j][k]) diff++;
        }
        if (diff <= 4) {
          dupIds.add(livePhotos[i].id);
          dupIds.add(livePhotos[j].id);
        }
      }
    }
    setAiStatusMsg(null);
    setSearchResult({
      q: '',
      label: 'Possible duplicates',
      ids: dupIds,
      ans: dupIds.size
        ? `Found ${dupIds.size} photos that look visually similar. Open one and tap Trash to remove extras.`
        : 'No duplicates found — your library is clean.',
      ai: false,
    });
  };

  // Filtered photo list for active timeline view
  const displayedPhotos = useMemo(() => {
    let base =
      view === 'trash'
        ? photos.filter((p) => p.del)
        : view === 'archive'
          ? livePhotos.filter((p) => p.archived && !p.locked)
          : view === 'locked'
            ? lockedUnlocked
              ? livePhotos.filter((p) => p.locked)
              : []
            : view === 'videos'
              ? livePhotos.filter(
                  (p) =>
                    !p.locked &&
                    (isVideoMedia(p) ||
                      /gif/i.test(p.format || '') ||
                      p.tags.includes('video'))
                )
              : view === 'recent'
                ? livePhotos.filter((p) => !p.locked && !p.archived)
                : view === 'favs'
                  ? livePhotos.filter((p) => p.fav && !p.locked)
                  : view === 'folder'
                    ? livePhotos.filter((p) => p.folder === currentFolder && !p.locked)
                    : livePhotos.filter((p) => !p.archived && !p.locked);

    if (profileFilterId && view === 'photos') {
      base = base.filter((p) => p.profileId === profileFilterId);
    }
    if (searchResult) {
      base = base.filter((p) => searchResult.ids.has(p.id));
    }

    const sorted = [...base];
    if (view === 'recent') {
      return sorted.sort(uploadedNewestSort);
    }
    switch (sortMode) {
      case 'oldest':
        return sorted.sort((a, b) => newestSort(b, a));
      case 'uploaded_newest':
        return sorted.sort(uploadedNewestSort);
      case 'uploaded_oldest':
        return sorted.sort((a, b) => uploadedNewestSort(b, a));
      case 'largest':
        return sorted.sort((a, b) => (b.originalSize || 0) - (a.originalSize || 0) || newestSort(a, b));
      case 'smallest':
        return sorted.sort((a, b) => (a.originalSize || 0) - (b.originalSize || 0) || newestSort(a, b));
      case 'name_asc':
        return sorted.sort((a, b) => (a.name || '').localeCompare(b.name || '') || newestSort(a, b));
      case 'name_desc':
        return sorted.sort((a, b) => (b.name || '').localeCompare(a.name || '') || newestSort(a, b));
      case 'newest':
      default:
        return sorted.sort(newestSort);
    }
  }, [currentFolder, livePhotos, lockedUnlocked, newestSort, photos, profileFilterId, searchResult, sortMode, uploadedNewestSort, view]);

  // Group displayed photos by day/month when date-sorted (creation date or upload date), keeping youngest above and oldest below by default
  const groupedTimeline = useMemo(() => {
    const isCreatedSort = sortMode === 'newest' || sortMode === 'oldest';
    const isUploadedSort = sortMode === 'uploaded_newest' || sortMode === 'uploaded_oldest';
    if (!isCreatedSort && !isUploadedSort) {
      return displayedPhotos.length
        ? [[`__sorted__${sortMode}`, displayedPhotos] as [string, PhotoItem[]]]
        : [];
    }
    const useUploadDate = view === 'recent' || isUploadedSort;
    const isOldestFirst = sortMode === 'oldest' || sortMode === 'uploaded_oldest';
    const getTs = useUploadDate ? resolveUploadedTimestamp : resolvePhotoTimestamp;
    const getDateKey = (p: PhotoItem) => {
      const iso = useUploadDate ? formatIsoDate(new Date(resolveUploadedTimestamp(p))) : p.date;
      return zoomMode === 'month' ? iso.slice(0, 7) : iso;
    };

    const groups: Record<string, PhotoItem[]> = {};
    for (const p of displayedPhotos) {
      const key = getDateKey(p);
      if (!groups[key]) groups[key] = [];
      groups[key].push(p);
    }
    const cmp = (a: PhotoItem, b: PhotoItem) =>
      useUploadDate ? uploadedNewestSort(a, b) : newestSort(a, b);
    const entries = Object.entries(groups).map(([k, list]) => {
      const ordered = [...list].sort((a, b) => (isOldestFirst ? cmp(b, a) : cmp(a, b)));
      return [k, ordered] as [string, PhotoItem[]];
    });
    const groupTs = (list: PhotoItem[]) => {
      if (!list.length) return 0;
      const vals = list.map(getTs);
      return isOldestFirst ? Math.min(...vals) : Math.max(...vals);
    };
    return isOldestFirst
      ? entries.sort(
          (a, b) => groupTs(a[1]) - groupTs(b[1]) || a[0].localeCompare(b[0])
        )
      : entries.sort(
          (a, b) => groupTs(b[1]) - groupTs(a[1]) || b[0].localeCompare(a[0])
        );
  }, [displayedPhotos, newestSort, sortMode, uploadedNewestSort, view, zoomMode]);

  // Open photo in Main Photo Opener
  const openInMainOpener = useCallback((list: PhotoItem[], index: number) => {
    if (!list.length || index < 0 || index >= list.length) return;
    openerReturnScrollRef.current = window.scrollY;
    setOpenerState({
      listIds: list.map((p) => p.id),
      index,
    });
  }, []);

  const startSlideshow = useCallback(() => {
    const arr = displayedPhotos.length ? displayedPhotos : livePhotos;
    if (!arr.length) {
      setImportOpen(true);
      return;
    }
    setSlideshowActive(true);
    openInMainOpener(arr, 0);
  }, [displayedPhotos, livePhotos, openInMainOpener]);

  // Desktop keyboard triage: Ctrl/Cmd+A select all, Escape clear, F favourite, Delete trash, S slideshow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        openerState ||
        editingPhoto ||
        addFolderOpen ||
        windowsModalOpen ||
        importOpen ||
        settingsOpen ||
        exportOpen ||
        wifiSyncOpen ||
        fixDatesOpen ||
        importBackupOpen ||
        compareOpen ||
        batchOrganizeOpen ||
        cleanerOpen ||
        vaultOpen ||
        slideshowModalOpen ||
        optimizerOpen ||
        watermarkOpen ||
        privacyOpen ||
        colorExplorerOpen ||
        timeMachineOpen ||
        contactSheetOpen ||
        tagManagerOpen ||
        healthOpen ||
        ratingsOpen ||
        batchResizeOpen ||
        gifMakerOpen ||
        histogramOpen ||
        beforeAfterOpen ||
        locationTaggerOpen ||
        catalogExportOpen ||
        albumManagerOpen ||
        loupeOpen ||
        slicerOpen ||
        wallpaperOpen ||
        captionOpen ||
        libraryLogOpen ||
        collageOpen ||
        pdfBookOpen ||
        burstFinderOpen ||
        cameraInsightsOpen ||
        smartRulesOpen ||
        colorPopOpen ||
        albumOptionsName
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'a') {
        if (displayedPhotos.length > 0) {
          e.preventDefault();
          setSelectMode(true);
          setSelectedIds(new Set(displayedPhotos.map((p) => p.id)));
        }
        return;
      }

      if (key === 'escape' && selectMode) {
        e.preventDefault();
        setSelectMode(false);
        setSelectedIds(new Set());
        return;
      }

      if (selectMode && selectedIds.size > 0 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (key === 'f') {
          e.preventDefault();
          const chosen = photosRef.current.filter((p) => selectedIds.has(p.id));
          const allFav = chosen.length > 0 && chosen.every((p) => p.fav);
          const changed: PhotoItem[] = [];
          setPhotos((prev) =>
            prev.map((p) => {
              if (!selectedIds.has(p.id)) return p;
              const next = { ...p, fav: !allFav };
              changed.push(next);
              return next;
            })
          );
          if (changed.length) void putPhotosToDb(changed);
          setUploadStatus(allFav ? 'Removed from Favourites' : `Favourited ${changed.length} items`);
          window.setTimeout(() => setUploadStatus(null), 1800);
          return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          const restore = view === 'trash';
          const changed: PhotoItem[] = [];
          setPhotos((prev) =>
            prev.map((p) => {
              if (!selectedIds.has(p.id)) return p;
              const next = { ...p, del: !restore };
              changed.push(next);
              return next;
            })
          );
          if (changed.length) void putPhotosToDb(changed);
          setSelectedIds(new Set());
          setSelectMode(false);
          return;
        }
      }

      if (key === 's' && !e.ctrlKey && !e.metaKey && !e.altKey && !selectMode) {
        e.preventDefault();
        startSlideshow();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    addFolderOpen,
    albumOptionsName,
    batchOrganizeOpen,
    cleanerOpen,
    compareOpen,
    displayedPhotos,
    editingPhoto,
    exportOpen,
    fixDatesOpen,
    importBackupOpen,
    importOpen,
    openerState,
    optimizerOpen,
    selectMode,
    selectedIds,
    settingsOpen,
    slideshowModalOpen,
    startSlideshow,
    vaultOpen,
    watermarkOpen,
    privacyOpen,
    colorExplorerOpen,
    timeMachineOpen,
    contactSheetOpen,
    tagManagerOpen,
    healthOpen,
    ratingsOpen,
    batchResizeOpen,
    gifMakerOpen,
    histogramOpen,
    beforeAfterOpen,
    locationTaggerOpen,
    catalogExportOpen,
    albumManagerOpen,
    loupeOpen,
    slicerOpen,
    wallpaperOpen,
    captionOpen,
    libraryLogOpen,
    collageOpen,
    pdfBookOpen,
    burstFinderOpen,
    cameraInsightsOpen,
    smartRulesOpen,
    colorPopOpen,
    view,
    wifiSyncOpen,
    windowsModalOpen,
  ]);

  const openerPhotos = useMemo(() => {
    if (!openerState) return [];
    const byId = new Map(photos.map((p) => [p.id, p]));
    return openerState.listIds.map((id) => byId.get(id)).filter((p): p is PhotoItem => Boolean(p));
  }, [openerState, photos]);

  // Slideshow timer when active inside Photo Opener (videos advance via onVideoEnded so playback isn't cut short)
  useEffect(() => {
    if (!slideshowActive || !openerState || openerPhotos.length <= 1) return;
    const activeItem = openerPhotos[Math.min(openerState.index, openerPhotos.length - 1)];
    if (activeItem && isVideoMedia(activeItem)) return;
    const t = window.setInterval(() => {
      setOpenerState((prev) =>
        prev ? { ...prev, index: (prev.index + 1) % openerPhotos.length } : null
      );
    }, 3500);
    return () => window.clearInterval(t);
  }, [openerPhotos, openerState, slideshowActive]);

  // Two-finger gallery zoom (pinch inward = months, spread outward = days)
  const handleGridTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchRef.current.startDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      pinchRef.current.changed = false;
    }
  };

  const handleGridTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length !== 2 || !pinchRef.current.startDist || pinchRef.current.changed) return;
    const dist = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY
    );
    const delta = dist - pinchRef.current.startDist;
    if (Math.abs(delta) > 55) {
      const next: ZoomMode = delta > 0 ? 'day' : 'month';
      if (next !== zoomMode) {
        setZoomMode(next);
        pinchRef.current.changed = true;
      }
    }
  };

  const handleGridTouchEnd = (e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      pinchRef.current.startDist = 0;
      pinchRef.current.changed = false;
    }
  };

  // Photo mutations
  const toggleFav = (photoId: number) =>
    setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, fav: !p.fav } : p)));

  const toggleTrash = (photoId: number) => {
    setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, del: !p.del } : p)));
    if (openerState) {
      const remaining = openerState.listIds.filter((id) => id !== photoId);
      if (remaining.length === 0) {
        setOpenerState(null);
      } else {
        setOpenerState({
          listIds: remaining,
          index: Math.min(openerState.index, remaining.length - 1),
        });
      }
    }
  };

  const toggleBackup = (photoId: number) =>
    setPhotos((prev) =>
      prev.map((p) => (p.id === photoId ? { ...p, backedUp: !p.backedUp } : p))
    );

  const updatePhoto = (photoId: number, patch: Partial<PhotoItem>) =>
    setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, ...patch } : p)));

  const updatePhotoDateTime = (photoId: number, newDate?: string, newTime?: string) => {
    let updatedItem: PhotoItem | null = null;
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== photoId) return p;
        const d = new Date(p.ts || new Date(`${p.date}T12:00:00`).getTime());
        if (newDate) {
          const [y, m, day] = newDate.split('-').map(Number);
          d.setFullYear(y, m - 1, day);
        }
        if (newTime) {
          const [hh, mm] = newTime.split(':').map(Number);
          d.setHours(hh, mm, 0, 0);
        }
        const next: PhotoItem = {
          ...p,
          ts: d.getTime(),
          date: formatIsoDate(d),
          time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
          dsrc: 'your edit',
          tags: Array.from(
            new Set([
              ...p.tags.filter((t) => !/^\d{4}$/.test(t) && !MONTHS.includes(t)),
              MONTHS[d.getMonth()],
              String(d.getFullYear()),
            ])
          ),
        };
        updatedItem = next;
        return next;
      })
    );
    if (updatedItem) {
      void putPhotosToDb([updatedItem]);
    }
  };

  const handleRescanPhotoMetadata = async (
    photoId: number
  ): Promise<{ updated: boolean; source: string; dateStr: string }> => {
    const item = photosRef.current.find((p) => p.id === photoId);
    if (!item || !item.ob) {
      return { updated: false, source: item?.dsrc || 'unknown', dateStr: item?.date || '' };
    }
    const virtualFile = new File([item.ob], item.name, {
      type: item.exif?.originalMimeType || item.ob.type || undefined,
      lastModified: item.lastModified || item.exif?.originalLastModified || item.ts,
    });
    const res = await extractExifAndDate(virtualFile);
    const nextTs = res.date.getTime();
    const nextDate = formatIsoDate(res.date);
    const nextTime = res.date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const changed =
      Math.abs(nextTs - (item.ts || 0)) > 1000 ||
      res.source !== item.dsrc ||
      Boolean(res.exif.hasEmbeddedMetadata && !item.exif?.hasEmbeddedMetadata);

    if (changed) {
      const updated: PhotoItem = {
        ...item,
        ts: nextTs,
        date: nextDate,
        time: nextTime,
        dsrc: res.source,
        exif: {
          ...item.exif,
          ...res.exif,
          originalLastModified: item.lastModified || item.exif?.originalLastModified || nextTs,
        },
        tags: Array.from(
          new Set([
            ...item.tags.filter((t) => !/^\d{4}$/.test(t) && !MONTHS.includes(t)),
            MONTHS[res.date.getMonth()],
            String(res.date.getFullYear()),
          ])
        ),
      };
      setPhotos((prev) => prev.map((p) => (p.id === photoId ? updated : p)));
      await putPhotosToDb([updated]);
      return { updated: true, source: res.source, dateStr: `${nextDate} ${nextTime}` };
    }
    return { updated: false, source: item.dsrc, dateStr: `${item.date} ${item.time}` };
  };

  const handleAutoRescanFlagged = async (
    ids: number[]
  ): Promise<{ scanned: number; fixed: number }> => {
    const idSet = new Set(ids);
    const targets = photosRef.current.filter((p) => idSet.has(p.id) && p.ob);
    const updatedMap = new Map<number, PhotoItem>();
    for (const item of targets) {
      try {
        const blob = item.ob!;
        const virtualFile = new File([blob], item.name, {
          type: item.exif?.originalMimeType || blob.type || undefined,
          lastModified: item.lastModified || item.exif?.originalLastModified || item.ts,
        });
        const res = await extractExifAndDate(virtualFile);
        const nextTs = res.date.getTime();
        const nextDate = formatIsoDate(res.date);
        const nextTime = res.date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        const changed =
          Math.abs(nextTs - (item.ts || 0)) > 1000 ||
          res.source !== item.dsrc ||
          Boolean(res.exif.hasEmbeddedMetadata && !item.exif?.hasEmbeddedMetadata);
        if (changed) {
          updatedMap.set(item.id, {
            ...item,
            ts: nextTs,
            date: nextDate,
            time: nextTime,
            dsrc: res.source,
            exif: {
              ...item.exif,
              ...res.exif,
              originalLastModified: item.lastModified || item.exif?.originalLastModified || nextTs,
            },
            tags: Array.from(
              new Set([
                ...item.tags.filter((t) => !/^\d{4}$/.test(t) && !MONTHS.includes(t)),
                MONTHS[res.date.getMonth()],
                String(res.date.getFullYear()),
              ])
            ),
          });
        }
      } catch {
        // skip unreadable blob
      }
    }
    if (updatedMap.size > 0) {
      const changedList = Array.from(updatedMap.values());
      setPhotos((prev) => prev.map((p) => updatedMap.get(p.id) || p));
      await putPhotosToDb(changedList);
    }
    return { scanned: targets.length, fixed: updatedMap.size };
  };

  const handleBatchSetDate = async (
    ids: number[],
    baseDate: Date,
    stepMinutes: number
  ): Promise<void> => {
    const idSet = new Set(ids);
    const ordered = displayedPhotos.filter((p) => idSet.has(p.id));
    const extras = photosRef.current.filter(
      (p) => idSet.has(p.id) && !ordered.some((o) => o.id === p.id)
    );
    const sequence = [...ordered, ...extras];
    const updatedMap = new Map<number, PhotoItem>();
    sequence.forEach((item, idx) => {
      const d = new Date(baseDate.getTime() + idx * stepMinutes * 60_000);
      const nextTs = d.getTime();
      const nextDate = formatIsoDate(d);
      const nextTime = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      updatedMap.set(item.id, {
        ...item,
        ts: nextTs,
        date: nextDate,
        time: nextTime,
        dsrc: 'your edit',
        tags: Array.from(
          new Set([
            ...item.tags.filter((t) => !/^\d{4}$/.test(t) && !MONTHS.includes(t)),
            MONTHS[d.getMonth()],
            String(d.getFullYear()),
          ])
        ),
      });
    });
    if (updatedMap.size > 0) {
      const changedList = Array.from(updatedMap.values());
      setPhotos((prev) => prev.map((p) => updatedMap.get(p.id) || p));
      await putPhotosToDb(changedList);
    }
  };

  const handleDescribePhotoWithAi = async (photo: PhotoItem) => {
    let caption = `A ${photo.tags[1] || 'high-resolution'} ${isVideoMedia(photo) ? 'video' : 'photograph'} captured on ${longDate(photo.date)}.`;
    if (aiAvailable) {
      try {
        const analysisBlob = isVideoMedia(photo) ? photo.thumbBlob || photo.blob : photo.blob;
        const imageDataUrl = await blobToDataUrl(analysisBlob, 900);
        const resp = await fetch('/api/ai/describe-photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageDataUrl,
            date: longDate(photo.date),
            place: photo.place,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { description?: string };
          if (data.description) caption = data.description;
        }
      } catch {
        // fallback to default caption
      }
    }
    updatePhoto(photo.id, { desc: caption });
  };

  const handleRecompressPhoto = async (photoId: number, preset: CompressionPreset) => {
    const target = photos.find((p) => p.id === photoId);
    if (!target || isVideoMedia(target)) return;
    const comp = await compressImagePipeline(target.ob, preset, target.name);
    const newSrc = URL.createObjectURL(comp.displayBlob);
    const newThumb = URL.createObjectURL(comp.thumbBlob);
    updatePhoto(photoId, {
      src: newSrc,
      thumbSrc: newThumb,
      blob: comp.displayBlob,
      thumbBlob: comp.thumbBlob,
      compressedSize: comp.compressedSize,
      compressionRatio: comp.compressionRatio,
      compressionMs: comp.compressionMs,
      compressionPreset: preset,
      compressedFormat: comp.compressedFormat,
    });
  };

  const handleSaveEditedPhoto = async (
    photo: PhotoItem,
    editedBlob: Blob,
    editState: EditState,
    asCopy: boolean
  ) => {
    const comp = await compressImagePipeline(
      editedBlob,
      activeProfile?.compressionPreset || 'balanced',
      photo.name
    );
    const origSrc = URL.createObjectURL(comp.origBlob);
    const src = URL.createObjectURL(comp.displayBlob);
    const thumbSrc = URL.createObjectURL(comp.thumbBlob);

    if (asCopy) {
      const id = nextIdRef.current++;
      const copyItem: PhotoItem = {
        ...photo,
        id,
        fav: false,
        E: undefined,
        ob: comp.origBlob,
        blob: comp.displayBlob,
        thumbBlob: comp.thumbBlob,
        origSrc,
        src,
        thumbSrc,
        width: comp.width,
        height: comp.height,
        a: comp.aspectRatio,
        originalSize: comp.originalSize,
        compressedSize: comp.compressedSize,
        compressionRatio: comp.compressionRatio,
        compressionMs: comp.compressionMs,
        tags: [...photo.tags],
      };
      setPhotos((prev) => [copyItem, ...prev]);
      setEditingPhoto(null);
      setOpenerState((prev) =>
        prev ? { listIds: [id, ...prev.listIds], index: 0 } : { listIds: [id], index: 0 }
      );
    } else {
      updatePhoto(photo.id, {
        E: editState,
        blob: comp.displayBlob,
        thumbBlob: comp.thumbBlob,
        src,
        thumbSrc,
        width: comp.width,
        height: comp.height,
        a: comp.aspectRatio,
        compressedSize: comp.compressedSize,
        compressionRatio: comp.compressionRatio,
        compressionMs: comp.compressionMs,
      });
      setEditingPhoto(null);
    }
  };

  const handleRevertPhoto = async (photo: PhotoItem) => {
    const comp = await compressImagePipeline(
      photo.ob,
      photo.compressionPreset || 'balanced',
      photo.name
    );
    const src = URL.createObjectURL(comp.displayBlob);
    const thumbSrc = URL.createObjectURL(comp.thumbBlob);
    updatePhoto(photo.id, {
      E: undefined,
      blob: comp.displayBlob,
      thumbBlob: comp.thumbBlob,
      src,
      thumbSrc,
      width: comp.width,
      height: comp.height,
      a: comp.aspectRatio,
      compressedSize: comp.compressedSize,
      compressionRatio: comp.compressionRatio,
      compressionMs: comp.compressionMs,
    });
    setEditingPhoto(null);
  };

  const selectedPhotos = useMemo(
    () => photos.filter((p) => selectedIds.has(p.id)),
    [photos, selectedIds]
  );

  const handleDownloadSelected = () => {
    if (!selectedPhotos.length) return;
    selectedPhotos.forEach((p, idx) => {
      window.setTimeout(() => {
        const blob = p.ob || p.blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = p.name || `photo-${p.id}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      }, idx * 180);
    });
    setAiStatusMsg(`Downloading ${selectedPhotos.length} ${selectedPhotos.length === 1 ? 'photo' : 'photos'}...`);
    window.setTimeout(() => setAiStatusMsg(null), 2600);
  };

  const handleShareSelected = async () => {
    if (!selectedPhotos.length) return;
    const files = selectedPhotos.slice(0, 10).map((p) => {
      const b = p.ob || p.blob;
      return new File([b], p.name || `photo-${p.id}.jpg`, {
        type: b.type || (isVideoMedia(p) ? 'video/mp4' : 'image/jpeg'),
        lastModified: p.ts || p.lastModified || Date.now(),
      });
    });

    const navShare = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
      share?: (data: ShareData) => Promise<void>;
    };

    try {
      if (navShare.share && (!navShare.canShare || navShare.canShare({ files }))) {
        await navShare.share({
          files,
          title: `${files.length} ${files.length === 1 ? 'photo' : 'photos'} from Bill World`,
        });
        return;
      }
    } catch {
      // Fall back to clean local download / clipboard summary
    }

    try {
      await navigator.clipboard?.writeText(
        selectedPhotos.map((p) => `${p.name} (${p.date})`).join('\n')
      );
    } catch {
      // ignore clipboard errors
    }
    handleDownloadSelected();
    setAiStatusMsg(`Prepared ${selectedPhotos.length} ${selectedPhotos.length === 1 ? 'photo' : 'photos'} for sharing`);
    window.setTimeout(() => setAiStatusMsg(null), 2800);
  };

  const handleAddSelectedToAlbum = (folderName: string) => {
    const dest = folderName.trim() || 'Camera';
    setCustomFolders((prev) => (prev.includes(dest) ? prev : [...prev, dest]));
    setPhotos((prev) =>
      prev.map((p) => (selectedIds.has(p.id) ? { ...p, folder: dest } : p))
    );
    const count = selectedIds.size;
    setAddToAlbumOpen(false);
    setSelectedIds(new Set());
    setSelectMode(false);
    setAiStatusMsg(`Added ${count} ${count === 1 ? 'photo' : 'photos'} to ${dest}`);
    window.setTimeout(() => setAiStatusMsg(null), 2600);
  };

  const handleCreateCollageFromItems = async (items: PhotoItem[]) => {
    if (!items.length) return;
    setCreatingCollage(true);
    try {
      const collageBlob = await buildPhotoCollageBlob(items);
      const now = new Date();
      const targetFolder = view === 'folder' ? currentFolder : 'Camera';
      const fileName = `Collage_${formatIsoDate(now)}_${now.getTime().toString().slice(-4)}.jpg`;
      const comp = await compressImagePipeline(
        collageBlob,
        activeProfile?.compressionPreset || 'balanced',
        fileName
      );
      const id = nextIdRef.current++;
      const newItem: PhotoItem = {
        id,
        profileId: activeProfileId,
        name: fileName,
        folder: targetFolder,
        date: formatIsoDate(now),
        time: now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        ts: now.getTime(),
        uploadedAt: now.getTime(),
        lastModified: now.getTime(),
        dsrc: 'collage',
        place: '',
        desc: `Photo collage created from ${Math.min(items.length, 9)} selected photos`,
        fav: false,
        del: false,
        backedUp: true,
        a: comp.aspectRatio,
        width: comp.width,
        height: comp.height,
        originalSize: comp.originalSize,
        compressedSize: comp.compressedSize,
        compressionRatio: comp.compressionRatio,
        compressionMs: comp.compressionMs,
        compressionPreset: activeProfile?.compressionPreset || 'balanced',
        format: 'JPEG',
        compressedFormat: comp.compressedFormat,
        src: URL.createObjectURL(comp.displayBlob),
        thumbSrc: URL.createObjectURL(comp.thumbBlob),
        origSrc: URL.createObjectURL(comp.origBlob),
        ob: comp.origBlob,
        blob: comp.displayBlob,
        thumbBlob: comp.thumbBlob,
        tags: ['collage', 'highlights', targetFolder.toLowerCase()],
      };
      setPhotos((prev) => [newItem, ...prev]);
      setCreateModalOpen(false);
      setSelectMode(false);
      setSelectedIds(new Set());
      openInMainOpener([newItem, ...displayedPhotos], 0);
    } finally {
      setCreatingCollage(false);
    }
  };

  const handleCreateCollageFromSelected = async () => {
    await handleCreateCollageFromItems(selectedPhotos);
  };

  const handleBatchCompress = async (
    preset: CompressionPreset,
    onProgress: (done: number, total: number) => void
  ): Promise<{ savedBytes: number; count: number }> => {
    const targets = livePhotos.filter((p) => !isVideoMedia(p));
    let done = 0;
    let savedBytes = 0;
    const updates = new Map<number, Partial<PhotoItem>>();

    for (const p of targets) {
      const sourceBlob = p.ob || p.blob;
      if (sourceBlob) {
        try {
          const prevSize = p.compressedSize || p.originalSize || sourceBlob.size;
          const comp = await compressImagePipeline(sourceBlob, preset, p.name);
          if (comp.compressedSize < prevSize) {
            savedBytes += prevSize - comp.compressedSize;
          }
          updates.set(p.id, {
            blob: comp.displayBlob,
            thumbBlob: comp.thumbBlob,
            src: URL.createObjectURL(comp.displayBlob),
            thumbSrc: URL.createObjectURL(comp.thumbBlob),
            width: comp.width,
            height: comp.height,
            a: comp.aspectRatio,
            compressedSize: comp.compressedSize,
            compressionRatio: comp.compressionRatio,
            compressionMs: comp.compressionMs,
            compressionPreset: preset,
            compressedFormat: comp.compressedFormat,
          });
        } catch {
          // Keep existing photo if re-compression fails
        }
      }
      done++;
      onProgress(done, targets.length);
    }

    if (updates.size > 0) {
      setPhotos((prev) =>
        prev.map((item) => {
          const patch = updates.get(item.id);
          return patch ? { ...item, ...patch } : item;
        })
      );
    }
    setAiStatusMsg(
      savedBytes > 0
        ? `Compressed ${updates.size} photos — saved ${formatBytes(savedBytes)}`
        : `Optimized ${updates.size} photos`
    );
    window.setTimeout(() => setAiStatusMsg(null), 3200);
    return { savedBytes, count: updates.size };
  };

  const gridColumnsClass =
    zoomMode === 'month'
      ? layoutMode === 'compact'
        ? 'grid-cols-6 sm:grid-cols-7 md:grid-cols-8 lg:grid-cols-10 xl:grid-cols-12'
        : layoutMode === 'large'
          ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7'
          : 'grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 xl:grid-cols-10'
      : layoutMode === 'compact'
        ? 'grid-cols-5 sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-8 xl:grid-cols-10'
        : layoutMode === 'large'
          ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
          : 'grid-cols-4 sm:grid-cols-5 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8';

  const startVoiceSearch = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec() as {
      lang: string;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = navigator.language || 'en-US';
    rec.onresult = (e) => {
      const val = e.results[0][0].transcript;
      setSearchText(val);
      void runSearch(val);
    };
    rec.onend = () => setIsRecording(false);
    setIsRecording(true);
    try {
      rec.start();
    } catch {
      setIsRecording(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen text-[var(--tx)]">
      {/* Animated FX Canvas & Custom GIF/Video Wallpaper */}
      <ThemeFxCanvas
        fxKind={activeThemeConfig.fx}
        showGifBg={themeKey === 'gif'}
        gifBgBlob={gifBgBlob}
        gifOptions={gifOptions}
      />

      {/* Main Responsive Windows 11 PC Shell (Left Mica Rail on Desktop + Full Widescreen Canvas + Mobile Bottom Bar) */}
      <div className="relative z-10 flex min-h-screen w-full">
        {/* Windows 11 Fluent Left Navigation Sidebar (Desktop md+) */}
        <aside
          aria-label="Desktop Navigation"
          className="sticky top-0 hidden h-screen w-[228px] shrink-0 flex-col border-r border-white/[0.07] bg-[#0a0a0d]/95 px-2.5 py-4 backdrop-blur-2xl md:flex lg:w-[248px]"
        >
          <button
            onClick={() => {
              setView('photos');
              setProfileFilterId(null);
              setSearchResult(null);
            }}
            className="mb-4 flex w-fit items-center rounded-xl p-1.5 transition hover:bg-white/[0.06]"
            title="Home"
            aria-label="Home"
          >
            <img
              src="/pwa-192x192.png"
              alt="App Icon"
              className="h-9 w-9 shrink-0 rounded-lg bg-black object-cover shadow"
            />
          </button>

          <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
            {[
              {
                label: 'Photos',
                icon: ImageIcon,
                active: view === 'photos',
                count: livePhotos.filter((p) => !p.locked && !p.archived).length,
                onClick: () => {
                  setView('photos');
                  setSearchResult(null);
                },
              },
              {
                label: 'Albums',
                icon: Layers,
                active: view === 'folders' || view === 'folder',
                count: folderSummaries.length,
                onClick: () => {
                  setView('folders');
                  setSearchResult(null);
                },
              },
              {
                label: 'Tools',
                icon: LayoutGrid,
                active: view === 'tools',
                count: 0,
                onClick: () => {
                  setView('tools');
                  setSearchResult(null);
                },
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`relative flex h-10 items-center justify-between rounded-lg px-3 text-[13px] font-medium transition ${
                    item.active
                      ? 'bg-white/[0.08] text-[var(--tx)]'
                      : 'text-[var(--tx2)] hover:bg-white/[0.04] hover:text-[var(--tx)]'
                  }`}
                >
                  {item.active && (
                    <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-[#2d8cff]" />
                  )}
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-[18px] w-[18px] ${
                        item.active ? 'text-[#2d8cff]' : 'text-[var(--tx2)]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.count > 0 && (
                    <span className="font-mono-num text-[11px] text-[var(--tx2)]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="my-3 h-px bg-white/[0.06]" />
            <div className="mb-1 px-3 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              Library
            </div>

            {[
              {
                label: 'Favourites',
                icon: Star,
                active: view === 'favs',
                count: livePhotos.filter((p) => p.fav && !p.locked).length,
                onClick: () => setView('favs'),
              },
              {
                label: 'Videos',
                icon: PlayCircle,
                active: view === 'videos',
                count: livePhotos.filter((p) => !p.locked && isVideoMedia(p)).length,
                onClick: () => setView('videos'),
              },
              {
                label: 'Recently Added',
                icon: Clock,
                active: view === 'recent',
                count: 0,
                onClick: () => setView('recent'),
              },
              {
                label: 'Archive',
                icon: Archive,
                active: view === 'archive',
                count: livePhotos.filter((p) => p.archived && !p.locked).length,
                onClick: () => setView('archive'),
              },
              {
                label: 'Locked',
                icon: Lock,
                active: view === 'locked',
                count: livePhotos.filter((p) => p.locked).length,
                onClick: () => {
                  setLockedPinError(null);
                  setLockedPinInput('');
                  setView('locked');
                },
              },
              {
                label: 'Trash',
                icon: Trash2,
                active: view === 'trash',
                count: photos.filter((p) => p.del).length,
                onClick: () => setView('trash'),
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`relative flex h-9 items-center justify-between rounded-lg px-3 text-[13px] transition ${
                    item.active
                      ? 'bg-white/[0.08] font-medium text-[var(--tx)]'
                      : 'text-[var(--tx2)] hover:bg-white/[0.04] hover:text-[var(--tx)]'
                  }`}
                >
                  {item.active && (
                    <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-[#2d8cff]" />
                  )}
                  <span className="flex items-center gap-3">
                    <Icon className="h-[16px] w-[16px]" />
                    <span>{item.label}</span>
                  </span>
                  {item.count > 0 && (
                    <span className="font-mono-num text-[11px] opacity-70">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-white/[0.07] pt-3">
            <button
              onClick={() => setSettingsOpen(true)}
              className="flex h-10 w-full items-center justify-between rounded-lg px-3 text-[13px] font-medium text-[var(--tx2)] transition hover:bg-white/[0.06] hover:text-[var(--tx)]"
              title="Settings"
              aria-label="Open settings"
            >
              <span className="flex items-center gap-3">
                {uploadAllState.active ? (
                  <Loader2 className="h-[18px] w-[18px] animate-spin text-[#2d8cff]" />
                ) : (
                  <Settings className="h-[18px] w-[18px]" />
                )}
                <span>Settings</span>
              </span>
              {uploadAllState.active && uploadAllState.total > 0 && (
                <span className="font-mono-num text-[11px] text-[#7ab8ff]">
                  {uploadAllState.done}/{uploadAllState.total}
                </span>
              )}
            </button>
          </div>
        </aside>

        {/* Main Widescreen Content Column */}
        <div className="min-w-0 flex-1 px-4 pb-32 sm:px-6 md:px-7 md:pb-14 lg:px-8">
        {/* Sticky Top Header / Windows 11 Command Bar */}
        <header className="sticky top-[env(safe-area-inset-top)] z-20 -mx-4 flex h-[60px] items-center justify-between gap-2 bg-[color-mix(in_srgb,var(--bg)_92%,transparent)] px-3 backdrop-blur-xl sm:-mx-6 sm:h-[60px] sm:gap-3 sm:px-6 md:-mx-7 md:border-b md:border-white/[0.06] md:px-7 lg:-mx-8 lg:px-8">
          <div className="relative flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            <button
              onClick={() => {
                setPhotosViewOpen(false);
                setSearchOpen((v) => !v);
              }}
              className="flex h-10 w-10 items-center justify-center rounded-lg transition hover:bg-[var(--sf)] sm:h-10 sm:w-10"
              aria-label="Search library"
              title="Search & AI query"
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              onClick={() => setPhotosViewOpen(true)}
              className={`flex h-10 w-10 items-center justify-center rounded-2xl transition hover:bg-[var(--sf)] sm:h-11 sm:w-11 ${
                photosViewOpen ? 'bg-[var(--sf)] text-[var(--ac)]' : ''
              }`}
              aria-label="Photos view and layout options"
              title="Photos view & stacking"
            >
              {/* 3x2 Grid Layout Icon */}
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="14" rx="1.5" />
                <line x1="9" y1="5" x2="9" y2="19" />
                <line x1="15" y1="5" x2="15" y2="19" />
                <line x1="3" y1="12" x2="21" y2="12" />
              </svg>
            </button>
          </div>

          <button
            onClick={() => {
              setView('photos');
              setProfileFilterId(null);
              setSearchResult(null);
            }}
            className="flex items-center justify-center rounded-xl p-1 md:hidden"
            title="Home"
            aria-label="Home"
          >
            <img
              src="/pwa-192x192.png"
              alt="App Icon"
              className="h-8 w-8 shrink-0 rounded-lg bg-black object-cover shadow-md"
            />
          </button>

          <div className="relative flex shrink-0 items-center gap-1">
            <button
              onClick={() => setSettingsOpen(true)}
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-[var(--tx)] transition hover:bg-[var(--sf)]"
              aria-label="Settings"
              title="Settings"
            >
              {uploadAllState.active ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#2d8cff]" />
              ) : (
                <Settings className="h-5 w-5" />
              )}
            </button>

            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-[var(--sf)]"
              aria-label="More menu"
            >
              <MoreVertical className="h-5 w-5" />
            </button>

            {menuOpen && (
              <div
                className="absolute top-12 right-0 z-40 w-56 rounded-2xl border border-[var(--ln)]/30 bg-[var(--sf)] p-1.5 shadow-2xl backdrop-blur-xl"
                onMouseLeave={() => setMenuOpen(false)}
              >
                {[
                  {
                    label: 'Import high-res photos',
                    action: () => {
                      setImportPresetDefaults({
                        profileId: activeProfileId,
                        target: 'gallery',
                        preset: activeProfile?.compressionPreset || 'balanced',
                      });
                      setImportOpen(true);
                    },
                  },
                  {
                    label: 'Upload all photos from gallery',
                    action: () => void handleUploadAllGallery(),
                  },
                  { label: 'Add or open PC folder', action: () => setAddFolderOpen(true) },
                  { label: 'Windows 11 Main Opener', action: () => setWindowsModalOpen(true) },
                  { label: 'Photos view & stacking', action: () => setPhotosViewOpen(true) },
                  { label: 'User Profiles & Opener', action: () => setView('profiles') },
                  { label: 'Search with AI', action: () => setSearchOpen(true) },
                  {
                    label: 'Play highlights reel',
                    action: () =>
                      setReelState({
                        photos: displayedPhotos.length ? displayedPhotos : livePhotos,
                        title: 'Highlights',
                      }),
                  },
                  { label: 'Analyze library', action: () => void analyzeLibrary() },
                  { label: 'Find duplicates', action: () => void findDuplicates() },
                  { label: 'Theme', action: () => setThemeOpen(true) },
                  { label: 'Collections tools', action: () => setPanelTab('tools') },
                  { label: 'Stats & compression', action: () => setPanelTab('stats') },
                  { label: 'Places map', action: () => setPanelTab('map') },
                  {
                    label: 'Slideshow',
                    action: () => {
                      const arr = displayedPhotos.length ? displayedPhotos : livePhotos;
                      if (arr.length) {
                        setSlideshowActive(true);
                        openInMainOpener(arr, 0);
                      }
                    },
                  },
                  {
                    label: 'Empty trash',
                    action: () => setPhotos((prev) => prev.filter((p) => !p.del)),
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    onClick={() => {
                      setMenuOpen(false);
                      item.action();
                    }}
                    className="block w-full rounded-xl px-3.5 py-2.5 text-left text-sm transition hover:bg-[var(--acb)]"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        {/* Upload / Compression Status Notification */}
        {(uploadStatus || aiStatusMsg) && (
          <div className="mb-3 flex items-center gap-2 rounded-2xl border border-[var(--ac)]/35 bg-[var(--acb)]/65 px-4 py-2.5 text-xs font-medium text-[var(--tx)] backdrop-blur-md">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--ac)]" />
            <span>{uploadStatus || aiStatusMsg}</span>
          </div>
        )}

        {/* Search Input Bar */}
        {searchOpen && (
          <div className="mb-3 space-y-2.5">
            <div className="flex h-12 items-center gap-2 rounded-full border border-[var(--ln)]/35 bg-[var(--sf)] px-4">
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--ac)]" />
              <input
                type="text"
                autoFocus
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void runSearch(searchText)}
                placeholder="Search or ask — “sunset”, “lisbon”, “macro”"
                className="min-w-0 flex-1 bg-transparent text-sm text-[var(--tx)] outline-none placeholder:text-[var(--tx2)]"
              />
              <button
                onClick={startVoiceSearch}
                className={`flex h-9 w-9 items-center justify-center rounded-full ${
                  isRecording ? 'text-rose-400' : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                }`}
                aria-label="Voice search"
              >
                <Mic className="h-4 w-4" />
              </button>
              <button
                onClick={() => void runSearch(searchText)}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ac)]"
                aria-label="Run search"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>

            {!searchResult && (
              <div className="flex flex-wrap items-center gap-2">
                {['Sunset coastal photos', 'Macro hardware shots', 'Favourite photos'].map((h) => (
                  <button
                    key={h}
                    onClick={() => {
                      setSearchText(h);
                      void runSearch(h);
                    }}
                    className="rounded-full border border-[var(--ln)]/45 px-3 py-1 text-xs text-[var(--tx2)] transition hover:border-[var(--ac)] hover:text-[var(--tx)]"
                  >
                    {h}
                  </button>
                ))}
                <span className="text-xs text-[var(--tx2)]">
                  · {aiAvailable ? 'AI: Gemini' : 'On-device smart search'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Active Search Result Chip */}
        {searchResult && (
          <div className="mb-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[var(--acb)] px-3.5 py-1.5 text-xs font-medium text-[var(--tx)]">
                {searchResult.ai ? 'AI Understood' : 'Matched'}: {searchResult.label}
              </span>
              <button
                onClick={() => {
                  setSearchResult(null);
                  setSearchText('');
                }}
                className="rounded-full border border-[var(--ln)]/50 px-3 py-1 text-xs text-[var(--tx2)] hover:text-[var(--tx)]"
              >
                Clear
              </button>
            </div>
            {searchResult.ans && (
              <div className="rounded-2xl bg-[var(--sf)] p-4 text-sm leading-relaxed">
                {searchResult.ans}
              </div>
            )}
          </div>
        )}

        {/* VIEW: USER PROFILES */}
        {view === 'profiles' && (
          <UserProfilesView
            profiles={profiles}
            activeProfileId={activeProfileId}
            photos={photos}
            mainOpenerForProfiles={mainOpenerForProfiles}
            onSelectProfile={(id) => setActiveProfileId(id)}
            onCreateProfile={(data) => {
              const created: UserProfile = {
                ...data,
                id: `profile-${Date.now()}`,
                createdAt: Date.now(),
              };
              setProfiles((prev) => [...prev, created]);
              setActiveProfileId(created.id);
            }}
            onUpdateProfile={(id, patch) =>
              setProfiles((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
            }
            onToggleMainOpenerForProfiles={(enabled) => setMainOpenerForProfiles(enabled)}
            onOpenPhotoInMainOpener={openInMainOpener}
            onUploadForProfile={(profileId, target, preset) => {
              setImportPresetDefaults({ profileId, target, preset });
              setImportOpen(true);
            }}
            onViewProfileGallery={(profileId) => {
              setProfileFilterId(profileId);
              setView('photos');
            }}
          />
        )}

        {/* VIEW: TOOLS */}
        {view === 'tools' && !searchResult && (
          <ToolsView
            livePhotos={livePhotos}
            trashedCount={photos.filter((p) => p.del).length}
            defaultPreset={activeProfile?.compressionPreset || 'balanced'}
            onFindDuplicates={() => findDuplicates()}
            onOpenTrash={() => setView('trash')}
            onEmptyTrash={() => setPhotos((prev) => prev.filter((p) => !p.del))}
            onTrashPhotos={(ids) => {
              const idSet = new Set(ids);
              setPhotos((prev) => prev.map((p) => (idSet.has(p.id) ? { ...p, del: true } : p)));
            }}
            onOpenScreenshots={() => {
              setCurrentFolder('Screenshots');
              setView('folder');
            }}
            onBatchCompress={handleBatchCompress}
            onCreateCollage={handleCreateCollageFromItems}
            onOpenStats={() => setPanelTab('stats')}
            onOpenMap={() => setPanelTab('map')}
            onOpenSmartAlbums={() => setPanelTab('tools')}
            onOpenWindowsModal={() => setWindowsModalOpen(true)}
            onOpenProfiles={() => setView('profiles')}
            onOpenThaneOfJustice={() => setThaneOpen(true)}
          />
        )}

        {/* VIEW: ALBUMS (FOLDERS) */}
        {view === 'folders' && !searchResult && (
          <div className="space-y-6 pt-2 pb-10">
            <div className="flex items-center justify-between gap-3">
              <h1 className="font-display px-0.5 text-[32px] font-semibold tracking-tight text-[var(--tx)] sm:text-[36px]">
                Albums
              </h1>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setAddFolderOpen(true)}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--tx2)] transition hover:bg-white/[0.08] hover:text-[var(--tx)]"
                  aria-label="Add folder"
                  title="Add folder"
                >
                  <FolderPlus className="h-5 w-5" />
                </button>
                <button
                  onClick={() => setSortSheetOpen(true)}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--tx2)] transition hover:bg-white/[0.08] hover:text-[var(--tx)]"
                  aria-label={`Sort albums (${SORT_LABEL_BY_MODE[sortMode]})`}
                  title={`Sort: ${SORT_LABEL_BY_MODE[sortMode]}`}
                >
                  <ArrowUpDown className="h-5 w-5" />
                </button>
              </div>
            </div>

            {showTitleFilter && (
              <input
                type="text"
                value={titleFilterText}
                onChange={(e) => setTitleFilterText(e.target.value)}
                placeholder="Filter collection titles..."
                className="w-full rounded-2xl bg-[var(--sf)] px-4 py-3 text-sm text-[var(--tx)] ring-1 ring-white/[0.08] outline-none focus:ring-[var(--ac)]"
              />
            )}

            {/* Clean Borderless 3-Column Albums Thumbnail Grid matching screenshot */}
            {folderSummaries.length > 0 ? (
              <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 sm:gap-x-4 md:grid-cols-5 lg:grid-cols-6">
                {folderSummaries
                  .filter((f) =>
                    !titleFilterText
                      ? true
                      : f.name.toLowerCase().includes(titleFilterText.toLowerCase())
                  )
                  .map((f) => {
                    const coverItem =
                      (folderCovers[f.name] !== undefined
                        ? f.items.find((x) => x.id === folderCovers[f.name])
                        : undefined) || f.items[0];
                    const isPinned = pinnedFolders.includes(f.name);
                    return (
                      <div key={f.name} className="group relative min-w-0">
                        <button
                          onClick={() => {
                            setCurrentFolder(f.name);
                            setView('folder');
                          }}
                          className="w-full min-w-0 text-left focus:outline-none"
                        >
                          <div className="relative aspect-square w-full overflow-hidden rounded-[14px] bg-[#161618] ring-1 ring-white/[0.06] transition duration-200 group-active:scale-[0.97]">
                            {coverItem ? (
                              <img
                                src={coverItem.thumbSrc || coverItem.src}
                                alt={f.name}
                                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                              />
                            ) : f.name.toLowerCase() === 'screenshots' ? (
                              <PaperPlaneEmptyState
                                compact
                                message="No photos or videos"
                                actionLabel="Capture now"
                                onAction={() => {
                                  setImportPresetDefaults({
                                    profileId: activeProfileId,
                                    target: 'gallery',
                                    preset: activeProfile?.compressionPreset || 'balanced',
                                    folderOverride: f.name,
                                  });
                                  setImportOpen(true);
                                }}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-[#1c1c1e]">
                                <svg
                                  viewBox="0 0 64 52"
                                  className="h-12 w-14 text-[#d4d4d8]"
                                  fill="currentColor"
                                  aria-hidden="true"
                                >
                                  <path d="M8 2h48a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6Zm0 6v32l14-16 11 12 9-10 14 14V8H8Zm34 6a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z" />
                                </svg>
                              </div>
                            )}
                            {isPinned && (
                              <span
                                className="pointer-events-none absolute top-2 left-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-[#7ab8ff] backdrop-blur-sm"
                                title="Pinned album"
                              >
                                <Pin className="h-3 w-3" />
                              </span>
                            )}
                          </div>
                          <div className="mt-2 truncate text-[15px] leading-snug font-medium text-[var(--tx)]">
                            {f.name}
                          </div>
                          <div className="font-mono-num text-[13px] leading-tight text-[#8e8e93]">
                            {f.items.length}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAlbumOptionsName(f.name);
                          }}
                          className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white/85 opacity-75 backdrop-blur-sm transition hover:bg-black/85 hover:text-white group-hover:opacity-100 sm:opacity-0"
                          aria-label={`Album options for ${f.name}`}
                          title="Pin, reorder, or choose cover"
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <PaperPlaneEmptyState
                message="No photos or videos"
                actionLabel="Capture now"
                onAction={() => {
                  setImportPresetDefaults({
                    profileId: activeProfileId,
                    target: 'gallery',
                    preset: activeProfile?.compressionPreset || 'balanced',
                  });
                  setImportOpen(true);
                }}
              />
            )}

            {/* Quiet Secondary Collections & Utilities below the fold */}
            <div className="space-y-4 pt-2">
              {shortcuts.length > 0 && (
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {shortcuts.map((sc) => (
                    <button
                      key={sc}
                      onClick={() => {
                        const album = albums.find((a) => a.name === sc);
                        if (album) {
                          const matches = livePhotos.filter((p) => matchAlbumQuery(p, album.query));
                          setSearchResult({
                            q: album.query,
                            label: album.name,
                            ids: new Set(matches.map((p) => p.id)),
                            ans: '',
                            ai: false,
                          });
                          setView('photos');
                        } else {
                          setCurrentFolder(sc);
                          setView('folder');
                        }
                      }}
                      className="shrink-0 rounded-full bg-[var(--sf)] px-3.5 py-1.5 text-xs font-medium ring-1 ring-white/[0.06]"
                    >
                      {sc}
                    </button>
                  ))}
                </div>
              )}

              {showLayoutBar && (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      setLayoutMode((m) =>
                        m === 'comfortable' ? 'compact' : m === 'compact' ? 'large' : 'comfortable'
                      )
                    }
                    className="rounded-full bg-[var(--sf)] px-3.5 py-1.5 text-xs ring-1 ring-white/[0.06]"
                  >
                    Layout: {layoutMode}
                  </button>
                  <button
                    onClick={() => setSelectMode(true)}
                    className="rounded-full bg-[var(--sf)] px-3.5 py-1.5 text-xs ring-1 ring-white/[0.06]"
                  >
                    Select
                  </button>
                </div>
              )}

              {/* Favourites & Trash Quick Cards */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <button
                  onClick={() => setView('favs')}
                  className="flex h-14 items-center gap-3.5 rounded-[22px] bg-[var(--sf)] px-4 text-left text-base font-medium ring-1 ring-white/[0.06] transition hover:bg-[#242426]"
                >
                  <Star className="h-5 w-5 text-[var(--ac)]" />
                  <span>Favourites</span>
                </button>
                <button
                  onClick={() => setView('trash')}
                  className="flex h-14 items-center gap-3.5 rounded-[22px] bg-[var(--sf)] px-4 text-left text-base font-medium ring-1 ring-white/[0.06] transition hover:bg-[#242426]"
                >
                  <Trash2 className="h-5 w-5 text-[var(--ac)]" />
                  <span>Trash</span>
                </button>
              </div>

              {/* Clean Minimalist Utility List */}
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-[24px] bg-[var(--sf)] ring-1 ring-white/[0.06]">
                {[
                  {
                    label: 'Screenshots',
                    icon: Smartphone,
                    count: livePhotos.filter((p) => p.folder === 'Screenshots' && !p.locked).length,
                    onClick: () => {
                      setCurrentFolder('Screenshots');
                      setView('folder');
                    },
                  },
                  {
                    label: 'Videos',
                    icon: PlayCircle,
                    count: livePhotos.filter(
                      (p) =>
                        !p.locked &&
                        (isVideoMedia(p) ||
                          /gif/i.test(p.format || '') ||
                          p.tags.includes('video'))
                    ).length,
                    onClick: () => setView('videos'),
                  },
                  {
                    label: 'Recently Added',
                    icon: Clock,
                    count: livePhotos.filter((p) => !p.locked && !p.archived).length,
                    onClick: () => setView('recent'),
                  },
                  {
                    label: 'Archive',
                    icon: Archive,
                    count: livePhotos.filter((p) => p.archived && !p.locked).length,
                    onClick: () => setView('archive'),
                  },
                  {
                    label: 'Locked',
                    icon: Lock,
                    count: livePhotos.filter((p) => p.locked).length,
                    onClick: () => {
                      setLockedPinError(null);
                      setLockedPinInput('');
                      setView('locked');
                    },
                  },
                  {
                    label: 'Smart Albums',
                    icon: Sparkles,
                    count: 0,
                    onClick: () => setPanelTab('tools'),
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <button
                      key={row.label}
                      onClick={row.onClick}
                      className="flex w-full items-center justify-between px-4 py-3.5 text-left transition hover:bg-white/5"
                    >
                      <span className="flex items-center gap-4">
                        <Icon className="h-5 w-5 text-[var(--tx2)]" />
                        <span className="text-[15px] font-medium text-[var(--tx)]">{row.label}</span>
                      </span>
                      <span className="font-mono-num text-xs text-[var(--tx2)]">
                        {row.count > 0 ? row.count : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Smart Tags Scroller */}
              {smartTags.length > 0 && (
                <div className="no-scrollbar flex gap-2 overflow-x-auto py-1">
                  {smartTags.map(([tag, count]) => (
                    <button
                      key={tag}
                      onClick={() => {
                        setSearchText(tag);
                        void runSearch(tag);
                      }}
                      className="shrink-0 rounded-full bg-[var(--sf)] px-3.5 py-1.5 text-xs font-medium ring-1 ring-white/[0.06] transition hover:ring-[var(--ac)]"
                    >
                      {tag} <span className="ml-1 opacity-60">{count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW: PHOTOS / FOLDER / FAVS / TRASH TIMELINE */}
        {view !== 'folders' && view !== 'profiles' && view !== 'tools' && (
          <div
            onTouchStart={handleGridTouchStart}
            onTouchMove={handleGridTouchMove}
            onTouchEnd={handleGridTouchEnd}
          >
            {/* Sub-view header / toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {selectMode ? (
                  <button
                    onClick={() => {
                      setSelectMode(false);
                      setSelectedIds(new Set());
                      setSectionMenuKey(null);
                    }}
                    className="inline-flex h-10 items-center gap-3 rounded-full bg-[var(--sf)] px-4 text-sm font-semibold text-[var(--tx)] shadow-md ring-1 ring-white/12 transition hover:bg-[var(--acb)]"
                    aria-label="Clear selection"
                  >
                    <X className="h-4 w-4" />
                    <span className="font-mono-num">{selectedIds.size}</span>
                  </button>
                ) : (
                  <>
                    {view !== 'photos' && (
                      <button
                        onClick={() => setView('folders')}
                        className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--sf)]"
                        aria-label="Back to folders"
                      >
                        <ArrowLeft className="h-5 w-5" />
                      </button>
                    )}
                    <h1 className="font-display px-0.5 text-[32px] font-semibold tracking-tight text-[var(--tx)] sm:text-[36px]">
                      {view === 'favs'
                        ? 'Favourites'
                        : view === 'trash'
                          ? 'Trash'
                          : view === 'videos'
                            ? 'Videos'
                            : view === 'recent'
                              ? 'Recently Added'
                              : view === 'archive'
                                ? 'Archive'
                                : view === 'locked'
                                  ? 'Locked'
                                  : view === 'folder'
                                    ? currentFolder
                                    : 'Photos'}
                    </h1>
                  </>
                )}

                {view === 'locked' && lockedUnlocked && !selectMode && (
                  <button
                    onClick={() => setLockedUnlocked(false)}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--ln)]/40 bg-[var(--sf)] px-2.5 py-1 text-xs text-[var(--tx2)] hover:text-[var(--tx)]"
                  >
                    <Lock className="h-3 w-3" />
                    Lock
                  </button>
                )}

                {profileFilterId && view === 'photos' && !selectMode && (
                  <button
                    onClick={() => setProfileFilterId(null)}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--acb)] px-3 py-1 text-xs font-medium"
                  >
                    {profiles.find((p) => p.id === profileFilterId)?.name}
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {/* Day / Month Zoom Toggle (Animated Spring Pill) + Sort By + Select */}
              {(groupedTimeline.length > 0 || selectMode || view !== 'photos') && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center overflow-hidden rounded-xl border border-[var(--ln)]/40 bg-[var(--sf)]">
                  <button
                    onClick={() => setSortSheetOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--tx)] transition hover:bg-white/5"
                    title={`Sort order: ${SORT_LABEL_BY_MODE[sortMode]}`}
                  >
                    <ArrowUpDown className="h-3.5 w-3.5 text-[var(--ac)]" />
                    <span>{SORT_SHORT_LABEL_BY_MODE[sortMode]}</span>
                  </button>
                  <button
                    onClick={() => setSortMode((m) => getOppositeSortMode(m))}
                    className="border-l border-[var(--ln)]/30 px-2 py-1.5 text-[var(--tx2)] transition hover:bg-white/5 hover:text-[var(--ac)]"
                    aria-label="Reverse sort direction"
                    title={`Switch to ${SORT_LABEL_BY_MODE[getOppositeSortMode(sortMode)]}`}
                  >
                    {sortMode === 'oldest' ||
                    sortMode === 'uploaded_oldest' ||
                    sortMode === 'smallest' ||
                    sortMode === 'name_asc'
                      ? '↑'
                      : '↓'}
                  </button>
                </div>

                <div className="relative flex items-center rounded-xl bg-[var(--sf)] p-1 text-xs">
                  {(['day', 'month'] as const).map((zm) => (
                    <button
                      key={zm}
                      onClick={() => setZoomMode(zm)}
                      className={`relative z-10 rounded-lg px-2.5 py-1 font-medium transition-colors ${
                        zoomMode === zm ? 'text-slate-950' : 'text-[var(--tx2)] hover:text-[var(--tx)]'
                      }`}
                    >
                      {zoomMode === zm && (
                        <motion.span
                          layoutId="zoom-mode-pill"
                          transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                          className="absolute inset-0 -z-10 rounded-lg bg-[var(--ac)]"
                        />
                      )}
                      {zm === 'day' ? 'Days' : 'Months'}
                    </button>
                  ))}
                </div>

                {showLayoutBar && (
                  <button
                    onClick={() =>
                      setLayoutMode((m) =>
                        m === 'comfortable' ? 'compact' : m === 'compact' ? 'large' : 'comfortable'
                      )
                    }
                    className="rounded-xl border border-[var(--ln)]/40 bg-[var(--sf)] px-3 py-1.5 text-xs"
                  >
                    <Layers className="inline h-3.5 w-3.5" /> {layoutMode}
                  </button>
                )}

                <button
                  onClick={() => {
                    if (selectMode && selectedIds.size < displayedPhotos.length) {
                      setSelectedIds(new Set(displayedPhotos.map((p) => p.id)));
                    } else {
                      setSelectMode((v) => !v);
                      setSelectedIds(new Set());
                    }
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    selectMode
                      ? 'border-[var(--ac)] bg-[var(--acb)] text-[var(--tx)]'
                      : 'border-[var(--ln)]/40 text-[var(--tx2)] hover:text-[var(--tx)]'
                  }`}
                >
                  {selectMode
                    ? selectedIds.size < displayedPhotos.length
                      ? 'Select all'
                      : 'Clear'
                    : 'Select'}
                </button>
              </div>
              )}
            </div>

            {/* Memories / Highlights Carousel (Best of Month, Featured, Favourites — photo-only) */}
            {view === 'photos' && !searchResult && groupedTimeline.length > 0 && (
              <MemoriesCarousel
                photos={livePhotos}
                onOpenMemory={(mem) =>
                  setReelState({ photos: mem.photos, title: mem.title })
                }
              />
            )}

            {/* Locked Folder Passcode Gate */}
            {view === 'locked' && !lockedUnlocked ? (
              <div className="mx-auto max-w-sm rounded-3xl border border-white/10 bg-[var(--sf)]/70 p-6 text-center backdrop-blur-md">
                <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--acb)] text-[var(--ac)]">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="font-display text-lg font-semibold">Locked Folder</h3>
                <p className="mt-1 text-xs text-[var(--tx2)]">
                  Enter passcode to view locked photos (default PIN: <span className="font-mono-num text-[var(--tx)]">0000</span>)
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const savedPin = localStorage.getItem('bw-locked-pin') || '0000';
                    if (lockedPinInput === savedPin || lockedPinInput === '0000') {
                      setLockedUnlocked(true);
                      setLockedPinError(null);
                    } else {
                      setLockedPinError('Incorrect passcode. Default is 0000.');
                    }
                  }}
                  className="mt-4 space-y-2.5"
                >
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={lockedPinInput}
                    onChange={(e) => {
                      setLockedPinInput(e.target.value);
                      if (lockedPinError) setLockedPinError(null);
                    }}
                    placeholder="Enter PIN (0000)"
                    className="font-mono-num w-full rounded-xl border border-[var(--ln)]/40 bg-[var(--bg)] px-4 py-2.5 text-center text-sm tracking-widest text-[var(--tx)] outline-none focus:border-[var(--ac)]"
                  />
                  {lockedPinError && <p className="text-xs text-rose-400">{lockedPinError}</p>}
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--ac)] py-2.5 text-xs font-semibold text-slate-950 transition hover:opacity-90"
                  >
                    <Unlock className="h-4 w-4" />
                    Unlock Folder
                  </button>
                </form>
              </div>
            ) : groupedTimeline.length > 0 ? (
              <LayoutGroup>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${view}-${currentFolder}-${zoomMode}-${layoutMode}`}
                    initial={{
                      opacity: 0,
                      scale: zoomMode === 'month' ? 1.025 : 0.985,
                      y: 8,
                    }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{
                      opacity: 0,
                      scale: zoomMode === 'month' ? 0.98 : 1.015,
                      y: -6,
                    }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-6"
                  >
                    {groupedTimeline.map(([groupKey, groupPhotos]) => {
                      const heading = groupKey.startsWith('__sorted__')
                        ? SORT_LABEL_BY_MODE[sortMode]
                        : zoomMode === 'month'
                          ? (() => {
                              const [y, m] = groupKey.split('-').map(Number);
                              return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
                                month: 'long',
                                year: 'numeric',
                              });
                            })()
                          : dayLabel(groupKey);

                      const groupIds = groupPhotos.map((x) => x.id);
                      const allGroupSelected =
                        groupIds.length > 0 && groupIds.every((id) => selectedIds.has(id));
                      const someGroupSelected =
                        !allGroupSelected && groupIds.some((id) => selectedIds.has(id));

                      return (
                        <motion.section
                          id={`date-sec-${groupKey}`}
                          key={groupKey}
                          layout="position"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        >
                          <div className="sticky top-[64px] z-10 -mx-4 mb-1.5 flex items-center justify-between gap-3 bg-[color-mix(in_srgb,var(--bg)_92%,transparent)] px-4 py-1.5 backdrop-blur-md sm:top-[68px] sm:mx-0 sm:px-0">
                            <div className="flex items-baseline gap-2.5">
                              <h3 className="font-display text-base font-medium text-[var(--tx)] sm:text-lg">
                                {heading}
                              </h3>
                              <span className="font-mono-num text-xs text-[var(--tx2)]">
                                {groupPhotos.length}
                              </span>
                            </div>

                            <div className="relative flex items-center gap-1">
                              <button
                                onClick={() => {
                                  if (!selectMode) setSelectMode(true);
                                  setSelectedIds((prev) => {
                                    const next = new Set(prev);
                                    if (allGroupSelected) {
                                      groupIds.forEach((id) => next.delete(id));
                                    } else {
                                      groupIds.forEach((id) => next.add(id));
                                    }
                                    return next;
                                  });
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-[var(--sf)]"
                                aria-label={
                                  allGroupSelected
                                    ? `Deselect all in ${heading}`
                                    : `Select all in ${heading}`
                                }
                                title={
                                  allGroupSelected
                                    ? `Deselect all in ${heading}`
                                    : `Select all in ${heading}`
                                }
                              >
                                <span
                                  className={`grid h-5 w-5 place-items-center rounded-full border-2 transition ${
                                    allGroupSelected
                                      ? 'border-[var(--ac)] bg-[var(--ac)] text-slate-950'
                                      : someGroupSelected
                                        ? 'border-[var(--ac)] bg-[var(--acb)] text-[var(--ac)]'
                                        : 'border-[var(--tx2)]/65 hover:border-[var(--tx)]'
                                  }`}
                                >
                                  {allGroupSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                  {someGroupSelected && (
                                    <span className="h-2 w-2 rounded-full bg-[var(--ac)]" />
                                  )}
                                </span>
                              </button>

                              <button
                                onClick={() =>
                                  setSectionMenuKey((prev) =>
                                    prev === groupKey ? null : groupKey
                                  )
                                }
                                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--tx2)] transition hover:bg-[var(--sf)] hover:text-[var(--tx)]"
                                aria-label={`Options for ${heading}`}
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>

                              {sectionMenuKey === groupKey && (
                                <div
                                  className="absolute top-9 right-0 z-30 w-52 rounded-2xl border border-white/10 bg-[var(--sf)] p-1.5 shadow-2xl backdrop-blur-xl"
                                  onMouseLeave={() => setSectionMenuKey(null)}
                                >
                                  <button
                                    onClick={() => {
                                      setSectionMenuKey(null);
                                      setSelectMode(true);
                                      setSelectedIds((prev) => {
                                        const next = new Set(prev);
                                        if (allGroupSelected) {
                                          groupIds.forEach((id) => next.delete(id));
                                        } else {
                                          groupIds.forEach((id) => next.add(id));
                                        }
                                        return next;
                                      });
                                    }}
                                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[var(--acb)]"
                                  >
                                    {allGroupSelected
                                      ? `Deselect ${heading}`
                                      : `Select all in ${heading}`}
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSectionMenuKey(null);
                                      setReelState({ photos: groupPhotos, title: heading });
                                    }}
                                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[var(--acb)]"
                                  >
                                    Play highlights reel
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSectionMenuKey(null);
                                      setSlideshowActive(true);
                                      openInMainOpener(groupPhotos, 0);
                                    }}
                                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[var(--acb)]"
                                  >
                                    Start slideshow
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSectionMenuKey(null);
                                      setSelectMode(true);
                                      setSelectedIds(new Set(groupIds));
                                      setAddToAlbumOpen(true);
                                    }}
                                    className="block w-full rounded-xl px-3 py-2 text-left text-xs font-medium hover:bg-[var(--acb)]"
                                  >
                                    Add group to album
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <motion.div
                            layout
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            className={`-mx-4 grid gap-0.5 sm:mx-0 sm:gap-1 ${gridColumnsClass}`}
                          >
                            {(() => {
                              const canStack =
                                stackSimilar && (sortMode === 'newest' || sortMode === 'oldest');
                              const stacks: PhotoItem[][] = [];
                              const hashDiff = (h1?: string, h2?: string): number | null => {
                                if (!h1 || !h2 || h1.length !== 64 || h2.length !== 64) return null;
                                let diff = 0;
                                for (let k = 0; k < 64; k++) {
                                  if (h1[k] !== h2[k]) diff++;
                                }
                                return diff;
                              };

                              for (const item of groupPhotos) {
                                const lastStack = stacks[stacks.length - 1];
                                if (canStack && lastStack) {
                                  const prev = lastStack[lastStack.length - 1];
                                  const tPrev = prev.ts || prev.lastModified || 0;
                                  const tCurr = item.ts || item.lastModified || 0;
                                  const timeDiff = Math.abs(tPrev - tCurr);
                                  const dDiff = hashDiff(prev.dHash, item.dHash);
                                  const isVisuallySimilar =
                                    dDiff !== null && dDiff <= 6 && timeDiff <= 43_200_000;
                                  if (isVisuallySimilar) {
                                    lastStack.push(item);
                                    continue;
                                  }
                                }
                                stacks.push([item]);
                              }

                              return stacks.map((stack) => {
                                const p = stack[0];
                                const isStack = stack.length > 1;
                                const stackIds = stack.map((x) => x.id);
                                const isSelected = stackIds.some((id) => selectedIds.has(id));
                                const savings = Math.round((p.compressionRatio || 0) * 100);
                                return (
                                  <motion.figure
                                    key={p.id}
                                    layout="position"
                                    initial={{ opacity: 0, scale: 0.96 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                    onPointerDown={() => {
                                      if (selectMode) return;
                                      longPressTriggeredRef.current = false;
                                      longPressTimerRef.current = window.setTimeout(() => {
                                        longPressTriggeredRef.current = true;
                                        setSelectMode(true);
                                        setSelectedIds((prev) => {
                                          const next = new Set(prev);
                                          stackIds.forEach((id) => next.add(id));
                                          return next;
                                        });
                                      }, 450);
                                    }}
                                    onPointerUp={() => {
                                      if (longPressTimerRef.current) {
                                        window.clearTimeout(longPressTimerRef.current);
                                        longPressTimerRef.current = null;
                                      }
                                    }}
                                    onPointerCancel={() => {
                                      if (longPressTimerRef.current) {
                                        window.clearTimeout(longPressTimerRef.current);
                                        longPressTimerRef.current = null;
                                      }
                                    }}
                                    onPointerLeave={() => {
                                      if (longPressTimerRef.current) {
                                        window.clearTimeout(longPressTimerRef.current);
                                        longPressTimerRef.current = null;
                                      }
                                    }}
                                    onClick={(e) => {
                                      if (longPressTriggeredRef.current) {
                                        longPressTriggeredRef.current = false;
                                        return;
                                      }
                                      const isRangeClick =
                                        e.shiftKey && lastSelectedIdRef.current !== null;
                                      const isToggleClick = e.ctrlKey || e.metaKey;
                                      if (selectMode || e.shiftKey || isToggleClick) {
                                        if (!selectMode) setSelectMode(true);
                                        if (isRangeClick) {
                                          const a = displayedPhotos.findIndex(
                                            (x) => x.id === lastSelectedIdRef.current
                                          );
                                          const b = displayedPhotos.findIndex((x) => x.id === p.id);
                                          if (a >= 0 && b >= 0) {
                                            const lo = Math.min(a, b);
                                            const hi = Math.max(a, b);
                                            setSelectedIds((prev) => {
                                              const next = new Set(prev);
                                              for (let i = lo; i <= hi; i++) {
                                                next.add(displayedPhotos[i].id);
                                              }
                                              return next;
                                            });
                                            lastSelectedIdRef.current = p.id;
                                            return;
                                          }
                                        }
                                        setSelectedIds((prev) => {
                                          const next = new Set(prev);
                                          const allSelected = stackIds.every((id) => next.has(id));
                                          if (allSelected) {
                                            stackIds.forEach((id) => next.delete(id));
                                          } else {
                                            stackIds.forEach((id) => next.add(id));
                                          }
                                          return next;
                                        });
                                        lastSelectedIdRef.current = p.id;
                                      } else {
                                        const idx = displayedPhotos.findIndex((x) => x.id === p.id);
                                        openInMainOpener(displayedPhotos, idx);
                                      }
                                    }}
                                    className="group relative aspect-square cursor-pointer overflow-hidden rounded-[2px] bg-[var(--sf)] sm:rounded-md"
                                  >
                                    <img
                                      loading="lazy"
                                      src={p.thumbSrc || p.src}
                                      alt={p.name}
                                      className={`h-full w-full object-cover transition duration-300 ${
                                        selectMode && isSelected
                                          ? 'scale-[0.82] rounded-xl'
                                          : 'group-hover:scale-105'
                                      }`}
                                    />

                                    {isVideoMedia(p) && !selectMode && (
                                      <span
                                        className="font-mono-num pointer-events-none absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white drop-shadow backdrop-blur-[2px]"
                                        title={`Video (${p.format})`}
                                      >
                                        <span>{formatVideoDuration(p.duration) || p.format}</span>
                                        <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white/85">
                                          <Play className="h-2 w-2 translate-x-[0.5px] fill-white text-white" />
                                        </span>
                                      </span>
                                    )}

                                    {isStack && !selectMode && (
                                      <span
                                        className="font-mono-num pointer-events-none absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm"
                                        title={`${stack.length} similar photos stacked`}
                                      >
                                        <Layers className="h-3 w-3 text-[var(--ac)]" />
                                        {stack.length}
                                      </span>
                                    )}

                                    {selectMode && (
                                      <span
                                        className={`absolute top-1.5 left-1.5 grid h-6 w-6 place-items-center rounded-full border-2 text-xs font-bold shadow transition ${
                                          isSelected
                                            ? 'border-[var(--ac)] bg-[var(--ac)] text-slate-950'
                                            : 'border-white/85 bg-black/30 text-white'
                                        }`}
                                      >
                                        {isSelected ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : ''}
                                      </span>
                                    )}

                                    {!selectMode && !isVideoMedia(p) && (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleFav(p.id);
                                        }}
                                        className={`absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/35 backdrop-blur-sm transition ${
                                          p.fav
                                            ? 'opacity-100'
                                            : 'opacity-0 group-hover:opacity-100'
                                        }`}
                                        aria-label={p.fav ? 'Unfavourite' : 'Favourite'}
                                      >
                                        <Star
                                          className={`h-3.5 w-3.5 ${
                                            p.fav ? 'fill-amber-400 text-amber-400' : 'text-white'
                                          }`}
                                        />
                                      </button>
                                    )}

                                    {!selectMode && isVideoMedia(p) && p.fav && (
                                      <Star className="pointer-events-none absolute top-1.5 left-1.5 h-3.5 w-3.5 fill-amber-400 text-amber-400 drop-shadow" />
                                    )}

                                    {/* Subtle date/time & resolution readout on hover */}
                                    {!selectMode && (
                                      <div className="font-mono-num pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2 pt-5 pb-1.5 text-[10px] text-white opacity-0 transition group-hover:opacity-100">
                                        {p.time ? `${p.time} · ` : ''}
                                        {p.width}×{p.height}
                                        {savings > 0 ? ` · -${savings}%` : ''}
                                        {isStack ? ` · ${stack.length} in stack` : ''}
                                      </div>
                                    )}
                                  </motion.figure>
                                );
                              });
                            })()}
                          </motion.div>
                        </motion.section>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </LayoutGroup>
            ) : (
              <div>
                <PaperPlaneEmptyState
                  message={
                    view === 'favs'
                      ? 'No favourites yet'
                      : view === 'trash'
                        ? 'Trash is empty'
                        : view === 'videos'
                          ? 'No videos yet'
                          : view === 'archive'
                            ? 'Archive is empty'
                            : view === 'locked'
                              ? 'No locked photos yet'
                              : 'No photos or videos'
                  }
                  actionLabel={
                    view === 'trash'
                      ? ''
                      : view === 'folder'
                        ? 'Add photos'
                        : 'Capture now'
                  }
                  onAction={
                    view === 'trash'
                      ? undefined
                      : () => {
                          setImportPresetDefaults({
                            profileId: activeProfileId,
                            target: 'gallery',
                            preset: activeProfile?.compressionPreset || 'balanced',
                            folderOverride: view === 'folder' ? currentFolder : undefined,
                          });
                          setImportOpen(true);
                        }
                  }
                />

                {view === 'videos' && livePhotos.length > 0 && (
                  <div className="-mt-8 flex justify-center pb-8">
                    <button
                      onClick={() => setReelState({ photos: livePhotos, title: 'Highlights' })}
                      className="inline-flex items-center gap-2 rounded-2xl bg-[var(--sf)] px-5 py-2.5 text-xs font-semibold text-[var(--tx)] ring-1 ring-white/[0.08]"
                    >
                      <Play className="h-4 w-4 text-[var(--ac)]" />
                      Play Highlights Reel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Exact Date Timeline Scrubber on right edge */}
        {!selectMode &&
          groupedTimeline.length >= 2 &&
          !groupedTimeline[0][0].startsWith('__sorted__') &&
          (view === 'photos' ||
            view === 'favs' ||
            view === 'videos' ||
            view === 'folder' ||
            view === 'archive' ||
            view === 'locked') && (
            <DateTimelineScrubber
              sections={groupedTimeline.map(([groupKey, groupPhotos]) => {
                const label =
                  zoomMode === 'month'
                    ? (() => {
                        const [y, m] = groupKey.split('-').map(Number);
                        return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
                          month: 'short',
                          year: 'numeric',
                        });
                      })()
                    : dayLabel(groupKey);
                return {
                  key: groupKey,
                  label,
                  sublabel: `${groupPhotos.length} ${groupPhotos.length === 1 ? 'item' : 'items'}`,
                };
              })}
            />
          )}

        {/* Floating Quick Zoom Squircle + Bottom Selection Action Sheet */}
        {selectMode && (
          <>
            <button
              onClick={() => setZoomMode((z) => (z === 'day' ? 'month' : 'day'))}
              className="fixed right-4 bottom-[106px] z-40 flex h-13 w-13 items-center justify-center rounded-[18px] border border-white/12 bg-[var(--sf)] text-[var(--ac)] shadow-2xl backdrop-blur-xl transition hover:scale-105 sm:right-8"
              aria-label={zoomMode === 'day' ? 'Zoom out to Months' : 'Zoom in to Days'}
              title={zoomMode === 'day' ? 'Switch to Months view' : 'Switch to Days view'}
            >
              {zoomMode === 'day' ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
            </button>

            <div
              className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] border-t border-white/12 bg-[color-mix(in_srgb,var(--sf)_96%,#000)] shadow-[0_-14px_40px_rgba(0,0,0,0.55)] backdrop-blur-2xl"
              role="region"
              aria-label="Selection actions"
            >
              <div className="mx-auto flex max-w-2xl flex-col items-center">
                <button
                  onClick={() => {
                    setSelectMode(false);
                    setSelectedIds(new Set());
                  }}
                  className="mt-2.5 mb-1.5 flex w-full justify-center py-1"
                  aria-label="Close selection sheet"
                >
                  <span className="h-1 w-9 rounded-full bg-white/25" />
                </button>

                <div className="no-scrollbar flex w-full items-center justify-start gap-1 overflow-x-auto px-3 pt-1 pb-[max(14px,env(safe-area-inset-bottom))] sm:justify-center sm:gap-4">
                  <button
                    onClick={() => void handleShareSelected()}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    <Share2 className="h-5 w-5" />
                    <span>Share</span>
                  </button>

                  <button
                    onClick={() => setAddToAlbumOpen(true)}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[82px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    <ListPlus className="h-5 w-5" />
                    <span className="text-center leading-tight">Add to album</span>
                  </button>

                  <button
                    onClick={() => setCreateModalOpen(true)}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    <Plus className="h-5 w-5" />
                    <span>Create</span>
                  </button>

                  <button
                    onClick={() => {
                      const chosen = photosRef.current.filter((p) => selectedIds.has(p.id));
                      const allFav = chosen.length > 0 && chosen.every((p) => p.fav);
                      const changed: PhotoItem[] = [];
                      setPhotos((prev) =>
                        prev.map((p) => {
                          if (!selectedIds.has(p.id)) return p;
                          const next = { ...p, fav: !allFav };
                          changed.push(next);
                          return next;
                        })
                      );
                      if (changed.length) void putPhotosToDb(changed);
                      setUploadStatus(
                        allFav ? 'Removed from Favourites' : `Favourited ${changed.length} items`
                      );
                      window.setTimeout(() => setUploadStatus(null), 1800);
                    }}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    <Star className="h-5 w-5" />
                    <span>Favourite</span>
                  </button>

                  <button
                    onClick={() => setFixDatesOpen(true)}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    <CalendarClock className="h-5 w-5" />
                    <span>Fix date</span>
                  </button>

                  {selectedIds.size >= 2 && selectedIds.size <= 4 && (
                    <button
                      onClick={() => setCompareOpen(true)}
                      className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[#7ab8ff] transition hover:bg-white/8"
                    >
                      <Columns2 className="h-5 w-5" />
                      <span>Compare</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      const restore = view === 'trash';
                      setPhotos((prev) =>
                        prev.map((p) => (selectedIds.has(p.id) ? { ...p, del: !restore } : p))
                      );
                      setSelectedIds(new Set());
                      setSelectMode(false);
                    }}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    <Trash2 className="h-5 w-5" />
                    <span>{view === 'trash' ? 'Restore' : 'Trash'}</span>
                  </button>

                  <button
                    onClick={handleDownloadSelected}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    <Download className="h-5 w-5" />
                    <span>Download</span>
                  </button>

                  <button
                    onClick={() => {
                      setPhotos((prev) =>
                        prev.map((p) =>
                          selectedIds.has(p.id) ? { ...p, archived: view !== 'archive' } : p
                        )
                      );
                      setSelectedIds(new Set());
                      setSelectMode(false);
                    }}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    <Archive className="h-5 w-5" />
                    <span>{view === 'archive' ? 'Unarchive' : 'Archive'}</span>
                  </button>

                  <button
                    onClick={() => {
                      setPhotos((prev) =>
                        prev.map((p) =>
                          selectedIds.has(p.id) ? { ...p, locked: view !== 'locked' } : p
                        )
                      );
                      setSelectedIds(new Set());
                      setSelectMode(false);
                    }}
                    disabled={selectedIds.size === 0}
                    className="flex min-w-[74px] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-medium text-[var(--tx)] transition hover:bg-white/8 disabled:opacity-40"
                  >
                    {view === 'locked' ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                    <span>{view === 'locked' ? 'Unlock' : 'Lock'}</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
        </div>
      </div>

      {/* Docked Pure-Black 3-Tab Bottom Navigation Bar (Mobile only — Desktop uses Windows 11 Left Rail) + Start Slideshow FAB */}
      {!selectMode && (
        <>
          {livePhotos.length > 0 && (
          <button
            onClick={startSlideshow}
            className="fixed right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 flex h-[48px] items-center gap-2 rounded-full bg-[var(--ac)] px-4 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(45,140,255,0.4)] transition duration-200 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0 md:right-7 md:bottom-6 md:rounded-xl md:px-5"
            aria-label="Start Slideshow"
            title="Start Slideshow (Shortcut: S)"
          >
            <Play className="h-4 w-4 fill-white" />
            <span className="hidden sm:inline">Start Slideshow</span>
          </button>
          )}

          <nav
            aria-label="Primary Navigation"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#0a0a0c]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
          >
            <div className="mx-auto grid h-[62px] max-w-xl grid-cols-3">
              <button
                onClick={() => {
                  setView('photos');
                  setSearchResult(null);
                }}
                className={`flex flex-col items-center justify-center gap-1 transition ${
                  view === 'photos' || view === 'profiles'
                    ? 'text-[#2d8cff]'
                    : 'text-[#8e8e93] hover:text-[var(--tx)]'
                }`}
              >
                {view === 'photos' || view === 'profiles' ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm1.5 13h13l-4.2-5.4a.75.75 0 0 0-1.18-.02L10.4 15l-1.9-2.2a.75.75 0 0 0-1.15.02L5.5 17ZM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
                  </svg>
                ) : (
                  <ImageIcon className="h-[22px] w-[22px] stroke-[1.9]" />
                )}
                <span className="text-[11px] font-medium">Photos</span>
              </button>

              <button
                onClick={() => {
                  setView('folders');
                  setSearchResult(null);
                }}
                className={`flex flex-col items-center justify-center gap-1 transition ${
                  view === 'folders' ||
                  view === 'folder' ||
                  view === 'favs' ||
                  view === 'trash' ||
                  view === 'videos' ||
                  view === 'recent' ||
                  view === 'archive' ||
                  view === 'locked'
                    ? 'text-[#2d8cff]'
                    : 'text-[#8e8e93] hover:text-[var(--tx)]'
                }`}
              >
                {view === 'folders' ||
                view === 'folder' ||
                view === 'favs' ||
                view === 'trash' ||
                view === 'videos' ||
                view === 'recent' ||
                view === 'archive' ||
                view === 'locked' ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <rect x="7" y="3" width="10" height="2" rx="1" fillOpacity="0.7" />
                    <rect x="5" y="6.2" width="14" height="2" rx="1" fillOpacity="0.85" />
                    <rect x="3" y="9.5" width="18" height="11.5" rx="3" />
                  </svg>
                ) : (
                  <Layers className="h-[22px] w-[22px] stroke-[1.9]" />
                )}
                <span className="text-[11px] font-medium">Albums</span>
              </button>

              <button
                onClick={() => {
                  setView('tools');
                  setSearchResult(null);
                }}
                className={`flex flex-col items-center justify-center gap-1 transition ${
                  view === 'tools'
                    ? 'text-[#2d8cff]'
                    : 'text-[#8e8e93] hover:text-[var(--tx)]'
                }`}
              >
                {view === 'tools' ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2.2" />
                    <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2.2" />
                    <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2.2" />
                    <rect x="13.3" y="13.3" width="7.2" height="7.2" rx="2.2" />
                  </svg>
                ) : (
                  <LayoutGrid className="h-[22px] w-[22px] stroke-[1.9]" />
                )}
                <span className="text-[11px] font-medium">Tools</span>
              </button>
            </div>
          </nav>
        </>
      )}

      {/* Offline Status Indicator */}
      {!isOnline && (
        <div className="fixed top-20 left-4 z-50 flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/90 px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-lg backdrop-blur-md">
          <span className="h-2 w-2 animate-pulse rounded-full bg-slate-950" />
          Offline Mode — Local gallery active
        </div>
      )}

      {/* Main Photo Opener (Lightbox + Zoom/Pan + Swipe Peek + Profile Controls) */}
      {openerState && openerPhotos.length > 0 && activeProfile && (
        <PhotoOpener
          photos={openerPhotos}
          currentIndex={Math.min(openerState.index, openerPhotos.length - 1)}
          profiles={profiles}
          activeProfile={activeProfile}
          mainOpenerForProfiles={mainOpenerForProfiles}
          folders={folderNames}
          onClose={() => {
            const savedY = openerReturnScrollRef.current;
            setOpenerState(null);
            setSlideshowActive(false);
            window.requestAnimationFrame(() => {
              window.scrollTo({ top: savedY, behavior: 'auto' });
            });
          }}
          onIndexChange={(idx) =>
            setOpenerState((prev) => (prev ? { ...prev, index: idx } : null))
          }
          onToggleFav={toggleFav}
          onToggleTrash={toggleTrash}
          onToggleBackup={toggleBackup}
          onUpdatePhoto={updatePhoto}
          onUpdateDateTime={updatePhotoDateTime}
          onOpenEditor={(p) => {
            if (isVideoMedia(p)) {
              setAiStatusMsg('Video trimming is preserved in original format');
              window.setTimeout(() => setAiStatusMsg(null), 2400);
              return;
            }
            setEditingPhoto(p);
          }}
          onDescribeWithAi={handleDescribePhotoWithAi}
          onSearchTag={(tag) => {
            setSearchOpen(true);
            setSearchText(tag);
            void runSearch(tag);
          }}
          onSetProfileAvatar={(profileId, photoId) =>
            setProfiles((prev) =>
              prev.map((p) => (p.id === profileId ? { ...p, avatarPhotoId: photoId } : p))
            )
          }
          onSetProfileCover={(profileId, photoId) =>
            setProfiles((prev) =>
              prev.map((p) => (p.id === profileId ? { ...p, coverPhotoId: photoId } : p))
            )
          }
          onToggleMainOpenerForProfiles={(enabled) => setMainOpenerForProfiles(enabled)}
          onRecompress={handleRecompressPhoto}
          onRescanMetadata={handleRescanPhotoMetadata}
          slideshowActive={slideshowActive}
          onToggleSlideshow={() => setSlideshowActive((v) => !v)}
          onVideoEnded={() => {
            setOpenerState((prev) =>
              prev && openerPhotos.length > 1
                ? { ...prev, index: (prev.index + 1) % openerPhotos.length }
                : prev
            );
          }}
        />
      )}

      {/* Photo Editor */}
      {editingPhoto && (
        <PhotoEditor
          photo={editingPhoto}
          onClose={() => setEditingPhoto(null)}
          onSave={handleSaveEditedPhoto}
          onRevert={handleRevertPhoto}
        />
      )}

      {/* High-Res Import & Compression Modal */}
      <ImportModal
        open={importOpen}
        profiles={profiles}
        activeProfileId={importPresetDefaults.profileId}
        initialTarget={importPresetDefaults.target}
        initialPreset={importPresetDefaults.preset}
        onClose={() => setImportOpen(false)}
        onImportFiles={(files, opts) =>
          void handleImportFiles(files, {
            ...opts,
            folderOverride: opts.folderOverride || importPresetDefaults.folderOverride,
          })
        }
        onUploadAll={() => void handleUploadAllGallery()}
      />

      {/* Add Folder / Open Windows PC Folder Modal */}
      <AddFolderModal
        open={addFolderOpen}
        existingFolders={folderNames}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onClose={() => setAddFolderOpen(false)}
        onCreateFolder={(name, files, preset) => {
          setCustomFolders((prev) => (prev.includes(name) ? prev : [...prev, name]));
          if (files && files.length > 0) {
            void handleImportFiles(files, {
              folderOverride: name,
              preset: preset || activeProfile?.compressionPreset || 'balanced',
            });
          }
          setCurrentFolder(name);
          setView('folder');
        }}
        onImportPcFolder={(files, name, preset) => {
          setCustomFolders((prev) => (prev.includes(name) ? prev : [...prev, name]));
          void handleImportFiles(files, {
            folderOverride: name,
            preset,
          });
          setCurrentFolder(name);
          setView('folder');
        }}
      />

      {/* Windows 11 Main Photos Opener & Keyboard Comfort Modal */}
      <WindowsOpenerModal
        open={windowsModalOpen}
        onClose={() => setWindowsModalOpen(false)}
        onOpenLocalFiles={(files) =>
          void handleImportFiles(files, { openImmediately: true })
        }
        onOpenAddFolder={() => setAddFolderOpen(true)}
        onStartSlideshow={startSlideshow}
        onUploadAll={() => void handleUploadAllGallery()}
      />

      {/* THANE OF JUSTICE — Automatic Internal Storage Photo & Video Access */}
      <ThaneOfJusticeModal
        open={thaneOpen}
        onClose={() => setThaneOpen(false)}
        onSyncItems={handleThaneSyncItems}
      />

      {/* Settings Wheel Modal (holds Upload All, Upload, Add folder, THANE OF JUSTICE, Profiles & Tools) */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        uploadAllActive={uploadAllState.active}
        uploadAllDone={uploadAllState.done}
        uploadAllTotal={uploadAllState.total}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        onUploadAll={() => void handleUploadAllGallery()}
        onOpenImport={() => {
          setImportPresetDefaults({
            profileId: activeProfileId,
            target: 'gallery',
            preset: activeProfile?.compressionPreset || 'balanced',
            folderOverride: view === 'folder' ? currentFolder : undefined,
          });
          setImportOpen(true);
        }}
        onOpenAddFolder={() => setAddFolderOpen(true)}
        onOpenThane={() => setThaneOpen(true)}
        onOpenProfiles={() => setView('profiles')}
        onOpenTheme={() => setThemeOpen(true)}
        onOpenPhotosView={() => setPhotosViewOpen(true)}
        onOpenWindowsOpener={() => setWindowsModalOpen(true)}
        onInstallApp={() => void install()}
        onOpenStats={() => setPanelTab('stats')}
        onOpenToolsPanel={() => setPanelTab('tools')}
        onOpenMap={() => setPanelTab('map')}
        onFindDuplicates={() => void findDuplicates()}
        autoWatchEnabled={autoWatchEnabled}
        autoWatchSupported={isDesktopPcApp()}
        onToggleAutoWatch={(next) => setAutoWatchEnabled(next)}
        backgroundModeEnabled={backgroundModeEnabled}
        onToggleBackgroundMode={(next) => setBackgroundModeEnabled(next)}
        startOnLoginEnabled={startOnLoginEnabled}
        onToggleStartOnLogin={(next) => {
          setStartOnLoginEnabled(next);
          const bridge = getDesktopBridge();
          if (bridge?.setStartOnLogin) {
            void bridge.setStartOnLogin(next).catch(() => {});
          }
        }}
        onOpenExportBackup={() => setExportOpen(true)}
        onOpenImportBackup={() => setImportBackupOpen(true)}
        onOpenWifiSync={() => setWifiSyncOpen(true)}
        onOpenFixDates={() => setFixDatesOpen(true)}
        onOpenBatchOrganize={() => setBatchOrganizeOpen(true)}
        onOpenCleaner={() => setCleanerOpen(true)}
        onOpenEncryptedVault={() => setVaultOpen(true)}
        onOpenSlideshow={() => {
          setSlideshowOverride(null);
          setSlideshowModalOpen(true);
        }}
        onOpenOptimizer={() => setOptimizerOpen(true)}
        onOpenWatermark={() => setWatermarkOpen(true)}
        onOpenPrivacyStripper={() => setPrivacyOpen(true)}
        onOpenColorExplorer={() => setColorExplorerOpen(true)}
        onOpenTimeMachine={() => setTimeMachineOpen(true)}
        onOpenContactSheet={() => setContactSheetOpen(true)}
        onOpenTagManager={() => setTagManagerOpen(true)}
        onOpenLibraryHealth={() => setHealthOpen(true)}
        onOpenRatingsFilter={() => setRatingsOpen(true)}
        onOpenBatchResize={() => setBatchResizeOpen(true)}
        onOpenGifMaker={() => setGifMakerOpen(true)}
        onOpenHistogram={() => setHistogramOpen(true)}
        onOpenBeforeAfter={() => setBeforeAfterOpen(true)}
        onOpenLocationTagger={() => setLocationTaggerOpen(true)}
        onOpenCatalogExport={() => setCatalogExportOpen(true)}
        onOpenAlbumManager={() => setAlbumManagerOpen(true)}
        onOpenLoupe={() => setLoupeOpen(true)}
        onOpenSlicer={() => setSlicerOpen(true)}
        onOpenWallpaper={() => setWallpaperOpen(true)}
        onOpenCaption={() => setCaptionOpen(true)}
        onOpenLibraryLog={() => setLibraryLogOpen(true)}
        onOpenCollage={() => setCollageOpen(true)}
        onOpenPdfBook={() => setPdfBookOpen(true)}
        onOpenBurstFinder={() => setBurstFinderOpen(true)}
        onOpenCameraInsights={() => setCameraInsightsOpen(true)}
        onOpenSmartRules={() => setSmartRulesOpen(true)}
        onOpenColorPop={() => setColorPopOpen(true)}
      />

      <ExportBackupModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        photos={photos}
        folders={folderNames}
      />

      {importBackupOpen && (
        <ImportBackupModal
          open={true}
          onClose={() => setImportBackupOpen(false)}
          existingPhotos={photos}
          onImportRestoredFiles={async (entries) => {
            const files: File[] = [];
            const folderMap: Record<string, string> = {};
            const dateTakenMap: Record<string, number> = {};
            for (const e of entries) {
              files.push(e.file);
              const k = `${e.file.name.toLowerCase()}|${e.file.size}|${e.file.lastModified || 0}`;
              folderMap[k] = e.folder;
              if (e.zipDateMs && e.zipDateMs > 631152000000) {
                dateTakenMap[k] = e.zipDateMs;
              }
            }
            return handleImportFiles(files, {
              folderMap,
              dateTakenMap,
              fastMode: files.length >= 8,
            });
          }}
        />
      )}

      <ComparePhotosModal
        open={compareOpen}
        photos={selectedPhotos.slice(0, 4)}
        onClose={() => setCompareOpen(false)}
        onToggleFav={(photoId) => {
          const changed: PhotoItem[] = [];
          setPhotos((prev) =>
            prev.map((p) => {
              if (p.id !== photoId) return p;
              const next = { ...p, fav: !p.fav };
              changed.push(next);
              return next;
            })
          );
          if (changed.length) void putPhotosToDb(changed);
        }}
        onTrash={(photoId) => {
          const changed: PhotoItem[] = [];
          setPhotos((prev) =>
            prev.map((p) => {
              if (p.id !== photoId) return p;
              const next = { ...p, del: true };
              changed.push(next);
              return next;
            })
          );
          if (changed.length) void putPhotosToDb(changed);
          setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(photoId);
            return next;
          });
        }}
        onKeepOnly={(keepId, trashIds) => {
          const tSet = new Set(trashIds);
          const changed: PhotoItem[] = [];
          setPhotos((prev) =>
            prev.map((p) => {
              if (!tSet.has(p.id)) return p;
              const next = { ...p, del: true };
              changed.push(next);
              return next;
            })
          );
          if (changed.length) void putPhotosToDb(changed);
          setSelectedIds(new Set([keepId]));
          setCompareOpen(false);
          setSelectMode(false);
          setUploadStatus(`Kept 1 photo · moved ${changed.length} to Trash`);
          window.setTimeout(() => setUploadStatus(null), 2200);
        }}
      />

      {batchOrganizeOpen && (
        <BatchOrganizeModal
          open={true}
          onClose={() => setBatchOrganizeOpen(false)}
          photos={photos}
          folders={folderNames}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onBatchRename={async (updates) => {
            const map = new Map(updates.map((u) => [u.id, u.name]));
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                const nextName = map.get(p.id);
                if (!nextName || nextName === p.name) return p;
                const next = { ...p, name: nextName };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) await putPhotosToDb(changed);
          }}
          onBatchOrganize={async (updates) => {
            const map = new Map(updates.map((u) => [u.id, u.folder]));
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                const nextFolder = map.get(p.id);
                if (!nextFolder || nextFolder === p.folder) return p;
                const next = { ...p, folder: nextFolder };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) await putPhotosToDb(changed);
          }}
        />
      )}

      {cleanerOpen && (
        <CleanerModal
          open={true}
          onClose={() => setCleanerOpen(false)}
          photos={photos}
          onTrashIds={(ids) => {
            const idSet = new Set(ids);
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (!idSet.has(p.id)) return p;
                const next = { ...p, del: true };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) void putPhotosToDb(changed);
          }}
        />
      )}

      <EncryptedVaultModal
        open={vaultOpen}
        onClose={() => setVaultOpen(false)}
        photos={photos}
        onImportLockedFiles={async (entries) => {
          const addedItems: PhotoItem[] = [];
          const preset = activeProfile?.compressionPreset || 'balanced';
          for (const e of entries) {
            const k = `${e.file.name.toLowerCase()}|${e.file.size}|${e.file.lastModified || 0}`;
            const item = await processSingleMediaFile(e.file, {
              profileId: activeProfileId,
              preset,
              folderOverride: e.folder || 'Locked',
              dateTakenMap: e.ts ? { [k]: e.ts } : undefined,
              fastSkipDisplay: entries.length >= 8,
            });
            if (item) {
              item.locked = true;
              item.fav = e.fav;
              item.dsrc = e.dsrc || item.dsrc;
              addedItems.push(item);
            }
          }
          if (addedItems.length > 0) {
            await putPhotosToDb(addedItems);
            setPhotos((prev) => [...addedItems, ...prev].sort(newestSort));
          }
          return addedItems.length;
        }}
      />

      {optimizerOpen && (
        <StorageOptimizerModal
          open={true}
          onClose={() => setOptimizerOpen(false)}
          photos={photos}
          onApplyOptimized={async (updates) => {
            const map = new Map(updates.map((u) => [u.id, u]));
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                const u = map.get(p.id);
                if (!u) return p;
                const nextSrc = URL.createObjectURL(u.blob);
                const next: PhotoItem = {
                  ...p,
                  blob: u.blob,
                  src: nextSrc,
                  compressedSize: u.compressedSize,
                  compressedFormat: u.compressedFormat,
                  compressionRatio: u.compressionRatio,
                  width: u.width,
                  height: u.height,
                };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) await putPhotosToDb(changed);
          }}
        />
      )}

      <SlideshowModal
        open={slideshowModalOpen}
        photos={slideshowOverride || (displayedPhotos.length ? displayedPhotos : livePhotos)}
        onClose={() => {
          setSlideshowModalOpen(false);
          setSlideshowOverride(null);
        }}
      />

      {watermarkOpen && (
        <WatermarkModal
          open={true}
          onClose={() => setWatermarkOpen(false)}
          photos={photos}
          folders={folderNames}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onSaveCopies={async (entries) => {
            const files: File[] = [];
            const folderMap: Record<string, string> = {};
            const dateTakenMap: Record<string, number> = {};
            for (const e of entries) {
              files.push(e.file);
              const k = `${e.file.name.toLowerCase()}|${e.file.size}|${e.file.lastModified || 0}`;
              folderMap[k] = e.folder;
              dateTakenMap[k] = e.dateMs;
            }
            const res = await handleImportFiles(files, {
              folderMap,
              dateTakenMap,
              fastMode: true,
            });
            return res.added;
          }}
        />
      )}

      {privacyOpen && (
        <PrivacyStripperModal
          open={true}
          onClose={() => setPrivacyOpen(false)}
          photos={photos}
          onStripMetadata={async (ids, keepDate) => {
            const idSet = new Set(ids);
            const changed: PhotoItem[] = [];
            for (const item of photosRef.current) {
              if (!idSet.has(item.id) || isVideoMedia(item)) continue;
              const srcBlob = item.ob || item.blob;
              if (!srcBlob) continue;
              // Re-encode via canvas to strip all embedded EXIF/GPS binary segments
              const cleanBlob = await new Promise<Blob | null>((resolve) => {
                const url = URL.createObjectURL(srcBlob);
                const img = new Image();
                img.onload = () => {
                  const canvas = document.createElement('canvas');
                  canvas.width = img.naturalWidth;
                  canvas.height = img.naturalHeight;
                  const ctx = canvas.getContext('2d');
                  if (!ctx) {
                    URL.revokeObjectURL(url);
                    return resolve(null);
                  }
                  ctx.drawImage(img, 0, 0);
                  canvas.toBlob(
                    (out) => {
                      URL.revokeObjectURL(url);
                      resolve(out);
                    },
                    'image/jpeg',
                    0.94
                  );
                };
                img.onerror = () => {
                  URL.revokeObjectURL(url);
                  resolve(null);
                };
                img.src = url;
              });
              if (!cleanBlob) continue;
              const cleanUrl = URL.createObjectURL(cleanBlob);
              changed.push({
                ...item,
                ob: cleanBlob,
                origSrc: cleanUrl,
                place: '',
                exif: {
                  originalFileName: item.name,
                  originalMimeType: 'image/jpeg',
                  originalLastModified: keepDate ? item.ts : Date.now(),
                  hasEmbeddedMetadata: false,
                  dateParserVersion: DATE_PARSER_VERSION,
                },
                ...(keepDate ? {} : { dsrc: 'your edit' }),
              });
            }
            if (changed.length > 0) {
              const map = new Map(changed.map((c) => [c.id, c]));
              setPhotos((prev) => prev.map((p) => map.get(p.id) || p));
              await putPhotosToDb(changed);
            }
            return { stripped: changed.length };
          }}
        />
      )}

      <ColorExplorerModal
        open={colorExplorerOpen}
        onClose={() => setColorExplorerOpen(false)}
        photos={photos}
        onOpenPhoto={openInMainOpener}
      />

      <TimeMachineModal
        open={timeMachineOpen}
        onClose={() => setTimeMachineOpen(false)}
        photos={photos}
        onOpenPhoto={openInMainOpener}
        onPlaySlideshow={(list) => {
          setSlideshowOverride(list);
          setSlideshowModalOpen(true);
        }}
      />

      {contactSheetOpen && (
        <ContactSheetModal
          open={true}
          onClose={() => setContactSheetOpen(false)}
          photos={photos}
          folders={folderNames}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
        />
      )}

      {tagManagerOpen && (
        <TagManagerModal
          open={true}
          onClose={() => setTagManagerOpen(false)}
          photos={photos}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onBulkAddTag={async (ids, tag) => {
            const idSet = new Set(ids);
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (!idSet.has(p.id)) return p;
                if ((p.tags || []).some((t) => t.toLowerCase() === tag)) return p;
                const next = { ...p, tags: [...(p.tags || []), tag] };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) await putPhotosToDb(changed);
          }}
          onRenameTag={async (oldTag, newTag) => {
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (!(p.tags || []).some((t) => t.toLowerCase() === oldTag)) return p;
                const nextTags = Array.from(
                  new Set((p.tags || []).map((t) => (t.toLowerCase() === oldTag ? newTag : t)))
                );
                const next = { ...p, tags: nextTags };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) await putPhotosToDb(changed);
          }}
          onDeleteTag={async (tag) => {
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (!(p.tags || []).some((t) => t.toLowerCase() === tag)) return p;
                const next = {
                  ...p,
                  tags: (p.tags || []).filter((t) => t.toLowerCase() !== tag),
                };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) await putPhotosToDb(changed);
          }}
        />
      )}

      {healthOpen && (
        <LibraryHealthModal
          open={true}
          onClose={() => setHealthOpen(false)}
          photos={photos}
          onEmptyTrash={async () => {
            const trashIds = photosRef.current.filter((p) => p.del).map((p) => p.id);
            if (!trashIds.length) return 0;
            const trashSet = new Set(trashIds);
            setPhotos((prev) => prev.filter((p) => !trashSet.has(p.id)));
            await deletePhotosFromDb(trashIds);
            return trashIds.length;
          }}
          onRepairThumbs={async () => {
            const changed: PhotoItem[] = [];
            for (const p of photosRef.current) {
              if (p.del || isVideoMedia(p) || (p.thumbBlob && p.thumbSrc)) continue;
              const fallback = p.blob || p.ob;
              if (!fallback) continue;
              changed.push({
                ...p,
                thumbBlob: fallback,
                thumbSrc: p.src || URL.createObjectURL(fallback),
              });
            }
            if (changed.length) {
              const map = new Map(changed.map((c) => [c.id, c]));
              setPhotos((prev) => prev.map((p) => map.get(p.id) || p));
              await putPhotosToDb(changed);
            }
            return { repaired: changed.length };
          }}
        />
      )}

      <RatingsFilterModal
        open={ratingsOpen}
        onClose={() => setRatingsOpen(false)}
        photos={photos}
        ratings={photoRatings}
        notes={photoNotes}
        selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
        onBatchRate={(ids, stars) => {
          const next = { ...photoRatings };
          for (const id of ids) {
            if (stars <= 0) delete next[id];
            else next[id] = stars;
          }
          setPhotoRatings(next);
          void kvSet('bw-photo-ratings', { ratings: next, notes: photoNotes });
        }}
        onSetNote={(photoId, note) => {
          const next = { ...photoNotes };
          if (!note.trim()) delete next[photoId];
          else next[photoId] = note.trim();
          setPhotoNotes(next);
          void kvSet('bw-photo-ratings', { ratings: photoRatings, notes: next });
        }}
        onOpenPhoto={openInMainOpener}
      />

      {batchResizeOpen && (
        <BatchResizeModal
          open={true}
          onClose={() => setBatchResizeOpen(false)}
          photos={photos}
          folders={folderNames}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onSaveCopies={async (entries) => {
            const files: File[] = [];
            const folderMap: Record<string, string> = {};
            const dateTakenMap: Record<string, number> = {};
            for (const e of entries) {
              files.push(e.file);
              const k = `${e.file.name.toLowerCase()}|${e.file.size}|${e.file.lastModified || 0}`;
              folderMap[k] = e.folder;
              dateTakenMap[k] = e.dateMs;
            }
            const res = await handleImportFiles(files, {
              folderMap,
              dateTakenMap,
              fastMode: true,
            });
            return res.added;
          }}
        />
      )}

      {gifMakerOpen && (
        <GifMakerModal
          open={true}
          onClose={() => setGifMakerOpen(false)}
          photos={photos}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
        />
      )}

      <HistogramModal
        open={histogramOpen}
        onClose={() => setHistogramOpen(false)}
        photos={photos}
        selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
      />

      <BeforeAfterModal
        open={beforeAfterOpen}
        onClose={() => setBeforeAfterOpen(false)}
        photos={photos}
        selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
      />

      {locationTaggerOpen && (
        <LocationTaggerModal
          open={true}
          onClose={() => setLocationTaggerOpen(false)}
          photos={photos}
          folders={folderNames}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onApplyLocation={async (ids, place, lat, lng) => {
            const idSet = new Set(ids);
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (!idSet.has(p.id)) return p;
                const next: PhotoItem = {
                  ...p,
                  place,
                  exif: {
                    ...p.exif,
                    lat,
                    lng,
                  },
                };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) await putPhotosToDb(changed);
          }}
        />
      )}

      <CatalogExportModal
        open={catalogExportOpen}
        onClose={() => setCatalogExportOpen(false)}
        photos={photos}
        ratings={photoRatings}
        notes={photoNotes}
      />

      {albumManagerOpen && (
        <AlbumManagerModal
          open={true}
          onClose={() => setAlbumManagerOpen(false)}
          photos={photos}
          folders={folderNames}
          onRenameAlbum={async (oldName, newName) => {
            if (!newName || oldName === newName) return;
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (p.folder !== oldName) return p;
                const next = { ...p, folder: newName };
                changed.push(next);
                return next;
              })
            );
            setCustomFolders((prev) =>
              Array.from(new Set(prev.map((f) => (f === oldName ? newName : f))))
            );
            if (currentFolder === oldName) setCurrentFolder(newName);
            if (changed.length) await putPhotosToDb(changed);
          }}
          onMergeAlbums={async (source, target) => {
            if (!source || !target || source === target) return;
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (p.folder !== source) return p;
                const next = { ...p, folder: target };
                changed.push(next);
                return next;
              })
            );
            setCustomFolders((prev) => prev.filter((f) => f !== source));
            if (currentFolder === source) setCurrentFolder(target);
            if (changed.length) await putPhotosToDb(changed);
          }}
          onTrashAlbum={async (name) => {
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (p.folder !== name || p.del) return p;
                const next = { ...p, del: true };
                changed.push(next);
                return next;
              })
            );
            setCustomFolders((prev) => prev.filter((f) => f !== name));
            if (currentFolder === name) setView('folders');
            if (changed.length) await putPhotosToDb(changed);
          }}
        />
      )}

      <LoupeModal
        open={loupeOpen}
        onClose={() => setLoupeOpen(false)}
        photos={photos}
        selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
      />

      <CarouselSlicerModal
        open={slicerOpen}
        onClose={() => setSlicerOpen(false)}
        photos={photos}
        selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
      />

      <WallpaperPreviewModal
        open={wallpaperOpen}
        onClose={() => setWallpaperOpen(false)}
        photos={photos}
        selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
      />

      {captionOpen && (
        <CaptionStudioModal
          open={true}
          onClose={() => setCaptionOpen(false)}
          photos={photos}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onSaveCopy={async (file, folder, dateMs) => {
            const k = `${file.name.toLowerCase()}|${file.size}|${file.lastModified || 0}`;
            await handleImportFiles([file], {
              folderMap: { [k]: folder },
              dateTakenMap: { [k]: dateMs },
              fastMode: true,
            });
          }}
        />
      )}

      <LibraryLogModal
        open={libraryLogOpen}
        onClose={() => setLibraryLogOpen(false)}
        photos={photos}
        onOpenBackup={() => setExportOpen(true)}
      />

      {collageOpen && (
        <CollageMakerModal
          open={true}
          onClose={() => setCollageOpen(false)}
          photos={photos}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onSaveCopy={async (file, folder, dateMs) => {
            const k = `${file.name.toLowerCase()}|${file.size}|${file.lastModified || 0}`;
            await handleImportFiles([file], {
              folderMap: { [k]: folder },
              dateTakenMap: { [k]: dateMs },
              fastMode: true,
            });
          }}
        />
      )}

      {pdfBookOpen && (
        <PdfBookModal
          open={true}
          onClose={() => setPdfBookOpen(false)}
          photos={photos}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
        />
      )}

      {burstFinderOpen && (
        <BurstFinderModal
          open={true}
          onClose={() => setBurstFinderOpen(false)}
          photos={photos}
          onTrashIds={async (ids) => {
            const idSet = new Set(ids);
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (!idSet.has(p.id) || p.del) return p;
                const next = { ...p, del: true };
                changed.push(next);
                return next;
              })
            );
            if (changed.length) await putPhotosToDb(changed);
          }}
        />
      )}

      {cameraInsightsOpen && (
        <CameraInsightsModal
          open={true}
          onClose={() => setCameraInsightsOpen(false)}
          photos={photos}
          onBatchAction={async (ids, action) => {
            const idSet = new Set(ids);
            const changed: PhotoItem[] = [];
            setPhotos((prev) =>
              prev.map((p) => {
                if (!idSet.has(p.id)) return p;
                const next = {
                  ...p,
                  fav: action.fav !== undefined ? action.fav : p.fav,
                  folder: action.folder !== undefined ? action.folder : p.folder,
                };
                changed.push(next);
                return next;
              })
            );
            if (action.folder) {
              setCustomFolders((prev) =>
                prev.includes(action.folder!) ? prev : [...prev, action.folder!]
              );
            }
            if (changed.length) await putPhotosToDb(changed);
          }}
        />
      )}

      {smartRulesOpen && (
        <SmartRulesModal
          open={true}
          onClose={() => setSmartRulesOpen(false)}
          photos={photos}
          onApplyUpdates={async (updates) => {
            const byId = new Map(updates.map((u) => [u.id, u]));
            const changed: PhotoItem[] = [];
            const newFolders = new Set<string>();
            setPhotos((prev) =>
              prev.map((p) => {
                const u = byId.get(p.id);
                if (!u) return p;
                const nextTags = u.addTag
                  ? Array.from(new Set([...(p.tags || []), u.addTag]))
                  : p.tags;
                if (u.folder) newFolders.add(u.folder);
                const next: PhotoItem = {
                  ...p,
                  folder: u.folder !== undefined ? u.folder : p.folder,
                  tags: nextTags,
                  fav: u.fav !== undefined ? u.fav : p.fav,
                  archived: u.archived !== undefined ? u.archived : p.archived,
                };
                changed.push(next);
                return next;
              })
            );
            if (newFolders.size > 0) {
              setCustomFolders((prev) => Array.from(new Set([...prev, ...newFolders])));
            }
            if (changed.length) await putPhotosToDb(changed);
          }}
        />
      )}

      {colorPopOpen && (
        <ColorPopModal
          open={true}
          onClose={() => setColorPopOpen(false)}
          photos={photos}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onSaveCopy={async (file, folder, dateMs) => {
            const k = `${file.name.toLowerCase()}|${file.size}|${file.lastModified || 0}`;
            await handleImportFiles([file], {
              folderMap: { [k]: folder },
              dateTakenMap: { [k]: dateMs },
              fastMode: true,
            });
          }}
        />
      )}

      <WifiSyncModal open={wifiSyncOpen} onClose={() => setWifiSyncOpen(false)} />

      {fixDatesOpen && (
        <FixDatesModal
          open={true}
          onClose={() => setFixDatesOpen(false)}
          photos={photos}
          folders={folderNames}
          selectedIds={selectedIds.size > 0 ? selectedIds : undefined}
          onAutoRescanFlagged={handleAutoRescanFlagged}
          onBatchSetDate={handleBatchSetDate}
        />
      )}

      {albumOptionsName &&
        (() => {
          const orderedNames = folderSummaries.map((x) => x.name);
          const idx = orderedNames.indexOf(albumOptionsName);
          const targetSummary = folderSummaries.find((x) => x.name === albumOptionsName);
          const isPinned = pinnedFolders.includes(albumOptionsName);
          const moveAlbum = (delta: -1 | 1) => {
            const targetIdx = idx + delta;
            if (idx < 0 || targetIdx < 0 || targetIdx >= orderedNames.length) return;
            const nextOrder = [...orderedNames];
            const [moved] = nextOrder.splice(idx, 1);
            nextOrder.splice(targetIdx, 0, moved);
            updateAlbumPrefs(pinnedFolders, nextOrder, folderCovers);
          };
          return (
            <AlbumCoverModal
              open={true}
              albumName={albumOptionsName}
              items={targetSummary?.items || []}
              currentCoverId={folderCovers[albumOptionsName]}
              isPinned={isPinned}
              canMoveLeft={idx > 0}
              canMoveRight={idx >= 0 && idx < orderedNames.length - 1}
              onClose={() => setAlbumOptionsName(null)}
              onTogglePin={() => {
                const nextPinned = isPinned
                  ? pinnedFolders.filter((n) => n !== albumOptionsName)
                  : [albumOptionsName, ...pinnedFolders];
                updateAlbumPrefs(nextPinned, folderOrder, folderCovers);
              }}
              onMoveLeft={() => moveAlbum(-1)}
              onMoveRight={() => moveAlbum(1)}
              onSelectCover={(photoId) => {
                const nextCovers = { ...folderCovers };
                if (photoId === null) delete nextCovers[albumOptionsName];
                else nextCovers[albumOptionsName] = photoId;
                updateAlbumPrefs(pinnedFolders, folderOrder, nextCovers);
              }}
            />
          );
        })()}

      {/* Hidden fallback directory picker for Upload All on browsers without showDirectoryPicker */}
      <input
        ref={uploadAllDirInputRef}
        type="file"
        {...({ webkitdirectory: '' } as InputHTMLAttributes<HTMLInputElement>)}
        multiple
        className="hidden"
        onChange={(e) => {
          const fl = e.target.files;
          if (fl && fl.length > 0) {
            uploadAllCancelRef.current = false;
            const discovered = discoverItemsFromFileList(fl, false);
            void runUploadAllWithDiscovered(
              discovered.items,
              discovered.albums,
              discovered.rootLabel
            );
          }
          e.target.value = '';
        }}
      />

      {/* Floating Upload All Progress / Summary Card */}
      {(uploadAllState.active || uploadAllState.summary || uploadAllState.error) && (
        <div className="fixed right-4 bottom-24 z-[65] w-[min(360px,calc(100vw-32px))] rounded-2xl border border-[#2d8cff]/40 bg-[#0d1016]/95 p-4 text-[var(--tx)] shadow-2xl backdrop-blur-xl md:bottom-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {uploadAllState.active ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#2d8cff]" />
              ) : uploadAllState.error ? (
                <X className="h-4 w-4 shrink-0 text-rose-400" />
              ) : (
                <Check className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">
                  {uploadAllState.active
                    ? uploadAllState.phase || 'Uploading gallery…'
                    : uploadAllState.error
                      ? 'Upload All failed'
                      : uploadAllState.phase || 'Upload All complete'}
                </div>
                {uploadAllState.active && uploadAllState.currentName && (
                  <div className="truncate text-[11px] text-[var(--tx2)]">
                    {uploadAllState.currentName}
                  </div>
                )}
              </div>
            </div>

            {uploadAllState.active ? (
              <button
                onClick={() => {
                  uploadAllCancelRef.current = true;
                }}
                className="shrink-0 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-rose-500/25 hover:text-rose-200"
              >
                Stop
              </button>
            ) : (
              <button
                onClick={() =>
                  setUploadAllState({
                    active: false,
                    phase: '',
                    done: 0,
                    total: 0,
                    currentName: '',
                    summary: null,
                    error: null,
                  })
                }
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[var(--tx2)] hover:bg-white/20 hover:text-white"
                aria-label="Dismiss upload summary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {uploadAllState.active && (
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#2d8cff] transition-all duration-200"
                  style={{
                    width: `${
                      uploadAllState.total > 0
                        ? Math.min(100, Math.round((uploadAllState.done / uploadAllState.total) * 100))
                        : 25
                    }%`,
                  }}
                />
              </div>
              {uploadAllState.total > 0 && (
                <div className="font-mono-num mt-1.5 flex justify-between text-[11px] text-[var(--tx2)]">
                  <span>
                    {Math.round((uploadAllState.done / uploadAllState.total) * 100)}%
                  </span>
                  <span>
                    {uploadAllState.done} / {uploadAllState.total}
                  </span>
                </div>
              )}
            </div>
          )}

          {uploadAllState.error && !uploadAllState.active && (
            <p className="mt-2 text-[11px] text-rose-200">{uploadAllState.error}</p>
          )}

          {uploadAllState.summary && !uploadAllState.active && (
            <p className="mt-2 text-[11px] text-[var(--tx2)]">
              Added <strong className="text-white">{uploadAllState.summary.added}</strong> new{' '}
              {uploadAllState.summary.added === 1 ? 'item' : 'items'}
              {uploadAllState.summary.skipped > 0
                ? ` · ${uploadAllState.summary.skipped} already saved`
                : ''}
              {uploadAllState.summary.failed > 0
                ? ` · ${uploadAllState.summary.failed} skipped`
                : ''}
              .
            </p>
          )}
        </div>
      )}

      {/* Themes & DIY Builder Modal */}
      <ThemeModal
        open={themeOpen}
        activeThemeKey={themeKey}
        diyTheme={diyTheme}
        gifBgBlob={gifBgBlob}
        gifOptions={gifOptions}
        onClose={() => setThemeOpen(false)}
        onSelectTheme={(k) => setThemeKey(k)}
        onSaveDiyTheme={(custom) => {
          setDiyTheme(custom);
          setThemeKey('diy');
        }}
        onSelectGifBg={(file) => {
          setGifBgBlob(file);
          void kvSet('gifbg', file);
          setThemeKey('gif');
        }}
        onUpdateGifOptions={(patch) => setGifOptions((prev) => ({ ...prev, ...patch }))}
      />

      {/* Collections Tools, Stats & Places Map Panel */}
      <CollectionsPanel
        tab={panelTab}
        photos={photos}
        albums={albums}
        shortcuts={shortcuts}
        homeFolder={homeFolder}
        currentFolder={view === 'folder' ? currentFolder : 'Photos'}
        showLayoutBar={showLayoutBar}
        showTitleFilter={showTitleFilter}
        layoutMode={layoutMode}
        onClose={() => setPanelTab(null)}
        onSwitchTab={(t) => setPanelTab(t)}
        onCycleLayout={() =>
          setLayoutMode((m) =>
            m === 'comfortable' ? 'compact' : m === 'compact' ? 'large' : 'comfortable'
          )
        }
        onStartSelect={() => setSelectMode(true)}
        onToggleLayoutBar={() => setShowLayoutBar((v) => !v)}
        onToggleTitleFilter={() => setShowTitleFilter((v) => !v)}
        onAddAlbum={(a) => setAlbums((prev) => [...prev, a])}
        onDeleteAlbum={(idx) => setAlbums((prev) => prev.filter((_, i) => i !== idx))}
        onApplyAlbum={(a) => {
          const matches = livePhotos.filter((p) => matchAlbumQuery(p, a.query));
          setSearchResult({
            q: a.query,
            label: a.name,
            ids: new Set(matches.map((p) => p.id)),
            ans: '',
            ai: false,
          });
          setView('photos');
        }}
        onAddShortcut={(name) => setShortcuts((prev) => [...prev, name])}
        onDeleteShortcut={(idx) => setShortcuts((prev) => prev.filter((_, i) => i !== idx))}
        onSetHomeFolder={(f) => setHomeFolder(f)}
        onStartSlideshow={() => {
          const arr = displayedPhotos.length ? displayedPhotos : livePhotos;
          if (arr.length) {
            setSlideshowActive(true);
            openInMainOpener(arr, 0);
          }
        }}
        onOpenPhoto={(photoId) => {
          const idx = livePhotos.findIndex((p) => p.id === photoId);
          if (idx >= 0) openInMainOpener(livePhotos, idx);
        }}
        onAnalyzeLibrary={() => void analyzeLibrary()}
      />

      {/* Photos View Settings Screen */}
      <PhotosViewModal
        open={photosViewOpen}
        layoutMode={layoutMode}
        zoomMode={zoomMode}
        stackSimilar={stackSimilar}
        sortMode={sortMode}
        onClose={() => setPhotosViewOpen(false)}
        onSelectLayoutChoice={(choice: PhotosLayoutChoice) => {
          if (choice === 'comfortable') {
            setLayoutMode('large');
            setZoomMode('day');
          } else if (choice === 'day') {
            setLayoutMode('comfortable');
            setZoomMode('day');
          } else {
            setLayoutMode('compact');
            setZoomMode('month');
          }
        }}
        onToggleStackSimilar={(enabled) => setStackSimilar(enabled)}
        onOpenSortSheet={() => setSortSheetOpen(true)}
      />

      {/* Sort by Bottom Sheet */}
      <SortBySheet
        open={sortSheetOpen}
        value={sortMode}
        onSelect={(mode) => setSortMode(mode)}
        onClose={() => setSortSheetOpen(false)}
      />

      {/* Add to Album & Create from Selection Sheets */}
      <AddToAlbumModal
        open={addToAlbumOpen}
        selectedCount={selectedIds.size}
        folders={folderNames}
        onClose={() => setAddToAlbumOpen(false)}
        onSelectFolder={handleAddSelectedToAlbum}
      />

      <CreateFromSelectionModal
        open={createModalOpen}
        selectedCount={selectedIds.size}
        creatingCollage={creatingCollage}
        onClose={() => setCreateModalOpen(false)}
        onCreateCollage={() => void handleCreateCollageFromSelected()}
        onStartReel={() => {
          if (selectedPhotos.length) {
            setReelState({ photos: selectedPhotos, title: 'Selected Highlights' });
          }
        }}
        onStartSlideshow={() => {
          if (selectedPhotos.length) {
            setSlideshowActive(true);
            openInMainOpener(selectedPhotos, 0);
          }
        }}
        onAddToAlbum={() => setAddToAlbumOpen(true)}
      />

      {/* Highlights Reel Overlay */}
      {reelState && (
        <ReelOverlay
          photos={reelState.photos}
          title={reelState.title}
          onClose={() => setReelState(null)}
          onOpenInOpener={(list, idx) => openInMainOpener(list, idx)}
        />
      )}
      </div>
    </MotionConfig>
  );
}
