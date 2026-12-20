import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { GifBgOptions, ThemeConfig } from '../types/gallery';
import { THEMES } from '../utils/themes';
import { formatBytes } from '../utils/compression';

interface ThemeModalProps {
  open: boolean;
  activeThemeKey: string;
  diyTheme: ThemeConfig | null;
  gifBgBlob: Blob | null;
  gifOptions: GifBgOptions;
  onClose: () => void;
  onSelectTheme: (key: string) => void;
  onSaveDiyTheme: (theme: ThemeConfig) => void;
  onSelectGifBg: (file: File) => void;
  onUpdateGifOptions: (patch: Partial<GifBgOptions>) => void;
}

export function ThemeModal({
  open,
  activeThemeKey,
  diyTheme,
  gifBgBlob,
  gifOptions,
  onClose,
  onSelectTheme,
  onSaveDiyTheme,
  onSelectGifBg,
  onUpdateGifOptions,
}: ThemeModalProps) {
  const [diyName, setDiyName] = useState(diyTheme?.n || 'My world');
  const [diyLogo, setDiyLogo] = useState(diyTheme?.logo || '✨');
  const [diyBg, setDiyBg] = useState(diyTheme?.v.bg || '#111827');
  const [diySf, setDiySf] = useState(diyTheme?.v.sf || '#1f2937');
  const [diyTx, setDiyTx] = useState(diyTheme?.v.tx || '#f9fafb');
  const [diyAc, setDiyAc] = useState(diyTheme?.v.ac || '#8b5cf6');
  const gifInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const buildDiy = (): ThemeConfig => ({
    n: diyName.trim() || 'My DIY theme',
    e: diyLogo.trim() || '✨',
    logo: diyLogo.trim() || '✨',
    bgi: `radial-gradient(circle at 80% 0%,${diyAc}44,transparent 48%)`,
    v: {
      bg: diyBg,
      sf: diySf,
      tx: diyTx,
      tx2: diyAc,
      ac: diyAc,
      acb: `${diyAc}33`,
      ln: `${diyAc}88`,
    },
  });

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-[var(--sf)] p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-[var(--tx)] shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold">Choose your world</h3>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10"
            aria-label="Close themes"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Preset Themes Grid */}
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {Object.entries(THEMES).map(([k, t]) => (
            <button
              key={k}
              onClick={() => {
                onSelectTheme(k);
                if (k === 'gif' && !gifBgBlob) {
                  gifInputRef.current?.click();
                }
              }}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2 text-center text-xs transition ${
                activeThemeKey === k
                  ? 'border-[var(--ac)] bg-[var(--acb)]/40'
                  : 'border-transparent hover:bg-white/5'
              }`}
            >
              <span
                className="grid h-12 w-full place-items-center rounded-xl border border-white/15 text-xl"
                style={{ backgroundColor: t.v.bg, backgroundImage: t.bgi || 'none' }}
              >
                {t.e}
              </span>
              <span className="truncate font-medium">{t.n}</span>
            </button>
          ))}
          {diyTheme && (
            <button
              onClick={() => onSelectTheme('diy')}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2 text-center text-xs transition ${
                activeThemeKey === 'diy'
                  ? 'border-[var(--ac)] bg-[var(--acb)]/40'
                  : 'border-transparent hover:bg-white/5'
              }`}
            >
              <span
                className="grid h-12 w-full place-items-center rounded-xl border border-white/15 text-xl"
                style={{ background: diyTheme.v.bg }}
              >
                {diyTheme.logo}
              </span>
              <span className="truncate font-medium">{diyTheme.n}</span>
            </button>
          )}
        </div>

        {/* DIY Theme Builder */}
        <div className="mt-5 border-t border-[var(--ln)]/40 pt-4">
          <h4 className="mb-3 text-sm font-semibold">Build your own theme</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs text-[var(--tx2)]">
              Theme name
              <input
                type="text"
                maxLength={24}
                value={diyName}
                onChange={(e) => setDiyName(e.target.value)}
                className="rounded-xl border border-[var(--ln)]/50 bg-[var(--bg)] px-3 py-2 text-sm text-[var(--tx)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--tx2)]">
              Gallery mark
              <input
                type="text"
                maxLength={4}
                value={diyLogo}
                onChange={(e) => setDiyLogo(e.target.value)}
                className="rounded-xl border border-[var(--ln)]/50 bg-[var(--bg)] px-3 py-2 text-sm text-[var(--tx)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--tx2)]">
              Background
              <input
                type="color"
                value={diyBg}
                onChange={(e) => setDiyBg(e.target.value)}
                className="h-9 w-full rounded-xl border border-[var(--ln)]/50 bg-[var(--bg)] p-1"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--tx2)]">
              Surface
              <input
                type="color"
                value={diySf}
                onChange={(e) => setDiySf(e.target.value)}
                className="h-9 w-full rounded-xl border border-[var(--ln)]/50 bg-[var(--bg)] p-1"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--tx2)]">
              Text
              <input
                type="color"
                value={diyTx}
                onChange={(e) => setDiyTx(e.target.value)}
                className="h-9 w-full rounded-xl border border-[var(--ln)]/50 bg-[var(--bg)] p-1"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[var(--tx2)]">
              Accent
              <input
                type="color"
                value={diyAc}
                onChange={(e) => setDiyAc(e.target.value)}
                className="h-9 w-full rounded-xl border border-[var(--ln)]/50 bg-[var(--bg)] p-1"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => onSaveDiyTheme(buildDiy())}
              className="rounded-full border border-[var(--ln)]/50 px-4 py-1.5 text-xs font-medium hover:bg-white/5"
            >
              Save &amp; Apply DIY theme
            </button>
          </div>
        </div>

        {/* Custom GIF / Video Wallpaper Controls */}
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--ln)]/40 pt-4">
          <button
            onClick={() => gifInputRef.current?.click()}
            className="rounded-full border border-[var(--ln)]/50 px-3.5 py-1.5 text-xs font-medium hover:bg-white/5"
          >
            🎞️ Choose GIF or video
          </button>

          <label className="flex items-center gap-2 text-xs text-[var(--tx2)]">
            Dim
            <input
              type="range"
              min={0}
              max={85}
              value={gifOptions.dim}
              onChange={(e) => onUpdateGifOptions({ dim: Number(e.target.value) })}
              className="accent-[var(--ac)]"
            />
          </label>

          {(['cover', 'contain', 'fill'] as const).map((fit) => (
            <button
              key={fit}
              onClick={() => onUpdateGifOptions({ fit })}
              className={`rounded-full px-3 py-1 text-xs capitalize ${
                gifOptions.fit === fit
                  ? 'bg-[var(--acb)] text-[var(--tx)]'
                  : 'border border-[var(--ln)]/40 text-[var(--tx2)]'
              }`}
            >
              {fit === 'cover' ? 'Fill' : fit === 'contain' ? 'Fit' : 'Stretch'}
            </button>
          ))}

          <label className="flex items-center gap-2 text-xs text-[var(--tx2)]">
            Blur
            <input
              type="range"
              min={0}
              max={24}
              value={gifOptions.blur}
              onChange={(e) => onUpdateGifOptions({ blur: Number(e.target.value) })}
              className="accent-[var(--ac)]"
            />
          </label>

          {gifBgBlob && (
            <span className="font-mono-num text-xs text-[var(--tx2)]">
              Wallpaper: {formatBytes(gifBgBlob.size)}
            </span>
          )}

          <div className="flex-1" />
          <button
            onClick={onClose}
            className="rounded-full bg-[var(--ac)] px-5 py-1.5 text-xs font-semibold text-slate-950"
          >
            Done
          </button>
        </div>

        <input
          ref={gifInputRef}
          type="file"
          accept="image/gif,image/*,video/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onSelectGifBg(f);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
