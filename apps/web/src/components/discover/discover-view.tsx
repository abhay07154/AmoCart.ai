"use client";

import { Camera, ScanSearch } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Pipeline } from "./pipeline";
import { ProductGrid } from "./product-grid";
import { ScanStage } from "./scan-stage";

export function DiscoverView() {
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? ""); // /?q=headphones deep-links, also used by the command palette
  const search = (term: string) => { setQuery(term); document.getElementById("browse")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); };

  return (
    <>
      <section aria-labelledby="hero-h" className="mx-auto grid max-w-[1360px] grid-cols-[minmax(0,5fr)_minmax(0,6.2fr)] items-center gap-12 px-[clamp(16px,3vw,32px)] pb-10 pt-12 max-[1100px]:grid-cols-1 max-[1100px]:gap-8 max-[1100px]:pt-8">
        <div>
          <h1 id="hero-h" className="text-balance text-[clamp(38px,4.3vw,58px)] font-semibold leading-[1.05] tracking-[-0.045em]">
            Point at anything in a video.<br />
            <span className="bg-[linear-gradient(110deg,var(--accent-text),var(--cyan-text)_60%,var(--violet-text))] bg-clip-text text-transparent">Find it at the best price.</span>
          </h1>
          <p className="mb-6 mt-5 max-w-[46ch] text-base leading-relaxed text-fg-2">AmoCart.ai identifies an object you select in a video or photo, searches retailers, and compares prices side by side.</p>
          <div className="flex flex-wrap gap-2">
            <a href="/lens" className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent-bg px-5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/.18),0_1px_2px_rgb(0_0_0/.25)] transition-[background-color,box-shadow] hover:bg-[var(--accent-hover)] hover:shadow-[var(--glow-accent)] max-sm:flex-1 max-sm:justify-center">
              <ScanSearch className="size-[18px]" strokeWidth={1.7} aria-hidden />Open Lens
            </a>
            <button type="button" onClick={() => document.getElementById("browse")?.scrollIntoView({ behavior: "smooth" })} className="inline-flex h-11 items-center gap-2 rounded-lg border border-border-strong bg-surface-2 px-5 text-sm font-medium transition-colors hover:bg-surface-3 max-sm:flex-1 max-sm:justify-center">
              <Camera className="size-[18px]" strokeWidth={1.7} aria-hidden />Browse catalog
            </button>
          </div>
          <dl className="mt-8 grid grid-cols-2 gap-4 border-t border-border pt-5 max-sm:grid-cols-1">
            <div><dt className="mb-1 font-mono text-xs font-medium text-cyan-text">On device</dt><dd className="text-[13px] leading-snug text-fg-2">Video and photos stay in your browser</dd></div>
            <div><dt className="mb-1 font-mono text-xs font-medium text-cyan-text">Honest prices</dt><dd className="text-[13px] leading-snug text-fg-2">Labelled demo, historical or live</dd></div>
          </dl>
        </div>
        <ScanStage onSearch={search} />
      </section>
      <Pipeline />
      <ProductGrid query={query} onQuery={setQuery} />
      <a href="/lens" className="group mx-auto mb-16 block max-w-[1360px] px-[clamp(16px,3vw,32px)]">
        <div className="relative flex min-h-[280px] flex-col items-start justify-center gap-3 overflow-hidden rounded-2xl border border-border-strong bg-[linear-gradient(90deg,var(--bg)_8%,rgb(9_9_11/.55)_55%,transparent),url(/assets/loft.jpg)] bg-cover bg-[position:center_62%] p-[clamp(28px,5vw,56px)] light:bg-[linear-gradient(90deg,rgb(248_250_252/.97)_6%,rgb(248_250_252/.72)_48%,rgb(248_250_252/.1)),url(/assets/loft.jpg)]">
          <span className="font-mono text-xs font-medium text-fg-3">Lens</span>
          <h2 className="text-[clamp(28px,4vw,44px)] font-semibold tracking-[-0.04em]">From frame to find.</h2>
          <p className="max-w-[40ch] text-fg-2">Open your own footage, select an object and compare listings.</p>
          <span className="inline-flex h-9 items-center rounded-lg bg-accent-bg px-4 text-sm font-medium text-white transition-shadow group-hover:shadow-[var(--glow-accent)]">Open Lens</span>
        </div>
      </a>
    </>
  );
}

