import { useState } from 'react';
import {
  Activity,
  ArchiveRestore,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Camera,
  ChevronRight,
  Columns3,
  CopyCheck,
  Crop,
  Download,
  EyeOff,
  FileSpreadsheet,
  Film,
  Filter,
  FolderArchive,
  FolderCog,
  FolderPlus,
  FolderSync,
  FolderTree,
  Gauge,
  History,
  Layers,
  LayoutGrid,
  Loader2,
  MapPin,
  Monitor,
  Palette,
  PieChart,
  Play,
  Power,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShieldEllipsis,
  Smartphone,
  Sparkles,
  SplitSquareHorizontal,
  Stamp,
  Tag,
  Type,
  Upload,
  UploadCloud,
  Users,
  Wand2,
  Wifi,
  X,
} from 'lucide-react';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  uploadAllActive: boolean;
  uploadAllDone: number;
  uploadAllTotal: number;
  isInstallable: boolean;
  isInstalled: boolean;
  onUploadAll: () => void;
  onOpenImport: () => void;
  onOpenAddFolder: () => void;
  onOpenThane: () => void;
  onOpenProfiles: () => void;
  onOpenTheme: () => void;
  onOpenPhotosView: () => void;
  onOpenWindowsOpener: () => void;
  onInstallApp: () => void;
  onOpenStats: () => void;
  onOpenToolsPanel: () => void;
  onOpenMap: () => void;
  onFindDuplicates: () => void;
  autoWatchEnabled: boolean;
  autoWatchSupported: boolean;
  onToggleAutoWatch: (enabled: boolean) => void;
  backgroundModeEnabled: boolean;
  onToggleBackgroundMode: (enabled: boolean) => void;
  startOnLoginEnabled: boolean;
  onToggleStartOnLogin: (enabled: boolean) => void;
  onOpenExportBackup: () => void;
  onOpenImportBackup: () => void;
  onOpenWifiSync: () => void;
  onOpenFixDates: () => void;
  onOpenBatchOrganize: () => void;
  onOpenCleaner: () => void;
  onOpenEncryptedVault: () => void;
  onOpenSlideshow: () => void;
  onOpenOptimizer: () => void;
  onOpenWatermark: () => void;
  onOpenPrivacyStripper: () => void;
  onOpenColorExplorer: () => void;
  onOpenTimeMachine: () => void;
  onOpenContactSheet: () => void;
  onOpenTagManager: () => void;
  onOpenLibraryHealth: () => void;
  onOpenRatingsFilter: () => void;
  onOpenBatchResize: () => void;
  onOpenGifMaker: () => void;
  onOpenHistogram: () => void;
  onOpenBeforeAfter: () => void;
  onOpenLocationTagger: () => void;
  onOpenCatalogExport: () => void;
  onOpenAlbumManager: () => void;
  onOpenLoupe: () => void;
  onOpenSlicer: () => void;
  onOpenWallpaper: () => void;
  onOpenCaption: () => void;
  onOpenLibraryLog: () => void;
  onOpenCollage: () => void;
  onOpenPdfBook: () => void;
  onOpenBurstFinder: () => void;
  onOpenCameraInsights: () => void;
  onOpenSmartRules: () => void;
  onOpenColorPop: () => void;
}

interface SettingRowProps {
  icon: typeof Settings;
  title: string;
  subtitle?: string;
  accent?: boolean;
  loading?: boolean;
  badge?: string;
  onClick: () => void;
}

function SettingRow({
  icon: Icon,
  title,
  subtitle,
  accent,
  loading,
  badge,
  onClick,
}: SettingRowProps) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3.5 rounded-2xl border px-3.5 py-3 text-left transition ${
        accent
          ? 'border-[#2d8cff]/40 bg-[#2d8cff]/12 hover:bg-[#2d8cff]/22'
          : 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.08]'
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          accent ? 'bg-[#2d8cff] text-white' : 'bg-white/[0.08] text-[#7ab8ff]'
        }`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[13px] font-semibold text-white">{title}</span>
          {badge && (
            <span className="font-mono-num rounded-full bg-[#2d8cff]/20 px-2 py-0.5 text-[10px] font-semibold text-[#7ab8ff]">
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <div className="mt-0.5 truncate text-[11px] text-[var(--tx2)]">{subtitle}</div>
        )}
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--tx2)]" />
    </button>
  );
}

export function SettingsModal({
  open,
  onClose,
  uploadAllActive,
  uploadAllDone,
  uploadAllTotal,
  isInstallable,
  isInstalled,
  onUploadAll,
  onOpenImport,
  onOpenAddFolder,
  onOpenThane,
  onOpenProfiles,
  onOpenTheme,
  onOpenPhotosView,
  onOpenWindowsOpener,
  onInstallApp,
  onOpenStats,
  onOpenToolsPanel,
  onOpenMap,
  onFindDuplicates,
  autoWatchEnabled,
  autoWatchSupported,
  onToggleAutoWatch,
  backgroundModeEnabled,
  onToggleBackgroundMode,
  startOnLoginEnabled,
  onToggleStartOnLogin,
  onOpenExportBackup,
  onOpenImportBackup,
  onOpenWifiSync,
  onOpenFixDates,
  onOpenBatchOrganize,
  onOpenCleaner,
  onOpenEncryptedVault,
  onOpenSlideshow,
  onOpenOptimizer,
  onOpenWatermark,
  onOpenPrivacyStripper,
  onOpenColorExplorer,
  onOpenTimeMachine,
  onOpenContactSheet,
  onOpenTagManager,
  onOpenLibraryHealth,
  onOpenRatingsFilter,
  onOpenBatchResize,
  onOpenGifMaker,
  onOpenHistogram,
  onOpenBeforeAfter,
  onOpenLocationTagger,
  onOpenCatalogExport,
  onOpenAlbumManager,
  onOpenLoupe,
  onOpenSlicer,
  onOpenWallpaper,
  onOpenCaption,
  onOpenLibraryLog,
  onOpenCollage,
  onOpenPdfBook,
  onOpenBurstFinder,
  onOpenCameraInsights,
  onOpenSmartRules,
  onOpenColorPop,
}: SettingsModalProps) {
  const [search, setSearch] = useState('');

  if (!open) return null;

  const q = search.trim().toLowerCase();
  const matches = (...terms: string[]) =>
    !q || terms.some((t) => t.toLowerCase().includes(q));

  const runAndClose = (fn: () => void) => {
    setSearch('');
    onClose();
    fn();
  };

  const toolItems: Array<{
    key: string;
    label: string;
    keywords: string;
    icon: typeof Settings;
    iconClass?: string;
    action: () => void;
  }> = [
    { key: 'backup', label: 'Backup (.zip)', keywords: 'export zip archive save', icon: FolderArchive, action: onOpenExportBackup },
    { key: 'restore', label: 'Restore (.zip)', keywords: 'import zip backup recover', icon: ArchiveRestore, action: onOpenImportBackup },
    { key: 'rename', label: 'Rename & Sort', keywords: 'batch rename organize year month', icon: FolderTree, action: onOpenBatchOrganize },
    { key: 'dates', label: 'Fix dates', keywords: 'exif timestamp missing clock', icon: CalendarClock, action: onOpenFixDates },
    { key: 'cleaner', label: 'Cleaner', keywords: 'blur blurry screenshots low-res delete', icon: Sparkles, action: onOpenCleaner },
    { key: 'optimizer', label: 'Optimize size', keywords: 'compress re-encode webp jpeg shrink', icon: Gauge, action: onOpenOptimizer },
    { key: 'vault', label: 'Locked Vault', keywords: 'encrypt aes password bwvault private', icon: ShieldEllipsis, iconClass: 'text-emerald-400', action: onOpenEncryptedVault },
    { key: 'privacy', label: 'Privacy Stripper', keywords: 'exif gps strip metadata remove location', icon: EyeOff, iconClass: 'text-amber-400', action: onOpenPrivacyStripper },
    { key: 'watermark', label: 'Watermark & Frame', keywords: 'polaroid border stamp signature copyright', icon: Stamp, action: onOpenWatermark },
    { key: 'print', label: 'Contact Sheet', keywords: 'print pdf png grid poster', icon: Printer, action: onOpenContactSheet },
    { key: 'tags', label: 'Tag Manager', keywords: 'tags merge rename labels', icon: Tag, action: onOpenTagManager },
    { key: 'ratings', label: 'Ratings & Notes', keywords: 'stars 5-star filter notes portrait landscape gps', icon: Filter, iconClass: 'text-amber-300', action: onOpenRatingsFilter },
    { key: 'colors', label: 'Color Explorer', keywords: 'palette mood red blue green dark', icon: Palette, iconClass: 'text-fuchsia-400', action: onOpenColorExplorer },
    { key: 'timemachine', label: 'Time Machine', keywords: 'on this day memories year review heatmap', icon: CalendarDays, action: onOpenTimeMachine },
    { key: 'slideshow', label: 'Slideshow', keywords: 'screensaver ken burns music fullscreen', icon: Play, action: onOpenSlideshow },
    { key: 'health', label: 'Health Audit', keywords: 'storage quota repair thumbs trash integrity', icon: Activity, iconClass: 'text-emerald-400', action: onOpenLibraryHealth },
    { key: 'dupes', label: 'Duplicates', keywords: 'same exact similar copy', icon: CopyCheck, action: onFindDuplicates },
    { key: 'stats', label: 'Stats', keywords: 'charts analytics counts size', icon: PieChart, action: onOpenStats },
    { key: 'collections', label: 'Collections', keywords: 'smart albums tools', icon: Settings, action: onOpenToolsPanel },
    { key: 'map', label: 'Places map', keywords: 'gps location map pins', icon: MapPin, action: onOpenMap },
    { key: 'resize', label: 'Crop & Resize', keywords: 'batch resize wallpaper 16:9 9:16 square', icon: Crop, action: onOpenBatchResize },
    { key: 'gif', label: 'Stop-Motion', keywords: 'gif webm animation loop boomerang fps', icon: Film, iconClass: 'text-indigo-400', action: onOpenGifMaker },
    { key: 'histogram', label: 'Histogram', keywords: 'rgb exposure brightness palette hex', icon: BarChart3, action: onOpenHistogram },
    { key: 'split', label: 'Before / After', keywords: 'split slider compare original compressed', icon: SplitSquareHorizontal, action: onOpenBeforeAfter },
    { key: 'gps', label: 'GPS Tagger', keywords: 'location city coordinates latitude longitude', icon: MapPin, iconClass: 'text-emerald-400', action: onOpenLocationTagger },
    { key: 'catalog', label: 'Export CSV/JSON', keywords: 'spreadsheet catalog metadata index report', icon: FileSpreadsheet, action: onOpenCatalogExport },
    { key: 'albums', label: 'Album Manager', keywords: 'merge rename delete folder albums', icon: FolderCog, action: onOpenAlbumManager },
    { key: 'loupe', label: 'Focus Loupe', keywords: 'magnify zoom pixel eyedropper hex rgb', icon: Search, action: onOpenLoupe },
    { key: 'slicer', label: 'Carousel Slicer', keywords: 'panorama split instagram slides swipe', icon: Columns3, action: onOpenSlicer },
    { key: 'wallpaper', label: 'Wallpaper Studio', keywords: 'phone lock screen desktop monitor ultrawide', icon: Smartphone, action: onOpenWallpaper },
    { key: 'caption', label: 'Caption Studio', keywords: 'meme text overlay title bar pill', icon: Type, action: onOpenCaption },
    { key: 'log', label: 'Backup Log', keywords: 'reminder history summary saved', icon: History, iconClass: 'text-emerald-400', action: onOpenLibraryLog },
    { key: 'collage', label: 'Collage Maker', keywords: 'grid stitch multi photo layout png', icon: LayoutGrid, action: onOpenCollage },
    { key: 'pdfbook', label: 'PDF Photo Book', keywords: 'album print book export pages pdf', icon: BookOpen, action: onOpenPdfBook },
    { key: 'burst', label: 'Burst Cleaner', keywords: 'rapid sequence sharp best frame clean', icon: Layers, iconClass: 'text-amber-300', action: onOpenBurstFinder },
    { key: 'gear', label: 'Camera & Gear', keywords: 'exif lens iso aperture focal megapixel stats', icon: Camera, action: onOpenCameraInsights },
    { key: 'rules', label: 'Smart Auto-Rules', keywords: 'automation if then sort organize tags', icon: Wand2, iconClass: 'text-emerald-400', action: onOpenSmartRules },
    { key: 'colorpop', label: 'Bokeh & Color Pop', keywords: 'blur portrait depth splash duotone filter', icon: Sparkles, iconClass: 'text-fuchsia-400', action: onOpenColorPop },
  ].filter((t) => matches(t.label, t.keywords));

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => onClose()}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10">
              <Settings className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Settings</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                All uploads, sync, editing &amp; power tools
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] transition hover:bg-white/[0.15] hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Instant Settings Search */}
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tx2)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tools & settings…"
            className="w-full rounded-xl border border-white/10 bg-black/50 py-2 pr-8 pl-9 text-xs text-white outline-none focus:border-[#2d8cff]"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--tx2)] hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="space-y-4">
          {(matches('Upload All Photos', 'import', 'photos') ||
            matches('Upload', 'video') ||
            matches('Add folder', 'album') ||
            matches('THANE OF JUSTICE', 'storage', 'permission') ||
            matches('Wi-Fi Sync', 'phone', 'lan') ||
            matches('Auto-Watch Folders', 'live', 'pc') ||
            matches('Background Upload Mode', 'tray', 'background', 'awake', 'leave', 'close') ||
            matches('Start with Windows', 'boot', 'login', 'startup')) && (
            <section className="space-y-2">
              <div className="px-1 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                Import &amp; Sync
              </div>
              {matches('Upload All Photos', 'import', 'photos') && (
                <SettingRow
                  icon={UploadCloud}
                  title="Upload All Photos"
                  subtitle="Photos only — ignores all videos"
                  accent
                  loading={uploadAllActive}
                  badge={
                    uploadAllActive
                      ? uploadAllTotal > 0
                        ? `${uploadAllDone}/${uploadAllTotal}`
                        : 'Scanning'
                      : undefined
                  }
                  onClick={() => runAndClose(onUploadAll)}
                />
              )}
              {matches('Upload', 'video') && (
                <SettingRow
                  icon={Upload}
                  title="Upload"
                  subtitle="Import selected photos or videos"
                  onClick={() => runAndClose(onOpenImport)}
                />
              )}
              {matches('Add folder', 'album') && (
                <SettingRow
                  icon={FolderPlus}
                  title="Add folder"
                  subtitle="Create album or open a PC folder"
                  onClick={() => runAndClose(onOpenAddFolder)}
                />
              )}
              {matches('THANE OF JUSTICE', 'storage', 'permission') && (
                <SettingRow
                  icon={ShieldCheck}
                  title="THANE OF JUSTICE"
                  subtitle="Automatic internal storage photo access"
                  onClick={() => runAndClose(onOpenThane)}
                />
              )}
              {matches('Wi-Fi Sync', 'phone', 'lan') && (
                <SettingRow
                  icon={Wifi}
                  title="Wi-Fi Sync (PC ↔ Phone)"
                  subtitle="Direct local transfer over Wi-Fi — no cloud"
                  onClick={() => runAndClose(onOpenWifiSync)}
                />
              )}
              {matches('Auto-Watch Folders', 'live', 'pc') && (
                <button
                  type="button"
                  onClick={() => {
                    if (autoWatchSupported) onToggleAutoWatch(!autoWatchEnabled);
                  }}
                  className={`flex w-full items-center gap-3.5 rounded-2xl border px-3.5 py-3 text-left transition ${
                    autoWatchSupported
                      ? 'border-white/[0.07] bg-white/[0.03] hover:bg-white/[0.08]'
                      : 'cursor-default border-white/[0.05] bg-white/[0.02] opacity-75'
                  }`}
                  role="switch"
                  aria-checked={autoWatchEnabled}
                  aria-disabled={!autoWatchSupported}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      autoWatchEnabled && autoWatchSupported
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-white/[0.08] text-[#7ab8ff]'
                    }`}
                  >
                    <FolderSync className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-white">
                      Auto-Watch Folders
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--tx2)]">
                      {autoWatchSupported
                        ? autoWatchEnabled
                          ? 'Silently importing new PC photos (ignores videos)'
                          : 'Watch PC photo folders for new photos automatically'
                        : 'Live folder sync runs inside the Windows 11 PC app'}
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                      autoWatchEnabled && autoWatchSupported ? 'bg-emerald-500' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                        autoWatchEnabled && autoWatchSupported ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              )}
              {matches('Background Upload Mode', 'tray', 'background', 'awake', 'leave', 'close') && (
                <button
                  type="button"
                  onClick={() => onToggleBackgroundMode(!backgroundModeEnabled)}
                  className="flex w-full items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-left transition hover:bg-white/[0.08]"
                  role="switch"
                  aria-checked={backgroundModeEnabled}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      backgroundModeEnabled
                        ? 'bg-[#2d8cff]/20 text-[#7ab8ff]'
                        : 'bg-white/[0.08] text-[var(--tx2)]'
                    }`}
                  >
                    <RefreshCw className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-white">
                      Background Upload Mode
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--tx2)]">
                      {autoWatchSupported
                        ? backgroundModeEnabled
                          ? 'Closing window keeps uploading & watching in tray'
                          : 'Closing window exits the app immediately'
                        : backgroundModeEnabled
                        ? 'Keeps screen awake & warns before leaving mid-upload'
                        : 'Normal sleep behavior during uploads'}
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                      backgroundModeEnabled ? 'bg-[#2d8cff]' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                        backgroundModeEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              )}
              {autoWatchSupported && matches('Start with Windows', 'boot', 'login', 'startup') && (
                <button
                  type="button"
                  onClick={() => onToggleStartOnLogin(!startOnLoginEnabled)}
                  className="flex w-full items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-left transition hover:bg-white/[0.08]"
                  role="switch"
                  aria-checked={startOnLoginEnabled}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      startOnLoginEnabled
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-white/[0.08] text-[#7ab8ff]'
                    }`}
                  >
                    <Power className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-white">
                      Start with Windows
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--tx2)]">
                      {startOnLoginEnabled
                        ? 'Launches silently in the system tray at login'
                        : 'Launch manually when needed'}
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
                      startOnLoginEnabled ? 'bg-emerald-500' : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                        startOnLoginEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              )}
            </section>
          )}

          {(matches('Profiles', 'account') ||
            matches('Theme', 'color', 'wallpaper', 'gif') ||
            matches('Photos view', 'grid', 'density', 'stacking') ||
            matches('Install App', 'Desktop Opener', 'Windows 11 Opener', 'github', 'zip')) && (
            <section className="space-y-2">
              <div className="px-1 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                Gallery &amp; App
              </div>
              {matches('Profiles', 'account') && (
                <SettingRow
                  icon={Users}
                  title="Profiles"
                  subtitle="Manage profiles &amp; default opener"
                  onClick={() => runAndClose(onOpenProfiles)}
                />
              )}
              {matches('Theme', 'color', 'wallpaper', 'gif') && (
                <SettingRow
                  icon={Palette}
                  title="Theme"
                  subtitle="Colors, dark surface &amp; background"
                  onClick={() => runAndClose(onOpenTheme)}
                />
              )}
              {matches('Photos view', 'grid', 'density', 'stacking') && (
                <SettingRow
                  icon={LayoutGrid}
                  title="Photos view"
                  subtitle="Grid density, aspect ratio &amp; stacking"
                  onClick={() => runAndClose(onOpenPhotosView)}
                />
              )}
              {matches('Install App', 'Desktop Opener', 'Windows 11 Opener', 'github', 'zip') &&
                (isInstallable ? (
                  <SettingRow
                    icon={Download}
                    title="Install App"
                    subtitle="Set as default Windows 11 photo opener"
                    onClick={() => runAndClose(onInstallApp)}
                  />
                ) : (
                  <SettingRow
                    icon={Monitor}
                    title={isInstalled ? 'Desktop Opener' : 'Windows 11 Opener'}
                    subtitle="Shortcuts, file opener &amp; GitHub zip"
                    onClick={() => runAndClose(onOpenWindowsOpener)}
                  />
                ))}
            </section>
          )}

          {toolItems.length > 0 && (
            <section className="space-y-2">
              <div className="px-1 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
                Tools ({toolItems.length})
              </div>
              <div className="grid grid-cols-2 gap-2">
                {toolItems.map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.key}
                      onClick={() => runAndClose(t.action)}
                      className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-left text-xs font-medium text-[var(--tx)] transition hover:bg-white/[0.08]"
                    >
                      <Icon className={`h-3.5 w-3.5 shrink-0 ${t.iconClass || 'text-[#7ab8ff]'}`} />
                      <span className="truncate">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
