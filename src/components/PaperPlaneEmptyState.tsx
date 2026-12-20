interface PaperPlaneEmptyStateProps {
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function PaperPlaneEmptyState({
  message = 'No photos or videos',
  actionLabel = 'Capture now',
  onAction,
  compact = false,
}: PaperPlaneEmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'h-full w-full px-1.5 py-2' : 'min-h-[52vh] px-4 py-12'
      }`}
    >
      <svg
        viewBox="0 0 180 140"
        className={compact ? 'h-12 w-16' : 'h-36 w-48'}
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`emptyShadow-${compact ? 'c' : 'f'}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#3a3d45" stopOpacity="0.85" />
            <stop offset="60%" stopColor="#1c1e24" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`planeLeft-${compact ? 'c' : 'f'}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#727988" />
            <stop offset="100%" stopColor="#464b57" />
          </linearGradient>
          <linearGradient id={`planeRight-${compact ? 'c' : 'f'}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8d95a6" />
            <stop offset="100%" stopColor="#585e6c" />
          </linearGradient>
          <linearGradient id={`planeFold-${compact ? 'c' : 'f'}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2f333d" />
            <stop offset="100%" stopColor="#1d2027" />
          </linearGradient>
          <linearGradient id={`photoFrame-${compact ? 'c' : 'f'}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6c7382" />
            <stop offset="100%" stopColor="#4a505d" />
          </linearGradient>
        </defs>

        {/* Soft oval pedestal shadow underneath */}
        <ellipse
          cx="90"
          cy="112"
          rx="62"
          ry="17"
          fill={`url(#emptyShadow-${compact ? 'c' : 'f'})`}
        />

        {/* Framed photo tilted behind the wing */}
        <g transform="translate(86, 22) rotate(12)">
          <rect
            x="-26"
            y="0"
            width="58"
            height="42"
            rx="7"
            fill={`url(#photoFrame-${compact ? 'c' : 'f'})`}
            stroke="#858d9f"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <rect x="-20" y="6" width="46" height="30" rx="4" fill="#3a3f4b" />
          <circle cx="-8" cy="16" r="4.2" fill="#636a78" />
          <path d="M-19 35 L-3 19 L9 30 L17 22 L26 35 Z" fill="#515766" />
        </g>

        {/* Paper airplane body */}
        {/* Back/left wing */}
        <path
          d="M28 60 L145 53 L86 77 Z"
          fill={`url(#planeLeft-${compact ? 'c' : 'f'})`}
        />
        {/* Inner shadow crease */}
        <path
          d="M72 72 L145 53 L86 96 L78 82 Z"
          fill={`url(#planeFold-${compact ? 'c' : 'f'})`}
        />
        {/* Right/front wing */}
        <path
          d="M86 77 L145 53 L109 102 Z"
          fill={`url(#planeRight-${compact ? 'c' : 'f'})`}
        />
        {/* Subtle fold highlights */}
        <path
          d="M28 60 L145 53"
          stroke="#aab2c2"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M86 77 L145 53"
          stroke="#c3cad8"
          strokeOpacity="0.4"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>

      <div
        className={
          compact
            ? 'mt-1 text-[9px] leading-tight font-medium text-[#8e8e93]'
            : 'mt-3 text-[16px] font-medium text-[#8e8e93]'
        }
      >
        {message}
      </div>

      {onAction && actionLabel && (
        compact ? (
          <span className="mt-0.5 text-[9px] font-semibold text-[#2d8cff]">
            {actionLabel}
          </span>
        ) : (
          <button
            onClick={onAction}
            className="mt-5 rounded-xl px-4 py-2 text-[16px] font-semibold text-[#2d8cff] transition hover:bg-[#2d8cff]/10 active:scale-95"
          >
            {actionLabel}
          </button>
        )
      )}
    </div>
  );
}
