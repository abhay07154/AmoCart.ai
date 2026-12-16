"use client";

import { motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useRouteDirection } from "@/lib/route-direction";

/**
 * Directional route transitions that stay fast (220ms), never flash blank (start at 0.35 opacity),
 * and clear CSS transforms on completion so sticky descendants (Discover WebGL, toolbars) stay viewport-pinned.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const pathname = usePathname();
  const { direction } = useRouteDirection();
  const [settled, setSettled] = useState(false);

  if (reduced) {
    return <div className="app-route-enter">{children}</div>;
  }

  // Discover's WebGL .optic-stage uses position:sticky; keep its wrapper transform-free.
  const isDiscover = pathname === "/";
  const shiftX = isDiscover || direction === 0 ? 0 : direction * 20;

  return (
    <motion.div
      initial={{ opacity: 0.35, x: shiftX }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      onAnimationComplete={() => setSettled(true)}
      style={settled || isDiscover ? { transform: "none" } : { willChange: "transform, opacity" }}
    >
      {children}
    </motion.div>
  );
}
