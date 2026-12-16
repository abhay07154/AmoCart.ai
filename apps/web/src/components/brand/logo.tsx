import { useId } from "react";

/** AmoCart.ai mark: detection brackets around a lens ring and focus point. Animation is CSS (see globals.css). */
export function Logo({ wordmark = true }: { wordmark?: boolean }) {
  const gradient = useId();
  return (
    <span className="brand inline-flex items-center gap-2.5">
      <svg className="mark size-7 overflow-visible" viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <linearGradient id={gradient} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop stopColor="#6366F1" /><stop offset=".55" stopColor="#22D3EE" /><stop offset="1" stopColor="#A78BFA" />
          </linearGradient>
        </defs>
        <path className="br" stroke={`url(#${gradient})`} pathLength="100" d="M6.5 11V8.2a1.7 1.7 0 0 1 1.7-1.7H11M21 6.5h2.8a1.7 1.7 0 0 1 1.7 1.7V11M25.5 21v2.8a1.7 1.7 0 0 1-1.7 1.7H21M11 25.5H8.2a1.7 1.7 0 0 1-1.7-1.7V21" />
        <circle className="ring" stroke={`url(#${gradient})`} pathLength="100" cx="16" cy="16" r="5.4" />
        <circle className="dot" cx="16" cy="16" r="1.9" />
      </svg>
      {wordmark && (
        <span className="inline-flex items-center text-[17px] font-semibold tracking-[-0.04em] text-fg max-[480px]:text-base">
          <span className="wm-a">Amo</span><span className="wm-c">Cart</span>
          <i className="wm-ai ml-[5px] rounded-[4px] border border-cyan/40 bg-cyan-soft px-[5px] py-[3px] pl-1.5 font-mono text-[10.5px] font-medium not-italic leading-none text-cyan-text max-[480px]:hidden">.ai</i>
        </span>
      )}
    </span>
  );
}
