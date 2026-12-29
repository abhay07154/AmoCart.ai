"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { ApiError } from "./api";

/* -------------------------------------------------------------------------- */
/* Schemas (single source of truth for Flask /api/v1/* & /api/* contracts)    */
/* -------------------------------------------------------------------------- */

export const LibraryItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.string().optional().default("Product"),
  tags: z.string().optional().default(""),
  art: z.number().int().nullable().optional().default(null),
  price: z.number().int().nullable().optional().default(null),
  source: z.string().optional().default(""),
  url: z.string().optional(),
  image: z.string().optional().default(""),
  studio: z.boolean().optional(),
});
export type LibraryItem = z.infer<typeof LibraryItemSchema>;

const LibraryResponseSchema = z.object({
  saved: z.array(LibraryItemSchema),
  bag: z.array(LibraryItemSchema),
});
export type LibraryResponse = z.infer<typeof LibraryResponseSchema>;

export const HistoryEventSchema = z.object({
  q: z.string(),
  mode: z.enum(["video", "image", "studio", "photo", "discover"]),
});
export type HistoryEvent = z.infer<typeof HistoryEventSchema>;

export const MixRecordSchema = z.object({
  ids: z.array(z.string()),
  date: z.number(),
});
export type MixRecord = z.infer<typeof MixRecordSchema>;

export const WorkspaceResponseSchema = z.object({
  generation: z.string(),
  handle: z.string().nullable().optional().default(null),
  q: z.string().optional().default(""),
  sort: z.enum(["best", "low", "high"]).optional().default("best"),
  compare: z.array(z.string()).optional().default([]),
  pair: z.array(LibraryItemSchema).optional().default([]),
  comparable: z.boolean().optional().default(false),
  history: z.array(HistoryEventSchema).optional().default([]),
  mixes: z.array(MixRecordSchema).optional().default([]),
});
export type WorkspaceResponse = z.infer<typeof WorkspaceResponseSchema>;

const SourcesResponseSchema = z.object({
  live: z.boolean(),
  cloud: z.boolean(),
  counts: z.record(z.string(), z.number()).optional().default({}),
});
export type SourcesResponse = z.infer<typeof SourcesResponseSchema>;

export const CatalogProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  recorded_sale_price_paise: z.number().int().nullable(),
});
export type CatalogProduct = z.infer<typeof CatalogProductSchema>;

const CatalogSearchSchema = z.object({
  matches: z.array(CatalogProductSchema),
  total: z.number().int(),
  suggestion: z.string().nullable().optional().default(null),
});
export type CatalogSearchResponse = z.infer<typeof CatalogSearchSchema>;

export const MixPlanSchema = z.object({
  picked: z.array(z.string()),
  subtotal: z.number().int(),
  shortfall: z.number().int(),
});
export type MixPlan = z.infer<typeof MixPlanSchema>;

/* -------------------------------------------------------------------------- */
/* Lens <-> Studio active session bridge (browser-local, media never uploaded)*/
/* -------------------------------------------------------------------------- */

export type LensSessionSnapshot = {
  query: string;
  mode: "video" | "photo";
  sceneLabel: string;
  timestamp: number;
  rect: [number, number, number, number];
  cropDataUrl: string;
  signal: string;
  updatedAt: number;
};

const SESSION_KEY = "amocart.lens.session.v1";

export function saveLensSession(snapshot: LensSessionSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLensSession(): LensSessionSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LensSessionSnapshot>;
    if (typeof parsed.query !== "string" || !Array.isArray(parsed.rect)) return null;
    return parsed as LensSessionSnapshot;
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* HTTP helpers                                                               */
/* -------------------------------------------------------------------------- */

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof payload === "object" && payload && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "Request failed. Please retry.";
    throw new ApiError(message, res.status);
  }
  return payload as T;
}

export const QUERY_KEYS = {
  workspace: ["workspace"] as const,
  library: ["library"] as const,
  sources: ["sources"] as const,
  catalog: (q: string) => ["studio-catalog", q] as const,
};

export async function fetchWorkspace(): Promise<WorkspaceResponse> {
  const raw = await requestJson<unknown>("/api/v1/workspace");
  return WorkspaceResponseSchema.parse(raw);
}

export async function patchWorkspace(
  generation: string,
  patch: Record<string, unknown>
): Promise<WorkspaceResponse> {
  const raw = await requestJson<unknown>("/api/v1/workspace", {
    method: "PATCH",
    headers: generation ? { "X-Workspace": generation } : undefined,
    body: JSON.stringify(patch),
  });
  return WorkspaceResponseSchema.parse(raw);
}

export async function fetchLibrary(): Promise<LibraryResponse> {
  const raw = await requestJson<unknown>("/api/v1/library");
  return LibraryResponseSchema.parse(raw);
}

export async function putLibraryItem(
  generation: string,
  ids: string[],
  list: "saved" | "bag",
  active: boolean
): Promise<LibraryResponse> {
  const raw = await requestJson<unknown>("/api/v1/library", {
    method: "PUT",
    headers: generation ? { "X-Workspace": generation } : undefined,
    body: JSON.stringify({ ids, list, active }),
  });
  return LibraryResponseSchema.parse(raw);
}

export async function fetchSourcesInfo(): Promise<SourcesResponse> {
  const raw = await requestJson<unknown>("/api/v1/sources");
  return SourcesResponseSchema.parse(raw);
}

export async function fetchStudioCatalog(q: string): Promise<CatalogSearchResponse> {
  const qs = new URLSearchParams();
  if (q.trim()) qs.set("q", q.trim());
  const raw = await requestJson<unknown>(`/api/catalog?${qs.toString()}`);
  return CatalogSearchSchema.parse(raw);
}

export async function computeStudioMix(ids: string[], budgetRupees?: number | null): Promise<MixPlan> {
  const limit =
    typeof budgetRupees === "number" && Number.isFinite(budgetRupees) && budgetRupees >= 0
      ? Math.min(10_000_000_000, Math.round(budgetRupees * 100))
      : 10_000_000_000;
  const raw = await requestJson<unknown>("/api/mix", {
    method: "POST",
    body: JSON.stringify({ ids, required: [], limit }),
  });
  return MixPlanSchema.parse(raw);
}

export async function postAccountAction(
  body:
    | { action: "logout" }
    | { action: "login" | "register"; handle: string; password: string }
): Promise<{ handle: string | null }> {
  return requestJson<{ handle: string | null }>("/api/v1/account", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/* -------------------------------------------------------------------------- */
/* Shared React Query hooks (single source of truth across all 6 pages)       */
/* -------------------------------------------------------------------------- */

export function useWorkspace() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.workspace,
    queryFn: fetchWorkspace,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const patch = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const current = qc.getQueryData<WorkspaceResponse>(QUERY_KEYS.workspace) ?? (await fetchWorkspace());
      try {
        return await patchWorkspace(current.generation, body);
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          const fresh = await fetchWorkspace();
          qc.setQueryData(QUERY_KEYS.workspace, fresh);
          return await patchWorkspace(fresh.generation, body);
        }
        throw err;
      }
    },
    onSuccess: (next) => {
      qc.setQueryData(QUERY_KEYS.workspace, next);
    },
  });

  const toggleCompare = (id: string) => {
    const latest = qc.getQueryData<WorkspaceResponse>(QUERY_KEYS.workspace) ?? query.data;
    const current = latest?.compare ?? [];
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current.slice(-1), id];
    if (latest) {
      qc.setQueryData<WorkspaceResponse>(QUERY_KEYS.workspace, { ...latest, compare: next });
    }
    return patch.mutateAsync({ compare: next });
  };

  const setCompareIds = (ids: string[]) => patch.mutateAsync({ compare: ids.slice(0, 2) });

  const recordAnalysisEvent = (q: string, mode: HistoryEvent["mode"]) => {
    const cleaned = q.trim();
    if (!cleaned) return Promise.resolve(query.data);
    return patch.mutateAsync({ q: cleaned, event: { q: cleaned, mode } });
  };

  const clearHistory = () => patch.mutateAsync({ clear: true });
  const saveMix = (ids: string[]) => patch.mutateAsync({ mix: ids });
  const removeMix = (ids: string[]) => patch.mutateAsync({ remove: ids });

  return {
    ...query,
    workspace: query.data,
    generation: query.data?.generation ?? "",
    handle: query.data?.handle ?? null,
    compareIds: query.data?.compare ?? [],
    pair: query.data?.pair ?? [],
    comparable: query.data?.comparable ?? false,
    history: query.data?.history ?? [],
    mixes: query.data?.mixes ?? [],
    patchWorkspace: patch.mutateAsync,
    toggleCompare,
    setCompareIds,
    recordAnalysisEvent,
    clearHistory,
    saveMix,
    removeMix,
    isUpdating: patch.isPending,
    updateError: patch.error,
  };
}

export function useLibrary() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.library,
    queryFn: fetchLibrary,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const mutation = useMutation({
    mutationFn: async ({
      ids,
      list,
      active,
    }: {
      ids: string[];
      list: "saved" | "bag";
      active: boolean;
    }) => {
      const ws = qc.getQueryData<WorkspaceResponse>(QUERY_KEYS.workspace) ?? (await fetchWorkspace());
      try {
        return await putLibraryItem(ws.generation, ids, list, active);
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          const fresh = await fetchWorkspace();
          qc.setQueryData(QUERY_KEYS.workspace, fresh);
          return await putLibraryItem(fresh.generation, ids, list, active);
        }
        throw err;
      }
    },
    onMutate: async ({ ids, list, active }) => {
      await qc.cancelQueries({ queryKey: QUERY_KEYS.library });
      const previous = qc.getQueryData<LibraryResponse>(QUERY_KEYS.library);
      if (previous && !active) {
        const drop = new Set(ids);
        qc.setQueryData<LibraryResponse>(QUERY_KEYS.library, {
          ...previous,
          [list]: previous[list].filter((item) => !drop.has(item.id)),
        });
      }
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(QUERY_KEYS.library, ctx.previous);
    },
    onSuccess: (next) => {
      qc.setQueryData(QUERY_KEYS.library, next);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEYS.library });
    },
  });

  const saved = query.data?.saved ?? [];
  const bag = query.data?.bag ?? [];
  const savedSet = new Set(saved.map((item) => item.id));
  const bagSet = new Set(bag.map((item) => item.id));

  return {
    ...query,
    saved,
    bag,
    hasSaved: (id: string) => savedSet.has(id),
    hasInBag: (id: string) => bagSet.has(id),
    toggleSaved: (id: string, active?: boolean) =>
      mutation.mutateAsync({ ids: [id], list: "saved", active: active ?? !savedSet.has(id) }),
    toggleBag: (id: string, active?: boolean) =>
      mutation.mutateAsync({ ids: [id], list: "bag", active: active ?? !bagSet.has(id) }),
    bulkRemove: (ids: string[], list: "saved" | "bag") =>
      mutation.mutateAsync({ ids, list, active: false }),
    bulkMoveToBag: (ids: string[]) => mutation.mutateAsync({ ids, list: "bag", active: true }),
    isMutating: mutation.isPending,
    mutationError: mutation.error,
  };
}

export function useSources() {
  return useQuery({
    queryKey: QUERY_KEYS.sources,
    queryFn: fetchSourcesInfo,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useAccountActions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: postAccountAction,
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: QUERY_KEYS.workspace }),
        qc.invalidateQueries({ queryKey: QUERY_KEYS.library }),
      ]);
      await Promise.all([
        qc.refetchQueries({ queryKey: QUERY_KEYS.workspace }),
        qc.refetchQueries({ queryKey: QUERY_KEYS.library }),
      ]);
    },
  });
}
