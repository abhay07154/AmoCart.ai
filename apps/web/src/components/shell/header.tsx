import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { CommandPalette } from "./command-palette";
import { NavTabs } from "./nav-tabs";
import { ThemeToggle } from "./theme-toggle";

export function Header() {
  return (
    <>
      <header className="sticky top-0 z-20 h-14 border-b border-border/60 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto grid h-full max-w-[1360px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-[clamp(16px,3vw,32px)] max-lg:grid-cols-[1fr_auto]">
          <Link href="/" aria-label="AmoCart.ai home" className="brand h-11 items-center justify-self-start rounded-lg"><Logo /></Link>
          <div className="max-lg:hidden"><NavTabs variant="header" /></div>
          <div className="flex items-center justify-self-end gap-1">
            <CommandPalette />
            <ThemeToggle />
            <Link href="/account" className="ml-1 inline-flex h-9 items-center rounded-lg border border-border bg-surface-2 px-3 text-sm font-medium transition-colors hover:border-[var(--accent-ring)]">Account</Link>
          </div>
        </div>
      </header>
      <div className="fixed inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] z-30 lg:hidden"><NavTabs variant="dock" /></div>
    </>
  );
}
