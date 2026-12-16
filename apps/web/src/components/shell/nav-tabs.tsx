"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useId } from "react";
import { NAV } from "@/lib/nav";

export function NavTabs({ variant }: { variant: "header" | "dock" }) {
  const path = usePathname();
  const indicator = useId();
  const reduced = useReducedMotion();

  return (
    <nav aria-label={variant === "dock" ? "Primary" : "Main"} className="app-nav" data-variant={variant}>
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = path === href || (href !== "/" && path.startsWith(href + "/"));
        return (
          <Link key={href} href={href} className="app-nav-link" aria-current={active ? "page" : undefined}>
            {active && <motion.span className="app-nav-indicator" aria-hidden
              layoutId={reduced ? undefined : indicator}
              transition={{ type: "spring", stiffness: 460, damping: 36, mass: 0.82 }} />}
            <Icon className="app-nav-icon" strokeWidth={1.7} aria-hidden />
            <span className="app-nav-label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
