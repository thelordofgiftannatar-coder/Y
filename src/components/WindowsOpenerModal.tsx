import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileImage,
  FolderOpen,
  Keyboard,
  Monitor,
  Play,
  UploadCloud,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isSupportedMediaFile } from '../utils/compression';

interface WindowsOpenerModalProps {
  open: boolean;
  onClose: () => void;
  onOpenLocalFiles: (files: File[]) => void;
  onOpenAddFolder: () => void;
  onStartSlideshow: () => void;
  onUploadAll?: () => void;
}

export function WindowsOpenerModal({
  open,
  onClose,
  onOpenLocalFiles,
  onOpenAddFolder,
  onStartSlideshow,
  onUploadAll,
}: WindowsOpenerModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showManualSteps, setShowManualSteps] = useState(false);
  const filePickerRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleOpenFileFromPc = async () => {
    const picker = (
      window as unknown as {
        showOpenFilePicker?: (opts?: unknown) => Promise<Array<{ getFile: () => Promise<File> }>>;
      }
    ).showOpenFilePicker;

    if (typeof picker === 'function') {
      try {
        const handles = await picker({
          multiple: true,
          types: [
            {
              description: 'Photos & Videos',
              accept: {
                'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.bmp', '.heic', '.heif'],
                'video/*': ['.mp4', '.webm', '.mov', '.m4v', '.mkv'],
              },
            },
          ],
        });
        const files = await Promise.all(handles.map((h) => h.getFile()));
        if (files.length > 0) {
          onOpenLocalFiles(files);
          onClose();
          return;
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }
    filePickerRef.current?.click();
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] border border-white/10 bg-[var(--sf)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-[28px] sm:p-6">
        <div className="mb-4 overflow-hidden rounded-2xl border border-white/10 bg-black/40">
          <div className="relative h-32 w-full overflow-hidden bg-black sm:h-36">
            <img
              src="/app-cover.png"
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/25" />
            <button
              onClick={onClose}
              className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md hover:bg-black/75"
              aria-label="Close Windows opener modal"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="absolute inset-x-4 bottom-4 flex items-center gap-3.5">
              <img
                src="/pwa-192x192.png"
                alt="Bill World App Icon"
                className="h-12 w-12 rounded-2xl border border-white/15 bg-black object-cover shadow-lg"
              />
              <div className="min-w-0">
                <h3 className="font-display flex items-center gap-2 text-lg font-semibold text-white">
                  <Monitor className="h-4 w-4 shrink-0 text-[var(--ac)]" />
                  <span className="truncate">Bill World for Windows 11</span>
                </h3>
                <p className="truncate text-xs text-neutral-300">
                  Main Photos Opener · Setup Installer &amp; Portable EXE
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Install as Windows 11 Desktop App Card */}
        <div className="mb-4 rounded-2xl border border-[var(--ac)]/30 bg-[var(--bg)]/55 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                {isInstalled ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>Installed as Desktop App</span>
                  </>
                ) : (
                  <span>Install Bill World for Windows 11</span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--tx2)]">
                Registers <span className="font-mono-num text-[var(--tx)]">file_handlers</span>{' '}
                for JPEG, PNG, WebP, HEIC, AVIF &amp; GIF so File Explorer can open photos directly in Bill World.
              </p>
            </div>

            {!isInstalled && (
              <div className="flex items-center gap-2">
                {isInstallable ? (
                  <button
                    onClick={() => void install()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--ac)] px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-md transition hover:opacity-90"
                  >
                    <Download className="h-4 w-4" />
                    Install App
                  </button>
                ) : (
                  <button
                    onClick={() => setShowManualSteps((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--ac)]/50 bg-[var(--acb)] px-3.5 py-2 text-xs font-semibold text-[var(--tx)] transition hover:bg-[var(--ac)] hover:text-slate-950"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {isIOS ? 'Install on iOS' : 'How to Install'}
                  </button>
                )}
              </div>
            )}
          </div>

          {(showManualSteps || !isInstallable) && !isInstalled && (
            <div className="mt-3 rounded-xl border border-white/10 bg-black/25 p-3 text-xs leading-relaxed text-[var(--tx2)]">
              {isIOS ? (
                <p>
                  Tap <strong className="text-[var(--tx)]">Share</strong> in Safari and choose{' '}
                  <strong className="text-[var(--tx)]">Add to Home Screen</strong>.
                </p>
              ) : (
                <ol className="list-decimal space-y-1 pl-4">
                  <li>
                    In <strong className="text-[var(--tx)]">Microsoft Edge or Chrome</strong> on Windows 11, click the{' '}
                    <strong className="text-[var(--tx)]">Install app</strong> icon in the address bar (or menu → Apps → Install this site as an app).
                  </li>
                  <li>
                    Right-click any photo in <strong className="text-[var(--tx)]">Windows File Explorer</strong> →{' '}
                    <strong className="text-[var(--tx)]">Open with → Choose another app → Bill World → Always</strong>.
                  </li>
                  <li>
                    Or open <strong className="text-[var(--tx)]">Windows Settings → Apps → Default apps → Bill World</strong> to assign all image extensions at once.
                  </li>
                </ol>
              )}
            </div>
          )}
        </div>

        {/* Quick Windows PC Actions */}
        {onUploadAll && (
          <button
            onClick={() => {
              onClose();
              onUploadAll();
            }}
            className="mb-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-[#2d8cff]/45 bg-[#2d8cff]/14 px-4 py-3 text-left transition hover:bg-[#2d8cff]/24"
          >
            <div className="flex items-center gap-3">
              <UploadCloud className="h-5 w-5 shrink-0 text-[#7ab8ff]" />
              <div>
                <div className="text-xs font-semibold text-white">Upload All Gallery</div>
                <div className="text-[11px] text-blue-100/80">
                  Import every photo &amp; video from Pictures, Videos, Downloads &amp; Desktop
                </div>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-[#2d8cff] px-3 py-1.5 text-[11px] font-semibold text-white">
              Upload All
            </span>
          </button>
        )}

        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <button
            onClick={() => void handleOpenFileFromPc()}
            className="flex flex-col items-start gap-2 rounded-2xl border border-[var(--ln)]/30 bg-[var(--bg)]/45 p-3.5 text-left transition hover:border-[var(--ac)]"
          >
            <FileImage className="h-5 w-5 text-[var(--ac)]" />
            <div>
              <div className="text-xs font-semibold">Open Photo File</div>
              <div className="mt-0.5 text-[11px] text-[var(--tx2)]">Launch directly in Opener</div>
            </div>
          </button>

          <button
            onClick={() => {
              onClose();
              onOpenAddFolder();
            }}
            className="flex flex-col items-start gap-2 rounded-2xl border border-[var(--ln)]/30 bg-[var(--bg)]/45 p-3.5 text-left transition hover:border-[var(--ac)]"
          >
            <FolderOpen className="h-5 w-5 text-[var(--ac)]" />
            <div>
              <div className="text-xs font-semibold">Add / Open Folder</div>
              <div className="mt-0.5 text-[11px] text-[var(--tx2)]">Pictures, Camera Roll…</div>
            </div>
          </button>

          <button
            onClick={() => {
              onClose();
              onStartSlideshow();
            }}
            className="flex flex-col items-start gap-2 rounded-2xl border border-[var(--ln)]/30 bg-[var(--bg)]/45 p-3.5 text-left transition hover:border-[var(--ac)]"
          >
            <Play className="h-5 w-5 text-[var(--ac)]" />
            <div>
              <div className="text-xs font-semibold">Start Slideshow</div>
              <div className="mt-0.5 text-[11px] text-[var(--tx2)]">Fullscreen presentation</div>
            </div>
          </button>
        </div>

        {/* PC Keyboard & Mouse Ergonomics */}
        <div className="rounded-2xl border border-[var(--ln)]/25 bg-[var(--bg)]/40 p-4">
          <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-[var(--tx)]">
            <Keyboard className="h-4 w-4 text-[var(--ac)]" />
            Windows PC Keyboard &amp; Mouse Shortcuts
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[var(--tx2)]">
            <div className="flex justify-between">
              <span>Prev / Next photo</span>
              <kbd className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-[var(--tx)]">← / →</kbd>
            </div>
            <div className="flex justify-between">
              <span>Toggle Slideshow</span>
              <kbd className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-[var(--tx)]">Space / S</kbd>
            </div>
            <div className="flex justify-between">
              <span>Zoom in / out / reset</span>
              <kbd className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-[var(--tx)]">+ / - / 0</kbd>
            </div>
            <div className="flex justify-between">
              <span>Mouse wheel zoom</span>
              <kbd className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-[var(--tx)]">Scroll</kbd>
            </div>
            <div className="flex justify-between">
              <span>Metadata inspector</span>
              <kbd className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-[var(--tx)]">I</kbd>
            </div>
            <div className="flex justify-between">
              <span>Favourite / Close</span>
              <kbd className="font-mono-num rounded bg-white/10 px-1.5 py-0.5 text-[11px] text-[var(--tx)]">F / Esc</kbd>
            </div>
          </div>
        </div>

        {/* One-Click GitHub Repository Zip (Windows 11 PC + Android APK Workflows) */}
        <a
          href="/downloads/bill-world-github.zip"
          download="bill-world-github.zip"
          className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#2d8cff]/40 bg-[#2d8cff]/10 px-4 py-3 text-left transition hover:bg-[#2d8cff]/20"
        >
          <div className="flex items-center gap-3">
            <Download className="h-5 w-5 shrink-0 text-[#2d8cff]" />
            <div>
              <div className="text-xs font-semibold text-[var(--tx)]">
                Download GitHub Zip (PC + APK Workflows)
              </div>
              <div className="text-[11px] text-[var(--tx2)]">
                Complete source, Capacitor config, Windows 11 scripts &amp; Actions YAML
              </div>
            </div>
          </div>
          <span className="shrink-0 rounded-lg bg-[#2d8cff] px-3 py-1.5 text-[11px] font-semibold text-white">
            .ZIP
          </span>
        </a>

        <input
          ref={filePickerRef}
          type="file"
          accept="image/*,video/*,.mp4,.webm,.mov,.m4v,.mkv"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []).filter((f) => isSupportedMediaFile(f));
            if (files.length) {
              onOpenLocalFiles(files);
              onClose();
            }
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
