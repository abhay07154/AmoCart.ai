"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";
import { framing } from "./frame";
import { useTheme } from "@/lib/theme";
import { createLensRenderer, type LensState } from "./lens-renderer";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Curated sample-scene boxes (fractions of the image). They are labelled as curated, never as model output. */
export const RETICLES = [
  { id: "headphones", product: "DEMO-AUD-002", label: "Headphones", term: "headphones", x: 0.205, y: 0.79, w: 0.34, h: 0.3 },
  { id: "lamp", product: "DEMO-LMP-003", label: "Desk lamp", term: "lamp", x: 0.85, y: 0.43, w: 0.19, h: 0.37 },
  { id: "stand", product: "DEMO-STD-005", label: "Laptop stand", term: "stand", x: 0.5, y: 0.7, w: 0.3, h: 0.22 },
  { id: "mouse", product: "DEMO-MSE-006", label: "Mouse", term: "mouse", x: 0.86, y: 0.8, w: 0.17, h: 0.1 },
] as const;

const LINE1 = "Look at anything.";
const LINE2 = "Find it everywhere.";
const IMG = "/assets/loft.jpg";

const heroRadius = (w: number, h: number) => Math.min(h * (w < 960 && h > w ? .22 : .24), w * .355);
const fullRadius = (w: number, h: number) => Math.hypot(w, h) / 2 * 1.05;

export function OpticsScene({ onSearch, onReady }: {
  onSearch: (term: string) => void;
  onReady: () => void;
}) {
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const rings = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const reticleEls = useRef<(HTMLButtonElement | null)[]>([]);
  const chapters = useRef<(HTMLDivElement | null)[]>([]);

  const hudZoom = useRef<HTMLSpanElement>(null);
  const hudFocus = useRef<HTMLSpanElement>(null);
  const frameEdge = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const themeTarget = useRef(0);
  const [fallback, setFallback] = useState(false);
  const [reduced, setReduced] = useState(false);
  const S = useRef<LensState>({ frame: 0, rad: 260, zoom: 1, fx: 793, fy: 496, panX: 0, panY: 0, exposure: 1, scan: -1, reveal: 0, theme: 0 });
  const R = useRef({ a0: 0, a1: 0, a2: 0, a3: 0, focus: 0 });
  const fallbackImg = useRef<HTMLImageElement>(null);

  useEffect(() => {
    themeTarget.current = theme === "light" ? 1 : 0;
    const tween=gsap.to(S.current, { theme: themeTarget.current, duration: reduced ? 0 : 0.62, ease: "power2.out" });
    return ()=>{tween.kill()};
  }, [theme,reduced]);

  useEffect(() => {
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>setReduced(media.matches);
    sync();media.addEventListener("change",sync);
    return ()=>media.removeEventListener("change",sync);
  }, []);

  /* weight-proximity headline: characters relax toward a medium weight near the pointer */
  useEffect(() => {
    const h = head.current;
    if (!h || reduced || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const chars = [...h.querySelectorAll<HTMLElement>("[data-c]")];
    let centers: { x: number; y: number }[] = [];
    const measure = () => { centers = chars.map((c) => { const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); };
    measure();
    let px = -9999, py = -9999, raf = 0, dirty = false;
    const tick = () => {
      raf = 0;
      chars.forEach((c, i) => {
        const ct = centers[i]; if (!ct) return;
        const base = Number(c.dataset.w);
        const k = Math.max(0, 1 - Math.hypot(px - ct.x, (py - ct.y) * 1.4) / 220);
        c.style.fontVariationSettings = `"wght" ${Math.round(base + (480 - base) * k * k)}`;
      });
      dirty = false;
    };
    const move = (e: PointerEvent) => { if(scrollY>innerHeight||e.pointerType==="touch")return; px = e.clientX; py = e.clientY; if (!dirty) { dirty = true; raf = requestAnimationFrame(tick); } };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("resize", measure);
    const intro = gsap.from(chars, { yPercent: 110, rotate: 5, opacity: 0, duration: 1.1, ease: "expo.out", stagger: 0.025, delay: 0.15, onComplete: measure });
    return () => { removeEventListener("pointermove", move); removeEventListener("resize", measure); cancelAnimationFrame(raf); intro.revert();chars.forEach(c=>c.style.fontVariationSettings=`"wght" ${c.dataset.w}`); };
  }, [reduced]);

  useGSAP(() => {
    const cv = canvas.current, rt = root.current, pn = pin.current;
    if (!cv || !rt || !pn) return;
    let renderer: ReturnType<typeof createLensRenderer> = null;
    let raf = 0, visible = true, disposed = false;
    const img = new Image();
    img.src = IMG;
    const size = () => ({ w: cv.clientWidth, h: cv.clientHeight });
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let lastLayout = "", lastDraw = 0, currentSize = size();
    const place = () => {
      const { w,h }=currentSize, st=S.current;
      const iw=img.naturalWidth,ih=img.naturalHeight;
      const view=framing(w,h,iw,ih,st.frame);
      const sc=view.scale*st.zoom;
      const resting = framing(w, h, iw, ih, 1);
      // Keep layout boxes fixed during a scrub. Position, scale and hit area move together.
      const left=view.cx-view.width/2, top=view.cy-view.height/2;
      const insetY = top * st.frame;
      const offsetX=view.cx-st.fx*sc+st.panX*(1-st.frame);
      const offsetY=view.cy-st.fy*sc+st.panY*(1-st.frame);
      if(stage.current)stage.current.style.clipPath=`inset(${insetY}px ${w-left-view.width}px ${(h-top-view.height)*st.frame}px ${left}px round ${st.frame*20}px)`;
      if(frameEdge.current)Object.assign(frameEdge.current.style,{
        width: resting.width+"px", height: resting.height+"px",
        transform: `translate3d(${left}px,${top}px,0) scale(${view.width/resting.width},${view.height/resting.height})`,
        opacity: String(st.frame**5)
      });
      RETICLES.forEach((r,i)=>{
        const el=reticleEls.current[i];if(!el)return;
        const bw=Math.max(40,r.w*iw*sc),bh=Math.max(36,r.h*ih*sc);
        const x=offsetX+r.x*iw*sc,y=offsetY+r.y*ih*sc;
        const opacity=R.current[`a${i}` as "a0"];
        const enabled=opacity>.65 && st.frame>.96 &&
          x-bw/2 >= left && x+bw/2 <= left+view.width &&
          y-bh/2 >= top && y+bh/2 <= top+view.height;
        const baseWidth = Math.max(40, r.w * resting.width);
        const baseHeight = Math.max(36, r.h * resting.height);
        el.style.width = baseWidth+"px";
        el.style.height = baseHeight+"px";
        el.style.transform = `translate3d(${x-bw/2}px,${y-bh/2}px,0) scale(${bw/baseWidth},${bh/baseHeight})`;
        el.style.setProperty("--label-scale", `${baseWidth/bw},${baseHeight/bh}`);
        el.style.opacity=String(opacity);el.disabled=!enabled;
        el.tabIndex=enabled?0:-1;el.style.pointerEvents=enabled?"auto":"none";
        el.dataset.focus=i===0&&R.current.focus>.5?"1":"0";
      });
      const ring=rings.current;
      if(ring){
        const d=(st.rad+Math.min(35,w*.053))*2;
        const base = (heroRadius(w,h) + Math.min(35,w*.053)) * 2;
        ring.style.width=ring.style.height=base+"px";
        ring.style.transform=`translate3d(${view.cx-d/2}px,${view.cy-d/2}px,0) scale(${d/base})`;
        ring.style.visibility=st.frame > .34 ? "hidden" : "visible";
        ring.style.opacity=String(Math.max(0,1-st.frame*3));
      }
      const zoom = st.zoom.toFixed(2) + "×";
      const focus = `${(st.fx/iw).toFixed(2)}, ${(st.fy/ih).toFixed(2)}`;
      if (hudZoom.current && hudZoom.current.textContent !== zoom) hudZoom.current.textContent = zoom;
      if (hudFocus.current && hudFocus.current.textContent !== focus) hudFocus.current.textContent = focus;
      const fb=fallbackImg.current;
      if(fb)Object.assign(fb.style,{left:"0",top:"0",width:iw+"px",maxWidth:"none",transformOrigin:"0 0",
        transform:`translate(${offsetX}px,${offsetY}px) scale(${sc})`,clipPath:`circle(${st.rad/sc}px at ${(view.cx-offsetX)/sc}px ${(view.cy-offsetY)/sc}px)`});
    };
    const loop=(t:number)=>{
      if(disposed||!visible)return;
      raf=requestAnimationFrame(loop);
      if(document.hidden)return;
      const state=S.current;
      const { a0, a1, a2, a3, focus } = R.current;
      // GSAP adds a private cache to animated objects. Compare only the visual properties.
      const signature = [state.frame, state.rad, state.zoom, state.fx, state.fy,
        state.panX, state.panY, state.scan, state.theme, state.reveal, state.exposure,
        a0, a1, a2, a3, focus, !!fallbackImg.current].join("|");
      const changed=signature!==lastLayout;
      if(!changed&&(state.frame===1||motion.matches||t-lastDraw<1000/30))return;
      if(changed){place();lastLayout=signature}
      renderer?.draw(motion.matches?0:t);lastDraw=t;
    };
    const onPointer=(e:PointerEvent)=>{
      if(!visible||motion.matches||e.pointerType==="touch"||S.current.frame>.01)return;
      const {w,h}=currentSize;
      gsap.to(S.current,{panX:(e.clientX/w-.5)*-22,panY:(e.clientY/h-.5)*-16,duration:.7,ease:"power3.out",overwrite:"auto"});
    };
    const start = () => {
      if (disposed) return;
      const { w, h } = currentSize=size();
      Object.assign(S.current, { rad: heroRadius(w, h), fx: img.naturalWidth / 2, fy: img.naturalHeight * .5, theme: themeTarget.current });
      renderer = createLensRenderer(cv, img, () => S.current);
      if (!renderer) setFallback(true);
      const mm = gsap.matchMedia();
      mm.add({ calm: "(prefers-reduced-motion: reduce)", full: "(prefers-reduced-motion: no-preference)" }, (ctx) => {
        const { calm } = ctx.conditions as { calm: boolean };
        Object.assign(S.current,{frame:calm?1:0,rad:calm?fullRadius(currentSize.w,currentSize.h):heroRadius(currentSize.w,currentSize.h),zoom:1,fx:img.naturalWidth/2,fy:img.naturalHeight/2,scan:-1,reveal:calm ? .4 : 0,exposure:1});
        const a=calm?1:0;
        Object.assign(R.current,{a0:a,a1:a,a2:a,a3:a,focus:0});
        if(calm)return;
        const hx = RETICLES[0].x * img.naturalWidth, hy = RETICLES[0].y * img.naturalHeight;
        const ch = chapters.current;
        gsap.set(ch, { opacity: 0, y: 48 });
        gsap.set(scrim.current, { opacity: 0 });
        // CSS holds the stage in place. GSAP only tracks progress and never reparents React nodes.
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: rt,
            start: "top top",
            end: () => "+=" + (rt.offsetHeight - pn.offsetHeight),
            scrub: 0.48,
            invalidateOnRefresh: true,
          },
        });
        tl.to(head.current, { yPercent: -26, opacity: 0, duration: 1.3, ease: "power2.in" }, 0)
          .to(S.current, { frame:1, rad: () => fullRadius(size().w, size().h), duration: 2.55, ease: "power2.inOut" }, 0.15)
          .to(S.current, { reveal: 1, duration: 1.4 }, 1.6)
          .to(scrim.current, { opacity: .2, duration: .8 }, 8.1)
          .to(ch[0] ?? null, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 2.2)
          .to(R.current, { a0: 1, duration: 0.5 }, 2.5).to(R.current, { a1: 1, duration: 0.5 }, 2.75)
          .to(R.current, { a2: 1, duration: 0.5 }, 3.0).to(R.current, { a3: 1, duration: 0.5 }, 3.25)
          .to(ch[0] ?? null, { opacity: 0, y: -40, duration: 0.6, ease: "power2.in" }, 4.3)
          .to(R.current, { a1: 0, a2: 0, a3: 0, duration: 0.6 }, 4.3)
          .to(S.current, { zoom: 2.5, fx: hx, fy: hy, duration: 1.9, ease: "power2.inOut" }, 4.2)
          .to(R.current, { focus: 1, duration: 0.4 }, 5.2)
          .set(S.current, { scan: 0 }, 5.0).to(S.current, { scan: 1, duration: 1.7 }, 5.0).set(S.current, { scan: -1 }, 6.7)
          .to(ch[1] ?? null, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 5.1)
          .to(ch[1] ?? null, { opacity: 0, y: -40, duration: 0.6, ease: "power2.in" }, 7.5)
          .to(R.current, { a0: 0, focus: 0, duration: 0.6 }, 7.5)
          .to(S.current, { zoom: 1, fx: img.naturalWidth / 2, fy: img.naturalHeight / 2, exposure: .72, duration: 1.55, ease: "power2.inOut" }, 7.6)
          .to(ch[2] ?? null, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 8.6)
          .to({}, { duration: 1.4 }, 9.3);
        return () => { tl.scrollTrigger?.kill(); tl.kill(); };
      });
      if(visible&&!raf)raf=requestAnimationFrame(loop);
      return () => mm.revert();
    };
    let cleanup: (() => void) | undefined;
    // Open direct results links after initial layout, without scrubbing through the story.
    let pending = 0;
    const ready = () => {
      if (img.naturalWidth) cleanup = start();
      else rt.dataset.unavailable = "true";
      pending = requestAnimationFrame(() => {
        pending = requestAnimationFrame(onReady);
      });
    };
    if (img.complete) ready();
    else img.onload = img.onerror = ready;
    const io = new IntersectionObserver(([e]) => { visible = Boolean(e?.isIntersecting); if(!visible){cancelAnimationFrame(raf);raf=0}else if(img.naturalWidth&&!raf)raf=requestAnimationFrame(loop); }, { rootMargin: "200px" });
    io.observe(rt);
    const onResize=()=>{
      currentSize=size();lastLayout="";
      if(S.current.frame===0)S.current.rad=heroRadius(currentSize.w,currentSize.h);
      if(S.current.frame===1)S.current.rad=fullRadius(currentSize.w,currentSize.h);
      renderer?.resize();
    };
    const lost=()=>{renderer?.dispose();renderer=null;setFallback(true);lastLayout=""};
    cv.addEventListener("webglcontextlost",lost);
    // The pinned element acquires its final width after window.resize.
    const bounds=new ResizeObserver(onResize);
    bounds.observe(cv);
    const camera=S.current;
    addEventListener("resize", onResize);
    addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      disposed = true;
      bounds.disconnect();
      io.disconnect();
      img.onload = img.onerror = null;
      cv.removeEventListener("webglcontextlost", lost);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onPointer);
      cancelAnimationFrame(pending);
      cancelAnimationFrame(raf);
      gsap.killTweensOf(camera);
      cleanup?.();
      renderer?.dispose();
    };
  }, { scope: root, dependencies: [] });

  const chapterClass="optic-chapter absolute pointer-events-none opacity-0";
  return (
    <section ref={root} aria-label="How AmoCart finds products in a video" data-reduced={reduced ? "1" : "0"} className="optic-story relative -mt-[var(--app-header-height)] h-svh">
      <div ref={pin} className="optic-stage relative isolate h-svh w-full overflow-hidden bg-background [background-image:var(--atmos)]">
        <div className="optic-plate" ref={frameEdge} aria-hidden>
          <span>01 — 04 &nbsp; / &nbsp; SAMPLE FRAME</span><span>AMO • VISUAL SEARCH</span>
        </div>
        <div ref={stage} className="absolute inset-0 pointer-events-none">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
        {/* eslint-disable-next-line @next/next/no-img-element -- WebGL-less fallback, positioned by the same maths as the shader */}
        {fallback && <img ref={fallbackImg} src={IMG} alt="" aria-hidden className="pointer-events-none absolute" />}
        </div>
        <div ref={scrim} aria-hidden className="pointer-events-none absolute inset-0 bg-background/35 opacity-0" />

        <div ref={rings} aria-hidden className="optic-rings pointer-events-none absolute top-0 left-0">
          <span className="absolute left-1/2 top-1/2 h-px w-[240%] -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-transparent via-[var(--reticle)] to-transparent opacity-60 blur-[0.5px] [mask-image:linear-gradient(90deg,transparent,#000_30%,#000_70%,transparent)]" />
          <svg viewBox="0 0 100 100" className="absolute inset-0 size-full [animation:spin_90s_linear_infinite]">
            <circle cx="50" cy="50" r="49.4" fill="none" stroke="var(--fg-3)" strokeWidth=".12" strokeDasharray=".4 1.2" opacity=".7" />
            <circle cx="50" cy="50" r="46.5" fill="none" stroke="var(--cyan-text)" strokeWidth=".18" strokeDasharray="10 34 3 22" opacity=".55" />
          </svg>
        </div>

        {RETICLES.map((r, i) => (
          <button key={r.id} ref={(el) => { reticleEls.current[i] = el; }} type="button" aria-label={`Search the catalogue for ${r.label}`} onClick={() => onSearch(r.term)}
            tabIndex={-1} className="optic-target pointer-events-none group/r absolute left-0 top-0 z-10 rounded-md border border-[var(--reticle)] opacity-0 transition-[background-color,box-shadow] duration-200 hover:bg-[var(--reticle)]/10 hover:shadow-[0_0_30px_-4px_var(--reticle)] focus-visible:bg-[var(--reticle)]/10">
            <i className="absolute -left-px -top-px size-3 border-l-2 border-t-2 border-[var(--reticle)]" /><i className="absolute -right-px -top-px size-3 border-r-2 border-t-2 border-[var(--reticle)]" />
            <i className="absolute -bottom-px -left-px size-3 border-b-2 border-l-2 border-[var(--reticle)]" /><i className="absolute -bottom-px -right-px size-3 border-b-2 border-r-2 border-[var(--reticle)]" />
            <span className="absolute -top-7 left-0 whitespace-nowrap rounded border border-[var(--reticle)]/50 bg-background/80 px-2 py-[3px] font-mono text-[11px] font-medium text-[var(--reticle)] backdrop-blur">{r.label}</span>
          </button>
        ))}

        <div className="optic-status pointer-events-none absolute inset-x-[clamp(16px,3vw,32px)] top-[calc(var(--app-header-height)+20px)] flex items-start justify-between gap-6 font-mono text-[11px] text-fg-3">
          <p className="max-w-[28ch] leading-relaxed [text-shadow:0_1px_14px_var(--text-glow)]">Sample scene. <span>Boxes are curated, not model output.</span></p>
          <p className="text-right leading-relaxed max-sm:hidden">zoom <span ref={hudZoom} className="text-fg-2">1.00×</span><br />focus <span ref={hudFocus} className="text-fg-2">0.50, 0.50</span></p>
        </div>

        <h1 ref={head} className="optic-title pointer-events-none absolute bottom-[clamp(28px,7vh,84px)] left-[clamp(16px,3vw,32px)] right-[clamp(16px,3vw,32px)] max-lg:bottom-[calc(104px_+_env(safe-area-inset-bottom))] text-[clamp(33px,9.4vw,168px)] leading-[0.9] tracking-[-0.055em] text-fg" aria-label={`${LINE1} ${LINE2}`}>
          {[{ t: LINE1, w: 800 }, { t: LINE2, w: 265 }].map((line) => (
            <span key={line.t} className="block overflow-hidden pb-[0.06em]" aria-hidden>
              {[...line.t].map((c, i) => <span key={i} data-c data-w={line.w} className="inline-block whitespace-pre" style={{ fontVariationSettings: `"wght" ${line.w}` }}>{c}</span>)}
            </span>
          ))}
        </h1>
        <a className="optic-skip" href="#found">Explore matches <span aria-hidden>↓</span></a>
        <div ref={(el) => { chapters.current[0] = el; }} className={chapterClass} aria-hidden={reduced}>
          <p className="mb-3 font-mono text-xs text-[var(--reticle)]">01 / Select</p>
          <h2 className="text-[clamp(34px,7.2vw,120px)] font-extrabold leading-[0.92] tracking-[-0.05em]">Point at one thing.</h2>
          <p className="mt-4 max-w-[44ch] text-fg">Choose a highlighted object to search the catalogue.</p>
        </div>
        <div ref={(el) => { chapters.current[1] = el; }} className={chapterClass} aria-hidden={reduced}>
          <p className="mb-3 font-mono text-xs text-[var(--reticle)]">02 / Identify</p>
          <h2 className="text-[clamp(34px,7.2vw,120px)] font-extrabold leading-[0.92] tracking-[-0.05em]">Know what it is.</h2>
          <p className="mt-4 font-mono text-sm text-fg-2">Sample label · <span className="text-fg">headphones / over-ear / matte black</span></p>
        </div>
        <div ref={(el) => { chapters.current[2] = el; }} className={chapterClass} aria-hidden={reduced}>
          <p className="mb-3 font-mono text-xs text-[var(--reticle)]">03 / Find</p>
          <h2 className="text-[clamp(34px,7.2vw,120px)] font-extrabold leading-[0.92] tracking-[-0.05em]">Then find it.</h2>
          <p className="mt-4 max-w-[46ch] text-fg-2">Compare catalogue matches and check the source of each price.</p>
        </div>
      </div>
    </section>
  );
}
