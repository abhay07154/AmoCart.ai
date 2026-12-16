import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  accent?: string;
  subtitle?: string;
  actions?: ReactNode;
  className?: string;
};

/**
 * Unified Creative Neon Precision page header shared across Lens, Studio, Compare, Vault, and Account.
 */
export function PageHeader({
  eyebrow,
  title,
  accent,
  subtitle,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 border-b border-border/70 pb-6 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div>
        <div className="inline-flex items-center gap-2.5">
          <span className="optic-chapter-bar" aria-hidden />
          <span className="inline-flex items-center gap-2 rounded-full border border-[var(--reticle)]/35 bg-[var(--reticle)]/10 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--reticle)] shadow-[0_0_18px_-6px_rgba(168,85,247,0.55)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--reticle)] shadow-[0_0_8px_var(--reticle)]" />
            {eyebrow}
          </span>
        </div>
        <h1 className="mt-3.5 text-[clamp(32px,3.8vw,48px)] font-extrabold tracking-[-0.045em] leading-[1.02] text-fg">
          {title}
          {accent && (
            <>
              {" "}
              <span className="bg-gradient-to-r from-[#e9d5ff] via-[#c084fc] to-[#a855f7] bg-clip-text text-transparent">
                {accent}
              </span>
            </>
          )}
        </h1>
        {subtitle && (
          <p className="mt-2.5 max-w-[64ch] text-[15px] leading-relaxed text-fg-2">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}
