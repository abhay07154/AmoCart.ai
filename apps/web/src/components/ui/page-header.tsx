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
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/85 px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-cyan-text">
          <span className="h-2 w-2 rounded-full bg-cyan shadow-[0_0_8px_var(--cyan)]" />
          {eyebrow}
        </div>
        <h1 className="mt-3 text-[clamp(30px,3.6vw,44px)] font-semibold tracking-[-0.04em] leading-[1.05] text-fg">
          {title}
          {accent && (
            <>
              {" "}
              <span className="bg-gradient-to-r from-accent-text via-cyan-text to-violet-text bg-clip-text text-transparent">
                {accent}
              </span>
            </>
          )}
        </h1>
        {subtitle && (
          <p className="mt-2 max-w-[62ch] text-[14.5px] leading-relaxed text-fg-2">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}
