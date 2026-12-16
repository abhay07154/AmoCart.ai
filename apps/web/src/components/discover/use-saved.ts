"use client";

import { useLibrary } from "@/lib/workspace-store";

/**
 * Shared saved-product hook backed by the unified TanStack Query ["library"] cache.
 * Any save/remove on Discover, Lens, Studio, Compare, or Vault updates every route immediately.
 */
export function useSaved() {
  const lib = useLibrary();
  return {
    has: (id: string) => lib.hasSaved(id),
    toggle: (id: string, active: boolean) => {
      void lib.toggleSaved(id, active);
    },
    unavailable: lib.isError || Boolean(lib.mutationError),
  };
}
