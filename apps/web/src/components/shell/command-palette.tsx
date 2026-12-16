"use client";

import { Command } from "cmdk";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NAV } from "@/lib/nav";
import { toggleTheme } from "@/lib/theme";

const item =
  "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] text-fg-2 data-[selected=true]:bg-accent-soft data-[selected=true]:text-fg data-[selected=true]:shadow-[inset_2px_0_0_var(--accent)]";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if (e.defaultPrevented || e.isComposing) return;
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === "/" && !typing && !document.querySelector("dialog[open],[role=dialog]")) { e.preventDefault(); setOpen(true); }
    };
    addEventListener("keydown", onKey);
    const openFromWorkspace = () => setOpen(true);
    addEventListener("amo:command", openFromWorkspace);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("amo:command", openFromWorkspace);
    };
  }, []);

  const run = (fn: () => void) => { setOpen(false); setQuery(""); fn(); };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search pages and actions"
        aria-keyshortcuts="Control+K Meta+K"
        title="Search (Ctrl or ⌘ + K)"
        className="app-control" aria-haspopup="dialog" aria-expanded={open}
      >
        <Search className="size-[18px]" strokeWidth={1.7} aria-hidden />
      </button>
      <Command.Dialog
        open={open}
        onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }}
        label="Command palette"
        overlayClassName="app-command-overlay fixed inset-0 z-50 bg-[var(--scrim)] backdrop-blur-sm"
        contentClassName="app-command-dialog fixed left-1/2 top-[12vh] z-50 w-[min(92vw,580px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-[var(--shadow-lg),var(--glow-soft)]"
      >
        <div className="flex h-[62px] items-center gap-3 border-b border-border px-4 text-fg-3">
          <Search className="size-5" strokeWidth={1.7} aria-hidden />
          <Command.Input value={query} onValueChange={setQuery} placeholder="Search pages and actions" className="h-full flex-1 bg-transparent text-base text-fg outline-none placeholder:text-fg-3" />
          <kbd className="rounded border border-border bg-surface-2 px-1.5 py-1 font-mono text-[11px] text-fg-3">Esc</kbd>
        </div>
        <Command.List className="max-h-[min(52vh,380px)] overflow-auto p-2">
          <Command.Empty className="px-3 py-6 text-center text-sm text-fg-3">No matches</Command.Empty>
          <Command.Group>
            {NAV.map(({ href, label, icon: Icon }) => (
              <Command.Item key={href} value={label} className={item} onSelect={() => run(() => router.push(href))}>
                <Icon className="size-5 text-fg-3" strokeWidth={1.7} aria-hidden />{label}
              </Command.Item>
            ))}
            <Command.Item value="Account sign in" className={item} onSelect={() => run(() => router.push("/account"))}>Account</Command.Item>
            <Command.Item value="Toggle light and dark theme" className={item} onSelect={() => run(toggleTheme)}>Toggle light and dark theme</Command.Item>
          </Command.Group>
          {query.trim() && (
            <Command.Item forceMount value={`search ${query}`} className={item} onSelect={() => run(() => router.push(`/?q=${encodeURIComponent(query.trim())}`))}>
              <Search className="size-5 text-fg-3" strokeWidth={1.7} aria-hidden />Search the catalog for “{query.trim()}”
            </Command.Item>
          )}
        </Command.List>
      </Command.Dialog>
    </>
  );
}
