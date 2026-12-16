"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { cn } from "@/lib/cn";
import { NAV } from "@/lib/nav";

/** Tabs with one shared indicator that glides between items (Motion layoutId). */
export function NavTabs({ variant }: { variant: "header" | "dock" }) {
  const path = usePathname();
  const indicator = useId();
  const dock = variant === "dock";
  return (
    <nav
      aria-label={dock ? "Primary" : "Main"}
      className={cn(
        "relative flex",
        dock
          ? "grid grid-cols-5 gap-0 rounded-2xl border border-border-strong bg-[var(--surface-glass)] p-1 shadow-[var(--shadow-lg)] backdrop-blur-xl"
          : "gap-0.5 rounded-xl border border-border bg-surface/60 p-[3px]",
      )}
    >
      {NAV.map(({ href, label, icon: Icon, legacy }) => {
        const on = href === "/" ? path === "/" : path.startsWith(href);
        const className = cn(
          "relative z-10 inline-flex items-center justify-center font-medium transition-colors duration-150",
          dock ? "min-h-11 flex-col gap-0.5 rounded-xl text-[11px]" : "h-[30px] gap-[7px] rounded-lg px-3 text-sm",
          on ? "text-fg" : "text-fg-2 hover:text-fg",
        );
        const inner = (
          <>
            {on && (
              <motion.span
                layoutId={indicator}
                aria-hidden
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className={cn(
                  "absolute inset-0 -z-10 bg-surface-3 shadow-[inset_0_0_0_1px_var(--border-strong)]",
                  dock ? "rounded-xl" : "rounded-lg",
                  "after:absolute after:inset-x-[18%] after:-bottom-1 after:h-0.5 after:rounded after:bg-[linear-gradient(120deg,#6366f1,#22d3ee,#a78bfa)] after:shadow-[0_0_12px_1px_rgb(34_211_238/0.55)] after:content-['']",
                )}
              />
            )}
            <Icon className={dock ? "size-5" : "size-4"} strokeWidth={1.7} aria-hidden />
            <span>{label}</span>
          </>
        );
        return legacy ? (
          <a key={href} href={href} className={className} aria-current={on ? "page" : undefined}>{inner}</a>
        ) : (
          <Link key={href} href={href} className={className} aria-current={on ? "page" : undefined}>{inner}</Link>
        );
      })}
    </nav>
  );
}
