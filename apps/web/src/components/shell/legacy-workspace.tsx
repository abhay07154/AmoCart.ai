"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";

const routes = new Set(["/", "/lens", "/studio", "/compare", "/vault", "/account"]);
const subscribeHash = (update: () => void) => {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
};
const readHash = () => window.location.hash;

export function LegacyWorkspace({ route, title }: { route: "lens" | "studio"; title: string }) {
  const router = useRouter();
  const params = useSearchParams().toString();
  const fragment = useSyncExternalStore(subscribeHash, readHash, () => "");
  const frame = useRef<HTMLIFrameElement>(null);
  const source = `/_workspace/${route}${params ? "?" + params : ""}${fragment}`;

  useEffect(() => {
    const handle = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "amo:command") {
        window.dispatchEvent(new Event("amo:command"));
        return;
      }
      if (event.data?.type !== "amo:route" || typeof event.data.href !== "string") return;
      const destination = URL.parse(event.data.href, location.href);
      if (destination && destination.origin === location.origin && routes.has(destination.pathname)) {
        router.push(destination.pathname + destination.search + destination.hash);
      }
    };
    window.addEventListener("message", handle);
    return () => window.removeEventListener("message", handle);
  }, [router]);

  return <iframe key={source} ref={frame} className="app-workspace-frame" title={title} src={source} />;
}
