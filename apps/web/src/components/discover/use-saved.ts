"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSavedIds, setSaved } from "@/lib/api";

/** Saved products live in the legacy library API, so Vault in either app shows the same list. */
export function useSaved() {
  const qc = useQueryClient();
  const saved = useQuery({ queryKey: ["saved"], queryFn: fetchSavedIds, staleTime: 60_000, retry: 0 });
  const mutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setSaved(id, active),
    onMutate: async ({ id, active }) => {
      await qc.cancelQueries({ queryKey: ["saved"] });
      const previous = qc.getQueryData<Set<string>>(["saved"]);
      const next = new Set(previous);
      if (active) next.add(id); else next.delete(id);
      qc.setQueryData(["saved"], next);
      return { previous };
    },
    onError: (_error, _vars, ctx) => { if (ctx?.previous) qc.setQueryData(["saved"], ctx.previous); },
    onSettled: () => qc.invalidateQueries({ queryKey: ["saved"] }),
  });
  return {
    has: (id: string) => saved.data?.has(id) ?? false,
    toggle: (id: string, active: boolean) => mutation.mutate({ id, active }),
    unavailable: saved.isError || mutation.isError,
  };
}
