"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const ROUTE_ORDER: Record<string, number> = {
  "/": 0,
  "/lens": 1,
  "/studio": 2,
  "/compare": 3,
  "/vault": 4,
  "/account": 5,
};

function routeRank(pathname: string): number {
  if (pathname === "/") return 0;
  const base = "/" + pathname.split("/")[1];
  return ROUTE_ORDER[base] ?? 2;
}

type DirectionState = {
  direction: -1 | 0 | 1;
  previousPath: string | null;
};

const RouteDirectionContext = createContext<DirectionState>({
  direction: 0,
  previousPath: null,
});

export function RouteDirectionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const prevRef = useRef<string>(pathname);
  const [state, setState] = useState<DirectionState>({ direction: 0, previousPath: null });

  useEffect(() => {
    const prev = prevRef.current;
    if (prev === pathname) return;
    const delta = routeRank(pathname) - routeRank(prev);
    const direction: -1 | 0 | 1 = delta > 0 ? 1 : delta < 0 ? -1 : 0;
    prevRef.current = pathname;
    queueMicrotask(() => {
      setState({ direction, previousPath: prev });
    });
  }, [pathname]);

  return (
    <RouteDirectionContext.Provider value={state}>
      {children}
    </RouteDirectionContext.Provider>
  );
}

export function useRouteDirection() {
  return useContext(RouteDirectionContext);
}
