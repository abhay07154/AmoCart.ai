"use client";

import {
  ArrowUpRight,
  Clock,
  Film,
  GripVertical,
  Heart,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/ui/page-header";
import { formatPaise } from "@/lib/format";
import {
  computeStudioMix,
  fetchStudioCatalog,
  loadLensSession,
  QUERY_KEYS,
  useLibrary,
  useWorkspace,
  type LensSessionSnapshot,
  type MixPlan,
} from "@/lib/workspace-store";

const PRESET_QUERIES = ["", "flat cap", "wool overcoat", "pocket watch", "leather boots", "glasses", "headphones"];

export function StudioWorkspace() {
  const reduced = useReducedMotion();
  const workspace = useWorkspace();
  const library = useLibrary();

  // Resizable left/right split ratio (desktop)
  const [splitPct, setSplitPct] = useState(40);
  const draggingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Active Lens session snapshot (client-side continuity)
  const [lensSession, setLensSession] = useState<LensSessionSnapshot | null>(null);

  // Studio catalog search & mix builder state
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [budgetInput, setBudgetInput] = useState("5000");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => setLensSession(loadLensSession()));
  }, []);

  // Drag resize handlers
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (!rect.width) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.min(58, Math.max(28, pct)));
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  const catalogQuery = useQuery({
    queryKey: QUERY_KEYS.catalog(activeQuery),
    queryFn: () => fetchStudioCatalog(activeQuery),
    staleTime: 30_000,
  });

  const parsedBudget = Number(budgetInput);
  const budgetValue = Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : null;

  const mixQuery = useQuery<MixPlan>({
    queryKey: ["studio-mix", selectedIds.join(","), budgetValue],
    queryFn: () => computeStudioMix(selectedIds, budgetValue),
    enabled: selectedIds.length > 0,
    retry: 0,
  });

  const mixPlan = selectedIds.length > 0 ? (mixQuery.data ?? null) : null;
  const mixBusy = selectedIds.length > 0 && mixQuery.isFetching;
  const mixError =
    selectedIds.length > 0 && mixQuery.isError
      ? mixQuery.error instanceof Error
        ? mixQuery.error.message
        : "Could not calculate mix."
      : null;

  const toggleMixItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 18 ? prev : [...prev, id]
    );
  };

  const handleSaveMix = async () => {
    if (selectedIds.length === 0) return;
    setStatusMsg(null);
    try {
      await workspace.saveMix(selectedIds);
      setStatusMsg(`Saved mix (${selectedIds.length} items) to workspace.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Could not save mix.");
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    setActiveQuery(cleaned);
    if (cleaned) {
      void workspace.recordAnalysisEvent(cleaned, "studio").catch(() => {});
    }
  };

  const matches = catalogQuery.data?.matches ?? [];
  const history = workspace.history;
  const mixes = workspace.mixes;

  const latestQuery = useMemo(
    () => lensSession?.query || history[0]?.q || workspace.workspace?.q || "",
    [lensSession?.query, history, workspace.workspace?.q]
  );

  return (
    <div className="mx-auto w-full max-w-[1600px] px-[var(--app-gutter)] py-6 lg:py-8">
      <PageHeader
        eyebrow="Scene Studio · AI Workbench"
        title="Compose the"
        accent="scene."
        subtitle="Inspect active Lens sessions, search the curated scene catalog, and build budget-checked product mixes synchronized across your workspace."
        actions={
          <>
            <Link
              href={latestQuery ? `/lens?q=${encodeURIComponent(latestQuery)}` : "/lens"}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-fg transition hover:border-border-strong hover:bg-surface-2"
            >
              <Film className="h-4 w-4 text-cyan-text" aria-hidden />
              Reopen in Lens
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/vault"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-accent-fg shadow-[var(--shadow-glow)] transition hover:brightness-110"
            >
              <Heart className="h-4 w-4" aria-hidden />
              Vault ({library.saved.length})
            </Link>
          </>
        }
      />

      {/* Resizable Split-Pane Workbench */}
      <div
        ref={containerRef}
        className="mt-6 flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-0"
      >
        {/* LEFT PANE: Active Lens Analysis Session + Session History + Saved Mixes */}
        <section
          aria-label="Analysis sessions and saved mixes"
          style={{ ["--studio-left" as string]: `${splitPct}%` }}
          className="flex w-full flex-col gap-4 lg:w-[var(--studio-left)] lg:pr-3"
        >
          {/* Active Lens Session Card */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-text">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Active Lens Session
              </div>
              {lensSession && (
                <span className="font-mono text-[11px] text-fg-3">
                  {lensSession.sceneLabel}
                </span>
              )}
            </div>

            {lensSession ? (
              <div className="mt-3 flex items-center gap-3.5 rounded-xl border border-border bg-surface-2/70 p-3">
                {lensSession.cropDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={lensSession.cropDataUrl}
                    alt={`Captured crop for ${lensSession.query}`}
                    className="h-16 w-16 shrink-0 rounded-xl border border-border object-cover"
                  />
                ) : (
                  <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-border bg-surface text-fg-3">
                    <Film className="h-5 w-5" aria-hidden />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-cyan-text">
                    {lensSession.signal}
                  </p>
                  <p className="mt-0.5 truncate text-[15px] font-semibold text-fg">
                    {lensSession.query}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Link
                      href={`/lens?q=${encodeURIComponent(lensSession.query)}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg hover:brightness-110"
                    >
                      Reopen in Lens
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput(lensSession.query);
                        setActiveQuery(lensSession.query);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-2 hover:text-fg"
                    >
                      Search in Studio
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border border-dashed border-border bg-surface-2/40 p-4 text-xs text-fg-2">
                <p>No active Lens crop captured in this tab yet.</p>
                <Link
                  href="/lens"
                  className="mt-2 inline-flex items-center gap-1 font-semibold text-cyan-text hover:underline"
                >
                  Open Video Lens to inspect a frame
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            )}
          </div>

          {/* Persisted Analysis History */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-2">
                <Clock className="h-3.5 w-3.5 text-cyan-text" aria-hidden />
                Analysis Sessions ({history.length})
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => void workspace.clearHistory()}
                  className="text-xs font-medium text-fg-3 hover:text-danger transition-colors"
                >
                  Clear
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="mt-3 text-xs text-fg-3">
                Queries identified in Lens or searched in Studio appear here and survive refresh.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {history.map((evt, idx) => (
                  <li
                    key={`${evt.mode}-${evt.q}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="inline-block rounded-md bg-surface px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-cyan-text">
                        {evt.mode}
                      </span>
                      <span className="ml-2 truncate text-sm font-medium text-fg">{evt.q}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput(evt.q);
                          setActiveQuery(evt.q);
                        }}
                        className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-fg-2 hover:text-fg"
                      >
                        Load
                      </button>
                      <Link
                        href={`/lens?q=${encodeURIComponent(evt.q)}`}
                        className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-semibold text-cyan-text hover:border-cyan/60"
                      >
                        Lens ↗
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Saved Scene Mixes */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-sm)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-2">
                <Layers className="h-3.5 w-3.5 text-violet-text" aria-hidden />
                Saved Mixes ({mixes.length})
              </div>
            </div>

            {mixes.length === 0 ? (
              <p className="mt-3 text-xs text-fg-3">
                Select products in the catalog on the right and save a scene mix to recall it anytime.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {mixes.map((m, idx) => (
                  <li
                    key={`${m.date}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-fg">
                        Mix #{mixes.length - idx} · {m.ids.length}{" "}
                        {m.ids.length === 1 ? "item" : "items"}
                      </p>
                      <p className="font-mono text-[10.5px] text-fg-3">
                        {new Date(m.date).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedIds(m.ids)}
                        className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg-2 hover:text-fg"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => void workspace.removeMix(m.ids)}
                        aria-label={`Delete mix ${mixes.length - idx}`}
                        className="inline-grid h-7 w-7 place-items-center rounded-lg border border-border bg-surface text-fg-3 hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* RESIZE HANDLE (Desktop) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Studio panels"
          tabIndex={0}
          onPointerDown={() => {
            draggingRef.current = true;
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setSplitPct((p) => Math.max(28, p - 4));
            if (e.key === "ArrowRight") setSplitPct((p) => Math.min(58, p + 4));
          }}
          className="hidden lg:flex w-4 shrink-0 cursor-col-resize items-center justify-center self-stretch text-fg-3 hover:text-cyan-text"
        >
          <GripVertical className="h-5 w-5" aria-hidden />
        </div>

        {/* RIGHT PANE: Curated Scene Catalog + Live Budget Mix Planner */}
        <section
          aria-label="Scene catalog and budget mix planner"
          className="flex min-w-0 flex-1 flex-col gap-4 lg:pl-2"
        >
          {/* Budget Mix Summary Strip */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-sm)]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-cyan-text" aria-hidden />
                <h2 className="text-sm font-semibold text-fg">
                  Scene Mix Planner ({selectedIds.length} selected)
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs">
                  <span className="font-mono text-fg-3">Budget ₹</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    aria-label="Scene mix budget in rupees"
                    className="w-20 bg-transparent font-mono font-semibold text-fg outline-none"
                  />
                </label>

                <button
                  type="button"
                  disabled={selectedIds.length === 0 || workspace.isUpdating}
                  onClick={() => void handleSaveMix()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-accent-fg shadow-[var(--shadow-glow)] disabled:opacity-40"
                >
                  Save mix
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-surface-2 px-3 text-xs font-medium text-fg-2 hover:text-fg"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                    Clear
                  </button>
                )}
              </div>
            </div>

            {statusMsg && (
              <p role="status" className="mt-2.5 text-xs font-medium text-cyan-text">
                {statusMsg}
              </p>
            )}

            {mixError && (
              <p role="alert" className="mt-2.5 text-xs font-medium text-danger">
                {mixError}
              </p>
            )}

            <AnimatePresence mode="wait">
              {mixPlan && (
                <motion.div
                  key={`${mixPlan.subtotal}-${mixPlan.picked.length}-${mixPlan.shortfall}`}
                  initial={reduced ? undefined : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-mono font-semibold text-fg">
                    Picked {mixPlan.picked.length}/{selectedIds.length} · Subtotal{" "}
                    {formatPaise(mixPlan.subtotal)}
                  </span>
                  {budgetValue !== null && (
                    <span
                      className={`font-mono font-semibold ${
                        mixPlan.picked.length === selectedIds.length && mixPlan.shortfall === 0
                          ? "text-success"
                          : "text-amber-500"
                      }`}
                    >
                      {mixPlan.shortfall > 0
                        ? `Shortfall ${formatPaise(mixPlan.shortfall)}`
                        : mixPlan.picked.length === selectedIds.length
                          ? `Within budget · ${formatPaise(Math.max(0, Math.round(budgetValue * 100) - mixPlan.subtotal))} left`
                          : `${selectedIds.length - mixPlan.picked.length} trimmed to fit ₹${budgetValue.toLocaleString("en-IN")}`}
                    </span>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
            {mixBusy && <p className="mt-2 text-xs text-fg-3">Recalculating mix…</p>}
          </div>

          {/* Curated Catalog Search & Compact Cards */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-sm)]">
            <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3"
                  aria-hidden
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search curated scene catalog (e.g. headphones, lamp, mouse)…"
                  aria-label="Search Studio catalog"
                  className="h-10 w-full rounded-xl border border-border bg-surface-2 pl-9 pr-3 text-sm text-fg placeholder:text-fg-3 focus:border-cyan focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="h-10 rounded-xl bg-accent px-4 text-xs font-semibold text-accent-fg hover:brightness-110"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => void catalogQuery.refetch()}
                aria-label="Refresh catalog"
                className="inline-grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-2 text-fg-2 hover:text-fg"
              >
                <RefreshCw className="h-4 w-4" aria-hidden />
              </button>
            </form>

            {/* Quick filter chips */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {PRESET_QUERIES.map((chip) => {
                const active = activeQuery === chip;
                return (
                  <button
                    key={chip || "all"}
                    type="button"
                    onClick={() => {
                      setSearchInput(chip);
                      setActiveQuery(chip);
                    }}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-cyan/60 bg-cyan-soft/50 text-cyan-text"
                        : "border-border bg-surface-2 text-fg-2 hover:text-fg"
                    }`}
                  >
                    {chip ? chip[0]!.toUpperCase() + chip.slice(1) : "All studio items"}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-fg-3">
              <span>
                {catalogQuery.isLoading
                  ? "Loading catalog…"
                  : `${catalogQuery.data?.total ?? 0} demo/studio catalog products`}
              </span>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em]">
                Demo catalog prices
              </span>
            </div>

            {catalogQuery.isError && (
              <div className="mt-3 rounded-xl border border-danger/35 bg-danger/10 p-3 text-xs text-fg">
                Studio catalog is temporarily unavailable. Retry above.
              </div>
            )}

            {!catalogQuery.isLoading && matches.length === 0 && !catalogQuery.isError && (
              <div className="mt-3 rounded-xl border border-dashed border-border bg-surface-2/40 p-6 text-center text-xs text-fg-2">
                <p>No catalog products matched &ldquo;{activeQuery}&rdquo;.</p>
                {catalogQuery.data?.suggestion && (
                  <button
                    type="button"
                    onClick={() => {
                      const s = catalogQuery.data!.suggestion!;
                      setSearchInput(s);
                      setActiveQuery(s);
                    }}
                    className="mt-2 font-semibold text-cyan-text hover:underline"
                  >
                    Try &ldquo;{catalogQuery.data.suggestion}&rdquo;
                  </button>
                )}
              </div>
            )}

            {/* Compact Vault-benchmark cards grid */}
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {matches.map((item) => {
                const inMix = selectedIds.includes(item.id);
                const isSaved = library.hasSaved(item.id);
                return (
                  <article
                    key={item.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition ${
                      inMix
                        ? "border-cyan/60 bg-cyan-soft/35"
                        : "border-border bg-surface-2/65 hover:border-border-strong"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-fg-3">
                        {item.category} · Demo
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[13.5px] font-medium leading-snug text-fg">
                        {item.name}
                      </p>
                      <p className="mt-1 font-mono text-[13.5px] font-semibold tabular-nums text-fg">
                        {item.recorded_sale_price_paise !== null
                          ? formatPaise(item.recorded_sale_price_paise)
                          : "Unpriced"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleMixItem(item.id)}
                        aria-pressed={inMix}
                        aria-label={inMix ? `Remove ${item.name} from mix` : `Add ${item.name} to mix`}
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
                          inMix
                            ? "border-cyan/60 bg-cyan-soft text-cyan-text"
                            : "border-border bg-surface text-fg-2 hover:text-fg"
                        }`}
                      >
                        <Plus className={`h-3.5 w-3.5 transition ${inMix ? "rotate-45" : ""}`} aria-hidden />
                        {inMix ? "In mix" : "Mix"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void library.toggleSaved(item.id)}
                        aria-pressed={isSaved}
                        aria-label={isSaved ? `Remove ${item.name} from Vault` : `Save ${item.name} to Vault`}
                        className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-2.5 text-xs transition ${
                          isSaved
                            ? "border-accent/55 bg-accent/15 text-accent-text"
                            : "border-border bg-surface text-fg-2 hover:text-fg"
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 ${isSaved ? "fill-current" : ""}`} aria-hidden />
                        {isSaved ? "Saved" : "Save"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
