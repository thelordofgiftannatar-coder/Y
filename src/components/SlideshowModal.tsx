import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Shuffle,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PhotoItem } from '../types/gallery';
import { isVideoMedia, longDate } from '../utils/compression';

interface SlideshowModalProps {
  open: boolean;
  photos: PhotoItem[];
  onClose: () => void;
}

const INTERVALS = [3, 5, 8, 12];

export function SlideshowModal({ open, photos, onClose }: SlideshowModalProps) {
  const onlyImages = useMemo(() => photos.filter((p) => !p.del && !isVideoMedia(p)), [photos]);

  const [playing, setPlaying] = useState(true);
  const [shuffle, setShuffle] = useState(false);
  const [kenBurns, setKenBurns] = useState(true);
  const [intervalSec, setIntervalSec] = useState(5);
  const [index, setIndex] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [musicUrl, setMusicUrl] = useState<string | null>(null);
  const [musicName, setMusicName] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const ordered = useMemo(() => {
    if (!shuffle) return onlyImages;
    const copy = [...onlyImages];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [onlyImages, shuffle]);

  useEffect(() => {
    if (!open) {
      setIndex(0);
      setPlaying(true);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      return;
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (musicUrl) URL.revokeObjectURL(musicUrl);
    };
  }, [musicUrl]);

  useEffect(() => {
    if (!open || !playing || ordered.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((cur) => (cur + 1) % ordered.length);
    }, intervalSec * 1000);
    return () => window.clearInterval(id);
  }, [intervalSec, open, ordered.length, playing]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !musicUrl) return;
    audio.muted = muted;
    if (open && playing) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [musicUrl, muted, open, playing]);

  useEffect(() => {
    if (!open) return;
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') {
        setIndex((c) => (ordered.length ? (c + 1) % ordered.length : 0));
      } else if (e.key === 'ArrowLeft') {
        setIndex((c) => (ordered.length ? (c - 1 + ordered.length) % ordered.length : 0));
      }
    };
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, open, ordered.length]);

  const revealControls = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3200);
  };

  if (!open || ordered.length === 0) return null;

  const active = ordered[index % ordered.length];
  const kenVariant = index % 4;
  const kenTransform =
    kenBurns && playing
      ? kenVariant === 0
        ? 'scale(1.08) translate3d(-1.5%, -1%, 0)'
        : kenVariant === 1
          ? 'scale(1.1) translate3d(1.5%, -1.2%, 0)'
          : kenVariant === 2
            ? 'scale(1.08) translate3d(-1.2%, 1.2%, 0)'
            : 'scale(1.1) translate3d(1%, 1%, 0)'
      : 'scale(1) translate3d(0, 0, 0)';

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  const handlePickMusic = (file: File | undefined) => {
    if (!file) return;
    if (musicUrl) URL.revokeObjectURL(musicUrl);
    const url = URL.createObjectURL(file);
    setMusicUrl(url);
    setMusicName(file.name);
    setMuted(false);
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center overflow-hidden bg-black text-white select-none"
      onMouseMove={revealControls}
      onClick={revealControls}
    >
      {/* Active Photo Canvas */}
      <img
        key={active.id}
        src={active.origSrc || active.src}
        alt={active.name}
        className="h-full w-full object-contain transition-transform ease-out"
        style={{
          transform: kenTransform,
          transitionDuration: `${Math.max(3, intervalSec)}s`,
        }}
      />

      {/* Audio element for optional local soundtrack */}
      {musicUrl && <audio ref={audioRef} src={musicUrl} loop />}

      {/* Subtle Bottom Date Caption */}
      <div
        className={`pointer-events-none fixed bottom-24 left-6 z-20 transition-opacity duration-500 ${
          controlsVisible ? 'opacity-100' : 'opacity-45'
        }`}
      >
        <div className="font-display text-lg font-medium text-white drop-shadow">
          {longDate(active.date)}
        </div>
        <div className="font-mono-num text-xs text-white/70">
          {active.folder} · {(index % ordered.length) + 1} / {ordered.length}
        </div>
      </div>

      {/* Auto-Hiding Top & Bottom Controls */}
      <div
        className={`fixed inset-x-0 top-0 z-30 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent p-4 transition-opacity duration-300 ${
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 text-xs text-white/80">
          {musicName && (
            <span className="inline-flex max-w-[200px] items-center gap-1.5 truncate rounded-full bg-white/10 px-3 py-1 backdrop-blur-md">
              <Music className="h-3 w-3 shrink-0 text-[#7ab8ff]" />
              <span className="truncate">{musicName}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleFullscreen}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/12 hover:bg-white/25"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/12 hover:bg-white/25"
            aria-label="Close slideshow"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        className={`fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-center gap-2 bg-gradient-to-t from-black/85 to-transparent px-4 pt-8 pb-[max(20px,env(safe-area-inset-bottom))] transition-opacity duration-300 ${
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => setIndex((c) => (c - 1 + ordered.length) % ordered.length)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/12 hover:bg-white/25"
          aria-label="Previous slide"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          onClick={() => setPlaying((p) => !p)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[#2d8cff] text-white shadow-lg hover:brightness-110"
          aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
        >
          {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
        </button>

        <button
          onClick={() => setIndex((c) => (c + 1) % ordered.length)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/12 hover:bg-white/25"
          aria-label="Next slide"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        <div className="mx-1 h-5 w-px bg-white/15" />

        <button
          onClick={() => setShuffle((s) => !s)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
            shuffle ? 'bg-[#2d8cff] text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'
          }`}
          title="Shuffle order"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Shuffle</span>
        </button>

        <button
          onClick={() => setKenBurns((k) => !k)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
            kenBurns ? 'bg-[#2d8cff] text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'
          }`}
          title="Smooth pan & zoom"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Motion</span>
        </button>

        <select
          value={intervalSec}
          onChange={(e) => setIntervalSec(Number(e.target.value))}
          className="h-9 rounded-full border border-white/15 bg-black/70 px-3 text-xs text-white outline-none"
          aria-label="Slide interval"
        >
          {INTERVALS.map((s) => (
            <option key={s} value={s}>
              {s}s
            </option>
          ))}
        </select>

        <button
          onClick={() => musicInputRef.current?.click()}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium text-white/85 hover:bg-white/20"
          title="Pick local background music"
        >
          <Music className="h-3.5 w-3.5 text-[#7ab8ff]" />
          <span className="hidden sm:inline">Music</span>
        </button>

        {musicUrl && (
          <button
            onClick={() => setMuted((m) => !m)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            aria-label={muted ? 'Unmute music' : 'Mute music'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        )}

        <input
          ref={musicInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            handlePickMusic(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
