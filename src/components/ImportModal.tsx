import { useRef, useState, type InputHTMLAttributes } from 'react';
import { FolderUp, ImagePlus, Pin, Sparkles, Upload, UploadCloud, X } from 'lucide-react';
import type { CompressionPreset, UserProfile } from '../types/gallery';
import { isSupportedMediaFile } from '../utils/compression';

interface ImportModalProps {
  open: boolean;
  profiles: UserProfile[];
  activeProfileId: string;
  initialTarget?: 'gallery' | 'avatar' | 'cover';
  initialPreset?: CompressionPreset;
  onClose: () => void;
  onImportFiles: (
    files: File[],
    options: {
      folderOverride?: string;
      profileId: string;
      target: 'gallery' | 'avatar' | 'cover';
      preset: CompressionPreset;
    }
  ) => void;
  onUploadAll?: () => void;
}

export function ImportModal({
  open,
  profiles,
  activeProfileId,
  initialTarget = 'gallery',
  initialPreset = 'balanced',
  onClose,
  onImportFiles,
  onUploadAll,
}: ImportModalProps) {
  const [preset, setPreset] = useState<CompressionPreset>(initialPreset);
  const [profileId, setProfileId] = useState<string>(activeProfileId);
  const [target, setTarget] = useState<'gallery' | 'avatar' | 'cover'>(initialTarget);
  const [folderOverride, setFolderOverride] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dirInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const triggerPick = (folder?: string) => {
    setFolderOverride(folder || '');
    setTimeout(() => fileInputRef.current?.click(), 0);
  };

  const handleFilesSelected = (fileList: FileList | null, fromDir = false) => {
    if (!fileList) return;
    const imgs = Array.from(fileList).filter((f) => isSupportedMediaFile(f));
    if (!imgs.length) return;
    const relFolder = fromDir
      ? ((imgs[0] as File & { webkitRelativePath?: string }).webkitRelativePath || '').split('/')[0]
      : folderOverride || undefined;
    onImportFiles(imgs, {
      folderOverride: relFolder,
      profileId,
      target,
      preset,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-[var(--sf)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold">Import High-Resolution Photos &amp; Videos</h3>
            <p className="text-xs text-[var(--tx2)]">
              Supports 4K/8K JPEG, PNG, WebP, HEIC, MP4, WebM, and MOV with original date &amp; time intact
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"
            aria-label="Close import dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Compression Pipeline Selector */}
        <div className="mb-4 rounded-2xl border border-[var(--ln)]/25 bg-[var(--bg)]/50 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--tx)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--ac)]" />
              Seamless Image Compression
            </span>
            <span className="text-[11px] text-[var(--tx2)]">Original kept for 1:1 zoom</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ['compact', 'Compact', '1440px · Fastest load'],
                ['balanced', 'Balanced', '2048px · Crisp WebP'],
                ['lossless', 'Lossless', 'Up to 4K · Max detail'],
              ] as const
            ).map(([k, title, desc]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPreset(k)}
                className={`rounded-xl border p-2.5 text-left transition ${
                  preset === k
                    ? 'border-[var(--ac)] bg-[var(--acb)] text-[var(--tx)]'
                    : 'border-[var(--ln)]/30 hover:bg-white/5'
                }`}
              >
                <div className="text-xs font-semibold">{title}</div>
                <div className="mt-0.5 text-[11px] text-[var(--tx2)]">{desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Destination User Profile & Assignment */}
        <div className="mb-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs text-[var(--tx2)]">
            <span>Assign to User Profile</span>
            <select
              value={profileId}
              onChange={(e) => setProfileId(e.target.value)}
              className="rounded-xl border border-[var(--ln)]/40 bg-[var(--bg)] px-3 py-2 text-sm text-[var(--tx)] outline-none focus:border-[var(--ac)]"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.handle})
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-[var(--tx2)]">
            <span>Import Destination</span>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value as 'gallery' | 'avatar' | 'cover')}
              className="rounded-xl border border-[var(--ln)]/40 bg-[var(--bg)] px-3 py-2 text-sm text-[var(--tx)] outline-none focus:border-[var(--ac)]"
            >
              <option value="gallery">Profile Gallery &amp; Library</option>
              <option value="avatar">Set First Photo as Profile Avatar</option>
              <option value="cover">Set First Photo as Profile Cover</option>
            </select>
          </label>
        </div>

        {/* Import Sources */}
        <div className="space-y-2.5">
          {onUploadAll && (
            <button
              onClick={() => {
                onClose();
                onUploadAll();
              }}
              className="flex w-full items-start gap-3.5 rounded-2xl border border-[#2d8cff]/45 bg-[#2d8cff]/12 p-4 text-left transition hover:bg-[#2d8cff]/20"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2d8cff] text-white">
                <UploadCloud className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">Upload All Photos from Gallery</div>
                <div className="mt-0.5 text-xs text-blue-100/80">
                  Imports every photo across your entire PC gallery in one click (ignores videos and skips already saved photos).
                </div>
              </div>
            </button>
          )}

          <button
            onClick={() => triggerPick()}
            className="flex w-full items-start gap-3.5 rounded-2xl border border-white/10 bg-[var(--bg)]/45 p-4 text-left transition hover:border-[var(--ac)]/60"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--acb)] text-[var(--ac)]">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">Device Gallery, Camera &amp; Google Photos</div>
              <div className="mt-0.5 text-xs text-[var(--tx2)]">
                Select one or multiple high-resolution photos from your phone or computer.
              </div>
            </div>
          </button>

          <button
            onClick={() => dirInputRef.current?.click()}
            className="flex w-full items-start gap-3.5 rounded-2xl border border-white/10 bg-[var(--bg)]/45 p-4 text-left transition hover:border-[var(--ac)]/60"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--acb)] text-[var(--ac)]">
              <FolderUp className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">Whole Folder</div>
              <div className="mt-0.5 text-xs text-[var(--tx2)]">
                Import a complete folder at once while preserving the folder name.
              </div>
            </div>
          </button>

          <button
            onClick={() => triggerPick('Pins')}
            className="flex w-full items-start gap-3.5 rounded-2xl border border-white/10 bg-[var(--bg)]/45 p-4 text-left transition hover:border-[var(--ac)]/60"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--acb)] text-[var(--ac)]">
              <Pin className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold">Pinterest &amp; Saved Pins</div>
              <div className="mt-0.5 text-xs text-[var(--tx2)]">
                Import downloaded pins directly into your Pins collection.
              </div>
            </div>
          </button>
        </div>

        <p className="mt-4 flex items-center gap-2 text-xs text-[var(--tx2)]">
          <ImagePlus className="h-4 w-4 shrink-0 text-[var(--ac)]" />
          Tip: You can also drag and drop images anywhere onto Bill World or paste from clipboard.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,.mp4,.webm,.mov,.m4v,.mkv"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFilesSelected(e.target.files, false);
            e.target.value = '';
          }}
        />
        <input
          ref={dirInputRef}
          type="file"
          {...({ webkitdirectory: '' } as InputHTMLAttributes<HTMLInputElement>)}
          multiple
          className="hidden"
          onChange={(e) => {
            handleFilesSelected(e.target.files, true);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
