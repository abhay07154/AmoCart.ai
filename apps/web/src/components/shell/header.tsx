import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { AccountMenu } from "./account-menu";
import { CommandPalette } from "./command-palette";
import { NavTabs } from "./nav-tabs";
import { ThemeToggle } from "./theme-toggle";

export function Header() {
  return (
    <>
      <header className="app-header">
        <div className="app-header-inner">
          <Link href="/" aria-label="AmoCart.ai home" className="app-brand rounded-lg"><Logo /></Link>
          <div className="app-desktop-nav"><NavTabs variant="header" /></div>
          <div className="app-header-actions">
            <CommandPalette />
            <ThemeToggle />
            <AccountMenu />
          </div>
        </div>
      </header>
      <div className="app-dock"><NavTabs variant="dock" /></div>
    </>
  );
}
