"use client";

import { Check, ExternalLink, Heart, Scale, ShoppingBag } from "lucide-react";
import { motion } from "motion/react";
import { formatPaise } from "@/lib/format";
import { cn } from "@/lib/cn";

export type AssetCardProps = {
  id: string;
  name: string;
  store?: string;
  badge?: string;
  pricePaise: number | null;
  image?: string;
  url?: string;
  saved?: boolean;
  compared?: boolean;
  compareDisabled?: boolean;
  inBag?: boolean;
  selected?: boolean;
  onToggleSave?: () => void;
  onToggleCompare?: () => void;
  onToggleBag?: () => void;
  onSelect?: () => void;
  compact?: boolean;
  className?: string;
};

/**
 * Vault-inspired compact digital asset card — shared visual benchmark across
 * Lens, Studio, Compare, and Vault.
 */
export function AssetCard({
  name,
  store,
  badge,
  pricePaise,
  image,
  url,
  saved = false,
  compared = false,
  compareDisabled = false,
  inBag = false,
  selected = false,
  onToggleSave,
  onToggleCompare,
  onToggleBag,
  onSelect,
  compact = false,
  className,
}: AssetCardProps) {
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.18 }}
      onClick={onSelect}
      className={cn(
        "group relative flex items-center gap-3 rounded-2xl border p-3 transition-[border-color,background-color,box-shadow,transform] duration-200",
        "bg-surface-2/65 border-border hover:-translate-y-0.5 hover:border-[var(--reticle)]/55 hover:bg-surface-2 hover:shadow-[0_14px_30px_-16px_rgba(147,51,234,0.38)]",
        (compared || selected) && "border-[var(--reticle)]/75 bg-[var(--reticle)]/10 shadow-[0_0_24px_-10px_rgba(168,85,247,0.55)]",
        onSelect && "cursor-pointer",
        className
      )}
    >
      {/* Thumbnail */}
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-xl border border-border bg-white flex items-center justify-center",
          compact ? "h-12 w-12" : "h-14 w-14"
        )}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain p-1.5"
          />
        ) : (
          <ShoppingBag className="h-5 w-5 text-slate-400" aria-hidden />
        )}
      </div>

      {/* Metadata */}
      <div className="min-w-0 flex-1">
        {(store || badge) && (
          <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] leading-[1.35] text-fg-3">
            {store && <span className="font-medium text-fg-2">{store}</span>}
            {store && badge && <span aria-hidden>·</span>}
            {badge && <span className="truncate">{badge}</span>}
          </div>
        )}

        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="mt-0.5 line-clamp-2 inline-flex items-baseline gap-1 text-[16px] font-semibold leading-[1.3] tracking-[-0.012em] text-fg transition-colors hover:text-[var(--reticle)]"
          >
            <span>{name}</span>
            <ExternalLink className="inline h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden />
          </a>
        ) : (
          <p className="mt-0.5 line-clamp-2 text-[16px] font-semibold leading-[1.3] tracking-[-0.012em] text-fg">
            {name}
          </p>
        )}

        <div className="mt-1 flex items-center gap-2">
          <span className="text-[18px] font-semibold leading-tight tabular-nums tracking-[-0.015em] text-fg">
            {pricePaise !== null ? formatPaise(pricePaise) : "Check store"}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex shrink-0 flex-col gap-1.5" onClick={(e) => e.stopPropagation()}>
        {onToggleSave && (
          <button
            type="button"
            onClick={onToggleSave}
            aria-pressed={saved}
            aria-label={saved ? `Remove ${name} from Vault` : `Save ${name} to Vault`}
            title={saved ? "Saved in Vault" : "Save to Vault"}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs transition-colors",
              saved
                ? "border-accent/55 bg-accent/15 text-accent-text"
                : "border-border bg-surface text-fg-2 hover:text-fg hover:border-border-strong"
            )}
          >
            <Heart className={cn("h-3.5 w-3.5", saved && "fill-current")} aria-hidden />
          </button>
        )}

        {onToggleCompare && (
          <button
            type="button"
            onClick={onToggleCompare}
            disabled={compareDisabled && !compared}
            aria-pressed={compared}
            aria-label={compared ? `Remove ${name} from comparison` : `Compare ${name}`}
            title={compared ? "In comparison" : "Compare side by side"}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
              compared
                ? "border-cyan/60 bg-cyan-soft text-cyan-text"
                : "border-border bg-surface text-fg-2 hover:text-fg hover:border-border-strong"
            )}
          >
            {compared ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Scale className="h-3.5 w-3.5" aria-hidden />}
          </button>
        )}

        {onToggleBag && (
          <button
            type="button"
            onClick={onToggleBag}
            aria-pressed={inBag}
            aria-label={inBag ? `Remove ${name} from bag` : `Add ${name} to bag`}
            title={inBag ? "In shopping bag" : "Add to shopping bag"}
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-lg border text-xs transition-colors",
              inBag
                ? "border-success/50 bg-success-soft text-success"
                : "border-border bg-surface text-fg-2 hover:text-fg hover:border-border-strong"
            )}
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
      </div>
    </motion.article>
  );
}
