"use client";

import {
  ArrowUpRight,
  CheckSquare,
  ExternalLink,
  Heart,
  LayoutGrid,
  List,
  Scale,
  Search,
  ShoppingBag,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { formatPaise } from "@/lib/format";
import { useLibrary, useWorkspace, type LibraryItem } from "@/lib/workspace-store";

type Shelf = "saved" | "bag";
type LayoutMode = "grid" | "list";
type VaultSort = "recent" | "low" | "high";

export function VaultWorkspace() {
  const reduced = useReducedMotion();
  const router = useRouter();
  const library = useLibrary();
  const workspace = useWorkspace();

  const [shelf, setShelf] = useState<Shelf>("saved");
  const [layout, setLayout] = useState<LayoutMode>("grid");
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [sort, setSort] = useState<VaultSort>("recent");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewItem, setPreviewItem] = useState<LibraryItem | null>(null);

  useEffect(() => {
    if (!previewItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewItem(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewItem]);

  const rawItems = shelf === "saved" ? library.saved : library.bag;

  const kinds = useMemo(() => {
    const set = new Set<string>();
    for (const item of rawItems) {
      if (item.kind) set.add(item.kind);
    }
    return [...set].sort();
  }, [rawItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rawItems.filter((item) => {
      if (kindFilter && item.kind !== kindFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.source} ${item.kind}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sort === "low") {
      return [...list].sort((a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER));
    }
    if (sort === "high") {
      return [...list].sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    }
    return list;
  }, [kindFilter, rawItems, search, sort]);

  const activeSelected = useMemo(() => {
    const visibleIds = new Set(rawItems.map((i) => i.id));
    return selectedIds.filter((id) => visibleIds.has(id));
  }, [rawItems, selectedIds]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkRemove = async () => {
    if (activeSelected.length === 0) return;
    await library.bulkRemove(activeSelected, shelf);
    setSelectedIds([]);
  };

  const handleBulkMoveToBag = async () => {
    if (activeSelected.length === 0) return;
    await library.bulkMoveToBag(activeSelected);
    setSelectedIds([]);
  };

  const handleCompareSelected = async () => {
    if (activeSelected.length < 2) return;
    await workspace.setCompareIds(activeSelected.slice(0, 2));
    router.push("/compare");
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-[var(--app-gutter)] py-6 pb-24 lg:py-8">
      <PageHeader
        eyebrow="Digital Asset Library · Synced Everywhere"
        title="Your"
        accent="Vault."
        subtitle="Products saved from Discover, Lens, Studio, and Compare stay synchronized here. Removing an item immediately updates every workspace."
        actions={
          <>
            <Link
              href="/lens"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-fg transition hover:border-border-strong hover:bg-surface-2"
            >
              Discover in Lens
              <ArrowUpRight className="h-4 w-4 text-cyan-text" aria-hidden />
            </Link>
            <Link
              href="/compare"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg shadow-[var(--shadow-glow)] transition hover:brightness-110"
            >
              <Scale className="h-4 w-4" aria-hidden />
              Compare ({workspace.pair.length})
            </Link>
          </>
        }
      />

      {/* Toolbar: Shelf Switcher, Search, Filter, Sort, Grid/List Toggle */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-[var(--shadow-sm)]">
        <div className="inline-flex rounded-xl border border-border bg-surface-2 p-1">
          <button
            type="button"
            onClick={() => {
              setShelf("saved");
              setSelectedIds([]);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              shelf === "saved" ? "bg-surface text-fg shadow-sm" : "text-fg-2 hover:text-fg"
            }`}
          >
            <Heart className="h-3.5 w-3.5 text-accent-text" aria-hidden />
            Saved ({library.saved.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setShelf("bag");
              setSelectedIds([]);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              shelf === "bag" ? "bg-surface text-fg shadow-sm" : "text-fg-2 hover:text-fg"
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5 text-cyan-text" aria-hidden />
            Bag ({library.bag.length})
          </button>
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <div className="relative min-w-[190px] flex-1 max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3"
              aria-hidden
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter saved assets…"
              aria-label="Filter Vault items"
              className="h-9 w-full rounded-xl border border-border bg-surface-2 pl-9 pr-3 text-xs text-fg placeholder:text-fg-3 focus:border-cyan focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter category"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="h-9 rounded-xl border border-border bg-surface-2 px-2.5 text-xs font-medium text-fg"
          >
            <option value="">All categories</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort Vault"
            value={sort}
            onChange={(e) => setSort(e.target.value as VaultSort)}
            className="h-9 rounded-xl border border-border bg-surface-2 px-2.5 text-xs font-medium text-fg"
          >
            <option value="recent">Most recent</option>
            <option value="low">Price ↑</option>
            <option value="high">Price ↓</option>
          </select>

          <div className="inline-flex rounded-xl border border-border bg-surface-2 p-0.5">
            <button
              type="button"
              onClick={() => setLayout("grid")}
              aria-label="Grid view"
              aria-pressed={layout === "grid"}
              className={`inline-grid h-8 w-8 place-items-center rounded-lg transition ${
                layout === "grid" ? "bg-surface text-fg shadow-sm" : "text-fg-3 hover:text-fg"
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setLayout("list")}
              aria-label="List view"
              aria-pressed={layout === "list"}
              className={`inline-grid h-8 w-8 place-items-center rounded-lg transition ${
                layout === "list" ? "bg-surface text-fg shadow-sm" : "text-fg-3 hover:text-fg"
              }`}
            >
              <List className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      {/* Empty / Error states */}
      {library.isError && (
        <div className="mt-6 rounded-2xl border border-danger/40 bg-danger/10 p-5 text-sm text-fg">
          Saved library is temporarily unavailable. Refresh to retry.
        </div>
      )}

      {!library.isLoading && !library.isError && filteredItems.length === 0 && (
        <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface p-12 text-center">
          <Heart className="h-9 w-9 text-fg-3" aria-hidden />
          <h2 className="mt-3 text-lg font-semibold text-fg">
            {rawItems.length === 0
              ? shelf === "saved"
                ? "Your Vault is empty"
                : "Your shopping bag is empty"
              : "No items match your filters"}
          </h2>
          <p className="mt-1 max-w-[44ch] text-xs text-fg-2">
            {rawItems.length === 0
              ? "Save products from Video Lens, Discover, Studio, or Compare and they will appear here automatically."
              : "Clear your search or category filter to view all saved items."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {rawItems.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setKindFilter("");
                }}
                className="rounded-xl border border-border bg-surface-2 px-4 py-2 text-xs font-semibold text-fg hover:border-border-strong"
              >
                Reset filters
              </button>
            ) : (
              <Link
                href="/lens"
                className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-fg shadow-[var(--shadow-glow)]"
              >
                Open Video Lens
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Compact Vault Asset Cards (Grid / List transitions) */}
      {filteredItems.length > 0 && (
        <motion.div
          layout
          className={
            layout === "grid"
              ? "mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
              : "mt-6 flex flex-col gap-2.5"
          }
        >
          <AnimatePresence>
            {filteredItems.map((item) => {
              const checked = activeSelected.includes(item.id);
              const compared = workspace.compareIds.includes(item.id);

              return (
                <motion.article
                  key={item.id}
                  layout
                  initial={reduced ? undefined : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className={`group relative flex items-center gap-3.5 rounded-2xl border p-3.5 transition ${
                    checked || compared
                      ? "border-cyan/60 bg-cyan-soft/25"
                      : "border-border bg-surface hover:border-border-strong"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    aria-label={checked ? `Deselect ${item.name}` : `Select ${item.name}`}
                    className="shrink-0 text-fg-3 hover:text-cyan-text"
                  >
                    {checked ? (
                      <CheckSquare className="h-4 w-4 text-cyan-text" aria-hidden />
                    ) : (
                      <Square className="h-4 w-4" aria-hidden />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                  >
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-1.5">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.image}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <ShoppingBag className="h-5 w-5 text-slate-400" aria-hidden />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-[10.5px] uppercase tracking-[0.12em] text-fg-3">
                        {item.source || item.kind}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[14px] font-medium leading-snug text-fg group-hover:text-cyan-text transition-colors">
                        {item.name}
                      </p>
                      <p className="mt-1 font-mono text-[13.5px] font-semibold tabular-nums text-fg">
                        {item.price !== null ? formatPaise(item.price) : "Check store"}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => void workspace.toggleCompare(item.id)}
                      aria-pressed={compared}
                      aria-label={compared ? `Remove ${item.name} from comparison` : `Compare ${item.name}`}
                      title="Compare"
                      className={`inline-grid h-8 w-8 place-items-center rounded-lg border transition ${
                        compared
                          ? "border-cyan/60 bg-cyan-soft text-cyan-text"
                          : "border-border bg-surface-2 text-fg-2 hover:text-fg"
                      }`}
                    >
                      <Scale className="h-3.5 w-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        shelf === "saved"
                          ? void library.toggleSaved(item.id, false)
                          : void library.toggleBag(item.id, false)
                      }
                      aria-label={`Remove ${item.name} from ${shelf}`}
                      title="Remove"
                      className="inline-grid h-8 w-8 place-items-center rounded-lg border border-border bg-surface-2 text-fg-3 hover:border-danger/50 hover:text-danger transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}

      {/* Floating Multi-Select Action Toolbar */}
      <AnimatePresence>
        {activeSelected.length > 0 && (
          <motion.div
            initial={reduced ? undefined : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: 24 }}
            className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl border border-border-strong bg-surface/95 px-4 py-2.5 shadow-[var(--shadow-lg)] backdrop-blur-xl md:bottom-6"
          >
            <span className="font-mono text-xs font-semibold text-fg">
              {activeSelected.length} selected
            </span>
            {shelf === "saved" && (
              <button
                type="button"
                onClick={() => void handleBulkMoveToBag()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 text-xs font-semibold text-fg hover:border-cyan/60"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-cyan-text" aria-hidden />
                Add to Bag
              </button>
            )}
            {activeSelected.length >= 2 && (
              <button
                type="button"
                onClick={() => void handleCompareSelected()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-accent-fg"
              >
                <Scale className="h-3.5 w-3.5" aria-hidden />
                Compare 2
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleBulkRemove()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/10 px-3 text-xs font-semibold text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Remove
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              aria-label="Clear selection"
              className="inline-grid h-8 w-8 place-items-center rounded-lg text-fg-3 hover:text-fg"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated Detail Preview Modal */}
      <AnimatePresence>
        {previewItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewItem(null)}
            className="fixed inset-0 z-50 grid place-items-center bg-[var(--scrim)] p-4 backdrop-blur-md"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="vault-preview-title"
              initial={reduced ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-border-strong bg-surface p-6 shadow-[var(--shadow-lg)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-text">
                    {previewItem.source || previewItem.kind}
                  </p>
                  <h2 id="vault-preview-title" className="mt-1 text-xl font-semibold text-fg">
                    {previewItem.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close detail preview"
                  className="inline-grid h-9 w-9 place-items-center rounded-xl border border-border bg-surface-2 text-fg-2 hover:text-fg"
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </div>

              <div className="mt-4 flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-4">
                {previewItem.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewItem.image} alt="" className="h-full w-full object-contain" />
                ) : (
                  <ShoppingBag className="h-10 w-10 text-slate-400" aria-hidden />
                )}
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="font-mono text-2xl font-bold tabular-nums text-fg">
                  {previewItem.price !== null ? formatPaise(previewItem.price) : "Check store"}
                </span>
                <span className="font-mono text-xs text-fg-3">ID: {previewItem.id}</span>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                {previewItem.url && (
                  <a
                    href={previewItem.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-fg hover:brightness-110"
                  >
                    Open store listing
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void workspace.toggleCompare(previewItem.id)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3.5 text-xs font-semibold text-fg hover:border-cyan/60"
                >
                  <Scale className="h-3.5 w-3.5 text-cyan-text" aria-hidden />
                  {workspace.compareIds.includes(previewItem.id) ? "In Compare" : "Add to Compare"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void (shelf === "saved"
                      ? library.toggleSaved(previewItem.id, false)
                      : library.toggleBag(previewItem.id, false));
                    setPreviewItem(null);
                  }}
                  className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-xl border border-danger/40 bg-danger/10 px-3.5 text-xs font-semibold text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
