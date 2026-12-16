import { Columns2, Compass, Heart, LayoutPanelLeft, ScanSearch, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV: NavItem[] = [
  { href: "/", label: "Discover", icon: Compass },
  { href: "/lens", label: "Lens", icon: ScanSearch },
  { href: "/studio", label: "Studio", icon: LayoutPanelLeft },
  { href: "/compare", label: "Compare", icon: Columns2 },
  { href: "/vault", label: "Vault", icon: Heart },
];
