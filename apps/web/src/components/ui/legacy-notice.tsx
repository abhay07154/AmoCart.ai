import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

/**
 * Honest placeholder for a route that has not been rebuilt yet (ADR 006).
 * The working version is served by the legacy app on the same origin.
 */
export function LegacyNotice({ title, summary, href, action }: { title: string; summary: string; href: string; action: string }) {
  return (
    <section className="mx-auto max-w-[720px] px-[clamp(16px,3vw,32px)] py-20">
      <div className="rounded-2xl border border-border bg-surface p-8 shadow-[var(--shadow-md)]">
        <span className="rounded-md border border-transparent bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning">Rebuild in progress</span>
        <h1 className="mt-4 text-[clamp(28px,3vw,36px)] font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="mb-6 mt-3 max-w-[56ch] text-fg-2">{summary}</p>
        <Link href={href} className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent-bg px-4 text-sm font-medium text-white transition-shadow hover:shadow-[var(--glow-accent)]">
          {action}<ArrowUpRight className="size-4" strokeWidth={1.7} aria-hidden />
        </Link>
      </div>
    </section>
  );
}
