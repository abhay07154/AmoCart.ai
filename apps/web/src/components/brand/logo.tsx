import { useId } from "react";

/** AmoCart.ai mark: futuristic prismatic optical aperture inside a neon-violet viewfinder badge. */
export function Logo({ wordmark = true }: { wordmark?: boolean }) {
  const gradMain = useId();
  const gradGlow = useId();
  return (
    <span className="brand group inline-flex items-center gap-2.5">
      <svg className="mark overflow-visible" viewBox="0 0 36 36" aria-hidden="true">
        <defs>
          <linearGradient id={gradMain} x1="3" y1="3" x2="33" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F0ABFC" />
            <stop offset="48%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
          <radialGradient id={gradGlow} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#C084FC" stopOpacity="0.42" />
            <stop offset="70%" stopColor="#7C3AED" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#0B0914" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Obsidian glass badge + neon rim */}
        <rect x="2" y="2" width="32" height="32" rx="10" fill="#0B0816" stroke={`url(#${gradMain})`} strokeWidth="1.25" strokeOpacity="0.72" />
        <circle cx="18" cy="18" r="14" fill={`url(#${gradGlow})`} />
        {/* Precision corner reticle brackets */}
        <path
          className="br"
          stroke={`url(#${gradMain})`}
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
          pathLength="100"
          d="M8 12.5V9.8A1.8 1.8 0 0 1 9.8 8h2.7M23.5 8h2.7A1.8 1.8 0 0 1 28 9.8v2.7M28 23.5v2.7a1.8 1.8 0 0 1-1.8 1.8h-2.7M12.5 28H9.8A1.8 1.8 0 0 1 8 26.2v-2.7"
        />
        {/* Tilted orbital energy ring */}
        <ellipse
          cx="18"
          cy="18"
          rx="10.5"
          ry="4.8"
          transform="rotate(-32 18 18)"
          fill="none"
          stroke={`url(#${gradMain})`}
          strokeWidth="1.2"
          strokeOpacity="0.88"
        />
        {/* Central optical aperture ring */}
        <circle className="ring" stroke={`url(#${gradMain})`} strokeWidth="1.6" fill="none" pathLength="100" cx="18" cy="18" r="5.6" />
        {/* 4-point AI star-sparkle core */}
        <path
          className="dot"
          fill="#FAF5FF"
          d="M18 13.6L19.1 16.9L22.4 18L19.1 19.1L18 22.4L16.9 19.1L13.6 18L16.9 16.9Z"
        />
      </svg>
      {wordmark && (
        <span className="app-wordmark inline-flex items-center text-fg">
          <span className="wm-a font-extrabold tracking-[-0.06em]">Amo</span>
          <span className="wm-c bg-gradient-to-r from-[#ffffff] via-[#e9d5ff] to-[#c084fc] bg-clip-text font-extrabold tracking-[-0.06em] text-transparent">Cart</span>
          <i className="wm-ai app-wordmark-suffix not-italic">.ai</i>
        </span>
      )}
    </span>
  );
}
