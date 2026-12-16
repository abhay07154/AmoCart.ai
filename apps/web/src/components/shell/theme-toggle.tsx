"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Moon, Sun } from "lucide-react";
import { toggleTheme, useTheme } from "@/lib/theme";

export function ThemeToggle() {
  const theme = useTheme();
  const reduced = useReducedMotion();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="app-control overflow-hidden"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={theme}
          initial={reduced ? false : { rotate: -48, scale: 0.68, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          exit={reduced ? { opacity: 1 } : { rotate: 48, scale: 0.68, opacity: 0 }}
          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 430, damping: 27 }}
          className="absolute inset-0 grid place-items-center"
        >
          {theme === "dark" ? <Sun className="size-[21px]" strokeWidth={1.7} /> : <Moon className="size-[21px]" strokeWidth={1.7} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
