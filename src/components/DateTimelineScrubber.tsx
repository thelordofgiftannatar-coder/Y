import { useCallback, useRef, useState } from 'react';

export interface TimelineScrubSection {
  key: string;
  label: string;
  sublabel?: string;
}

interface DateTimelineScrubberProps {
  sections: TimelineScrubSection[];
}

export function DateTimelineScrubber({ sections }: DateTimelineScrubberProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [thumbPct, setThumbPct] = useState(0);

  const jumpToClientY = useCallback(
    (clientY: number) => {
      const track = trackRef.current;
      if (!track || sections.length === 0) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
      const idx = Math.min(sections.length - 1, Math.round(ratio * (sections.length - 1)));
      setHoverIdx(idx);
      setThumbPct(ratio * 100);
      const el = document.getElementById(`date-sec-${sections[idx].key}`);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 76;
        window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
      }
    },
    [sections]
  );

  if (sections.length < 2) return null;

  const activeItem = hoverIdx !== null ? sections[hoverIdx] : null;

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="Timeline date scrubber"
      aria-valuemin={0}
      aria-valuemax={sections.length - 1}
      aria-valuenow={hoverIdx ?? 0}
      aria-valuetext={activeItem ? activeItem.label : sections[0].label}
      tabIndex={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        jumpToClientY(e.clientY);
      }}
      onPointerMove={(e) => {
        if (dragging) {
          jumpToClientY(e.clientY);
        } else {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
          setThumbPct(ratio * 100);
          setHoverIdx(Math.min(sections.length - 1, Math.round(ratio * (sections.length - 1))));
        }
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onPointerLeave={() => {
        if (!dragging) setHoverIdx(null);
      }}
      onKeyDown={(e) => {
        const cur = hoverIdx ?? 0;
        let next = cur;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = Math.min(sections.length - 1, cur + 1);
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = Math.max(0, cur - 1);
        else return;
        e.preventDefault();
        setHoverIdx(next);
        setThumbPct((next / Math.max(1, sections.length - 1)) * 100);
        const el = document.getElementById(`date-sec-${sections[next].key}`);
        if (el) {
          const y = el.getBoundingClientRect().top + window.scrollY - 76;
          window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
        }
      }}
      className="fixed top-[84px] right-1 bottom-24 z-30 flex w-6 cursor-ns-resize touch-none items-center justify-end select-none sm:right-2 md:bottom-8"
    >
      {/* Minimal subtle vertical rail */}
      <div
        className={`relative h-full rounded-full transition-all duration-150 ${
          dragging || hoverIdx !== null ? 'w-1.5 bg-white/25' : 'w-1 bg-white/10 hover:bg-white/20'
        }`}
      >
        {hoverIdx !== null && (
          <div
            className="pointer-events-none absolute right-0 -translate-y-1/2"
            style={{ top: `${thumbPct}%` }}
          >
            <span className="block h-3.5 w-3.5 translate-x-[4px] rounded-full bg-[#2d8cff] shadow-[0_0_12px_rgba(45,140,255,0.85)] ring-2 ring-black" />
          </div>
        )}
      </div>

      {/* Floating Year / Month tooltip */}
      {activeItem && (
        <div
          className="pointer-events-none fixed right-9 z-40 -translate-y-1/2 rounded-xl border border-white/15 bg-[#0d1016]/95 px-3 py-1.5 text-right shadow-2xl backdrop-blur-xl"
          style={{
            top: `calc(84px + ${Math.max(4, Math.min(96, thumbPct))} * (100vh - 120px) / 100)`,
          }}
        >
          <div className="whitespace-nowrap text-xs font-semibold text-white">
            {activeItem.label}
          </div>
          {activeItem.sublabel && (
            <div className="font-mono-num whitespace-nowrap text-[10px] text-[#7ab8ff]">
              {activeItem.sublabel}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
