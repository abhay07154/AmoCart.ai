"use client";

import { motion } from "motion/react";
import { Crosshair, Film, ListFilter, ScanEye, Columns2, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

const STEPS: { label: string; icon: LucideIcon; title: string; body: string }[] = [
  { label: "Video", icon: Film, title: "Open a clip or photo", body: "Drop a local video or image into Lens. Nothing is uploaded unless you choose an optional cloud step." },
  { label: "Select", icon: ScanEye, title: "Select one object", body: "Pause the video, then drag a box around the object or tap to focus. Keyboard controls move and resize the box." },
  { label: "Identify", icon: Crosshair, title: "Identify on device", body: "A MobileNet model running in your browser suggests keywords you can edit. Optional cloud identification asks first." },
  { label: "Retailers", icon: ListFilter, title: "Check retailers", body: "Search the bundled catalogue and any connected retailer listings, with direct links to Amazon.in and Flipkart." },
  { label: "Compare", icon: Columns2, title: "Compare prices", body: "See lowest total, delivery and ratings side by side. Every price is labelled demo, historical or live. Nothing is invented." },
];

/** Five-step pipeline with a lit path that follows the active node (the Magic UI "Animated Beam" idea, built natively). */
export function Pipeline() {
  const [step, setStep] = useState(0);
  const [pinned, setPinned] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(Boolean(e?.isIntersecting)), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (pinned || !visible || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2600);
    return () => clearInterval(t);
  }, [pinned, visible]);

  const active = STEPS[step]!;
  return (
    <section aria-labelledby="pipe-h" className="mx-auto max-w-[1360px] px-[clamp(16px,3vw,32px)] pb-16 pt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="pipe-h" className="text-[clamp(24px,2.2vw+12px,32px)] font-semibold tracking-[-0.03em]">From frame to best price</h2>
        <p className="text-sm text-fg-2">The same five steps run in Lens. Select a step to see what happens.</p>
      </div>
      <div ref={ref} className="mt-6 rounded-2xl border border-border bg-gradient-to-b from-surface/90 to-raised p-5 pt-6 shadow-[var(--shadow-md)] max-sm:px-3">
        <ol className="relative grid grid-cols-5">
          <span aria-hidden className="absolute left-[10%] right-[10%] top-[27px] h-0.5 rounded bg-border-strong max-sm:top-[22px]" />
          <motion.span aria-hidden className="absolute left-[10%] top-[27px] h-0.5 origin-left rounded bg-[linear-gradient(120deg,#6366f1,#22d3ee,#a78bfa)] shadow-[0_0_14px_rgb(34_211_238/.55)] max-sm:top-[22px]"
            style={{ width: "80%" }} animate={{ scaleX: step / (STEPS.length - 1) }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }} />
          {STEPS.map((s, i) => (
            <li key={s.label} className="relative z-10">
              <button type="button" aria-pressed={i === step}
                onClick={() => { setPinned(true); setStep(i); }}
                onPointerEnter={() => { if (!pinned) setStep(i); }}
                className="group flex w-full flex-col items-center gap-2 pb-1 text-fg-2 transition-colors hover:text-fg aria-pressed:text-fg">
                <span className={cn("relative grid size-[54px] place-items-center rounded-xl border bg-surface transition-[border-color,box-shadow,color,transform] duration-300 group-hover:-translate-y-0.5 max-sm:size-11",
                  i === step ? "border-accent text-cyan-text shadow-[var(--glow-accent)]" : i < step ? "border-cyan/50 text-cyan-text" : "border-border-strong")}>
                  <s.icon className="size-[22px]" strokeWidth={1.7} aria-hidden />
                  <span className="absolute -right-2 -top-2 rounded bg-background px-1 font-mono text-[10px] text-fg-3 max-sm:hidden">{String(i + 1).padStart(2, "0")}</span>
                </span>
                <b className="text-[13px] font-medium max-sm:text-xs">{s.label}</b>
              </button>
            </li>
          ))}
        </ol>
        <div role="status" aria-live="polite" className="mt-4 min-h-[74px] rounded-xl border border-border bg-surface-2 px-4 py-3">
          <motion.div key={step} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <p className="text-[15px] font-semibold">{active.title}</p>
            <p className="max-w-[72ch] text-sm text-fg-2">{active.body}</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
