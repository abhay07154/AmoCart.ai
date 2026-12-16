import { useId } from "react";

/** AmoCart.ai mark: detection brackets around a lens ring and focus point. Animation is CSS (see globals.css). */
export function Logo({ wordmark = true }: { wordmark?: boolean }) {
  const gradient = useId();
  return (
    <span className="brand inline-flex items-center">
      <svg className="mark overflow-visible" viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id={gradient} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6366F1" /><stop offset=".55" stopColor="#22D3EE" /><stop offset="1" stopColor="#A78BFA" />
          </linearGradient>
        </defs>
        <path className="br" stroke={`url(#${gradient})`} pathLength="100" d="M6.5 11V8.2a1.7 1.7 0 0 1 1.7-1.7H11M21 6.5h2.8a1.7 1.7 0 0 1 1.7 1.7V11M25.5 21v2.8a1.7 1.7 0 0 1-1.7 1.7H21M11 25.5H8.2a1.7 1.7 0 0 1-1.7-1.7V21" />
        <circle className="ring" stroke={`url(#${gradient})`} pathLength="100" cx="16" cy="16" r="5.4" />
        <path className="glint" d="M8 16a8 8 0 0 1 8-8m8 8a8 8 0 0 1-8 8" fill="none" stroke={`url(#${gradient})`} strokeWidth="1.2" strokeLinecap="round" />
        <circle className="dot" cx="16" cy="16" r="1.9" />
      </svg>
      {wordmark && (
        <span className="app-wordmark inline-flex items-baseline text-fg">
          <span className="wm-a">Amo</span><span className="wm-c">Cart</span>
          <i className="wm-ai app-wordmark-suffix not-italic">.ai</i>
        </span>
      )}
    </span>
  );
}
