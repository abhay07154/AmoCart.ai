"use client";

import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";
import { THEME_KEY as KEY } from "./theme-script";

const read = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => mo.disconnect();
}

export const useTheme = (): Theme => useSyncExternalStore(subscribe, read, () => "dark");

export function setTheme(next: Theme) {
  const root = document.documentElement;
  try { localStorage.setItem(KEY, next); } catch { /* storage can be blocked */ }
  root.classList.add("theming");
  root.dataset.theme = next;
  root.style.colorScheme = next;
  window.setTimeout(() => root.classList.remove("theming"), 380);
}

export const toggleTheme = () => setTheme(read() === "dark" ? "light" : "dark");
