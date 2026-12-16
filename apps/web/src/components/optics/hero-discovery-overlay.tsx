"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

export type HeroSceneItem = {
  id: string;
  title: string;
  vibe: string;
  image: string;
  objectPosition: string;
  matchItem: string;
  matchPrice: string;
  matchConfidence: string;
  matchQuery: string;
  swatches: [string, string, string];
  pins: { label: string; x: string; y: string }[];
};

export const HERO_SCENES: [HeroSceneItem, HeroSceneItem, HeroSceneItem, HeroSceneItem] = [
  {
    id: "tyler-fur",
    title: "Statement Fur",
    vibe: "Retro Cinema",
    image: "/assets/hero/user-tyler-coat.png",
    objectPosition: "50% 14%",
    matchItem: "Tinted Aviator Shades",
    matchPrice: "₹3,890",
    matchConfidence: "98%",
    matchQuery: "red tinted sunglasses",
    swatches: ["#1a0d0a", "#6d28d9", "#c084fc"],
    pins: [
      { label: "Tinted shades", x: "52%", y: "20%" },
      { label: "Fur overcoat", x: "16%", y: "62%" },
    ],
  },
  {
    id: "bond-couple",
    title: "Grand Gala",
    vibe: "Black-Tie Luxury",
    image: "/assets/hero/bond-couple-look.jpg",
    objectPosition: "50% 22%",
    matchItem: "Tailored Peak-Lapel Tuxedo",
    matchPrice: "₹18,500",
    matchConfidence: "98%",
    matchQuery: "black tuxedo blazer",
    swatches: ["#0b0914", "#6d28d9", "#c084fc"],
    pins: [
      { label: "Evening gown", x: "18%", y: "58%" },
      { label: "Peak tuxedo", x: "56%", y: "48%" },
    ],
  },
  {
    id: "matrix-noir",
    title: "Cyber Noir",
    vibe: "Matrix Monochrome",
    image: "/assets/hero/matrix-still.jpg",
    objectPosition: "50% 22%",
    matchItem: "Narrow Cyber Sunglasses",
    matchPrice: "₹4,290",
    matchConfidence: "99%",
    matchQuery: "narrow black sunglasses",
    swatches: ["#09090d", "#4c1d95", "#a78bfa"],
    pins: [
      { label: "Cyber shades", x: "60%", y: "22%" },
      { label: "Leather coat", x: "18%", y: "64%" },
    ],
  },
  {
    id: "leather-moto",
    title: "Noir Moto",
    vibe: "Sculpted Leather",
    image: "/assets/hero/leather-editorial-look.jpg",
    objectPosition: "50% 24%",
    matchItem: "Belted Leather Moto Jacket",
    matchPrice: "₹14,900",
    matchConfidence: "97%",
    matchQuery: "black leather jacket",
    swatches: ["#111118", "#7c3aed", "#d8b4fe"],
    pins: [
      { label: "Moto jacket", x: "54%", y: "42%" },
      { label: "Buckle belt", x: "24%", y: "68%" },
    ],
  },
];

const ACCESSORY_CARDS = [
  { id: "watch", label: "Chrono Watch", price: "₹8,990", image: "/assets/hero/card-watch.jpg", query: "black chronograph watch" },
  { id: "shoes", label: "Noir Boots", price: "₹7,490", image: "/assets/hero/card-shoes.jpg", query: "black leather boots" },
  { id: "glasses", label: "Cyber Shades", price: "₹4,290", image: "/assets/hero/card-glasses.jpg", query: "narrow black sunglasses" },
] as const;

type Props = {
  lensRef: React.RefObject<HTMLDivElement | null>;
  orbitRef: React.RefObject<HTMLDivElement | null>;
  onPulseJelly: (intensity?: number) => void;
};

export function HeroDiscoveryOverlay({ lensRef, orbitRef, onPulseJelly }: Props) {
  const [activeId, setActiveId] = useState<string>(HERO_SCENES[0].id);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();

  const active = HERO_SCENES.find((s) => s.id === activeId) ?? HERO_SCENES[0];

  // Gentle auto-discovery cycle when idle and not reduced-motion
  useEffect(() => {
    if (paused || reduced) return;
    const timer = window.setInterval(() => {
      setActiveId((prev) => {
        const idx = HERO_SCENES.findIndex((s) => s.id === prev);
        return (HERO_SCENES[(idx + 1) % HERO_SCENES.length] ?? HERO_SCENES[0]).id;
      });
      onPulseJelly(0.72);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused, reduced, onPulseJelly]);

  const selectScene = (id: string) => {
    setActiveId(id);
    onPulseJelly(0.95);
  };

  const shuffleScene = () => {
    const idx = HERO_SCENES.findIndex((s) => s.id === activeId);
    selectScene((HERO_SCENES[(idx + 1) % HERO_SCENES.length] ?? HERO_SCENES[0]).id);
  };

  return (
    <>
      {/* Central circular cinematic fashion viewport synced to the WebGL lens aperture */}
      <div
        ref={lensRef}
        aria-label={`Featured visual discovery scene: ${active.title}`}
        className="hero-lens-viewport pointer-events-none absolute left-0 top-0 z-[3] rounded-full"
      >
        {/* Outer electric thunderbolt lightning arcs crackling around the lens rim */}
        {!reduced && (
          <svg
            aria-hidden="true"
            viewBox="0 0 240 240"
            className="hero-lightning-ring pointer-events-none absolute -inset-[10%] size-[120%] overflow-visible"
          >
            <path
              className="hero-bolt-a"
              fill="none"
              stroke="#f5d0fe"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M 120 14 L 136 10 L 146 21 L 166 19 L 176 34 L 194 38 L 199 56 L 216 68 L 214 86 L 228 104 L 220 120 L 229 138 L 216 154 L 219 173 L 201 184 L 197 202 L 178 206 L 167 222 L 148 219 L 134 230 L 120 225 L 103 231 L 88 219 L 70 222 L 58 206 L 40 201 L 36 183 L 19 172 L 22 153 L 10 137 L 18 120 L 10 102 L 23 86 L 20 67 L 38 55 L 43 37 L 61 33 L 72 18 L 91 21 L 104 10 Z"
            />
            <path
              className="hero-bolt-b"
              fill="none"
              stroke="#c084fc"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M 120 18 L 132 14 L 149 23 L 164 25 L 179 38 L 191 45 L 203 61 L 210 76 L 221 94 L 219 112 L 224 128 L 214 146 L 214 166 L 200 179 L 192 195 L 174 202 L 160 216 L 142 216 L 125 224 L 108 219 L 91 223 L 74 212 L 57 208 L 46 192 L 31 182 L 26 164 L 16 148 L 21 129 L 14 111 L 24 94 L 26 75 L 40 61 L 49 44 L 66 37 L 80 24 L 98 22 Z"
            />
            <path
              className="hero-bolt-c"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M 120 12 L 140 16 L 154 12 L 173 27 L 188 29 L 204 49 L 218 59 L 221 81 L 231 99 L 222 120 L 230 144 L 218 162 L 213 184 L 194 196 L 181 214 L 158 217 L 139 229 L 120 221 L 98 229 L 79 216 L 56 213 L 43 195 L 25 182 L 21 160 L 10 142 L 18 120 L 11 97 L 23 79 L 27 57 L 45 46 L 58 28 L 81 25 L 99 12 Z"
            />
          </svg>
        )}
        <div className="relative size-full overflow-hidden rounded-full">
        <AnimatePresence mode="sync">
          <motion.div
            key={active.id}
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="hero-lens-parallax absolute inset-0 size-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- circular hero scene synced to WebGL lens geometry */}
            <img
              src={active.image}
              alt={`${active.title} — ${active.vibe} look`}
              className="size-full object-cover"
              style={{ objectPosition: active.objectPosition }}
            />
            {/* Curated detection pins inside the active lens */}
            {active.pins.map((pin, idx) => (
              <motion.span
                key={pin.label}
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.42, delay: 0.16 + idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="optic-chip max-[480px]:hidden"
                style={{ left: pin.x, top: pin.y }}
              >
                <i className="optic-chip-dot" />
                <span>{pin.label}</span>
              </motion.span>
            ))}
          </motion.div>
        </AnimatePresence>
        </div>
      </div>

      {/* Surrounding floating AI discovery cards */}
      <div
        ref={orbitRef}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="hero-orbit-layer pointer-events-none absolute inset-0 z-[5]"
      >
        {/* Desktop orbital constellation around the central lens — wide clearance from lens halo */}
        <div className="relative mx-auto hidden h-full max-w-[1640px] lg:block">
          {/* Left-top: Scene card 1 */}
          <motion.button
            type="button"
            onClick={() => selectScene(HERO_SCENES[0].id)}
            onMouseEnter={() => onPulseJelly(0.55)}
            initial={reduced ? false : { opacity: 0, x: -24, y: 12 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            whileHover={reduced ? undefined : { scale: 1.05, y: -4 }}
            transition={{ type: "spring", stiffness: 280, damping: 24 }}
            className="hero-float-card hero-float-a pointer-events-auto absolute left-[clamp(24px,3.2vw,64px)] top-[16%] w-[156px] text-left"
            data-active={activeId === HERO_SCENES[0].id ? "1" : "0"}
          >
            {activeId === HERO_SCENES[0].id && (
              <motion.span layoutId="hero-active-ring" className="hero-active-ring" transition={{ type: "spring", stiffness: 360, damping: 30 }} />
            )}
            <div className="hero-card-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={HERO_SCENES[0].image} alt={HERO_SCENES[0].title} className="size-full object-cover object-top" />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold tracking-[-0.01em] text-fg">{HERO_SCENES[0].title}</span>
              <span className="font-mono text-[10px] text-[var(--reticle)]">01</span>
            </div>
            <p className="font-mono text-[10px] text-fg-3">{HERO_SCENES[0].vibe}</p>
          </motion.button>

          {/* Left-mid: Scene card 2 */}
          <motion.button
            type="button"
            onClick={() => selectScene(HERO_SCENES[1].id)}
            onMouseEnter={() => onPulseJelly(0.55)}
            initial={reduced ? false : { opacity: 0, x: -28, y: 16 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            whileHover={reduced ? undefined : { scale: 1.05, y: -4 }}
            transition={{ type: "spring", stiffness: 280, damping: 24, delay: 0.08 }}
            className="hero-float-card hero-float-b pointer-events-auto absolute left-[clamp(196px,13.5vw,244px)] top-[29%] w-[150px] text-left"
            data-active={activeId === HERO_SCENES[1].id ? "1" : "0"}
          >
            {activeId === HERO_SCENES[1].id && (
              <motion.span layoutId="hero-active-ring" className="hero-active-ring" transition={{ type: "spring", stiffness: 360, damping: 30 }} />
            )}
            <div className="hero-card-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={HERO_SCENES[1].image} alt={HERO_SCENES[1].title} className="size-full object-cover object-top" />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold tracking-[-0.01em] text-fg">{HERO_SCENES[1].title}</span>
              <span className="font-mono text-[10px] text-[var(--reticle)]">02</span>
            </div>
            <p className="font-mono text-[10px] text-fg-3">{HERO_SCENES[1].vibe}</p>
          </motion.button>

          {/* Left-lower: Curated Watch / Shoes / Glasses product strip */}
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 24, delay: 0.14 }}
            className="hero-float-card hero-float-c pointer-events-auto absolute left-[clamp(24px,3.2vw,64px)] top-[46%] w-[212px] text-left"
          >
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--reticle)]">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="size-3" /> Complete look
              </span>
              <button type="button" onClick={shuffleScene} className="hover:underline">Next ↻</button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ACCESSORY_CARDS.map((acc) => (
                <Link
                  key={acc.id}
                  href={`/lens?q=${encodeURIComponent(acc.query)}`}
                  onMouseEnter={() => onPulseJelly(0.5)}
                  className="group/acc block overflow-hidden rounded-lg border border-white/10 bg-black/30 p-1 transition-colors hover:border-[var(--reticle)]/60"
                >
                  <div className="aspect-square overflow-hidden rounded-md">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={acc.image} alt={acc.label} className="size-full object-cover transition-transform duration-300 group-hover/acc:scale-110" />
                  </div>
                  <p className="mt-1 truncate text-center font-mono text-[9px] text-fg-2">{acc.label.split(" ")[1] ?? acc.label}</p>
                </Link>
              ))}
            </div>
          </motion.div>

          {/* Right-top: Scene card 3 */}
          <motion.button
            type="button"
            onClick={() => selectScene(HERO_SCENES[2].id)}
            onMouseEnter={() => onPulseJelly(0.55)}
            initial={reduced ? false : { opacity: 0, x: 24, y: 12 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            whileHover={reduced ? undefined : { scale: 1.05, y: -4 }}
            transition={{ type: "spring", stiffness: 280, damping: 24, delay: 0.06 }}
            className="hero-float-card hero-float-b pointer-events-auto absolute right-[clamp(24px,3.2vw,64px)] top-[16%] w-[156px] text-left"
            data-active={activeId === HERO_SCENES[2].id ? "1" : "0"}
          >
            {activeId === HERO_SCENES[2].id && (
              <motion.span layoutId="hero-active-ring" className="hero-active-ring" transition={{ type: "spring", stiffness: 360, damping: 30 }} />
            )}
            <div className="hero-card-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={HERO_SCENES[2].image} alt={HERO_SCENES[2].title} className="size-full object-cover object-top" />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold tracking-[-0.01em] text-fg">{HERO_SCENES[2].title}</span>
              <span className="font-mono text-[10px] text-[var(--reticle)]">03</span>
            </div>
            <p className="font-mono text-[10px] text-fg-3">{HERO_SCENES[2].vibe}</p>
          </motion.button>

          {/* Right-mid: Scene card 4 */}
          <motion.button
            type="button"
            onClick={() => selectScene(HERO_SCENES[3].id)}
            onMouseEnter={() => onPulseJelly(0.55)}
            initial={reduced ? false : { opacity: 0, x: 28, y: 16 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            whileHover={reduced ? undefined : { scale: 1.05, y: -4 }}
            transition={{ type: "spring", stiffness: 280, damping: 24, delay: 0.12 }}
            className="hero-float-card hero-float-a pointer-events-auto absolute right-[clamp(196px,13.5vw,244px)] top-[29%] w-[150px] text-left"
            data-active={activeId === HERO_SCENES[3].id ? "1" : "0"}
          >
            {activeId === HERO_SCENES[3].id && (
              <motion.span layoutId="hero-active-ring" className="hero-active-ring" transition={{ type: "spring", stiffness: 360, damping: 30 }} />
            )}
            <div className="hero-card-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={HERO_SCENES[3].image} alt={HERO_SCENES[3].title} className="size-full object-cover object-center" />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold tracking-[-0.01em] text-fg">{HERO_SCENES[3].title}</span>
              <span className="font-mono text-[10px] text-[var(--reticle)]">04</span>
            </div>
            <p className="font-mono text-[10px] text-fg-3">{HERO_SCENES[3].vibe}</p>
          </motion.button>

          {/* Right-lower: Live detected product match card */}
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.18 }}
            className="hero-float-card hero-float-c pointer-events-auto absolute right-[clamp(24px,3.2vw,64px)] top-[47%] w-[204px]"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--reticle)]">
                  <span>Detected match</span>
                  <span>{active.matchConfidence}</span>
                </div>
                <p className="mt-1.5 line-clamp-1 text-[13px] font-semibold text-fg">{active.matchItem}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-mono text-[12px] font-semibold text-fg">{active.matchPrice}</span>
                  <Link
                    href={`/lens?q=${encodeURIComponent(active.matchQuery)}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--reticle)]/45 bg-[var(--reticle)]/12 px-2.5 py-1 font-mono text-[10px] font-medium text-[var(--reticle)] transition-colors hover:bg-[var(--reticle)]/22"
                  >
                    Open Lens <ArrowUpRight className="size-3" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Mobile / Tablet compact floating discovery strip positioned cleanly above headline */}
        <div className="pointer-events-auto absolute inset-x-4 top-[calc(var(--app-header-height)+54px)] flex items-center justify-center gap-2 lg:hidden">
          {HERO_SCENES.map((scene) => {
            const isActive = scene.id === activeId;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => selectScene(scene.id)}
                className="hero-mobile-pill relative flex items-center gap-1.5 rounded-full p-1 pr-2.5 text-left transition-transform active:scale-95"
                data-active={isActive ? "1" : "0"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={scene.image} alt={scene.title} className="size-6 rounded-full object-cover object-top" />
                <span className="font-mono text-[10px] font-medium text-fg max-[400px]:hidden">{scene.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
