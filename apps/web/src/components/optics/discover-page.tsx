"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Closer } from "./closer";
import { FoundSection } from "./found-section";
import { OpticsScene } from "./optics-scene";

function revealFound(animate: boolean) {
  const smooth = animate && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById("found")?.scrollIntoView({ behavior: smooth ? "smooth" : "instant" });
}

export function DiscoverPage() {
  const params = useSearchParams();
  const initial = params.get("q")?.slice(0, 120).trim() ?? "";
  return <Story key={initial} initial={initial} />;
}

function Story({ initial }: { initial: string }) {
  const [query, setQuery] = useState(initial);
  const search = (term: string) => {
    setQuery(term);
    requestAnimationFrame(() => {
      document.querySelector<HTMLInputElement>("#found input")?.focus({ preventScroll: true });
      revealFound(true);
    });
  };
  return (
    <>
      <OpticsScene onSearch={search} onReady={() => {
        if (initial || location.hash === "#found") revealFound(false);
      }} />
      <FoundSection query={query} onQuery={setQuery} />
      <Closer />
    </>
  );
}
