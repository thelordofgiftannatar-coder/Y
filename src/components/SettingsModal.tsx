import {
  ChevronRight,
  CopyCheck,
  Download,
  FolderPlus,
  LayoutGrid,
  Loader2,
  MapPin,
  Monitor,
  Palette,
  PieChart,
  Settings,
  ShieldCheck,
  Upload,
  UploadCloud,
  Users,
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
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Icon className="h-4 w-4" />
        )}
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
}: SettingsModalProps) {
  if (!open) return null;

  const runAndClose = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/75 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => onClose()}
    >
      <div
        className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-white/10 bg-[#0d0e12] p-5 pb-[max(22px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.08] ring-1 ring-white/10">
              <Settings className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Settings</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Uploads, folders, storage &amp; preferences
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

        <div className="space-y-4">
          <section className="space-y-2">
            <div className="px-1 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              Import &amp; Storage
            </div>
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
            <SettingRow
              icon={Upload}
              title="Upload"
              subtitle="Import selected photos or videos"
              onClick={() => runAndClose(onOpenImport)}
            />
            <SettingRow
              icon={FolderPlus}
              title="Add folder"
              subtitle="Create album or open a PC folder"
              onClick={() => runAndClose(onOpenAddFolder)}
            />
            <SettingRow
              icon={ShieldCheck}
              title="THANE OF JUSTICE"
              subtitle="Automatic internal storage photo access"
              onClick={() => runAndClose(onOpenThane)}
            />
          </section>

          <section className="space-y-2">
            <div className="px-1 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              Gallery &amp; App
            </div>
            <SettingRow
              icon={Users}
              title="Profiles"
              subtitle="Manage profiles &amp; default opener"
              onClick={() => runAndClose(onOpenProfiles)}
            />
            <SettingRow
              icon={Palette}
              title="Theme"
              subtitle="Colors, dark surface &amp; background"
              onClick={() => runAndClose(onOpenTheme)}
            />
            <SettingRow
              icon={LayoutGrid}
              title="Photos view"
              subtitle="Grid density, aspect ratio &amp; stacking"
              onClick={() => runAndClose(onOpenPhotosView)}
            />
            {isInstallable ? (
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
            )}
          </section>

          <section className="space-y-2">
            <div className="px-1 text-[10px] font-semibold tracking-wider text-[var(--tx2)] uppercase">
              Tools
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => runAndClose(onFindDuplicates)}
                className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-[var(--tx)] transition hover:bg-white/[0.08]"
              >
                <CopyCheck className="h-3.5 w-3.5 text-[#7ab8ff]" />
                <span>Duplicates</span>
              </button>
              <button
                onClick={() => runAndClose(onOpenStats)}
                className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-[var(--tx)] transition hover:bg-white/[0.08]"
              >
                <PieChart className="h-3.5 w-3.5 text-[#7ab8ff]" />
                <span>Stats</span>
              </button>
              <button
                onClick={() => runAndClose(onOpenToolsPanel)}
                className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-[var(--tx)] transition hover:bg-white/[0.08]"
              >
                <Settings className="h-3.5 w-3.5 text-[#7ab8ff]" />
                <span>Collections</span>
              </button>
              <button
                onClick={() => runAndClose(onOpenMap)}
                className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-xs font-medium text-[var(--tx)] transition hover:bg-white/[0.08]"
              >
                <MapPin className="h-3.5 w-3.5 text-[#7ab8ff]" />
                <span>Places map</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
