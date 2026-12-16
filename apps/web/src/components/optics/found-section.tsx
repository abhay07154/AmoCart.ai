"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "motion/react";
import Link from "next/link";
import { Search, Heart } from "lucide-react";
import { fetchDiscover, type DiscoverItem } from "@/lib/api";
import { formatPaise, spriteStyle } from "@/lib/format";
import { PriceBadge } from "@/components/discover/price-badge";
import { useSaved } from "@/components/discover/use-saved";

import { cn } from "@/lib/cn";
import { RETICLES } from "./optics-scene";

const PEAKY_SCENE_ITEMS: (DiscoverItem & { thumb?: string; thumbPos?: string })[] = [
  {
    id: "DEMO-CAP-001",
    name: "Herringbone Tweed 8-Panel Flat Cap",
    kind: "Headwear",
    tags: "flat cap, tweed, headwear, peaky",
    art: 0,
    source: "Scene match",
    reason: "Charcoal wool-blend newsboy silhouette from the sample frame",
    price_paise: 249900,
    price_kind: "demo",
    thumb: "/assets/peaky/peaky-flat-cap.jpg",
  },
  {
    id: "DEMO-COT-002",
    name: "Tailored Charcoal Wool Overcoat",
    kind: "Outerwear",
    tags: "wool overcoat, coat, trench, blazer, peaky",
    art: 0,
    source: "Scene match",
    reason: "Structured notch-lapel heavy wool overcoat in matte charcoal",
    price_paise: 1490000,
    price_kind: "demo",
    thumb: "/assets/peaky/peaky-wool-overcoat.jpg",
  },
  {
    id: "DEMO-WTC-003",
    name: "Vintage Brass Chain Pocket Watch",
    kind: "Watches",
    tags: "pocket watch, watch, gold, brass, timepiece",
    art: 0,
    source: "Scene match",
    reason: "Antique gold-tone mechanical fob watch with waistcoat chain",
    price_paise: 899000,
    price_kind: "demo",
    thumb: "/assets/peaky/peaky-pocket-watch.jpg",
  },
  {
    id: "DEMO-BAG-004",
    name: "Full-Grain Leather Gladstone Bag",
    kind: "Bags",
    tags: "leather bag, briefcase, duffle, weekender",
    art: 0,
    source: "Scene match",
    reason: "Distressed espresso leather weekender with brass buckle straps",
    price_paise: 1240000,
    price_kind: "demo",
    thumb: "/assets/peaky/peaky-gladstone-bag.jpg",
  },
  {
    id: "DEMO-GLS-005",
    name: "Round Wire-Frame Optical Glasses",
    kind: "Eyewear",
    tags: "round glasses, wire glasses, eyewear, shades",
    art: 0,
    source: "Scene match",
    reason: "Slim heritage metal round frames with anti-glare lenses",
    price_paise: 429000,
    price_kind: "demo",
    thumb: "/assets/peaky/peaky-wire-glasses.jpg",
  },
  {
    id: "DEMO-BTS-006",
    name: "Oxblood Cap-Toe Leather Lace Boots",
    kind: "Footwear",
    tags: "leather boots, boots, shoes, footwear",
    art: 0,
    source: "Scene match",
    reason: "Goodyear-welted burnished leather derby boots from the sample frame",
    price_paise: 749000,
    price_kind: "demo",
    thumb: "/assets/peaky/peaky-leather-boots.jpg",
  },
  {
    id: "DEMO-VST-007",
    name: "Charcoal Herringbone Tweed Waistcoat",
    kind: "Tailoring",
    tags: "waistcoat, vest, tweed, suit, peaky",
    art: 0,
    source: "Scene match",
    reason: "Five-button tailored herringbone wool vest worn beneath the overcoat",
    price_paise: 549000,
    price_kind: "demo",
    thumb: "/assets/peaky/peaky-tweed-waistcoat.jpg",
  },
  {
    id: "DEMO-TIE-008",
    name: "Black Woven Silk Tie & Brass Collar Pin",
    kind: "Accessories",
    tags: "silk tie, necktie, collar pin, brass, accessories",
    art: 0,
    source: "Scene match",
    reason: "Matte black grenadine silk tie paired with antique brass collar bar",
    price_paise: 189000,
    price_kind: "demo",
    thumb: "/assets/peaky/peaky-silk-tie.jpg",
  },
];

export function ResultRow({ item, index, saved, onToggle }: { item: DiscoverItem & { thumb?: string; thumbPos?: string }; index: number; saved: boolean; onToggle: (id: string, active: boolean) => void }) {
  const sprite = spriteStyle(item.art);
  return (
    <motion.li initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-8% 0px" }} transition={{ duration: 0.6, delay: (index % 4) * 0.07, ease: [0.16, 1, 0.3, 1] }}
      className="match-line group grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-5 border-t border-border py-5 transition-colors hover:border-[var(--reticle)] max-sm:grid-cols-[56px_minmax(0,1fr)_auto] max-sm:gap-3">
      <div className="match-art size-[72px] overflow-hidden rounded-lg bg-[#141122] max-sm:size-14">
        {item.thumb ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={item.thumb} alt={item.name} className="size-full object-cover transition-transform duration-700 group-hover:scale-110" style={{ objectPosition: item.thumbPos ?? "50% 50%" }} />
        ) : sprite ? <div role="img" aria-label={item.name} className="size-full bg-no-repeat transition-transform duration-700 group-hover:scale-110" style={sprite} /> : <div className="grid size-full place-items-center p-1 text-center font-mono text-[11px] text-slate-700" aria-hidden>#{String(index + 1).padStart(2, "0")}</div>}
      </div>
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium leading-[1.35] text-fg-3 [overflow-wrap:anywhere]">{item.kind} · {item.source}</p>
        <h3 className="line-clamp-2 text-[16.5px] font-semibold leading-[1.3] tracking-[-0.015em] text-fg">{item.name}</h3>
        <p className="mt-0.5 line-clamp-1 text-[13.5px] leading-[1.45] text-fg-2">{item.reason}</p>
      </div>
      <div className="match-meta flex items-center gap-4 max-sm:flex-col max-sm:items-end max-sm:gap-1.5">
        <div className="text-right"><div className="text-[20px] font-semibold leading-tight tabular-nums tracking-[-0.02em] text-fg">{formatPaise(item.price_paise)}</div><PriceBadge kind={item.price_kind} className="mt-1" /></div>
        <button type="button" aria-pressed={saved} aria-label={saved ? `Remove ${item.name} from saved` : `Save ${item.name}`} onClick={() => onToggle(item.id, !saved)}
          className={cn("grid size-10 place-items-center rounded-full border transition-[transform,background-color,border-color] hover:scale-105 active:scale-95", saved ? "border-transparent bg-accent-bg text-white" : "border-border-strong text-fg-2 hover:border-[var(--reticle)] hover:text-fg")}>
          <Heart className={cn("size-[18px]", saved && "fill-current")} strokeWidth={1.7} aria-hidden />
        </button>
      </div>
    </motion.li>
  );
}

export function FoundSection({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  const saved = useSaved();
  const term = query.trim();
  // Both catalogues lead with the studio sample. Match IDs, never unrelated top-ranked results.
  const { data, isPending: loading, isError: failed, refetch } = useQuery({
    queryKey: ["found", term],
    queryFn: ({ signal }) => fetchDiscover({ q: term }, signal),
    staleTime: 300_000,
  });
  const rows = data?.items ?? [];
  const lowerTerm = term.toLowerCase();
  const sceneMatches = term
    ? PEAKY_SCENE_ITEMS.filter((item) =>
        `${item.name} ${item.kind} ${item.tags} ${item.reason}`.toLowerCase().includes(lowerTerm)
      )
    : PEAKY_SCENE_ITEMS;
  const items = term
    ? (sceneMatches.length > 0 ? [...sceneMatches, ...rows.filter((r) => !sceneMatches.some((s) => s.id === r.id))] : rows)
    : sceneMatches;

  return (
    <section id="found" aria-labelledby="found-h" className="relative mx-auto max-w-[1360px] px-[clamp(16px,3vw,32px)] pb-28 pt-[clamp(72px,12vh,160px)]">
      <motion.div
        initial={{ opacity: 0, x: -16 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true, margin: "-8% 0px" }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="mb-4 flex items-center gap-3"
      >
        <span className="optic-chapter-bar" aria-hidden />
        <p className="optic-chapter-eyebrow text-[13px] font-medium">{term ? "Search" : "From the sample scene"}</p>
      </motion.div>
      <motion.h2
        id="found-h"
        key={term ? "matches" : "scene"}
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-6% 0px" }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="optic-found-title block text-[clamp(38px,7.4vw,108px)] font-extrabold leading-[0.9] tracking-[-0.06em]"
      >
        {term ? "Your matches." : "Found in frame."}
      </motion.h2>
      <label className="relative mt-6 block max-w-[560px]"><span className="sr-only">Search the catalogue</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 z-10 size-[18px] -translate-y-1/2 text-fg-3" aria-hidden />
        <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} maxLength={120} placeholder="Search the catalogue: “wool overcoat” or “pocket watch”"
          className="h-12 w-full rounded-xl border border-border-strong bg-surface/70 pl-11 pr-4 text-[15px] outline-none backdrop-blur transition-colors placeholder:text-fg-3 hover:border-[var(--reticle)] focus-visible:border-[var(--reticle)]" />
      </label>
      <div className="match-terms" role="group" aria-label="Sample searches">
        {[{label:"In scene",term:""},...RETICLES].map(({term: value,label})=>(
          <button key={value} type="button" aria-pressed={term.toLowerCase()===value} onClick={()=>onQuery(value)} aria-label={label}>
            <span className="max-sm:hidden">{label}</span>
            <span className="sm:hidden">{value === "lamp" ? "Lamp" : value === "stand" ? "Stand" : label}</span>
          </button>
        ))}
      </div>
      <div role="status" aria-live="polite" className="mt-4 min-h-5 text-[13.5px] leading-[1.45] text-fg-2">
        {loading ? "Finding products…" : failed ? "Could not load products." : items.length === 0 ? "Nothing fits yet. Adjust your search." : ""}
        {failed && <button className="ml-3 underline" type="button" onClick={() => void refetch()}>Retry</button>}
        {saved.unavailable && <span className="ml-3 text-warning">Saving is unavailable right now.</span>}
      </div>
      <ul className={term?"mt-2":"match-sheet"}>
        {items.map((item, i) => <ResultRow key={item.id} item={item} index={i} saved={saved.has(item.id)} onToggle={saved.toggle} />)}
        {loading && Array.from({ length: 4 }, (_, i) => <li key={i} className="skeleton my-3 h-[98px] rounded-xl" />)}
      </ul>
      <p className="mt-6 max-w-[62ch] text-[13px] text-fg-2">Historical prices may have changed. <Link className="underline underline-offset-4" href={term?`/lens?q=${encodeURIComponent(term)}`:"/lens"}>Compare retailers in Lens ↗</Link></p>
    </section>
  );
}
