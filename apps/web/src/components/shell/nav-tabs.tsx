"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { NAV } from "@/lib/nav";
import { useLibrary, useWorkspace } from "@/lib/workspace-store";

export function NavTabs({ variant }: { variant: "header" | "dock" }) {
  const path = usePathname();
  const idPrefix = useId();
  const reduced = useReducedMotion();

  const { pair } = useWorkspace();
  const { saved } = useLibrary();

  const activeLayoutId = `${idPrefix}-active`;

  return (
    <nav
      aria-label={variant === "dock" ? "Primary" : "Main"}
      className="app-nav"
      data-variant={variant}
    >
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = path === href || (href !== "/" && path.startsWith(href + "/"));
        const badgeCount =
          href === "/vault" ? saved.length : href === "/compare" ? pair.length : 0;

        return (
          <Link
            key={href}
            href={href}
            prefetch
            className="app-nav-link group"
            aria-current={active ? "page" : undefined}
          >
            {/* Single snappy spring active pill — no competing hover layoutId */}
            {active && (
              <motion.span
                className="app-nav-indicator"
                aria-hidden
                layoutId={reduced ? undefined : activeLayoutId}
                transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.6 }}
              />
            )}

            <span className="app-nav-icon-wrap">
              <Icon className="app-nav-icon" strokeWidth={active ? 2.15 : 1.8} aria-hidden />
            </span>

            <span className="app-nav-label">{label}</span>

            {variant === "header" && badgeCount > 0 && (
              <span className="app-nav-badge" aria-label={`${badgeCount} items`}>
                {badgeCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
