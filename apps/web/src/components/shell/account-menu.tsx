"use client";

import { ChevronDown, CircleUserRound, Columns2, Heart, Settings2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useLibrary, useWorkspace } from "@/lib/workspace-store";

export function AccountMenu() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { handle, pair } = useWorkspace();
  const { saved } = useLibrary();

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  const links = [
    { href: "/account", label: handle ? `@${handle} · Profile` : "Account & Sign in", icon: CircleUserRound },
    { href: "/vault", label: `Saved Vault${saved.length ? ` (${saved.length})` : ""}`, icon: Heart },
    { href: "/compare", label: `Compare${pair.length ? ` (${pair.length})` : ""}`, icon: Columns2 },
    { href: "/account#preferences", label: "Preferences & Privacy", icon: Settings2 },
  ];

  return (
    <div
      ref={root}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="app-control app-account"
        aria-label={handle ? `Account @${handle}` : "Account"}
        aria-expanded={open}
        aria-controls={id}
        data-active={path === "/account"}
        onClick={() => setOpen((value) => !value)}
      >
        <CircleUserRound aria-hidden />
        <span>{handle ? `@${handle}` : "Account"}</span>
        <ChevronDown className="app-account-chevron" aria-hidden />
      </button>
      <nav id={id} hidden={!open} aria-label="Account" className="app-account-panel">
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={path === href ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            <Icon aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
