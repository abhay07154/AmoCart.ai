"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { useState, type ReactNode } from "react";
import { RouteDirectionProvider } from "@/lib/route-direction";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 5 * 60_000,
            gcTime: 15 * 60_000,
            retry: 1,
            refetchOnWindowFocus: false,
            refetchOnMount: false,
          },
        },
      })
  );
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <RouteDirectionProvider>{children}</RouteDirectionProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
