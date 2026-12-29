import { z } from "zod";

const PriceKind = z.enum(["demo", "historical", "live", "unavailable"]);

export const DiscoverItem = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.string(),
  tags: z.string(),
  art: z.number().int().nullable(),
  source: z.string(),
  reason: z.string(),
  price_paise: z.number().int().nonnegative(),
  price_kind: PriceKind,
  image: z.string().optional().default(""),
});
export type DiscoverItem = z.infer<typeof DiscoverItem>;

const DiscoverResponse = z.object({ items: z.array(DiscoverItem), total: z.number().int(), kinds: z.array(z.string()) });
export type DiscoverResponse = z.infer<typeof DiscoverResponse>;

export type DiscoverParams = { q?: string; sort?: "best" | "low" | "high"; kind?: string; limit?: number; offset?: number };

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  const res = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!res.ok) throw new ApiError(res.status === 422 ? "Choose a valid query and price limit." : "The catalog is unavailable.", res.status);
  return res.json();
}

export async function fetchDiscover(params: DiscoverParams, signal?: AbortSignal): Promise<DiscoverResponse> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set("q", params.q.trim());
  if (params.sort && params.sort !== "best") qs.set("sort", params.sort);
  if (params.kind) qs.set("kind", params.kind);
  if (params.limit !== undefined) qs.set("limit", String(params.limit));
  if (params.offset) qs.set("offset", String(params.offset));
  return DiscoverResponse.parse(await getJson(`/api/v2/discover?${qs}`, signal));
}

/** Demo products shown in the opening scene. The backend owns them, so every card can be saved. */
export async function fetchScene(signal?: AbortSignal): Promise<DiscoverItem[]> {
  return z.array(DiscoverItem).parse(await getJson("/api/v2/scene", signal));
}

/* ---- legacy library (saved products), same origin through the Next.js rewrite ---- */

const Item = z.looseObject({ id: z.string() });
const Library = z.looseObject({ saved: z.array(Item), bag: z.array(Item) });
const Workspace = z.looseObject({ generation: z.string() });

let generation: Promise<string> | null = null;
const workspaceGeneration = () => (generation ??= getJson("/api/v1/workspace").then((d) => Workspace.parse(d).generation).catch((e) => { generation = null; throw e; }));

export async function fetchSavedIds(): Promise<Set<string>> {
  const gen = await workspaceGeneration();
  const res = await fetch("/api/v1/library", { headers: { "X-Workspace": gen } });
  if (res.status === 409) generation = null; // Signed in or out since: the next attempt uses the new session.
  if (!res.ok) throw new ApiError("Saved items are unavailable.", res.status);
  return new Set(Library.parse(await res.json()).saved.map((p) => p.id));
}

export async function setSaved(id: string, active: boolean): Promise<void> {
  const gen = await workspaceGeneration();
  const res = await fetch("/api/v1/library", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Workspace": gen },
    body: JSON.stringify({ ids: [id], list: "saved", active }),
  });
  if (res.status === 409) generation = null;
  if (!res.ok) throw new ApiError("Could not update saved items.", res.status);
}
