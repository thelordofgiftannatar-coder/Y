import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { formatBytes, isVideoMedia } from '../utils/compression';

interface CleanerModalProps {
  open: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  onTrashIds: (ids: number[]) => void;
}

type CleanerTab = 'screenshots' | 'blurry' | 'lowres';

function isScreenshot(p: PhotoItem): boolean {
  const f = (p.folder || '').toLowerCase();
  const n = (p.name || '').toLowerCase();
  return f.includes('screenshot') || n.includes('screenshot') || n.startsWith('scr_') || n.startsWith('capture_');
}

function isLowRes(p: PhotoItem): boolean {
  return Math.min(p.width || 0, p.height || 0) > 0 && Math.max(p.width || 0, p.height || 0) < 500;
}

async function computeBlurScore(src: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(999);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const gray = new Float32Array(size * size);
        for (let i = 0; i < size * size; i++) {
          const j = i * 4;
          gray[i] = 0.299 * data[j] + 0.587 * data[j + 1] + 0.114 * data[j + 2];
        }
        // Laplacian variance for sharpness
        let sum = 0;
        let sumSq = 0;
        let count = 0;
        for (let y = 1; y < size - 1; y++) {
          for (let x = 1; x < size - 1; x++) {
            const idx = y * size + x;
            const lap =
              -4 * gray[idx] +
              gray[idx - 1] +
              gray[idx + 1] +
              gray[idx - size] +
              gray[idx + size];
            sum += lap;
            sumSq += lap * lap;
            count++;
          }
        }
        const mean = sum / Math.max(1, count);
        const variance = sumSq / Math.max(1, count) - mean * mean;
        resolve(variance);
      } catch {
        resolve(999);
      }
    };
    img.onerror = () => resolve(999);
    img.src = src;
  });
}

export function CleanerModal({ open, onClose, photos, onTrashIds }: CleanerModalProps) {
  const live = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);
  const [tab, setTab] = useState<CleanerTab>('screenshots');
  const [scanning, setScanning] = useState(false);
  const [scanProg, setScanProg] = useState({ done: 0, total: 0 });
  const [blurScores, setBlurScores] = useState<Map<number, number>>(new Map());
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setChecked(new Set());
      setDoneMsg(null);
    }
  }, [open]);

  const screenshots = useMemo(() => live.filter(isScreenshot), [live]);
  const lowres = useMemo(() => live.filter(isLowRes), [live]);
  const blurry = useMemo(
    () =>
      live
        .filter((p) => {
          const score = blurScores.get(p.id);
          return score !== undefined && score < 85;
        })
        .sort((a, b) => (blurScores.get(a.id) ?? 999) - (blurScores.get(b.id) ?? 999)),
    [blurScores, live]
  );

  const runBlurScan = async () => {
    if (scanning || live.length === 0) return;
    setScanning(true);
    setDoneMsg(null);
    setScanProg({ done: 0, total: live.length });
    const next = new Map<number, number>();
    for (let i = 0; i < live.length; i++) {
      const p = live[i];
      const score = await computeBlurScore(p.thumbSrc || p.src);
      next.set(p.id, score);
      if (i % 6 === 0 || i === live.length - 1) {
        setScanProg({ done: i + 1, total: live.length });
      }
    }
    setBlurScores(next);
    setScanning(false);
  };

  if (!open) return null;

  const list = tab === 'screenshots' ? screenshots : tab === 'blurry' ? blurry : lowres;
  const totalCheckedBytes = list
    .filter((p) => checked.has(p.id))
    .reduce((sum, p) => sum + (p.originalSize || p.compressedSize || 0), 0);

  const toggleAll = () => {
    if (list.length > 0 && list.every((p) => checked.has(p.id))) {
      setChecked(new Set());
    } else {
      setChecked(new Set(list.map((p) => p.id)));
    }
  };

  const handleTrashSelected = () => {
    const ids = list.filter((p) => checked.has(p.id)).map((p) => p.id);
    if (!ids.length) return;
    onTrashIds(ids);
    setChecked(new Set());
    setDoneMsg(`Moved ${ids.length} ${ids.length === 1 ? 'photo' : 'photos'} to Trash.`);
  };

  return (
    <div
      className="fixed inset-0 z-[82] flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => !scanning && onClose()}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#0d0e12] text-[var(--tx)] shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] p-5 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2d8cff]/15 ring-1 ring-[#2d8cff]/40">
              <Sparkles className="h-5 w-5 text-[#2d8cff]" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">Cleaner</h2>
              <p className="text-[11px] text-[var(--tx2)]">
                Spot screenshots, blurry shots &amp; tiny thumbnails
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={scanning}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.07] text-[var(--tx2)] hover:bg-white/[0.15] hover:text-white"
            aria-label="Close cleaner"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 px-5 pt-4">
          {(
            [
              ['screenshots', `Screenshots (${screenshots.length})`],
              ['blurry', `Blurry (${blurry.length})`],
              ['lowres', `Low-Res (${lowres.length})`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => {
                setTab(k);
                setChecked(new Set());
                setDoneMsg(null);
              }}
              className={`rounded-xl py-2 text-[11px] font-semibold transition ${
                tab === k
                  ? 'bg-[#2d8cff] text-white'
                  : 'bg-white/[0.05] text-[var(--tx2)] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 pt-3">
          {tab === 'blurry' && blurScores.size === 0 && !scanning && (
            <div className="rounded-2xl border border-white/[0.08] bg-black/45 p-5 text-center">
              <p className="mb-3 text-xs text-[var(--tx2)]">
                Run a fast local sharpness scan across {live.length} photos (nothing leaves your device).
              </p>
              <button
                onClick={() => void runBlurScan()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2d8cff] px-5 text-xs font-semibold text-white hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Scan for Blurry Photos</span>
              </button>
            </div>
          )}

          {scanning && (
            <div className="rounded-2xl border border-[#2d8cff]/30 bg-[#2d8cff]/10 p-4 text-xs">
              <div className="mb-2 flex items-center justify-between text-white">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2d8cff]" />
                  Checking photo sharpness…
                </span>
                <span className="font-mono-num text-[#7ab8ff]">
                  {scanProg.done}/{scanProg.total}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-[#2d8cff]"
                  style={{
                    width: `${scanProg.total ? Math.round((scanProg.done / scanProg.total) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          )}

          {doneMsg && (
            <div className="mb-3 flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{doneMsg}</span>
            </div>
          )}

          {!scanning && list.length > 0 && (
            <>
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <button
                  onClick={toggleAll}
                  className="font-semibold text-[#7ab8ff] hover:underline"
                >
                  {list.every((p) => checked.has(p.id)) ? 'Clear selection' : 'Select all'}
                </button>
                <span className="font-mono-num text-[var(--tx2)]">
                  {checked.size > 0 ? `${checked.size} selected · ${formatBytes(totalCheckedBytes)}` : `${list.length} found`}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {list.slice(0, 120).map((p) => {
                  const isOn = checked.has(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() =>
                        setChecked((prev) => {
                          const next = new Set(prev);
                          if (next.has(p.id)) next.delete(p.id);
                          else next.add(p.id);
                          return next;
                        })
                      }
                      className={`relative aspect-square overflow-hidden rounded-xl bg-black ring-2 transition ${
                        isOn ? 'ring-[#2d8cff]' : 'ring-white/10 hover:ring-white/30'
                      }`}
                    >
                      <img
                        src={p.thumbSrc || p.src}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span
                        className={`absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full border ${
                          isOn
                            ? 'border-[#2d8cff] bg-[#2d8cff] text-white'
                            : 'border-white/50 bg-black/50'
                        }`}
                      >
                        {isOn && <Check className="h-3 w-3" />}
                      </span>
                      <span className="font-mono-num absolute inset-x-0 bottom-0 truncate bg-black/70 px-1 py-0.5 text-[9px] text-white/90">
                        {tab === 'blurry'
                          ? `sharp ${Math.round(blurScores.get(p.id) || 0)}`
                          : `${p.width}×${p.height}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {!scanning && (tab !== 'blurry' || blurScores.size > 0) && list.length === 0 && (
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-6 text-center text-xs text-[var(--tx2)]">
              Looks clean — no {tab === 'lowres' ? 'low-resolution' : tab} photos found.
            </div>
          )}
        </div>

        <div className="border-t border-white/[0.08] p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <button
            onClick={handleTrashSelected}
            disabled={checked.size === 0}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-rose-600/85 text-sm font-semibold text-white transition hover:bg-rose-600 disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
            <span>
              Move {checked.size > 0 ? `${checked.size} ` : ''}Selected to Trash
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
