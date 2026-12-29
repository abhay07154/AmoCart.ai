"use client";

import {
  ArrowRight,
  Check,
  Columns2,
  ExternalLink,
  Heart,
  Pause,
  Play,
  RotateCcw,
  Scan,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BorderBeam } from "@/components/vendor/border-beam";
import { formatPaise } from "@/lib/format";
import { NOT_COMPARABLE, priceGap } from "@/lib/price-gap";
import { fetchOffers, identifyWithCloud, type Offer } from "@/lib/lens-api";
import { classifyCanvas, LABEL_ALIASES, type Prediction } from "@/lib/mobilenet";
import {
  saveLensSession,
  useLibrary,
  useSources,
  useWorkspace,
} from "@/lib/workspace-store";

type Rect = [number, number, number, number];
type SortMode = "best" | "low" | "high";

const DEMO_RECT: Rect = [0.7, 0.24, 0.27, 0.33];
const SECOND_RECT: Rect = [0.34, 0.02, 0.16, 0.15];

const clamp = (value: number, max = 1) => Math.min(max, Math.max(0, value));

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function LensWorkspace() {
  const searchParams = useSearchParams();
  const reduced = useReducedMotion();

  const movieRef = useRef<HTMLVideoElement | null>(null);
  const photoRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const objectUrlRef = useRef<string | null>(null);
  const dragStartRef = useRef<[number, number] | null>(null);
  const scanVersionRef = useRef(0);
  const searchAbortRef = useRef<AbortController | null>(null);
  const initializedRef = useRef(false);

  const [mediaKind, setMediaKind] = useState<"video" | "image">("image");
  const [isCustomMedia, setIsCustomMedia] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [sceneLabel, setSceneLabel] = useState("01 · Peaky Noir");

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [rect, setRect] = useState<Rect>(DEMO_RECT);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [validCrop, setValidCrop] = useState(false);
  const [hasCropPreview, setHasCropPreview] = useState(true);

  const [signal, setSignal] = useState("SELECTED OBJECT");
  const [alternatives, setAlternatives] = useState<Prediction[]>([]);
  const [query, setQuery] = useState("");
  const [activeTerm, setActiveTerm] = useState("");

  const [offers, setOffers] = useState<Offer[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [retailer, setRetailer] = useState("");
  const [localSortMode, setLocalSortMode] = useState<SortMode | null>(null);

  const sourcesQuery = useSources();
  const sources = sourcesQuery.data ?? { live: false, cloud: false, counts: {} };
  const workspace = useWorkspace();
  const library = useLibrary();

  const pair = workspace.pair;
  const sortMode: SortMode = localSortMode ?? workspace.workspace?.sort ?? "best";
  const setSortMode = setLocalSortMode;
  const [compareOpen, setCompareOpen] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!compareOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCompareOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [compareOpen]);

  const runSearch = useCallback(
    async (termInput: string, live = false, record = true) => {
      const cleaned = termInput.trim();
      if (!cleaned) {
        setNotice("Enter a product keyword to search across stores.");
        return;
      }

      searchAbortRef.current?.abort();
      const ctrl = new AbortController();
      searchAbortRef.current = ctrl;

      setActiveTerm(cleaned);
      setIsSearching(true);
      setSearchError(null);
      setNotice("Searching retailer listings…");

      try {
        const cropDataUrl = cropCanvasRef.current ? cropCanvasRef.current.toDataURL("image/jpeg", 0.72) : "";
        saveLensSession({
          query: cleaned,
          mode: mediaKind === "image" ? "photo" : "video",
          sceneLabel,
          timestamp: movieRef.current?.currentTime ?? 0,
          rect,
          cropDataUrl,
          signal,
          updatedAt: Date.now(),
        });
      } catch {
        // Ignore tainted canvas / storage errors
      }

      if (record) {
        const url = new URL(window.location.href);
        url.searchParams.set("q", cleaned);
        if (retailer) url.searchParams.set("store", retailer);
        else url.searchParams.delete("store");
        window.history.replaceState(null, "", url.toString());

        void workspace.recordAnalysisEvent(cleaned, mediaKind === "image" ? "photo" : "video").catch(() => {});
      }

      try {
        const data = await fetchOffers(cleaned, live, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setOffers(data.items);
        const paramStore = new URLSearchParams(window.location.search).get("store");
        if (paramStore && data.items.some((r) => r.store === paramStore)) {
          setRetailer(paramStore);
        } else {
          setRetailer((prev) => (prev && data.items.some((r) => r.store === prev) ? prev : ""));
        }
        const suffix = data.items.length
          ? data.items.every((r) => r.date === "Demo price")
            ? "Demo products with demo prices, not real offers. Select two to compare."
            : "Similar items, not verified matches. Select two to compare. Verify historical prices at the store."
          : "No listings matched. Try shorter keywords or open a store directly below.";
        setNotice([data.message, suffix].filter(Boolean).join(" "));
      } catch (err) {
        if (ctrl.signal.aborted) return;
        const message =
          err instanceof Error && err.message.includes("minute")
            ? err.message
            : "Search is temporarily unavailable. Retry or open a retailer link below.";
        setSearchError(message);
        setNotice("");
      } finally {
        if (!ctrl.signal.aborted) setIsSearching(false);
      }
    },
    [mediaKind, rect, retailer, sceneLabel, signal, workspace]
  );

  const identifySelection = useCallback(
    async (targetRect?: Rect, record = true) => {
      const activeRect = targetRect ?? rect;
      const movie = movieRef.current;
      const photo = photoRef.current;
      const canvas = cropCanvasRef.current;
      if (!canvas) return;
      if (mediaKind === "video" && (!movie || movie.readyState < 2 || movie.seeking)) return;
      if (mediaKind === "image" && (!photo || !photo.naturalWidth)) return;

      movie?.pause();
      const version = ++scanVersionRef.current;
      setIsScanning(true);
      setValidCrop(false);
      setHasCropPreview(true);
      setAlternatives([]);
      setSearchError(null);
      setSignal("IDENTIFYING LOCALLY…");

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const media = mediaKind === "video" ? movie! : photo!;
      const width = mediaKind === "video" ? movie!.videoWidth : photo!.naturalWidth;
      const height = mediaKind === "video" ? movie!.videoHeight : photo!.naturalHeight;
      const [x, y, w, h] = activeRect;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(media, x * width, y * height, w * width, h * height, 0, 0, canvas.width, canvas.height);
      setValidCrop(true);

      try {
        // Yield a frame so route transitions & tab clicks never freeze before TF.js runs
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
        if (version !== scanVersionRef.current) return;
        const guesses = await classifyCanvas(canvas);
        if (version !== scanVersionRef.current) return;
        setIsScanning(false);

        const top = guesses[0];
        const certain = Boolean(top && top.score >= 0.2);
        setSignal(certain && top ? `MODEL GUESS · ${Math.floor(top.score * 100)}%` : "UNSURE · ADJUST CROP");
        setAlternatives(guesses.slice(certain ? 1 : 0).filter((g) => g.score > 0.05));

        if (certain && top) {
          const mapped = LABEL_ALIASES[top.name] ?? top.name;
          setQuery(mapped);
          await runSearch(mapped, false, record);
        } else {
          setOffers([]);
          setNotice("Pause on a sharper frame, redraw the selection box, or type a product keyword.");
        }
      } catch {
        if (version !== scanVersionRef.current) return;
        setIsScanning(false);
        setSignal("MODEL UNAVAILABLE · TYPE KEYWORD");
      }
    },
    [mediaKind, rect, runSearch]
  );

  // Sort mode is derived directly from localSortMode ?? workspace.workspace?.sort ?? "best".

  // Support Studio -> Lens #selection transfer via sessionStorage
  useEffect(() => {
    if (window.location.hash !== "#selection") return;
    const raw = window.sessionStorage.getItem("amo-transfer");
    window.sessionStorage.removeItem("amo-transfer");
    window.history.replaceState(null, "", "/lens");

    queueMicrotask(() => {
      try {
        const frame = JSON.parse(raw || "null") as { time?: number; data?: string } | null;
        if (
          !frame ||
          typeof frame.time !== "number" ||
          Date.now() - frame.time > 30_000 ||
          typeof frame.data !== "string" ||
          !frame.data.startsWith("data:image/jpeg;base64,")
        ) {
          throw new Error("expired");
        }
        setMediaKind("image");
        setIsCustomMedia(true);
        setSceneLabel("Studio selection");
        setRect([0, 0, 1, 1]);
        if (photoRef.current) {
          photoRef.current.src = frame.data;
        }
      } catch {
        setNotice("Transferred frame expired. Open a local video or photo to continue.");
      }
    });
  }, []);

  // Cleanup object URL and cancel any pending scan/search on unmount
  useEffect(() => {
    const versionRef = scanVersionRef;
    return () => {
      versionRef.current += 1;
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      searchAbortRef.current?.abort();
    };
  }, []);

  // A shared link (/lens?q=…) searches for its own words. Scanning the demo would overwrite them.
  const runLinkedSearch = useCallback(() => {
    const linked = isCustomMedia ? "" : (searchParams.get("q") ?? "").trim().slice(0, 120);
    if (!linked) return false;
    setSignal("WORKSPACE SEARCH");
    setQuery(linked);
    setHasCropPreview(false);
    void runSearch(linked, false, false);
    return true;
  }, [isCustomMedia, runSearch, searchParams]);

  const handleVideoLoaded = useCallback(() => {
    const movie = movieRef.current;
    if (!movie || mediaKind !== "video") return;
    if (!Number.isFinite(movie.duration)) {
      setMediaError("Unsupported video format. Try an MP4, WebM, or MOV clip.");
      setMediaReady(false);
      return;
    }
    setMediaError(null);
    setMediaReady(true);
    setDuration(movie.duration);

    if (initializedRef.current && !isCustomMedia) return;
    initializedRef.current = true;

    if (!runLinkedSearch()) void identifySelection(rect, isCustomMedia);
  }, [identifySelection, isCustomMedia, mediaKind, rect, runLinkedSearch]);

  const handlePhotoLoaded = useCallback(() => {
    if (mediaKind !== "image") return;
    setMediaError(null);
    setMediaReady(true);
    if (!runLinkedSearch()) void identifySelection(rect, true);
  }, [identifySelection, mediaKind, rect, runLinkedSearch]);

  const invalidateSelection = useCallback(() => {
    scanVersionRef.current += 1;
    setIsScanning(false);
    setValidCrop(false);
    setAlternatives([]);
    setSignal("SELECT OR IDENTIFY");
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    movieRef.current?.pause();
    invalidateSelection();
    setOffers([]);
    setNotice("");
    setSearchError(null);
    setQuery("");
    setActiveTerm("");
    setMediaError(null);
    setMediaReady(false);

    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;

    const isImage = ["image/png", "image/jpeg", "image/webp"].includes(file.type);
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !isVideo) {
      setMediaError("Unsupported file type. Choose an MP4/WebM video or JPEG/PNG/WebP photo.");
      return;
    }

    setIsCustomMedia(true);
    setRect(SECOND_RECT);
    window.history.replaceState(null, "", "/lens");

    if (isImage) {
      setMediaKind("image");
      setSceneLabel(`Photo · ${file.name}`);
      if (photoRef.current) photoRef.current.src = nextUrl;
    } else {
      setMediaKind("video");
      setSceneLabel(`Video · ${file.name}`);
      if (movieRef.current) {
        movieRef.current.src = nextUrl;
        movieRef.current.load();
      }
    }
  };

  const handleResetDemo = () => {
    movieRef.current?.pause();
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    initializedRef.current = false;
    setIsCustomMedia(false);
    setMediaKind("video");
    setMediaError(null);
    setSceneLabel("01 · Golden hour");
    setRect(DEMO_RECT);
    setCurrentTime(0);
    window.history.replaceState(null, "", "/lens");
    if (movieRef.current) {
      movieRef.current.src = "/static/lookbook.mp4";
      movieRef.current.currentTime = 0;
      movieRef.current.load();
    }
  };

  const handleNextScene = () => {
    const movie = movieRef.current;
    if (!movie || mediaKind !== "video" || isCustomMedia) return;
    movie.pause();
    const goSecond = movie.currentTime < 5;
    const nextRect = goSecond ? SECOND_RECT : DEMO_RECT;
    setRect(nextRect);
    movie.currentTime = goSecond ? 5.1 : 0;
    setSceneLabel(goSecond ? "02 · On the coast" : "01 · Golden hour");
    const onSeeked = () => {
      void identifySelection(nextRect, false);
    };
    movie.addEventListener("seeked", onSeeked, { once: true });
  };

  const stagePoint = (e: React.PointerEvent<HTMLDivElement>): [number, number] => {
    const bounds = stageRef.current?.getBoundingClientRect();
    if (!bounds || !bounds.width || !bounds.height) return [0.5, 0.5];
    return [clamp((e.clientX - bounds.left) / bounds.width), clamp((e.clientY - bounds.top) / bounds.height)];
  };

  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!mediaReady || !e.isPrimary) return;
    movieRef.current?.pause();
    invalidateSelection();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = stagePoint(e);
    setIsDrawing(true);
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || !e.isPrimary) return;
    const [x, y] = stagePoint(e);
    setRect([Math.min(start[0], x), Math.min(start[1], y), Math.abs(x - start[0]), Math.abs(y - start[1])]);
  };

  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || !e.isPrimary) return;
    const [x, y] = stagePoint(e);
    const nextRect: Rect =
      Math.abs(x - start[0]) < 0.04 || Math.abs(y - start[1]) < 0.04
        ? [clamp(x - 0.16, 0.68), clamp(y - 0.2, 0.6), 0.32, 0.4]
        : [Math.min(start[0], x), Math.min(start[1], y), Math.abs(x - start[0]), Math.abs(y - start[1])];
    dragStartRef.current = null;
    setIsDrawing(false);
    setRect(nextRect);
    void identifySelection(nextRect, true);
  };

  const onStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!mediaReady) return;
    if (e.key === "Enter") {
      e.preventDefault();
      void identifySelection(rect, true);
      return;
    }
    const moves: Record<string, [number, number, number]> = {
      ArrowLeft: [-0.03, 0, 0],
      ArrowRight: [0.03, 0, 0],
      ArrowUp: [0, -0.03, 0],
      ArrowDown: [0, 0.03, 0],
      "+": [0, 0, 0.04],
      "=": [0, 0, 0.04],
      "-": [0, 0, -0.04],
    };
    const delta = moves[e.key];
    if (!delta) return;
    e.preventDefault();
    movieRef.current?.pause();
    invalidateSelection();
    const w = Math.max(0.05, clamp(rect[2] + delta[2]));
    const h = Math.max(0.05, clamp(rect[3] + delta[2]));
    setRect([clamp(rect[0] + delta[0], 1 - w), clamp(rect[1] + delta[1], 1 - h), w, h]);
  };

  const togglePlay = () => {
    const movie = movieRef.current;
    if (!movie || !mediaReady) return;
    if (movie.paused) {
      void movie.play().catch(() => setMediaError("Could not play video."));
    } else {
      movie.pause();
    }
  };

  const stepVideo = (delta: number) => {
    const movie = movieRef.current;
    if (!movie || !mediaReady) return;
    movie.pause();
    const max = Number.isFinite(movie.duration) ? movie.duration : movie.currentTime + Math.max(0, delta);
    movie.currentTime = clamp(movie.currentTime + delta, max);
    setCurrentTime(movie.currentTime);
    invalidateSelection();
  };

  const handleToggleCompare = async (offerId: string) => {
    setBusyIds((prev) => new Set(prev).add(`cmp:${offerId}`));
    try {
      await workspace.toggleCompare(offerId);
    } catch {
      setNotice("Comparison shortlist unavailable. Please retry.");
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(`cmp:${offerId}`);
        return next;
      });
    }
  };

  const handleToggleSave = async (offerId: string) => {
    const currentlySaved = library.hasSaved(offerId);
    setBusyIds((prev) => new Set(prev).add(`save:${offerId}`));
    try {
      await library.toggleSaved(offerId, !currentlySaved);
    } catch {
      setNotice("Could not update Vault. Please retry.");
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(`save:${offerId}`);
        return next;
      });
    }
  };

  const handleCloudIdentify = async () => {
    const canvas = cropCanvasRef.current;
    if (!mediaReady || !validCrop || !canvas || isScanning) return;
    if (
      !window.confirm(
        "Send this single cropped frame to Google Gemini? Free-tier inputs may be used to improve Google products. Avoid private content."
      )
    ) {
      return;
    }
    const version = ++scanVersionRef.current;
    setIsScanning(true);
    setSignal("ASKING GEMINI…");
    try {
      const name = await identifyWithCloud(canvas.toDataURL("image/jpeg", 0.85));
      if (version !== scanVersionRef.current) return;
      setIsScanning(false);
      setSignal("GEMINI GUESS");
      setQuery(name);
      await runSearch(name, false, true);
    } catch (err) {
      if (version !== scanVersionRef.current) return;
      setIsScanning(false);
      setSignal(err instanceof Error ? err.message : "Gemini unavailable");
    }
  };

  const availableStores = useMemo(() => Array.from(new Set(offers.map((o) => o.store))), [offers]);

  const visibleOffers = useMemo(() => {
    const filtered = retailer ? offers.filter((o) => o.store === retailer) : [...offers];
    if (sortMode === "low") {
      filtered.sort((a, b) => (a.paise ?? Number.MAX_SAFE_INTEGER) - (b.paise ?? Number.MAX_SAFE_INTEGER));
    } else if (sortMode === "high") {
      filtered.sort((a, b) => (b.paise ?? -1) - (a.paise ?? -1));
    }
    return filtered;
  }, [offers, retailer, sortMode]);

  const priceSummary = useMemo(() => {
    const priced = visibleOffers.filter((o): o is Offer & { paise: number } => o.paise !== null);
    if (!priced.length) return null;
    const lowest = priced.reduce((a, b) => (b.paise < a.paise ? b : a));
    const highest = priced.reduce((a, b) => (b.paise > a.paise ? b : a));
    const storesCount = new Set(priced.map((o) => o.store)).size;
    return { lowest, highest, storesCount };
  }, [visibleOffers]);

  const progressPct = duration > 0 ? clamp((currentTime / duration) * 100, 100) : 0;
  const pairGap = priceGap(pair, workspace.comparable);
  const minPairPrice = pairGap?.lowest ?? null;

  return (
    <div className="mx-auto w-full max-w-[1600px] px-[var(--app-gutter)] py-6 lg:py-8">
      {/* Top workspace header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border/70 pb-6">
        <div>
          <div className="mb-3 inline-flex items-center gap-2.5">
            <span className="optic-chapter-bar" aria-hidden />
            <span className="inline-flex items-center gap-2 rounded-full border border-[var(--reticle)]/35 bg-[var(--reticle)]/10 px-3 py-1 text-[13px] font-medium text-[var(--reticle)] shadow-[0_0_18px_-6px_rgba(168,85,247,0.55)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--reticle)] shadow-[0_0_8px_var(--reticle)]" />
              Video Lens · On-Device Vision
            </span>
          </div>
          <h1 className="font-display text-[clamp(32px,3.8vw,48px)] font-extrabold tracking-[-0.045em] leading-[1.04] text-fg">
            Inspect the <span className="bg-gradient-to-r from-[#e9d5ff] via-[#c084fc] to-[#a855f7] bg-clip-text text-transparent">frame.</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Open local video or photo"
          />
          {isCustomMedia && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-fg-2 transition hover:border-border-strong hover:bg-surface-2 hover:text-fg"
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
              Reset demo
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent-bg px-4 text-sm font-semibold text-white shadow-[var(--glow-accent)] transition hover:bg-accent-hover"
          >
            <Upload className="h-4 w-4" aria-hidden />
            Open video or photo
          </button>
        </div>
      </div>

      {/* Main split workspace: Optical Stage (left) + Discovery & Comparison Rail (right) */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.48fr)_minmax(390px,1fr)]">
        {/* LEFT: Video Stage + Optical Reticle + Timeline */}
        <section aria-label="Optical media stage" className="flex min-w-0 flex-col gap-4">
          <div className="relative overflow-hidden rounded-2xl border border-border bg-[var(--media-bg)] shadow-[var(--shadow-lg)]">
            <div className="flex min-h-[260px] items-center justify-center sm:min-h-[380px] lg:min-h-[460px]">
              <div
                ref={stageRef}
                tabIndex={0}
                role="group"
                aria-label="Drag a box around a product. Arrow keys move it, plus and minus resize it, Enter identifies it."
                onPointerDown={onStagePointerDown}
                onPointerMove={onStagePointerMove}
                onPointerUp={onStagePointerUp}
                onPointerCancel={() => {
                  dragStartRef.current = null;
                  setIsDrawing(false);
                }}
                onKeyDown={onStageKeyDown}
                className="relative grid max-w-full cursor-crosshair select-none touch-none focus-visible:outline-none"
              >
                <video
                  ref={movieRef}
                  src="/static/lookbook.mp4"
                  poster="/static/loft.jpg"
                  playsInline
                  muted
                  preload="auto"
                  hidden={mediaKind !== "video"}
                  onLoadedData={handleVideoLoaded}
                  onDurationChange={(e) => {
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d)) setDuration(d);
                  }}
                  onTimeUpdate={(e) => {
                    const t = e.currentTarget.currentTime;
                    setCurrentTime(t);
                    if (!isCustomMedia) {
                      setSceneLabel(t < 5 ? "01 · Golden hour" : "02 · On the coast");
                    }
                  }}
                  onPlay={() => {
                    setIsPlaying(true);
                    invalidateSelection();
                  }}
                  onPause={() => setIsPlaying(false)}
                  onSeeking={() => {
                    if (mediaKind === "video") invalidateSelection();
                  }}
                  onError={() => {
                    if (mediaKind === "video") {
                      setMediaReady(false);
                      setMediaError("Could not play this video. Try an MP4 or WebM file.");
                    }
                  }}
                  className="pointer-events-none block max-h-[62vh] w-auto max-w-full"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={photoRef}
                  src="/assets/peaky-scene.jpg"
                  alt="Selected scene frame"
                  hidden={mediaKind !== "image"}
                  onLoad={handlePhotoLoaded}
                  onError={() => {
                    if (mediaKind === "image") {
                      setMediaReady(false);
                      setMediaError("Could not display this photo. Try a JPEG, PNG, or WebP.");
                    }
                  }}
                  className="pointer-events-none block max-h-[62vh] w-auto max-w-full"
                />

                {/* Optical Reticle */}
                {mediaReady && !isPlaying && !mediaError && (
                  <div
                    style={{
                      left: `${rect[0] * 100}%`,
                      top: `${rect[1] * 100}%`,
                      width: `${rect[2] * 100}%`,
                      height: `${rect[3] * 100}%`,
                    }}
                    className={`pointer-events-none absolute rounded-xl border border-cyan/80 shadow-[0_0_0_2000px_rgba(5,7,14,0.34),inset_0_0_24px_rgba(34,211,238,0.18)] ${
                      isDrawing ? "" : "transition-all duration-200 ease-out"
                    }`}
                  >
                    {/* Neon Precision corners */}
                    <span className="absolute -left-[2px] -top-[2px] h-5 w-5 rounded-tl-xl border-l-[3px] border-t-[3px] border-cyan drop-shadow-[0_0_6px_var(--cyan)]" />
                    <span className="absolute -right-[2px] -top-[2px] h-5 w-5 rounded-tr-xl border-r-[3px] border-t-[3px] border-cyan drop-shadow-[0_0_6px_var(--cyan)]" />
                    <span className="absolute -bottom-[2px] -left-[2px] h-5 w-5 rounded-bl-xl border-b-[3px] border-l-[3px] border-cyan drop-shadow-[0_0_6px_var(--cyan)]" />
                    <span className="absolute -bottom-[2px] -right-[2px] h-5 w-5 rounded-br-xl border-b-[3px] border-r-[3px] border-cyan drop-shadow-[0_0_6px_var(--cyan)]" />

                    {/* Animated optical scan beam */}
                    {isScanning && !reduced && (
                      <motion.div
                        aria-hidden
                        initial={{ top: "0%" }}
                        animate={{ top: ["0%", "96%", "0%"] }}
                        transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                        className="absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-cyan to-transparent shadow-[0_0_16px_var(--cyan)]"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Error Overlay */}
            {mediaError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/90 p-6 text-center backdrop-blur-md">
                <p className="text-base font-semibold text-fg">{mediaError}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-bg px-4 text-sm font-semibold text-white"
                  >
                    Choose another file
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-medium text-fg"
                  >
                    Reset demo
                  </button>
                </div>
              </div>
            )}

            {/* Floating scene tag */}
            <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 font-mono text-[11px] font-medium text-white backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan" />
              {sceneLabel}
            </div>
          </div>

          {/* Timeline & Control Bar */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-md)]">
            {mediaKind === "video" && (
              <div className="mb-3.5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={togglePlay}
                      disabled={!mediaReady}
                      aria-label={isPlaying ? "Pause video" : "Play video"}
                      className="inline-grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-2 text-fg transition hover:border-border-strong hover:text-cyan-text disabled:opacity-40"
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => stepVideo(-5)}
                      disabled={!mediaReady}
                      aria-label="Skip back 5 seconds"
                      className="inline-grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-2 text-fg-2 transition hover:border-border-strong hover:text-fg disabled:opacity-40"
                    >
                      <SkipBack className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => stepVideo(5)}
                      disabled={!mediaReady}
                      aria-label="Skip forward 5 seconds"
                      className="inline-grid h-10 w-10 place-items-center rounded-xl border border-border bg-surface-2 text-fg-2 transition hover:border-border-strong hover:text-fg disabled:opacity-40"
                    >
                      <SkipForward className="h-4 w-4" />
                    </button>
                    <span className="ml-2 font-mono text-xs font-medium tabular-nums text-fg-2">
                      {formatClock(currentTime)} <span className="text-fg-3">/</span> {formatClock(duration)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void identifySelection(rect, true)}
                      disabled={!mediaReady || isScanning}
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent-bg px-4 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:opacity-45"
                    >
                      <Scan className="h-4 w-4" aria-hidden />
                      {isScanning ? "Scanning…" : "Identify selection"}
                    </button>
                    {!isCustomMedia && (
                      <button
                        type="button"
                        onClick={handleNextScene}
                        disabled={!mediaReady}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3.5 text-sm font-medium text-fg transition hover:border-border-strong hover:bg-surface-3 disabled:opacity-45"
                      >
                        Next scene
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    )}
                  </div>
                </div>

                {/* Neon scrubber */}
                <div className="relative flex items-center">
                  <label htmlFor="lens-scrubber" className="sr-only">
                    Seek video timeline
                  </label>
                  <input
                    id="lens-scrubber"
                    type="range"
                    min={0}
                    max={duration || 10}
                    step={0.05}
                    value={currentTime}
                    disabled={!mediaReady}
                    onChange={(e) => {
                      const nextTime = Number(e.target.value);
                      if (movieRef.current && Number.isFinite(nextTime)) {
                        movieRef.current.pause();
                        movieRef.current.currentTime = nextTime;
                        setCurrentTime(nextTime);
                        invalidateSelection();
                      }
                    }}
                    style={{
                      background: `linear-gradient(90deg, var(--accent) 0%, var(--cyan) ${progressPct}%, var(--surface-3) ${progressPct}%)`,
                    }}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-cyan disabled:opacity-40"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-3">
              <p>Drag around any item or tap to focus. Arrow keys nudge, + / − resize, Enter scans. Media stays on-device.</p>
              {mediaKind === "image" && (
                <button
                  type="button"
                  onClick={() => void identifySelection(rect, true)}
                  disabled={!mediaReady || isScanning}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent-bg px-3.5 text-xs font-semibold text-white transition hover:bg-accent-hover disabled:opacity-45"
                >
                  <Scan className="h-3.5 w-3.5" aria-hidden />
                  {isScanning ? "Scanning…" : "Identify selection"}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT: Crop Inspector + Cross-Retailer Discovery Rail */}
        <aside aria-label="Product identification and retailer offers" className="flex min-w-0 flex-col gap-4">
          {/* Selected Crop & Keyword Card */}
          <div className="relative overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-md)]">
            {isScanning && !reduced && (
              <BorderBeam size={110} duration={2.8} colorFrom="#6366f1" colorTo="#22d3ee" borderWidth={1.5} />
            )}

            <div className="flex items-center gap-3.5">
              <canvas
                ref={cropCanvasRef}
                width={224}
                height={224}
                hidden={!hasCropPreview}
                className="h-[74px] w-[74px] flex-none rounded-xl border border-border-strong bg-surface-2 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p role="status" className="text-[13px] font-medium text-[var(--reticle)]">
                  {signal}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runSearch(query, false, true);
                  }}
                  className="mt-1.5 flex items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-3" aria-hidden />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      maxLength={120}
                      placeholder="Name an object…"
                      aria-label="Product keywords"
                      className="h-10 w-full rounded-xl border border-border bg-surface-2 pl-9 pr-3 text-sm font-medium text-fg placeholder:text-fg-3 focus:border-accent"
                    />
                  </div>
                  <button
                    type="submit"
                    aria-label="Search stores"
                    disabled={isSearching}
                    className="inline-grid h-10 w-10 flex-none place-items-center rounded-xl bg-accent-bg text-white transition hover:bg-accent-hover disabled:opacity-50"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                </form>
              </div>
            </div>

            {alternatives.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="text-[12.5px] font-medium text-fg-3">Also try:</span>
                {alternatives.map((guess) => (
                  <button
                    key={guess.name}
                    type="button"
                    onClick={() => {
                      const next = LABEL_ALIASES[guess.name] ?? guess.name;
                      setQuery(next);
                      void runSearch(next, false, true);
                    }}
                    className="rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-fg-2 transition hover:border-cyan/60 hover:text-fg"
                  >
                    {guess.name}
                  </button>
                ))}
              </div>
            )}

            {sources.cloud && (
              <button
                type="button"
                onClick={() => void handleCloudIdentify()}
                disabled={!mediaReady || !validCrop || isScanning}
                className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-xs font-semibold text-fg transition hover:border-violet-text/60 hover:bg-violet-soft disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-text" aria-hidden />
                Ask Gemini about this crop
              </button>
            )}
          </div>

          {/* Floating Compare Shortlist Bar */}
          <AnimatePresence>
            {pair.length > 0 && (
              <motion.div
                initial={reduced ? undefined : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              >
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  className="flex w-full items-center justify-between rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3 text-sm font-semibold text-fg shadow-[var(--glow-soft)] transition hover:border-accent"
                >
                  <span className="inline-flex items-center gap-2">
                    <Columns2 className="h-4 w-4 text-cyan-text" aria-hidden />
                    {pair.length === 2 ? "Compare two listings side by side" : "Shortlist ready · 1 of 2 selected"}
                  </span>
                  <ArrowRight className="h-4 w-4 text-cyan-text" aria-hidden />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Offers Panel */}
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-[var(--shadow-md)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-[-0.02em] text-fg">
                {visibleOffers.length > 0 ? `${visibleOffers.length} listings` : "Retailer matches"}
              </h2>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Filter retailer"
                  value={retailer}
                  onChange={(e) => {
                    const nextStore = e.target.value;
                    setRetailer(nextStore);
                    const url = new URL(window.location.href);
                    if (nextStore) url.searchParams.set("store", nextStore);
                    else url.searchParams.delete("store");
                    window.history.replaceState(null, "", url.toString());
                  }}
                  className="h-9 rounded-lg border border-border bg-surface-2 px-2.5 text-xs font-medium text-fg"
                >
                  <option value="">All stores</option>
                  {availableStores.map((store) => (
                    <option key={store} value={store}>
                      {store}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Order results"
                  value={sortMode}
                  onChange={(e) => {
                    const nextSort = e.target.value as SortMode;
                    setSortMode(nextSort);
                    void workspace.patchWorkspace({ sort: nextSort }).catch(() => {});
                  }}
                  className="h-9 rounded-lg border border-border bg-surface-2 px-2.5 text-xs font-medium text-fg"
                >
                  <option value="best">Best match</option>
                  <option value="low">Price ↑</option>
                  <option value="high">Price ↓</option>
                </select>
              </div>
            </div>

            {/* Cross-retailer Price Summary Strip */}
            {priceSummary && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-xs">
                <span className="font-mono font-semibold text-fg">
                  From {formatPaise(priceSummary.lowest.paise)}{visibleOffers.length > 1 ? " · different products" : ""}
                </span>
                <span className="font-mono text-fg-2">
                  {priceSummary.lowest.paise === priceSummary.highest.paise
                    ? `${priceSummary.storesCount} ${priceSummary.storesCount === 1 ? "store" : "stores"}`
                    : `Range ${formatPaise(priceSummary.lowest.paise)} – ${formatPaise(priceSummary.highest.paise)} · ${priceSummary.storesCount} ${priceSummary.storesCount === 1 ? "store" : "stores"}`}
                </span>
              </div>
            )}

            {notice && (
              <p role="status" className="mt-2.5 text-xs leading-relaxed text-fg-3">
                {notice}
              </p>
            )}

            {/* Error state */}
            {searchError && (
              <div className="mt-3 rounded-xl border border-danger/35 bg-danger/10 p-3.5 text-xs text-fg">
                <p className="font-medium">{searchError}</p>
                <button
                  type="button"
                  onClick={() => void runSearch(query || activeTerm, false, false)}
                  className="mt-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-fg hover:bg-surface-2"
                >
                  Try again
                </button>
              </div>
            )}

            {/* Loading skeletons */}
            {isSearching && (
              <div className="mt-3 space-y-2.5" aria-label="Loading retailer listings">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="flex items-center gap-3 rounded-xl border border-border bg-surface-2/60 p-3">
                    <div className="skeleton h-16 w-16 flex-none rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <div className="skeleton h-3 w-24 rounded" />
                      <div className="skeleton h-4 w-4/5 rounded" />
                      <div className="skeleton h-4 w-20 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Compact Neon Precision Product Cards (Vault benchmark) */}
            {!isSearching && visibleOffers.length > 0 && (
              <div className="mt-3 max-h-[430px] space-y-2.5 overflow-y-auto pr-1">
                {visibleOffers.map((offer, index) => {
                  const id = offer.id;
                  const canPersist = Boolean(id && offer.paise !== null);
                  const isCompared = Boolean(id && pair.some((p) => p.id === id));
                  const isSaved = Boolean(id && library.hasSaved(id));
                  const compareDisabled = Boolean(!isCompared && pair.length >= 2) || Boolean(id && busyIds.has(`cmp:${id}`));

                  return (
                    <motion.article
                      key={`${offer.store}-${offer.id ?? offer.url}-${index}`}
                      initial={reduced ? undefined : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.2) }}
                      className={`group flex items-center gap-3 rounded-xl border p-2.5 transition ${
                        isCompared
                          ? "border-cyan/60 bg-cyan-soft/40"
                          : "border-border bg-surface-2/65 hover:border-border-strong hover:bg-surface-2"
                      }`}
                    >
                      {/* Thumbnail */}
                      <div className="relative h-16 w-16 flex-none overflow-hidden rounded-lg border border-border bg-white p-1.5">
                        {offer.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={offer.image}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center font-mono text-sm font-bold text-slate-600">
                            {offer.store.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>

                      {/* Details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-fg-3">
                          <span className="font-semibold text-fg-2">{offer.store}</span>
                          <span>·</span>
                          <span>{offer.shopping ? `Google Shopping · ${offer.date ?? ""}` : offer.date ?? "Historical"}</span>
                        </div>
                        <a
                          href={offer.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 line-clamp-2 text-[13.5px] font-medium leading-snug text-fg hover:text-cyan-text"
                        >
                          {offer.name}
                        </a>
                        <div className="mt-1 text-[18px] font-semibold leading-tight tabular-nums text-fg">
                          {offer.paise === null ? "Price unavailable" : formatPaise(offer.paise)}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-none flex-col items-end gap-1.5">
                        {canPersist && id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleToggleSave(id)}
                              disabled={busyIds.has(`save:${id}`)}
                              aria-label={isSaved ? `Remove ${offer.name} from Vault` : `Save ${offer.name} to Vault`}
                              aria-pressed={isSaved}
                              className={`inline-grid h-8 w-8 place-items-center rounded-lg border transition ${
                                isSaved
                                  ? "border-accent bg-accent-bg text-white"
                                  : "border-border bg-surface text-fg-2 hover:border-border-strong hover:text-fg"
                              }`}
                            >
                              <Heart className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleCompare(id)}
                              disabled={compareDisabled}
                              aria-label={isCompared ? `Remove ${offer.name} from comparison` : `Compare ${offer.name}`}
                              aria-pressed={isCompared}
                              className={`inline-grid h-8 w-8 place-items-center rounded-lg border transition disabled:opacity-35 ${
                                isCompared
                                  ? "border-cyan bg-cyan/20 text-cyan-text"
                                  : "border-border bg-surface text-fg-2 hover:border-border-strong hover:text-fg"
                              }`}
                            >
                              {isCompared ? <Check className="h-4 w-4" aria-hidden /> : <Columns2 className="h-4 w-4" aria-hidden />}
                            </button>
                          </>
                        ) : (
                          <a
                            href={offer.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${offer.store}`}
                            className="inline-grid h-8 w-8 place-items-center rounded-lg border border-border bg-surface text-fg-2 hover:border-border-strong hover:text-fg"
                          >
                            <ExternalLink className="h-4 w-4" aria-hidden />
                          </a>
                        )}
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}

            {/* Direct store links & optional SerpApi live search */}
            {activeTerm && (
              <div className="mt-4 border-t border-border pt-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`https://www.amazon.in/s?k=${encodeURIComponent(activeTerm)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-xs font-semibold text-fg transition hover:border-border-strong hover:bg-surface-3"
                  >
                    Amazon.in
                    <ExternalLink className="h-3.5 w-3.5 text-fg-3" aria-hidden />
                  </a>
                  <a
                    href={`https://www.flipkart.com/search?q=${encodeURIComponent(activeTerm)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-xs font-semibold text-fg transition hover:border-border-strong hover:bg-surface-3"
                  >
                    Flipkart
                    <ExternalLink className="h-3.5 w-3.5 text-fg-3" aria-hidden />
                  </a>
                </div>

                {sources.live && (
                  <button
                    type="button"
                    onClick={() => void runSearch(activeTerm, true, false)}
                    disabled={isSearching}
                    className="mt-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-xs font-semibold text-fg transition hover:border-cyan/60 hover:text-cyan-text disabled:opacity-45"
                  >
                    Check Google Shopping via SerpApi
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Provenance Footer */}
      <footer className="mt-8 border-t border-border pt-4 text-xs text-fg-3">
        On-device MobileNet v1 ·{" "}
        <a href="/static/model/NOTICE.txt" className="underline hover:text-fg">
          Model credits
        </a>{" "}
        · Prototype: recognition is experimental and often wrong. Items marked &ldquo;Demo price&rdquo; are not real offers. Historical records, when loaded, come from{" "}
        <a
          href="https://www.kaggle.com/datasets/karkavelrajaj/amazon-sales-dataset"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-fg"
        >
          Amazon dataset
        </a>{" "}
        &amp;{" "}
        <a
          href="https://www.kaggle.com/datasets/PromptCloudHQ/flipkart-products"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-fg"
        >
          Flipkart dataset
        </a>
        .
      </footer>

      {/* Side-by-Side Comparison Modal */}
      <AnimatePresence>
        {compareOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCompareOpen(false)}
            className="fixed inset-0 z-50 grid place-items-center bg-[var(--scrim)] p-4 backdrop-blur-md"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="lens-compare-title"
              initial={reduced ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-2xl border border-border-strong bg-surface p-6 shadow-[var(--shadow-lg)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[13px] font-medium text-[var(--reticle)]">
                    Side-by-Side Shortlist
                  </p>
                  <h2 id="lens-compare-title" className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-fg">
                    Price Comparison
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  aria-label="Close comparison"
                  className="inline-grid h-9 w-9 place-items-center rounded-xl border border-border bg-surface-2 text-fg-2 hover:text-fg"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {pair.map((item) => {
                  const isLowest = minPairPrice !== null && item.price === minPairPrice;
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-col gap-3 rounded-xl border p-4 ${
                        isLowest ? "border-success/50 bg-success-soft/40" : "border-border bg-surface-2/60"
                      }`}
                    >
                      {isLowest && (
                        <span className="self-start rounded-full bg-success-soft px-2.5 py-0.5 text-[12px] font-semibold text-success">
                          Lowest recorded
                        </span>
                      )}
                      {item.image && (
                        <div className="h-32 w-full overflow-hidden rounded-lg bg-white p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.image} alt="" className="h-full w-full object-contain" />
                        </div>
                      )}
                      <div className="text-[12.5px] font-medium text-fg-2">
                        {item.source}
                      </div>
                      <div className="text-[20px] font-semibold leading-tight tabular-nums text-fg">
                        {item.price !== null ? formatPaise(item.price) : "Check store"}
                      </div>
                      <a
                        href={item.url ?? `/?q=${encodeURIComponent(item.name)}`}
                        target={item.url ? "_blank" : undefined}
                        rel={item.url ? "noopener noreferrer" : undefined}
                        className="line-clamp-3 text-sm font-medium text-fg hover:text-cyan-text"
                      >
                        {item.name} ↗
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleToggleCompare(item.id)}
                        className="mt-auto self-start rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-fg-2 hover:border-border-strong hover:text-fg"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-fg-2">
                  {pairGap
                    ? `Recorded price gap: ${formatPaise(pairGap.gap)}. Matched by title only: models and crawl dates may differ—verify live prices at the retailer.`
                    : pair.length === 2
                      ? NOT_COMPARABLE
                      : "Select a second listing in Video Lens to compare side by side."}
                </p>
                <Link
                  href="/compare"
                  onClick={() => setCompareOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-cyan-text hover:border-cyan/60"
                >
                  Open full Compare
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
