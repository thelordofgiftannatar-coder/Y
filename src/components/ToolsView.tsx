import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronRight,
  Download,
  Image as ImageIcon,
  Layers,
  MapPin,
  Monitor,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { CompressionPreset, PhotoItem } from '../types/gallery';
import { formatBytes, isVideoMedia } from '../utils/compression';

interface ToolsViewProps {
  livePhotos: PhotoItem[];
  trashedCount: number;
  defaultPreset: CompressionPreset;
  onFindDuplicates: () => void | Promise<void>;
  onOpenTrash: () => void;
  onEmptyTrash: () => void;
  onTrashPhotos: (ids: number[]) => void;
  onOpenScreenshots: () => void;
  onBatchCompress: (
    preset: CompressionPreset,
    onProgress: (done: number, total: number) => void
  ) => Promise<{ savedBytes: number; count: number }>;
  onCreateCollage: (items: PhotoItem[]) => Promise<void>;
  onOpenStats: () => void;
  onOpenMap: () => void;
  onOpenSmartAlbums: () => void;
  onOpenWindowsModal: () => void;
  onOpenProfiles: () => void;
  onOpenThaneOfJustice: () => void;
}

function BroomIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M11 3.5a1 1 0 0 1 2 0V9h-2V3.5Z"
        fill="white"
      />
      <rect x="6" y="9" width="12" height="3" rx="1.5" fill="white" />
      <path
        d="M6.8 13h10.4l1.6 6.2a1.4 1.4 0 0 1-1.36 1.8H6.56A1.4 1.4 0 0 1 5.2 19.2L6.8 13Z"
        fill="white"
        fillOpacity="0.92"
      />
      <path
        d="M9.5 14v5M12 14v5M14.5 14v5"
        stroke="#2d8cff"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CompressIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 6.5C8.5 8.5 8.5 15.5 6.5 17.5M17.5 6.5C15.5 8.5 15.5 15.5 17.5 17.5"
        stroke="white"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <rect
        x="4.5"
        y="4.5"
        width="15"
        height="15"
        rx="4"
        stroke="white"
        strokeWidth="1.8"
      />
      <path
        d="M9 12h6M10.5 9.5h3M10.5 14.5h3"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CollageTileIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="7" height="16" rx="2" fill="white" />
      <rect x="13" y="4" width="7" height="7" rx="2" fill="white" fillOpacity="0.9" />
      <rect x="13" y="13" width="7" height="7" rx="2" fill="white" fillOpacity="0.72" />
    </svg>
  );
}

const PRESET_OPTIONS: { id: CompressionPreset; label: string; note: string }[] = [
  { id: 'compact', label: 'Compact', note: 'Smallest file size for fast sharing' },
  { id: 'balanced', label: 'Balanced', note: 'Sharp display quality, big space savings' },
  { id: 'lossless', label: 'Lossless', note: 'Full resolution with crisp detail' },
];

export function ToolsView({
  livePhotos,
  trashedCount,
  defaultPreset,
  onFindDuplicates,
  onOpenTrash,
  onEmptyTrash,
  onTrashPhotos,
  onOpenScreenshots,
  onBatchCompress,
  onCreateCollage,
  onOpenStats,
  onOpenMap,
  onOpenSmartAlbums,
  onOpenWindowsModal,
  onOpenProfiles,
  onOpenThaneOfJustice,
}: ToolsViewProps) {
  const [storageQuota, setStorageQuota] = useState<number>(64 * 1024 * 1024 * 1024);
  const [cleanOpen, setCleanOpen] = useState(false);
  const [compressOpen, setCompressOpen] = useState(false);
  const [collageOpen, setCollageOpen] = useState(false);

  // Clean modal state
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);
  const [cleanNotice, setCleanNotice] = useState<string | null>(null);

  // Compress modal state
  const [preset, setPreset] = useState<CompressionPreset>(defaultPreset);
  const [compressing, setCompressing] = useState(false);
  const [compressProgress, setCompressProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [compressResult, setCompressResult] = useState<{ savedBytes: number; count: number } | null>(
    null
  );

  // Collage modal state
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [creatingCollage, setCreatingCollage] = useState(false);

  useEffect(() => {
    setPreset(defaultPreset);
  }, [defaultPreset]);

  useEffect(() => {
    let active = true;
    const estimate = async () => {
      try {
        if (navigator.storage?.estimate) {
          const res = await navigator.storage.estimate();
          if (active && res.quota && res.quota > 0) {
            setStorageQuota(res.quota);
          }
        }
      } catch {
        // Fallback 64 GB quota already set
      }
    };
    void estimate();
    return () => {
      active = false;
    };
  }, [livePhotos.length]);

  const totalOriginalSize = useMemo(
    () => livePhotos.reduce((acc, p) => acc + (p.originalSize || p.compressedSize || 0), 0),
    [livePhotos]
  );

  const totalCompressedSize = useMemo(
    () => livePhotos.reduce((acc, p) => acc + (p.compressedSize || p.originalSize || 0), 0),
    [livePhotos]
  );

  const savedBytesTotal = Math.max(0, totalOriginalSize - totalCompressedSize);
  const savedPct =
    totalOriginalSize > 0 ? Math.round((savedBytesTotal / totalOriginalSize) * 100) : 0;

  const memoryPercent = useMemo(() => {
    if (totalOriginalSize <= 0 || storageQuota <= 0) return 0;
    const raw = (totalOriginalSize / storageQuota) * 100;
    return Math.min(100, raw);
  }, [totalOriginalSize, storageQuota]);

  const memoryPercentLabel =
    memoryPercent === 0
      ? '0.0%'
      : memoryPercent < 0.1
        ? `${memoryPercent.toFixed(2)}%`
        : `${memoryPercent.toFixed(1)}%`;

  const largePhotos = useMemo(
    () =>
      [...livePhotos]
        .filter((p) => (p.originalSize || p.compressedSize || 0) >= 1024 * 1024)
        .sort(
          (a, b) =>
            (b.originalSize || b.compressedSize || 0) - (a.originalSize || a.compressedSize || 0)
        )
        .slice(0, 12),
    [livePhotos]
  );

  const screenshotCount = useMemo(
    () => livePhotos.filter((p) => p.folder === 'Screenshots' && !p.locked).length,
    [livePhotos]
  );

  const compressiblePhotosCount = useMemo(
    () => livePhotos.filter((p) => !isVideoMedia(p)).length,
    [livePhotos]
  );

  const collageCandidates = useMemo(
    () => livePhotos.filter((p) => !p.locked && !isVideoMedia(p)).slice(0, 60),
    [livePhotos]
  );

  const togglePickCollage = (id: number) => {
    setPickedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 9) return prev;
      return [...prev, id];
    });
  };

  const handleRunCompress = async () => {
    if (compressing || compressiblePhotosCount === 0) return;
    setCompressing(true);
    setCompressResult(null);
    setCompressProgress({ done: 0, total: compressiblePhotosCount });
    try {
      const result = await onBatchCompress(preset, (done, total) => {
        setCompressProgress({ done, total });
      });
      setCompressResult(result);
    } finally {
      setCompressing(false);
    }
  };

  const handleRunCollage = async () => {
    if (creatingCollage || pickedIds.length < 2) return;
    const selectedItems = pickedIds
      .map((id) => livePhotos.find((p) => p.id === id))
      .filter((item): item is PhotoItem => Boolean(item));
    if (selectedItems.length < 2) return;
    setCreatingCollage(true);
    try {
      await onCreateCollage(selectedItems);
      setPickedIds([]);
      setCollageOpen(false);
    } finally {
      setCreatingCollage(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 pt-2 pb-10">
      <h1 className="font-display px-0.5 text-[32px] font-semibold tracking-tight text-[var(--tx)] sm:text-[36px]">
        Tools
      </h1>

      {/* Hero Storage Card matching pure black screenshot */}
      <div className="overflow-hidden rounded-[26px] bg-[var(--sf)] shadow-[0_18px_48px_rgba(0,0,0,0.45)] ring-1 ring-white/[0.06]">
        {/* Sunlit Cerulean Ocean + White Sailboat Banner */}
        <div
          className="relative h-[168px] w-full overflow-hidden sm:h-[205px]"
          style={{
            background:
              'linear-gradient(180deg, #0ea5cf 0%, #0d8cc0 38%, #076aa6 74%, #065083 100%)',
          }}
        >
          {/* Seamless sunlit water sheen & sailboat illustration */}
          <svg
            viewBox="0 0 800 220"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="oceanSun" cx="68%" cy="32%" r="48%">
                <stop offset="0%" stopColor="#aef2ff" stopOpacity="0.52" />
                <stop offset="45%" stopColor="#4ecae6" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#055890" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="sailMain" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f7fcff" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#c5e6f4" stopOpacity="0.62" />
              </linearGradient>
              <linearGradient id="sailJib" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#9cd5ea" stopOpacity="0.48" />
              </linearGradient>
              <linearGradient id="waterShade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#043f69" stopOpacity="0" />
                <stop offset="100%" stopColor="#032642" stopOpacity="0.56" />
              </linearGradient>
            </defs>

            <rect width="800" height="220" fill="url(#oceanSun)" />

            {/* Soft water ripple bands */}
            <g stroke="#d5f7ff" strokeOpacity="0.18" strokeLinecap="round">
              <path d="M20 34 Q130 29 250 35 T490 32 T760 36" strokeWidth="1.5" fill="none" />
              <path d="M60 66 Q180 61 320 67 T600 63 T790 68" strokeWidth="1.3" fill="none" />
              <path d="M10 100 Q150 94 310 101 T590 97 T780 102" strokeWidth="1.8" fill="none" />
              <path d="M40 132 Q200 126 360 133 T650 129 T795 135" strokeWidth="1.6" fill="none" />
              <path d="M25 162 Q170 156 340 163 T620 159 T780 165" strokeWidth="1.5" fill="none" />
              <path d="M55 190 Q220 184 390 191 T680 187 T800 192" strokeWidth="1.2" fill="none" />
            </g>

            {/* Bright sunlit shimmer speckles */}
            <g fill="#e6fbff" fillOpacity="0.28">
              <ellipse cx="520" cy="48" rx="22" ry="2.2" />
              <ellipse cx="562" cy="64" rx="18" ry="2" />
              <ellipse cx="508" cy="82" rx="28" ry="2.4" />
              <ellipse cx="548" cy="108" rx="24" ry="2.2" />
              <ellipse cx="592" cy="124" rx="16" ry="1.8" />
              <ellipse cx="534" cy="144" rx="30" ry="2.4" />
              <ellipse cx="578" cy="166" rx="20" ry="1.8" />
              <ellipse cx="470" cy="116" rx="14" ry="1.5" />
            </g>

            {/* Minimalist Sailboat silhouette slightly left-of-center like the reference */}
            <g transform="translate(278, 12)">
              {/* Reflection in water */}
              <path
                d="M46 130 L64 198 L26 196 Z"
                fill="#0b3a59"
                fillOpacity="0.32"
              />
              {/* Main sail */}
              <path
                d="M44 10 L44 114 L7 110 C20 75 31 44 44 10 Z"
                fill="url(#sailJib)"
              />
              {/* Fore sail */}
              <path
                d="M48 18 L48 112 L86 108 C72 78 62 49 48 18 Z"
                fill="url(#sailMain)"
              />
              {/* Mast */}
              <line
                x1="46"
                y1="6"
                x2="46"
                y2="122"
                stroke="#f5fbff"
                strokeOpacity="0.88"
                strokeWidth="2.2"
              />
              {/* Hull */}
              <path
                d="M12 118 Q48 128 84 116 L76 129 Q48 136 21 129 Z"
                fill="#d8eef8"
                fillOpacity="0.78"
              />
            </g>

            <rect width="800" height="220" fill="url(#waterShade)" />
          </svg>

          {/* Overlaid Live Metrics */}
          <div className="relative z-10 flex h-full flex-col justify-end px-6 pb-5 sm:px-8 sm:pb-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="font-mono-num text-[42px] leading-none font-normal tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)] sm:text-[50px]">
                  {memoryPercentLabel}
                </div>
                <div className="mt-1.5 text-[14px] font-medium text-white/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.35)]">
                  Memory consumed by photos
                </div>
              </div>

              <div className="text-right">
                <div className="inline-flex items-center justify-end gap-2 text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.3)]">
                  <ImageIcon className="h-6 w-6 stroke-[2]" />
                  <span className="font-mono-num text-[28px] leading-none font-medium sm:text-[32px]">
                    {livePhotos.length}
                  </span>
                </div>
                <div className="font-mono-num mt-1.5 text-[14px] font-medium text-white/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.35)]">
                  Total: {formatBytes(totalOriginalSize)}
                </div>
              </div>
            </div>

            {/* Thin Horizontal Progress Bar */}
            <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-white/35">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${Math.max(memoryPercent > 0 ? 1.5 : 0, memoryPercent)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 2-Column Action Row: Clean photos | Compress photos */}
        <div className="grid grid-cols-2">
          <button
            onClick={() => {
              setCleanNotice(null);
              setConfirmEmptyTrash(false);
              setCleanOpen(true);
            }}
            className="flex flex-col items-center justify-center gap-3.5 py-8 transition hover:bg-white/[0.04] active:bg-white/[0.07] sm:py-9"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2d8cff] shadow-[0_8px_20px_rgba(45,140,255,0.35)]">
              <BroomIcon />
            </span>
            <span className="text-[16px] font-medium text-[var(--tx)]">Clean photos</span>
          </button>

          <button
            onClick={() => {
              setCompressResult(null);
              setCompressProgress(null);
              setCompressOpen(true);
            }}
            className="flex flex-col items-center justify-center gap-3.5 py-8 transition hover:bg-white/[0.04] active:bg-white/[0.07] sm:py-9"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#14c36a] shadow-[0_8px_20px_rgba(20,195,106,0.3)]">
              <CompressIcon />
            </span>
            <span className="text-[16px] font-medium text-[var(--tx)]">Compress photos</span>
          </button>
        </div>
      </div>

      {/* Standalone Collage Card */}
      <button
        onClick={() => {
          setPickedIds([]);
          setCollageOpen(true);
        }}
        className="flex w-full items-center justify-between rounded-[24px] bg-[var(--sf)] px-6 py-5 text-left ring-1 ring-white/[0.06] transition hover:bg-[#242426] active:scale-[0.995]"
      >
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ff3b6b] shadow-[0_8px_20px_rgba(255,59,107,0.32)]">
            <CollageTileIcon />
          </span>
          <span className="text-[18px] font-medium text-[var(--tx)]">Collage</span>
        </div>
        <ChevronRight className="h-5 w-5 text-[var(--tx2)]" />
      </button>

      {/* Secondary Quiet Utilities (keeps prior desktop & smart features reachable) */}
      <div className="overflow-hidden rounded-[24px] bg-[var(--sf)] ring-1 ring-white/[0.06]">
        <div className="divide-y divide-white/[0.06]">
          {[
            {
              label: 'Smart Albums',
              icon: Sparkles,
              detail: 'Auto suggestions',
              onClick: onOpenSmartAlbums,
            },
            {
              label: 'Storage & Insights',
              icon: BarChart3,
              detail: savedBytesTotal > 0 ? `${savedPct}% saved` : formatBytes(totalOriginalSize),
              onClick: onOpenStats,
            },
            {
              label: 'THANE OF JUSTICE',
              icon: ShieldCheck,
              detail: 'All internal storage',
              onClick: onOpenThaneOfJustice,
            },
            {
              label: 'Places Map',
              icon: MapPin,
              detail: 'Photo locations',
              onClick: onOpenMap,
            },
            {
              label: 'Windows 11 Opener',
              icon: Monitor,
              detail: 'Desktop app & keys',
              onClick: onOpenWindowsModal,
            },
            {
              label: 'User Profiles',
              icon: Users,
              detail: 'Switch accounts',
              onClick: onOpenProfiles,
            },
          ].map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.label}
                onClick={row.onClick}
                className="flex w-full items-center justify-between px-6 py-4 text-left transition hover:bg-white/[0.04]"
              >
                <span className="flex items-center gap-3.5">
                  <Icon className="h-5 w-5 text-[var(--tx2)]" />
                  <span className="text-[15px] font-medium text-[var(--tx)]">{row.label}</span>
                </span>
                <span className="flex items-center gap-2 text-xs text-[var(--tx2)]">
                  <span>{row.detail}</span>
                  <ChevronRight className="h-4 w-4 opacity-70" />
                </span>
              </button>
            );
          })}
          <a
            href="/downloads/bill-world-github.zip"
            download="bill-world-github.zip"
            className="flex w-full items-center justify-between px-6 py-4 text-left transition hover:bg-white/[0.04]"
          >
            <span className="flex items-center gap-3.5">
              <Download className="h-5 w-5 text-[#2d8cff]" />
              <span className="text-[15px] font-medium text-[var(--tx)]">
                Download GitHub Zip
              </span>
            </span>
            <span className="flex items-center gap-2 text-xs text-[#2d8cff]">
              <span>APK + PC workflows</span>
              <ChevronRight className="h-4 w-4 opacity-80" />
            </span>
          </a>
        </div>
      </div>

      {/* CLEAN PHOTOS MODAL */}
      {cleanOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setCleanOpen(false)}
        >
          <div
            className="max-h-[86vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-[#1c1c1e] p-5 text-[var(--tx)] shadow-2xl ring-1 ring-white/10 sm:rounded-[28px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]">
                  <BroomIcon />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold">Clean photos</h2>
                  <p className="text-xs text-[var(--tx2)]">
                    Find duplicates, large files, screenshots, or clear trash
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCleanOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] transition hover:bg-white/[0.14]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {cleanNotice && (
              <div className="mb-4 rounded-2xl bg-[#2d8cff]/15 px-4 py-2.5 text-xs font-medium text-[#7ab8ff]">
                {cleanNotice}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                onClick={() => {
                  setCleanOpen(false);
                  void onFindDuplicates();
                }}
                className="flex w-full items-center justify-between rounded-2xl bg-black/40 px-4 py-3.5 text-left transition hover:bg-black/60"
              >
                <span className="flex items-center gap-3">
                  <Layers className="h-5 w-5 text-[#2d8cff]" />
                  <span>
                    <span className="block text-sm font-medium">Duplicate photos</span>
                    <span className="block text-xs text-[var(--tx2)]">
                      Scan library for matching or near-duplicate shots
                    </span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--tx2)]" />
              </button>

              <button
                onClick={() => {
                  setCleanOpen(false);
                  onOpenScreenshots();
                }}
                className="flex w-full items-center justify-between rounded-2xl bg-black/40 px-4 py-3.5 text-left transition hover:bg-black/60"
              >
                <span className="flex items-center gap-3">
                  <Smartphone className="h-5 w-5 text-[#2d8cff]" />
                  <span>
                    <span className="block text-sm font-medium">Screenshots</span>
                    <span className="block text-xs text-[var(--tx2)]">
                      {screenshotCount} {screenshotCount === 1 ? 'item' : 'items'} in Screenshots
                    </span>
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--tx2)]" />
              </button>

              <div className="flex items-center justify-between gap-2 rounded-2xl bg-black/40 px-4 py-3.5">
                <button
                  onClick={() => {
                    setCleanOpen(false);
                    onOpenTrash();
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <Trash2 className="h-5 w-5 shrink-0 text-rose-400" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">Trash</span>
                    <span className="block text-xs text-[var(--tx2)]">
                      {trashedCount} {trashedCount === 1 ? 'item' : 'items'} waiting to be cleared
                    </span>
                  </span>
                </button>
                {trashedCount > 0 && (
                  confirmEmptyTrash ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        onClick={() => {
                          onEmptyTrash();
                          setConfirmEmptyTrash(false);
                          setCleanNotice('Trash emptied permanently.');
                        }}
                        className="rounded-xl bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-400"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => setConfirmEmptyTrash(false)}
                        className="rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-medium text-[var(--tx2)]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmEmptyTrash(true)}
                      className="shrink-0 rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/30"
                    >
                      Empty
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Large Files list */}
            <div className="mt-5">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-wider text-[var(--tx2)] uppercase">
                  Large files (1 MB+)
                </h3>
                <span className="font-mono-num text-xs text-[var(--tx2)]">
                  {largePhotos.length} shown
                </span>
              </div>
              {largePhotos.length === 0 ? (
                <div className="rounded-2xl bg-black/35 px-4 py-6 text-center text-xs text-[var(--tx2)]">
                  No files over 1 MB found. Your library is tidy.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-black/40">
                  {largePhotos.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 px-3.5 py-2.5">
                      <img
                        src={p.thumbSrc || p.src}
                        alt={p.name}
                        className="h-11 w-11 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium">{p.name}</div>
                        <div className="font-mono-num text-xs text-[var(--tx2)]">
                          {formatBytes(p.originalSize || p.compressedSize || 0)} · {p.folder}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          onTrashPhotos([p.id]);
                          setCleanNotice(`Moved "${p.name}" to Trash.`);
                        }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.07] text-rose-300 transition hover:bg-rose-500/25"
                        aria-label={`Move ${p.name} to trash`}
                        title="Move to trash"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* COMPRESS PHOTOS MODAL */}
      {compressOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => !compressing && setCompressOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-[28px] bg-[#1c1c1e] p-5 text-[var(--tx)] shadow-2xl ring-1 ring-white/10 sm:rounded-[28px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#14c36a]">
                  <CompressIcon />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold">Compress photos</h2>
                  <p className="text-xs text-[var(--tx2)]">
                    Optimize photos locally while skipping videos
                  </p>
                </div>
              </div>
              <button
                onClick={() => !compressing && setCompressOpen(false)}
                disabled={compressing}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] transition hover:bg-white/[0.14] disabled:opacity-40"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-black/45 p-3">
                <div className="text-[11px] text-[var(--tx2)]">Original</div>
                <div className="font-mono-num mt-1 text-sm font-semibold">
                  {formatBytes(totalOriginalSize)}
                </div>
              </div>
              <div className="rounded-2xl bg-black/45 p-3">
                <div className="text-[11px] text-[var(--tx2)]">Compressed</div>
                <div className="font-mono-num mt-1 text-sm font-semibold">
                  {formatBytes(totalCompressedSize)}
                </div>
              </div>
              <div className="rounded-2xl bg-black/45 p-3">
                <div className="text-[11px] text-[var(--tx2)]">Saved</div>
                <div className="font-mono-num mt-1 text-sm font-semibold text-[#14c36a]">
                  {savedPct}%
                </div>
              </div>
            </div>

            <div className="mb-4 space-y-2">
              <div className="text-xs font-semibold tracking-wider text-[var(--tx2)] uppercase">
                Compression quality
              </div>
              {PRESET_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setPreset(opt.id)}
                  disabled={compressing}
                  className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition ${
                    preset === opt.id
                      ? 'bg-[#14c36a]/15 ring-1 ring-[#14c36a]/60'
                      : 'bg-black/40 hover:bg-black/60'
                  }`}
                >
                  <span>
                    <span className="block text-sm font-medium">{opt.label}</span>
                    <span className="block text-xs text-[var(--tx2)]">{opt.note}</span>
                  </span>
                  {preset === opt.id && <Check className="h-4 w-4 text-[#14c36a]" />}
                </button>
              ))}
            </div>

            {compressProgress && (
              <div className="mb-4 rounded-2xl bg-black/45 p-3.5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-[var(--tx2)]">
                    {compressing ? 'Compressing library…' : 'Complete'}
                  </span>
                  <span className="font-mono-num font-medium">
                    {compressProgress.done} / {compressProgress.total}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#14c36a] transition-all duration-200"
                    style={{
                      width: `${
                        compressProgress.total > 0
                          ? Math.round((compressProgress.done / compressProgress.total) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            {compressResult && (
              <div className="mb-4 rounded-2xl bg-[#14c36a]/15 px-4 py-2.5 text-xs font-medium text-[#5de9a0]">
                Optimized {compressResult.count}{' '}
                {compressResult.count === 1 ? 'photo' : 'photos'}
                {compressResult.savedBytes > 0
                  ? ` — saved ${formatBytes(compressResult.savedBytes)} more.`
                  : ' — already at optimal size.'}
              </div>
            )}

            <button
              onClick={() => void handleRunCompress()}
              disabled={compressing || compressiblePhotosCount === 0}
              className="flex h-12 w-full items-center justify-center rounded-2xl bg-[#14c36a] text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-45"
            >
              {compressing
                ? 'Compressing…'
                : `Compress library now (${compressiblePhotosCount} photos)`}
            </button>
          </div>
        </div>
      )}

      {/* COLLAGE BUILDER MODAL */}
      {collageOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => !creatingCollage && setCollageOpen(false)}
        >
          <div
            className="flex max-h-[86vh] w-full max-w-2xl flex-col rounded-t-[28px] bg-[#1c1c1e] p-5 text-[var(--tx)] shadow-2xl ring-1 ring-white/10 sm:rounded-[28px] sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ff3b6b]">
                  <CollageTileIcon />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold">Create collage</h2>
                  <p className="text-xs text-[var(--tx2)]">
                    Select 2 to 9 photos ({pickedIds.length}/9 selected)
                  </p>
                </div>
              </div>
              <button
                onClick={() => !creatingCollage && setCollageOpen(false)}
                disabled={creatingCollage}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] transition hover:bg-white/[0.14]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {collageCandidates.length < 2 ? (
              <div className="rounded-2xl bg-black/40 px-4 py-12 text-center text-sm text-[var(--tx2)]">
                Add at least 2 photos to your library to create a collage.
              </div>
            ) : (
              <div className="grid flex-1 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 md:grid-cols-5">
                {collageCandidates.map((p) => {
                  const idx = pickedIds.indexOf(p.id);
                  const selected = idx >= 0;
                  return (
                    <button
                      key={p.id}
                      onClick={() => togglePickCollage(p.id)}
                      className={`group relative aspect-square overflow-hidden rounded-2xl bg-black transition ${
                        selected ? 'ring-2 ring-[#ff3b6b]' : 'ring-1 ring-white/[0.06]'
                      }`}
                    >
                      <img
                        src={p.thumbSrc || p.src}
                        alt={p.name}
                        className={`h-full w-full object-cover transition duration-200 ${
                          selected ? 'scale-95 opacity-85' : 'group-hover:scale-105'
                        }`}
                      />
                      {selected && (
                        <span className="font-mono-num absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#ff3b6b] text-xs font-bold text-white shadow">
                          {idx + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between gap-3 pt-2">
              <button
                onClick={() => setPickedIds([])}
                disabled={pickedIds.length === 0 || creatingCollage}
                className="rounded-2xl bg-white/[0.08] px-4 py-3 text-xs font-medium text-[var(--tx)] transition hover:bg-white/[0.14] disabled:opacity-40"
              >
                Clear
              </button>
              <button
                onClick={() => void handleRunCollage()}
                disabled={pickedIds.length < 2 || creatingCollage}
                className="flex h-12 flex-1 items-center justify-center rounded-2xl bg-[#ff3b6b] text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-45"
              >
                {creatingCollage
                  ? 'Building collage…'
                  : pickedIds.length < 2
                    ? 'Pick at least 2 photos'
                    : `Create collage (${pickedIds.length} photos)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
