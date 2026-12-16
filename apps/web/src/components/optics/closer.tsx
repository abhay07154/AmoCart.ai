"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/theme";
import { BorderBeam } from "@/components/vendor/border-beam";
import { Marquee } from "@/components/vendor/marquee";
import ShinyText from "@/components/vendor/shiny-text";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const WORDS = ["Select", "Identify", "Discover", "Compare"];

export function Closer() {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const lensO = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)));
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  useGSAP(() => {
    if (reduced || matchMedia("(prefers-reduced-motion: reduce)").matches) { gsap.set(mark.current, { backgroundPosition: "0% 0" }); return; }
    const st = { trigger: mark.current, start: "top 88%", end: "top 38%", scrub: 0.6 };
    gsap.fromTo(mark.current, { backgroundPosition: "100% 0" }, { backgroundPosition: "0% 0", ease: "none", scrollTrigger: st });
    gsap.fromTo(lensO.current, { rotate: -200, opacity: 0.14 }, { rotate: 0, opacity: 1, ease: "none", scrollTrigger: st });
  }, { scope: root, dependencies: [reduced], revertOnUpdate: true });
  return (
    <section ref={root} aria-label="Open Lens" className="relative overflow-hidden border-t border-border pb-10 pt-20">
      <Marquee className="[--duration:38s] [--gap:3rem]" repeat={4} aria-hidden>
        {WORDS.map((w) => <span key={w} className="ghost-type px-4 text-[clamp(40px,7vw,110px)] font-extrabold leading-none tracking-[-0.05em]">{w}<span className="mx-8 text-cyan-text">/</span></span>)}
      </Marquee>
      <div className="mx-auto mt-16 flex max-w-[1360px] flex-col items-start gap-8 px-[clamp(16px,3vw,32px)]">
        <div ref={mark} role="img" aria-label="AmoCart.ai" className="fill-sweep flex select-none items-end text-[clamp(56px,17vw,300px)] font-extrabold leading-[0.82] tracking-[-0.07em]">
          <span aria-hidden>Am</span>
          <svg ref={lensO} aria-hidden viewBox="0 0 100 100" className="mx-[0.01em] mb-[0.02em] size-[0.66em] shrink-0 overflow-visible [color:var(--fg)]">
            <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" strokeWidth="17" />
            <path d="M12 30V14a2 2 0 0 1 2-2h16M70 12h16a2 2 0 0 1 2 2v16M88 70v16a2 2 0 0 1-2 2H70M30 88H14a2 2 0 0 1-2-2V70" fill="none" stroke="var(--cyan-text)" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="50" cy="50" r="9" fill="var(--cyan-text)" />
          </svg>
          <span aria-hidden>Cart</span><span aria-hidden className="ml-[0.05em] font-light">.ai</span>
        </div>
        <div className="optic-actions flex flex-wrap items-center gap-4">
          <Link href="/lens" className="group relative inline-flex h-14 items-center gap-3 overflow-hidden rounded-2xl border border-border-strong bg-surface px-7 text-base font-medium">
            {visible && !reduced ? <ShinyText text="Open Lens" color={theme === "dark" ? "#f6f7fb" : "#0b0d14"} shineColor={theme === "dark" ? "#22d3ee" : "#4338ca"} speed={3.2} /> : "Open Lens"}
            <ArrowUpRight className="size-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" strokeWidth={1.7} aria-hidden />
            {visible && !reduced && <BorderBeam size={70} duration={5} colorFrom="#6366f1" colorTo="#22d3ee" />}
          </Link>
          <Link href="/studio" className="inline-flex h-14 items-center rounded-2xl px-5 text-base text-fg-2 transition-colors hover:text-fg">Studio</Link>
          <a href="/legacy?panel=saved" className="inline-flex h-14 items-center rounded-2xl px-5 text-base text-fg-2 transition-colors hover:text-fg">Saved</a>
        </div>
        <p className="max-w-[70ch] text-xs text-fg-3">The sample scene is curated. Prices are labelled by source and may be historical. Video and photos stay in your browser unless you choose an optional cloud step.</p>
      </div>
    </section>
  );
}
