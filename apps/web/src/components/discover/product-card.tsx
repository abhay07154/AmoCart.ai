import { Heart } from "lucide-react";
import { cn } from "@/lib/cn";
import type { DiscoverItem } from "@/lib/api";
import { formatPaise, spriteStyle } from "@/lib/format";
import { PriceBadge } from "./price-badge";

type Props = { item: DiscoverItem; saved: boolean; onToggleSave: (id: string, active: boolean) => void };

export function ProductCard({ item, saved, onToggleSave }: Props) {
  const sprite = spriteStyle(item.art);
  return (
    <article className="group relative min-w-0 rounded-xl border border-border bg-surface p-2 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-[var(--accent-ring)] hover:shadow-[var(--glow-soft)]">
      <div className="relative mb-2 aspect-square overflow-hidden rounded-lg bg-[#f2eee8]">
        {sprite ? (
          <div role="img" aria-label={item.name} className="size-full bg-no-repeat transition-transform duration-700 ease-out group-hover:scale-105" style={sprite} />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-slate-100 to-indigo-100 p-4 text-center text-[15px] font-medium text-slate-600">{item.kind}</div>
        )}
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? `Remove ${item.name} from saved` : `Save ${item.name}`}
          onClick={() => onToggleSave(item.id, !saved)}
          className={cn(
            "absolute right-2 top-2 grid size-8 place-items-center rounded-full shadow-sm transition-transform hover:scale-110 active:scale-95",
            saved ? "bg-accent-bg text-white" : "bg-white/90 text-slate-700",
          )}
        >
          <Heart className={cn("size-4", saved && "fill-current")} strokeWidth={1.8} aria-hidden />
        </button>
      </div>
      <div className="flex flex-col gap-0.5 px-1 pb-1">
        <span className="font-mono text-[11px] text-fg-3">{item.kind}</span>
        <h3 className="line-clamp-2 min-h-[2.6em] text-sm font-medium leading-[1.3] tracking-[-0.01em]">{item.name}</h3>
        <span className="font-mono text-[11px] text-fg-3">{item.source}</span>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[15px] font-semibold tabular-nums">{formatPaise(item.price_paise)}</span>
          <PriceBadge kind={item.price_kind} />
        </div>
      </div>
    </article>
  );
}
