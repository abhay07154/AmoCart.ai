"use client";

import {
  ArrowLeftRight,
  ArrowUpRight,
  ExternalLink,
  Heart,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { AssetCard } from "@/components/ui/asset-card";
import { PageHeader } from "@/components/ui/page-header";
import { formatPaise } from "@/lib/format";
import { fetchOffers, type Offer } from "@/lib/lens-api";
import { useLibrary, useWorkspace } from "@/lib/workspace-store";

export function CompareWorkspace() {
  const reduced = useReducedMotion();
  const workspace = useWorkspace();
  const library = useLibrary();

  const pair = workspace.pair;
  const compareIds = workspace.compareIds;

  const [searchInput, setSearchInput] = useState(workspace.workspace?.q || "Computer mouse");
  const [searchResults, setSearchResults] = useState<Offer[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [pickerTab, setPickerTab] = useState<"vault" | "search">("vault");

  const pricedPair = pair.filter((p) => p.price !== null) as Array<(typeof pair)[number] & { price: number }>;
  const minPrice =
    pricedPair.length === 2 && pricedPair[0]!.price !== pricedPair[1]!.price
      ? Math.min(pricedPair[0]!.price, pricedPair[1]!.price)
      : null;

  const priceGap =
    pricedPair.length === 2 ? Math.abs(pricedPair[0]!.price - pricedPair[1]!.price) : null;

  const gapPct =
    pricedPair.length === 2 && Math.max(pricedPair[0]!.price, pricedPair[1]!.price) > 0
      ? Math.round((Math.abs(pricedPair[0]!.price - pricedPair[1]!.price) / Math.max(pricedPair[0]!.price, pricedPair[1]!.price)) * 100)
      : null;

  const handleSwap = () => {
    if (compareIds.length !== 2) return;
    void workspace.setCompareIds([compareIds[1]!, compareIds[0]!]);
  };

  const handleClear = () => {
    void workspace.setCompareIds([]);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    if (!cleaned) return;
    setSearching(true);
    setSearchError(null);
    setPickerTab("search");
    try {
      const res = await fetchOffers(cleaned, false);
      setSearchResults(res.items);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Could not search retailer listings.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-[var(--app-gutter)] py-6 lg:py-8">
      <PageHeader
        eyebrow="Cross-Retailer Matrix · Synced with Lens"
        title="Compare"
        accent="side by side."
        subtitle="Inspect recorded prices, store provenance, and price deltas. Selections stay synchronized with Video Lens and survive refresh."
        actions={
          <>
            {compareIds.length === 2 && (
              <button
                type="button"
                onClick={handleSwap}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-fg transition hover:border-border-strong hover:bg-surface-2"
              >
                <ArrowLeftRight className="h-4 w-4 text-cyan-text" aria-hidden />
                Swap slots
              </button>
            )}
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-fg-2 transition hover:border-danger/50 hover:text-danger"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
                Clear pair
              </button>
            )}
            <Link
              href="/lens"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg shadow-[var(--shadow-glow)] transition hover:brightness-110"
            >
              Open Video Lens
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
          </>
        }
      />

      {/* Price Delta Summary Banner */}
      {priceGap !== null && (
        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-success/40 bg-success-soft/35 px-5 py-3.5"
        >
          <div className="flex items-center gap-2.5 text-sm font-semibold text-fg">
            <Sparkles className="h-4 w-4 text-success" aria-hidden />
            <span>
              {priceGap === 0
                ? "Both listings have the exact same recorded price."
                : `Recorded price difference: ${formatPaise(priceGap)}${gapPct ? ` (${gapPct}% lower)` : ""}`}
            </span>
          </div>
          <span className="font-mono text-[11px] text-fg-2">
            Historical snapshots — verify live price at retailer before checkout.
          </span>
        </motion.div>
      )}

      {/* Side-by-Side Matrix (2 Aligned Slots) */}
      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        {[0, 1].map((slotIdx) => {
          const item = pair[slotIdx];
          const isLowest = Boolean(item && minPrice !== null && item.price === minPrice);

          return (
            <div
              key={slotIdx}
              className={`relative flex min-h-[340px] flex-col rounded-2xl border p-5 shadow-[var(--shadow-sm)] transition ${
                isLowest
                  ? "border-success/55 bg-success-soft/20"
                  : "border-border bg-surface"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-3">
                  Slot 0{slotIdx + 1}
                </span>
                {isLowest && (
                  <span className="rounded-full bg-success-soft px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-success">
                    Lowest recorded
                  </span>
                )}
              </div>

              <AnimatePresence mode="wait">
                {item ? (
                  <motion.div
                    key={item.id}
                    initial={reduced ? undefined : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="mt-4 flex flex-1 flex-col gap-4"
                  >
                    <div className="flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-4">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.image}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <ShoppingBag className="h-10 w-10 text-slate-400" aria-hidden />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-cyan-text">
                        {item.source || item.kind}
                      </p>
                      <h2 className="text-lg font-semibold leading-snug text-fg">{item.name}</h2>
                      <p className="font-mono text-2xl font-bold tabular-nums text-fg">
                        {item.price !== null ? formatPaise(item.price) : "Check store"}
                      </p>
                    </div>

                    {/* Aligned Comparison Rows */}
                    <dl className="mt-auto grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface-2/60 p-3 text-xs">
                      <div>
                        <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-3">
                          Category
                        </dt>
                        <dd className="mt-0.5 font-medium text-fg">{item.kind}</dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-fg-3">
                          Product ID
                        </dt>
                        <dd className="mt-0.5 truncate font-mono text-fg-2">{item.id}</dd>
                      </div>
                    </dl>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:brightness-110"
                        >
                          Verify at store
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => void library.toggleSaved(item.id)}
                        aria-pressed={library.hasSaved(item.id)}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                          library.hasSaved(item.id)
                            ? "border-accent/55 bg-accent/15 text-accent-text"
                            : "border-border bg-surface-2 text-fg-2 hover:text-fg"
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${library.hasSaved(item.id) ? "fill-current" : ""}`}
                          aria-hidden
                        />
                        {library.hasSaved(item.id) ? "Saved in Vault" : "Save to Vault"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void workspace.toggleCompare(item.id)}
                        className="ml-auto inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-surface-2 px-3 text-xs font-medium text-fg-2 hover:border-danger/50 hover:text-danger"
                      >
                        Remove
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`empty-${slotIdx}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-2/35 p-8 text-center"
                  >
                    <Scale className="h-8 w-8 text-fg-3" aria-hidden />
                    <p className="mt-3 text-sm font-medium text-fg">
                      Select an item for Slot 0{slotIdx + 1}
                    </p>
                    <p className="mt-1 max-w-[32ch] text-xs text-fg-3">
                      Pick from your Vault below, search retailer listings, or click Compare on any card in Video Lens.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Candidate Picker: Saved Vault or Live Retailer Search */}
      <section className="mt-8 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-border bg-surface-2 p-1">
            <button
              type="button"
              onClick={() => setPickerTab("vault")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                pickerTab === "vault"
                  ? "bg-surface text-fg shadow-sm"
                  : "text-fg-2 hover:text-fg"
              }`}
            >
              From Vault ({library.saved.length})
            </button>
            <button
              type="button"
              onClick={() => setPickerTab("search")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                pickerTab === "search"
                  ? "bg-surface text-fg shadow-sm"
                  : "text-fg-2 hover:text-fg"
              }`}
            >
              Search Retailer Offers
            </button>
          </div>

          <form onSubmit={handleSearch} className="flex flex-1 max-w-md items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3"
                aria-hidden
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Amazon & Flipkart offers to compare…"
                aria-label="Search retailer offers to compare"
                className="h-9 w-full rounded-xl border border-border bg-surface-2 pl-9 pr-3 text-xs text-fg placeholder:text-fg-3 focus:border-cyan focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="h-9 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-fg hover:brightness-110 disabled:opacity-50"
            >
              {searching ? "Searching…" : "Find"}
            </button>
          </form>
        </div>

        {searchError && (
          <p role="alert" className="mt-3 text-xs font-medium text-danger">
            {searchError}
          </p>
        )}

        {pickerTab === "vault" ? (
          library.saved.length === 0 ? (
            <p className="mt-4 text-xs text-fg-3">
              No saved products in your Vault yet. Search offers above or save items from Discover or Lens.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {library.saved.map((item) => (
                <AssetCard
                  key={item.id}
                  id={item.id}
                  name={item.name}
                  store={item.source || item.kind}
                  pricePaise={item.price}
                  image={item.image}
                  url={item.url}
                  saved
                  compared={compareIds.includes(item.id)}
                  onToggleSave={() => void library.toggleSaved(item.id, false)}
                  onToggleCompare={() => void workspace.toggleCompare(item.id)}
                />
              ))}
            </div>
          )
        ) : searchResults.length === 0 ? (
          <p className="mt-4 text-xs text-fg-3">
            {searching
              ? "Searching historical Amazon & Flipkart listings…"
              : "Enter a product keyword above and click Find to add any retailer listing to Compare."}
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {searchResults.map((offer, idx) => {
              const id = offer.id;
              return (
                <AssetCard
                  key={`${offer.store}-${id ?? offer.url}-${idx}`}
                  id={id ?? offer.url}
                  name={offer.name}
                  store={offer.store}
                  badge={offer.date || "Historical"}
                  pricePaise={offer.paise}
                  image={offer.image}
                  url={offer.url}
                  saved={Boolean(id && library.hasSaved(id))}
                  compared={Boolean(id && compareIds.includes(id))}
                  onToggleSave={id ? () => void library.toggleSaved(id) : undefined}
                  onToggleCompare={id ? () => void workspace.toggleCompare(id) : undefined}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
