"use client";

import { motion } from "motion/react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

type Tag = { label: string; term: string; x: number; y: number; w: number; h: number };
const SCENES: { src: string; alt: string; position: string; tags: Tag[] }[] = [
  { src: "/assets/loft.jpg", alt: "Desk accessories at sunset", position: "50% 50%", tags: [
    { label: "Headphones", term: "headphones", x: 22, y: 74, w: 31, h: 28 }, { label: "Desk lamp", term: "lamp", x: 85, y: 43, w: 19, h: 37 }] },
  { src: "/assets/coast.jpg", alt: "A woman with sunglasses and a raffia tote on the Amalfi coast", position: "86% 50%", tags: [
    { label: "Sunglasses", term: "sunglasses", x: 53, y: 21, w: 17, h: 11 }, { label: "Raffia tote", term: "tote", x: 88, y: 76, w: 22, h: 42 }] },
];
const IDLE = "Select a box to search the catalog";

/** Sample-scene detection demo. Boxes are curated, not model output, and the badge says so. */
export function ScanStage({ onSearch }: { onSearch: (term: string) => void }) {
  const [i, setI] = useState(0);
  const [readout, setReadout] = useState(IDLE);
  const scene = SCENES[i % SCENES.length]!;
  return (
    <div className="relative isolate aspect-[16/10] overflow-hidden rounded-2xl border border-border-strong bg-[var(--media-bg)] shadow-[var(--shadow-lg),var(--glow-soft)]" aria-label="Sample scene with detected objects">
      <motion.img key={scene.src} src={scene.src} alt={scene.alt} initial={{ opacity: 0.4, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        className="absolute inset-0 size-full object-cover" style={{ objectPosition: scene.position }} fetchPriority="high" />
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(180deg,rgb(9_9_11/.35),transparent_22%,transparent_62%,rgb(9_9_11/.78)),repeating-linear-gradient(0deg,rgb(255_255_255/.025)_0_1px,transparent_1px_4px)]" />
      <div key={`beam-${i}`} aria-hidden className="absolute inset-x-0 z-[2] h-0.5 bg-gradient-to-r from-transparent via-cyan to-transparent shadow-[0_0_18px_2px_rgb(34_211_238/.55)] [animation:beam-once_2.8s_.3s_ease-in-out_both]" />
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[3] flex items-center justify-between">
        <span className="rounded-md border border-white/10 bg-black/60 px-1.5 py-0.5 text-[11px] font-medium text-violet-text backdrop-blur">Sample scene</span>
        <span className="rounded bg-black/60 px-2 py-1 font-mono text-xs text-white/80 backdrop-blur">{String(i + 1).padStart(2, "0")} / {String(SCENES.length).padStart(2, "0")}</span>
      </div>
      {scene.tags.map((t, n) => (
        <motion.button
          key={`${scene.src}-${t.term}`} type="button" aria-label={`Search the catalog for ${t.label}`}
          initial={{ opacity: 0, scale: 1.35 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 + n * 0.25 }}
          whileHover={{ scale: 1.03 }}
          onPointerEnter={() => setReadout(`Identified: ${t.label} · open to search the catalog`)} onFocus={() => setReadout(`Identified: ${t.label} · open to search the catalog`)}
          onPointerLeave={() => setReadout(IDLE)} onBlur={() => setReadout(IDLE)} onClick={() => onSearch(t.term)}
          style={{ left: `${t.x}%`, top: `${t.y}%`, width: `${t.w}%`, height: `${t.h}%`, translate: "-50% -50%" }}
          className="group/tag absolute z-[3] rounded-md border border-cyan/70 bg-cyan/5 text-cyan-100 transition-[background-color,box-shadow] hover:bg-cyan/15 hover:shadow-[0_0_0_1px_rgb(34_211_238/.4),0_0_28px_-2px_rgb(34_211_238/.55)] focus-visible:bg-cyan/15"
        >
          <span className="absolute -top-[2px] -left-[2px] size-2.5 border-l-2 border-t-2 border-cyan" /><span className="absolute -right-[2px] -top-[2px] size-2.5 border-r-2 border-t-2 border-cyan" />
          <span className="absolute -bottom-[2px] -left-[2px] size-2.5 border-b-2 border-l-2 border-cyan" /><span className="absolute -bottom-[2px] -right-[2px] size-2.5 border-b-2 border-r-2 border-cyan" />
          <span className="absolute -left-px bottom-[calc(100%+6px)] whitespace-nowrap rounded border border-cyan/50 bg-black/80 px-2 py-[3px] font-mono text-[11px] font-medium text-cyan-200 backdrop-blur">{t.label}</span>
        </motion.button>
      ))}
      <div className="absolute inset-x-4 bottom-3 z-[3] flex items-center justify-between gap-3">
        <p role="status" aria-live="polite" className="flex min-w-0 items-center gap-2 truncate font-mono text-xs text-cyan-100">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-cyan shadow-[0_0_10px_var(--cyan)]" />{readout}
        </p>
        <div className="flex items-center gap-1">
          {[{ d: -1, Icon: ChevronLeft, label: "Previous scene" }, { d: 1, Icon: ChevronRight, label: "Next scene" }].map(({ d, Icon, label }) => (
            <button key={label} type="button" aria-label={label} onClick={() => { setI((i + d + SCENES.length) % SCENES.length); setReadout(IDLE); }}
              className="grid size-9 place-items-center rounded-lg border border-white/12 bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/80"><Icon className="size-[18px]" strokeWidth={1.7} aria-hidden /></button>
          ))}
          <a href="/studio" className="ml-2 inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent-bg px-3 text-xs font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/.18)] transition-colors hover:bg-[var(--accent-hover)] max-sm:hidden">Explore scene<ArrowUpRight className="size-4" strokeWidth={1.7} aria-hidden /></a>
        </div>
      </div>
    </div>
  );
}
