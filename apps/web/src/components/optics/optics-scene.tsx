"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useRef, useState } from "react";
import { framing } from "./frame";
import { useTheme } from "@/lib/theme";
import { createLensRenderer, type LensState } from "./lens-renderer";
import { HeroDiscoveryOverlay } from "./hero-discovery-overlay";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Curated sample-scene boxes (fractions of the image). They are labelled as curated, never as model output. */
export const RETICLES = [
  { id: "cap", product: "DEMO-CAP-001", label: "Flat cap", term: "flat cap", x: 0.42, y: 0.085, w: 0.16, h: 0.15 },
  { id: "overcoat", product: "DEMO-COT-002", label: "Wool overcoat", term: "wool overcoat", x: 0.4, y: 0.56, w: 0.34, h: 0.62 },
  { id: "watch", product: "DEMO-WTC-003", label: "Pocket watch", term: "pocket watch", x: 0.395, y: 0.62, w: 0.12, h: 0.17 },
  { id: "bag", product: "DEMO-BAG-004", label: "Leather bag", term: "leather bag", x: 0.84, y: 0.395, w: 0.28, h: 0.34 },
  { id: "glasses", product: "DEMO-GLS-005", label: "Wire glasses", term: "round glasses", x: 0.74, y: 0.54, w: 0.11, h: 0.1 },
  { id: "boots", product: "DEMO-BTS-006", label: "Leather boots", term: "leather boots", x: 0.835, y: 0.84, w: 0.24, h: 0.28 },
] as const;

const LINE1 = "Look at anything.";
const LINE2 = "Find it everywhere.";
const IMG = "/assets/peaky-scene.jpg";

const heroRadius = (w: number, h: number) => Math.min(h * (w < 960 && h > w ? 0.2 : 0.205), w * 0.32);
const fullRadius = (w: number, h: number) => Math.hypot(w, h) / 2 * 1.05;

function heroComposition(w: number, h: number, iw: number, ih: number) {
  const rad = heroRadius(w, h);
  const fx = iw * 0.535;
  const fy = ih * 0.565;
  const cover = Math.max(w / iw, h / ih);
  const minDist = Math.min(fx, iw - fx, fy, ih - fy);
  const safeZoom = (rad + 28) / Math.max(1, minDist * cover);
  return { rad, fx, fy, zoom: Math.max(0.56, safeZoom) };
}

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
  const pedestal = useRef<HTMLDivElement>(null);
  const floorFade = useRef<HTMLDivElement>(null);
  const heroLens = useRef<HTMLDivElement>(null);
  const heroOrbit = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const themeTarget = useRef(0);
  const [fallback, setFallback] = useState(false);
  const [reduced, setReduced] = useState(false);
  const S = useRef<LensState>({ frame: 0, rad: 245, zoom: 0.56, fx: 856, fy: 565, panX: 0, panY: 0, pullX: 0, pullY: 0, jelly: 0.2, exposure: 1, scan: -1, reveal: 0, theme: 0 });
  const R = useRef({ a0: 0, a1: 0, a2: 0, a3: 0, focus: 0 });
  const fallbackImg = useRef<HTMLImageElement>(null);

  const pulseJelly = useCallback((intensity = 0.85) => {
    if (S.current.frame > 0.02 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.killTweensOf(S.current, "jelly");
    gsap.fromTo(
      S.current,
      { jelly: intensity },
      { jelly: 0.2, duration: 1.15, ease: "elastic.out(1, 0.56)" }
    );
  }, []);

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
        const base = (heroRadius(w,h) + Math.min(35,w*.053)) * 2;
        const fade = Math.max(0, 1 - st.frame * 4.5);
        const gentleScale = 1 + Math.min(st.frame, 0.25) * 0.7;
        ring.style.width=ring.style.height=base+"px";
        ring.style.transform=`translate3d(${view.cx-(base*gentleScale)/2}px,${view.cy-(base*gentleScale)/2}px,0) scale(${gentleScale})`;
        ring.style.visibility=fade <= 0.001 ? "hidden" : "visible";
        ring.style.opacity=String(fade);
      }
      const ped = pedestal.current;
      if (ped) {
        const pedFade = Math.max(0, 1 - st.frame * 4.2);
        ped.style.transform = `translate3d(${view.cx}px,${view.cy + st.rad + Math.min(26, h * 0.025)}px,0)`;
        ped.style.opacity = String(pedFade);
        ped.style.visibility = pedFade <= 0.001 ? "hidden" : "visible";
      }
      if (floorFade.current) {
        floorFade.current.style.opacity = String(Math.max(0, 1 - st.frame * 3.8));
      }
      const hl = heroLens.current;
      if (hl) {
        const heroFade = Math.max(0, 1 - st.frame * 5.2);
        const dia = st.rad * 2;
        hl.style.width = `${dia}px`;
        hl.style.height = `${dia}px`;
        hl.style.transform = `translate3d(${view.cx - st.rad}px,${view.cy - st.rad}px,0)`;
        hl.style.setProperty("--hero-px", `${(st.panX * 0.45).toFixed(2)}px`);
        hl.style.setProperty("--hero-py", `${(st.panY * 0.45).toFixed(2)}px`);
        hl.style.opacity = String(heroFade);
        hl.style.visibility = heroFade <= 0.001 ? "hidden" : "visible";
      }
      const ho = heroOrbit.current;
      if (ho) {
        const orbitFade = Math.max(0, 1 - st.frame * 6);
        ho.style.opacity = String(orbitFade);
        ho.style.transform = `scale(${1 - Math.min(st.frame, 0.18) * 0.28})`;
        ho.style.visibility = orbitFade <= 0.001 ? "hidden" : "visible";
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
        state.panX, state.panY, state.pullX, state.pullY, state.jelly, state.scan, state.theme, state.reveal, state.exposure,
        a0, a1, a2, a3, focus, !!fallbackImg.current].join("|");
      const changed=signature!==lastLayout;
      if(!changed&&(state.frame===1||motion.matches||t-lastDraw<1000/30))return;
      if(changed){place();lastLayout=signature}
      renderer?.draw(motion.matches?0:t);lastDraw=t;
    };
    const onPointer=(e:PointerEvent)=>{
      if(!visible||motion.matches||e.pointerType==="touch"||S.current.frame>.01)return;
      const {w,h}=currentSize;
      const view = framing(w, h, img.naturalWidth || 1600, img.naturalHeight || 1000, 0);
      const rad = Math.max(120, S.current.rad);
      const dx = (e.clientX - view.cx) / (rad * 1.65);
      const dy = (e.clientY - view.cy) / (rad * 1.65);
      const dist = Math.hypot(dx, dy);
      const prox = Math.max(0, 1 - dist * 0.58);
      const clamp = (n: number) => Math.max(-1, Math.min(1, n));
      gsap.to(S.current, {
        panX: (e.clientX / w - 0.5) * -22,
        panY: (e.clientY / h - 0.5) * -16,
        pullX: clamp(dx) * prox,
        pullY: clamp(dy) * prox,
        jelly: 0.2 + prox * 0.68,
        duration: 0.85,
        ease: "power3.out",
        overwrite: "auto",
      });
    };
    const onPointerLeave = () => {
      if (motion.matches || S.current.frame > 0.01) return;
      gsap.to(S.current, {
        panX: 0,
        panY: 0,
        pullX: 0,
        pullY: 0,
        jelly: 0.2,
        duration: 1.15,
        ease: "elastic.out(1, 0.58)",
        overwrite: "auto",
      });
    };
    const start = () => {
      if (disposed) return;
      const { w, h } = currentSize=size();
      const hero = heroComposition(w, h, img.naturalWidth, img.naturalHeight);
      Object.assign(S.current, { rad: hero.rad, zoom: hero.zoom, fx: hero.fx, fy: hero.fy, pullX: 0, pullY: 0, jelly: 0.2, theme: themeTarget.current });
      renderer = createLensRenderer(cv, img, () => S.current);
      if (!renderer) setFallback(true);
      const mm = gsap.matchMedia();
      mm.add({ calm: "(prefers-reduced-motion: reduce)", full: "(prefers-reduced-motion: no-preference)" }, (ctx) => {
        const { calm } = ctx.conditions as { calm: boolean };
        const comp = heroComposition(currentSize.w, currentSize.h, img.naturalWidth, img.naturalHeight);
        Object.assign(S.current, {
          frame: calm ? 1 : 0,
          rad: calm ? fullRadius(currentSize.w, currentSize.h) : comp.rad,
          zoom: calm ? 1 : comp.zoom,
          fx: calm ? img.naturalWidth / 2 : comp.fx,
          fy: calm ? img.naturalHeight / 2 : comp.fy,
          pullX: 0,
          pullY: 0,
          jelly: calm ? 0 : 0.2,
          scan: -1,
          reveal: calm ? 0.4 : 0,
          exposure: 1,
        });
        const a=calm?1:0;
        Object.assign(R.current,{a0:a,a1:a,a2:a,a3:a,focus:0});
        if(calm)return;
        const hx = RETICLES[0].x * img.naturalWidth, hy = RETICLES[0].y * img.naturalHeight;
        const ch = chapters.current;
        gsap.set(ch, { opacity: 0, y: 0 });
        ch.forEach((el) => {
          if (!el) return;
          gsap.set(el.querySelector("[data-ch-bar]"), { scaleX: 0, transformOrigin: "left center" });
          gsap.set(el.querySelector("[data-ch-eyebrow]"), { opacity: 0, y: 12 });
          gsap.set(el.querySelector("[data-ch-title]"), { opacity: 0, y: 24, scale: 0.985 });
          gsap.set(el.querySelector("[data-ch-copy]"), { opacity: 0, y: 16 });
        });
        const enterChapter = (tlRef: gsap.core.Timeline, el: HTMLDivElement | null, at: number) => {
          if (!el) return;
          tlRef
            .set(el, { opacity: 1 }, at)
            .to(el.querySelector("[data-ch-bar]"), { scaleX: 1, duration: 0.75, ease: "sine.out" }, at)
            .to(el.querySelector("[data-ch-eyebrow]"), { opacity: 1, y: 0, duration: 0.75, ease: "sine.out" }, at + 0.05)
            .to(el.querySelector("[data-ch-title]"), { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: "power2.out" }, at + 0.08)
            .to(el.querySelector("[data-ch-copy]"), { opacity: 1, y: 0, duration: 0.85, ease: "sine.out" }, at + 0.18);
        };
        const leaveChapter = (tlRef: gsap.core.Timeline, el: HTMLDivElement | null, at: number) => {
          if (!el) return;
          tlRef
            .to(
              [el.querySelector("[data-ch-eyebrow]"), el.querySelector("[data-ch-title]"), el.querySelector("[data-ch-copy]")],
              { opacity: 0, y: -18, duration: 0.75, stagger: 0.04, ease: "sine.inOut" },
              at
            )
            .to(el.querySelector("[data-ch-bar]"), { scaleX: 0, duration: 0.6, ease: "sine.inOut" }, at)
            .set(el, { opacity: 0 }, at + 0.85);
        };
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
          .to(S.current, {
            zoom: 1,
            fx: img.naturalWidth / 2,
            fy: img.naturalHeight / 2,
            panX: 0,
            panY: 0,
            pullX: 0,
            pullY: 0,
            jelly: 0,
            duration: 1.05,
            ease: "power2.out",
          }, 0.1)
          .to(S.current, {
            frame: 1,
            rad: () => fullRadius(size().w, size().h),
            duration: 2.55,
            ease: "power2.inOut",
          }, 0.15)
          .to(S.current, { reveal: 1, duration: 1.4 }, 1.6)
          .to(scrim.current, { opacity: .2, duration: .8 }, 8.1);
        enterChapter(tl, ch[0] ?? null, 2.2);
        tl.to(R.current, { a0: 1, duration: 0.5 }, 2.5).to(R.current, { a1: 1, duration: 0.5 }, 2.75)
          .to(R.current, { a2: 1, duration: 0.5 }, 3.0).to(R.current, { a3: 1, duration: 0.5 }, 3.25);
        leaveChapter(tl, ch[0] ?? null, 4.3);
        tl.to(R.current, { a1: 0, a2: 0, a3: 0, duration: 0.6 }, 4.3)
          .to(S.current, { zoom: 2.5, fx: hx, fy: hy, duration: 1.9, ease: "power2.inOut" }, 4.2)
          .to(R.current, { focus: 1, duration: 0.4 }, 5.2)
          .set(S.current, { scan: 0 }, 5.0).to(S.current, { scan: 1, duration: 1.7 }, 5.0).set(S.current, { scan: -1 }, 6.7);
        enterChapter(tl, ch[1] ?? null, 5.1);
        leaveChapter(tl, ch[1] ?? null, 7.5);
        tl.to(R.current, { a0: 0, focus: 0, duration: 0.6 }, 7.5)
          .to(S.current, { zoom: 1, fx: img.naturalWidth / 2, fy: img.naturalHeight / 2, exposure: .72, duration: 1.55, ease: "power2.inOut" }, 7.6);
        enterChapter(tl, ch[2] ?? null, 8.6);
        tl.to({}, { duration: 1.4 }, 9.3);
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
      if(S.current.frame===0 && img.naturalWidth){
        const comp = heroComposition(currentSize.w, currentSize.h, img.naturalWidth, img.naturalHeight);
        Object.assign(S.current, { rad: comp.rad, zoom: comp.zoom, fx: comp.fx, fy: comp.fy });
      }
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
    pn.addEventListener("pointerleave", onPointerLeave, { passive: true });
    return () => {
      disposed = true;
      bounds.disconnect();
      io.disconnect();
      img.onload = img.onerror = null;
      cv.removeEventListener("webglcontextlost", lost);
      removeEventListener("resize", onResize);
      removeEventListener("pointermove", onPointer);
      pn.removeEventListener("pointerleave", onPointerLeave);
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
          {/* Soft-triangular dark neon purple outer liquid contours */}
          <svg viewBox="0 0 240 240" className="optic-tri-svg optic-tri-a absolute -inset-[14%] size-[128%] overflow-visible">
            <defs>
              <linearGradient id="amoTriGradA" x1="10%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor="#a855f7" stopOpacity="0.88" />
                <stop offset="50%" stopColor="#6d28d9" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.85" />
              </linearGradient>
              <linearGradient id="amoTriGradB" x1="90%" y1="10%" x2="10%" y2="90%">
                <stop offset="0%" stopColor="#c084fc" stopOpacity="0.58" />
                <stop offset="55%" stopColor="#4c1d95" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.65" />
              </linearGradient>
            </defs>
            <path
              d="M120 12 C164 12 214 82 222 146 C230 206 176 226 120 226 C64 226 10 206 18 146 C26 82 76 12 120 12 Z"
              fill="none"
              stroke="url(#amoTriGradA)"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </svg>
          <svg viewBox="0 0 240 240" className="optic-tri-svg optic-tri-b absolute -inset-[19%] size-[138%] overflow-visible">
            <path
              d="M120 12 C164 12 214 82 222 146 C230 206 176 226 120 226 C64 226 10 206 18 146 C26 82 76 12 120 12 Z"
              fill="none"
              stroke="url(#amoTriGradB)"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
          <span className="absolute left-1/2 top-1/2 h-px w-[240%] -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-transparent via-[#a855f7] to-transparent opacity-40 blur-[0.5px] [mask-image:linear-gradient(90deg,transparent,#000_28%,#000_72%,transparent)]" />
          <svg viewBox="0 0 100 100" className="absolute inset-0 size-full [animation:spin_90s_linear_infinite]">
            <circle cx="50" cy="50" r="49.4" fill="none" stroke="var(--fg-3)" strokeWidth=".12" strokeDasharray=".4 1.2" opacity=".6" />
            <circle cx="50" cy="50" r="46.5" fill="none" stroke="#a855f7" strokeWidth=".2" strokeDasharray="10 34 3 22" opacity=".55" />
          </svg>
        </div>

        {/* Cinematic fashion hero discovery lens + floating orbital cards */}
        <HeroDiscoveryOverlay lensRef={heroLens} orbitRef={heroOrbit} onPulseJelly={pulseJelly} />

        {/* Luminous optical horizon pedestal grounding the circular lens above the headline */}
        <div ref={pedestal} aria-hidden className="optic-pedestal pointer-events-none absolute left-0 top-0" />
        <div ref={floorFade} aria-hidden className="optic-floor-fade pointer-events-none absolute inset-x-0 bottom-0 h-[42vh]" />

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

        <h1 ref={head} className="optic-title pointer-events-none absolute bottom-[clamp(18px,3vh,40px)] left-[clamp(16px,3vw,32px)] right-[clamp(16px,3vw,32px)] max-lg:bottom-[calc(96px_+_env(safe-area-inset-bottom))] text-[clamp(32px,min(6.4vw,9.2vh),112px)] leading-[0.88] tracking-[-0.055em] text-fg" aria-label={`${LINE1} ${LINE2}`}>
          {[{ t: LINE1, w: 800 }, { t: LINE2, w: 265 }].map((line, idx) => (
            <span key={line.t} className={`block overflow-hidden pb-[0.14em] ${idx === 0 ? "-mb-[0.14em]" : "-mt-[0.02em]"}`} aria-hidden>
              {[...line.t].map((c, i) => <span key={i} data-c data-w={line.w} className="inline-block whitespace-pre" style={{ fontVariationSettings: `"wght" ${line.w}` }}>{c}</span>)}
            </span>
          ))}
        </h1>
        <a className="optic-skip" href="#found">Explore matches <span aria-hidden>↓</span></a>
        <div ref={(el) => { chapters.current[0] = el; }} className={chapterClass} aria-hidden={reduced}>
          <div className="mb-3 flex items-center gap-3">
            <span data-ch-bar className="optic-chapter-bar" />
            <p data-ch-eyebrow className="optic-chapter-eyebrow font-mono text-xs">01 / Select</p>
          </div>
          <h2 data-ch-title className="optic-chapter-title text-[clamp(34px,7.2vw,120px)] font-extrabold leading-[0.92] tracking-[-0.05em] will-change-transform">Point at one thing.</h2>
          <p data-ch-copy className="mt-4 max-w-[44ch] text-fg-2">Choose a highlighted object to search the catalogue.</p>
        </div>
        <div ref={(el) => { chapters.current[1] = el; }} className={chapterClass} aria-hidden={reduced}>
          <div className="mb-3 flex items-center gap-3">
            <span data-ch-bar className="optic-chapter-bar" />
            <p data-ch-eyebrow className="optic-chapter-eyebrow font-mono text-xs">02 / Identify</p>
          </div>
          <h2 data-ch-title className="optic-chapter-title text-[clamp(34px,7.2vw,120px)] font-extrabold leading-[0.92] tracking-[-0.05em] will-change-transform">Know what it is.</h2>
          <p data-ch-copy className="mt-4 font-mono text-sm text-fg-2">Sample label · <span className="optic-chapter-pill">flat cap / herringbone wool / charcoal</span></p>
        </div>
        <div ref={(el) => { chapters.current[2] = el; }} className={chapterClass} aria-hidden={reduced}>
          <div className="mb-3 flex items-center gap-3">
            <span data-ch-bar className="optic-chapter-bar" />
            <p data-ch-eyebrow className="optic-chapter-eyebrow font-mono text-xs">03 / Find</p>
          </div>
          <h2 data-ch-title className="optic-chapter-title text-[clamp(34px,7.2vw,120px)] font-extrabold leading-[0.92] tracking-[-0.05em] will-change-transform">Then find it.</h2>
          <p data-ch-copy className="mt-4 max-w-[46ch] text-fg-2">Compare catalogue matches and check the source of each price.</p>
        </div>
      </div>
    </section>
  );
}
