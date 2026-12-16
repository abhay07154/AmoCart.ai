import { Columns2, Compass, Heart, LayoutPanelLeft, ScanSearch, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; legacy?: boolean };

/** `legacy` routes are still served by the Flask app through the rewrite (ADR 006). */
export const NAV: NavItem[] = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/lens", label: "Lens", icon: ScanSearch, legacy: true },
  { href: "/studio", label: "Studio", icon: LayoutPanelLeft, legacy: true },
  { href: "/compare", label: "Compare", icon: Columns2 },
  { href: "/vault", label: "Vault", icon: Heart },
];
