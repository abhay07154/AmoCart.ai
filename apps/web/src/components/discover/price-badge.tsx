import { cn } from "@/lib/cn";
import { PRICE_KIND_LABEL, type PriceKind } from "@/lib/format";

const tone: Record<PriceKind, string> = {
  demo: "bg-violet-soft text-violet-text border-transparent",
  historical: "bg-warning-soft text-warning border-transparent",
  live: "bg-success-soft text-success border-transparent",
  unavailable: "bg-surface-2 text-fg-3 border-dashed border-border-strong",
};

/** Every price on screen carries where it came from. */
export function PriceBadge({ kind, className }: { kind: PriceKind; className?: string }) {
  return (
    <span data-kind={kind} className={cn("inline-flex h-5 items-center rounded-md border px-1.5 text-[11px] font-medium", tone[kind], className)}>
      {PRICE_KIND_LABEL[kind]}
    </span>
  );
}
