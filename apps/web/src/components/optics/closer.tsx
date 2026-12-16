"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@/lib/theme";
import { BorderBeam } from "@/components/vendor/border-beam";
import { Marquee } from "@/components/vendor/marquee";
import ShinyText from "@/components/vendor/shiny-text";

gsap.registerPlugin(useGSAP);

const WORDS = ["Select", "Identify", "Discover", "Compare"];

export function Closer() {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const wordSweep = useRef<HTMLSpanElement>(null);
  const lensO = useRef<SVGSVGElement>(null);
  const aiDot = useRef<HTMLSpanElement>(null);
  const aiChars = useRef<(HTMLSpanElement | null)[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(Boolean(entry?.isIntersecting)),
      { threshold: 0.15 }
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  useGSAP(
    () => {
      const sweepEl = wordSweep.current;
      const lensEl = lensO.current;
      const dotEl = aiDot.current;
      const chars = aiChars.current.filter((el): el is HTMLSpanElement => Boolean(el));
      if (!sweepEl || !lensEl) return;

      if (reduced || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(sweepEl, { backgroundPosition: "0% 0" });
        gsap.set(lensEl, { rotate: 0, opacity: 1, scale: 1 });
        if (dotEl) gsap.set(dotEl, { opacity: 1, scale: 1, y: 0 });
        gsap.set(chars, { opacity: 1, y: 0, scaleY: 1, scaleX: 1 });
        return;
      }

      if (!visible) {
        gsap.set(sweepEl, { backgroundPosition: "100% 0" });
        gsap.set(lensEl, { rotate: -200, opacity: 0.18, scale: 0.88 });
        if (dotEl) gsap.set(dotEl, { opacity: 0, scale: 0, y: 12 });
        gsap.set(chars, { opacity: 0, y: "0.35em", scaleY: 0.72, scaleX: 1.15 });
        return;
      }

      // Driven by IntersectionObserver (`visible`) so it is 100% immune to OpticsScene pin spacers
      // and ALWAYS sweeps cleanly all the way through "AmoCart", then launches jumping ".ai".
      const tl = gsap.timeline();

      // 1. Sweep fill cleanly all the way across "Am[O]Cart"
      tl.fromTo(
        sweepEl,
        { backgroundPosition: "100% 0" },
        { backgroundPosition: "0% 0", duration: 1.0, ease: "power2.inOut" },
        0
      );

      // 2. Rotate optical lens "O" in sync with the sweep
      tl.fromTo(
        lensEl,
        { rotate: -200, opacity: 0.18, scale: 0.88 },
        { rotate: 0, opacity: 1, scale: 1, duration: 0.9, ease: "power3.out" },
        0.04
      );

      // 3. Pop the "." dot right after "Cart" finishes filling
      if (dotEl) {
        tl.fromTo(
          dotEl,
          { opacity: 0, scale: 0, y: 12 },
          { opacity: 1, scale: 1, y: 0, duration: 0.26, ease: "back.out(2.4)" },
          0.88
        );
      }

      // 4. Energetic staggered jump-in for "a" and "i"
      if (chars.length > 0) {
        tl.fromTo(
          chars,
          { opacity: 0, y: "0.35em", scaleY: 0.72, scaleX: 1.15 },
          {
            opacity: 1,
            y: "-0.26em",
            scaleY: 1.12,
            scaleX: 0.92,
            duration: 0.26,
            ease: "power2.out",
            stagger: 0.09,
          },
          0.94
        ).to(
          chars,
          {
            y: 0,
            scaleY: 1,
            scaleX: 1,
            duration: 0.46,
            ease: "bounce.out",
            stagger: 0.09,
          },
          ">-0.08"
        );

        // 5. Continuous playful periodic jump on "a" and "i" while banner is visible
        const hopTl = gsap.timeline({ repeat: -1, repeatDelay: 1.5, paused: true });
        hopTl
          .to(chars, {
            y: "-0.22em",
            scaleY: 1.09,
            scaleX: 0.94,
            duration: 0.22,
            ease: "power2.out",
            stagger: 0.08,
          })
          .to(chars, {
            y: 0,
            scaleY: 1,
            scaleX: 1,
            duration: 0.42,
            ease: "bounce.out",
            stagger: 0.08,
          });

        tl.call(() => {
          hopTl.play(0);
        });
      }
    },
    { scope: root, dependencies: [reduced, visible], revertOnUpdate: true }
  );

  return (
    <section ref={root} aria-label="Open Lens" className="relative overflow-hidden border-t border-border pb-10 pt-20">
      <Marquee className="[--duration:38s] [--gap:3rem]" repeat={4} aria-hidden>
        {WORDS.map((w) => (
          <span
            key={w}
            className="ghost-type px-4 text-[clamp(40px,7vw,110px)] font-extrabold leading-none tracking-[-0.05em]"
          >
            {w}
            <span className="mx-8 text-cyan-text">/</span>
          </span>
        ))}
      </Marquee>
      <div className="mx-auto mt-16 flex max-w-[1360px] flex-col items-center gap-8 px-[clamp(16px,3vw,32px)] text-center">
        <div
          role="img"
          aria-label="AmoCart.ai"
          className="flex select-none items-end justify-center pt-[0.28em] text-[clamp(52px,15.5vw,270px)] font-extrabold leading-[0.82] tracking-[-0.07em]"
        >
          {/* "AmoCart" sweeps 100% cleanly from left to right */}
          <span ref={wordSweep} className="fill-sweep inline-flex items-end">
            <span aria-hidden>Am</span>
            <svg
              ref={lensO}
              aria-hidden
              viewBox="0 0 100 100"
              className="mx-[0.01em] mb-[0.02em] size-[0.66em] shrink-0 overflow-visible [color:var(--fg)]"
            >
              <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" strokeWidth="17" />
              <path
                d="M12 30V14a2 2 0 0 1 2-2h16M70 12h16a2 2 0 0 1 2 2v16M88 70v16a2 2 0 0 1-2 2H70M30 88H14a2 2 0 0 1-2-2V70"
                fill="none"
                stroke="var(--cyan-text)"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <circle cx="50" cy="50" r="9" fill="var(--cyan-text)" />
            </svg>
            <span aria-hidden>Cart</span>
          </span>

          {/* ".ai" jumps playfully after "Cart" finishes filling */}
          <span aria-hidden className="ml-[0.03em] inline-flex items-end font-semibold tracking-[-0.04em]">
            <span
              ref={aiDot}
              className="inline-block text-cyan-text"
            >
              .
            </span>
            {["a", "i"].map((ch, idx) => (
              <span
                key={ch}
                ref={(el) => {
                  aiChars.current[idx] = el;
                }}
                className="inline-block origin-bottom bg-gradient-to-br from-accent-text via-cyan-text to-violet-text bg-clip-text text-transparent"
              >
                {ch}
              </span>
            ))}
          </span>
        </div>

        <div className="optic-actions flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/lens"
            className="group relative inline-flex h-14 items-center gap-3 overflow-hidden rounded-2xl border border-border-strong bg-surface px-7 text-base font-medium"
          >
            {visible && !reduced ? (
              <ShinyText
                text="Open Lens"
                color={theme === "dark" ? "#f6f7fb" : "#0b0d14"}
                shineColor={theme === "dark" ? "#22d3ee" : "#4338ca"}
                speed={3.2}
              />
            ) : (
              "Open Lens"
            )}
            <ArrowUpRight
              className="size-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              strokeWidth={1.7}
              aria-hidden
            />
            {visible && !reduced && (
              <BorderBeam size={70} duration={5} colorFrom="#6366f1" colorTo="#22d3ee" />
            )}
          </Link>
          <Link
            href="/studio"
            className="inline-flex h-14 items-center rounded-2xl px-5 text-base text-fg-2 transition-colors hover:text-fg"
          >
            Studio
          </Link>
          <Link
            href="/vault"
            className="inline-flex h-14 items-center rounded-2xl px-5 text-base text-fg-2 transition-colors hover:text-fg"
          >
            Saved
          </Link>
        </div>
        <p className="max-w-[70ch] text-xs text-fg-3">
          The sample scene is curated. Prices are labelled by source and may be historical. Video and
          photos stay in your browser unless you choose an optional cloud step.
        </p>
      </div>
    </section>
  );
}
