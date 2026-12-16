"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchDiscover } from "@/lib/api";
import { ProductCard } from "./product-card";
import { useSaved } from "./use-saved";

const field = "h-9 min-w-0 rounded-lg border border-border-strong bg-surface px-3 text-sm text-fg outline-none transition-colors hover:border-[var(--accent-ring)] focus-visible:border-accent";

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function ProductGrid({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  const [sort, setSort] = useState<"best" | "low" | "high">("best");
  const [kind, setKind] = useState("");
  const [limit, setLimit] = useState("");
  const [open, setOpen] = useState(false);
  const q = useDebounced(query, 250);
  const maxPrice = limit.trim() === "" ? undefined : Math.max(0, Math.min(10 ** 8, Number(limit) || 0));
  const params = { q, sort, kind, limit: maxPrice };
  const saved = useSaved();

  const result = useInfiniteQuery({
    queryKey: ["discover", params],
    queryFn: ({ pageParam, signal }) => fetchDiscover({ ...params, offset: pageParam }, signal),
    initialPageParam: 0,
    getNextPageParam: (last, all) => { const n = all.reduce((a, p) => a + p.items.length, 0); return n < last.total ? n : undefined; },
    placeholderData: keepPreviousData,
  });
  const items = result.data?.pages.flatMap((p) => p.items) ?? [];
  const total = result.data?.pages[0]?.total ?? 0;
  const kinds = result.data?.pages[0]?.kinds ?? [];
  const filtered = Boolean(q || kind || maxPrice !== undefined || sort !== "best");

  return (
    <section id="browse" aria-labelledby="browse-h" className="mx-auto max-w-[1360px] scroll-mt-20 px-[clamp(16px,3vw,32px)] pb-16 pt-4">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 id="browse-h" className="text-[clamp(24px,2.2vw+12px,32px)] font-semibold tracking-[-0.03em]">{q ? "Your matches" : "Picked for you"}</h2>
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex h-8 items-center gap-2 rounded-lg border border-border-strong bg-surface-2 px-3 text-xs font-medium transition-colors hover:bg-surface-3 aria-expanded:border-[var(--accent-ring)] aria-expanded:bg-accent-soft aria-expanded:text-accent-text">
          <SlidersHorizontal className="size-4" strokeWidth={1.7} aria-hidden />Filters
        </button>
      </div>

      <form role="search" onSubmit={(e) => e.preventDefault()} hidden={!open} className="mb-5 grid grid-cols-[2fr_1fr_.7fr_1fr] gap-2 max-md:grid-cols-2">
        <label className="relative col-span-1 max-md:col-span-2"><span className="sr-only">Describe what you want</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} maxLength={120} placeholder="Try “beach bag under ₹2000”" className={`${field} w-full pl-9`} />
        </label>
        <select aria-label="Category" value={kind} onChange={(e) => setKind(e.target.value)} className={field}>
          <option value="">All categories</option>{kinds.map((k) => <option key={k}>{k}</option>)}
        </select>
        <input type="number" inputMode="numeric" min={0} max={100000000} aria-label="Maximum rupees" placeholder="Max ₹" value={limit} onChange={(e) => setLimit(e.target.value)} className={field} />
        <select aria-label="Sort order" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={field}>
          <option value="best">Best match</option><option value="low">Price ↑</option><option value="high">Price ↓</option>
        </select>
      </form>

      <div role="status" aria-live="polite" className="mb-3 min-h-5 font-mono text-[13px] text-fg-2">
        {result.isPending ? "Finding products…" : result.isError ? "" : total === 0 ? "Nothing fits yet. Adjust your search or budget." : filtered ? `${total} results` : ""}
        {saved.unavailable && <span className="ml-3 text-warning">Saving is unavailable right now.</span>}
      </div>

      {result.isError ? (
        <div className="grid place-items-center gap-3 rounded-xl border border-dashed border-border-strong p-10 text-center">
          <p className="text-fg-2">Could not load products.</p>
          <button type="button" onClick={() => result.refetch()} className="h-9 rounded-lg border border-border-strong bg-surface-2 px-4 text-sm font-medium hover:bg-surface-3">Retry</button>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(188px,1fr))] gap-4 max-sm:grid-cols-2 max-sm:gap-2" aria-busy={result.isFetching}>
          {result.isPending
            ? Array.from({ length: 12 }, (_, i) => <div key={i} className="skeleton aspect-[4/5] rounded-xl border border-border" />)
            : items.map((item) => <ProductCard key={item.id} item={item} saved={saved.has(item.id)} onToggleSave={saved.toggle} />)}
        </div>
      )}
      {result.hasNextPage && (
        <button type="button" disabled={result.isFetchingNextPage} onClick={() => result.fetchNextPage()} className="mx-auto mt-8 flex h-9 items-center rounded-lg border border-border-strong bg-surface-2 px-4 text-sm font-medium hover:bg-surface-3 disabled:opacity-50">
          {result.isFetchingNextPage ? "Loading…" : "Show more"}
        </button>
      )}
    </section>
  );
}
