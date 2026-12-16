import { z } from "zod";
import { ApiError } from "./api";

export const OfferSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  store: z.string(),
  date: z.string().nullable().optional(),
  paise: z.number().int().nullable(),
  url: z.string(),
  image: z.string().optional().default(""),
  shopping: z.boolean().optional(),
});
export type Offer = z.infer<typeof OfferSchema>;

const OffersResponseSchema = z.object({
  items: z.array(OfferSchema),
  message: z.string().optional().default(""),
});
export type OffersResponse = z.infer<typeof OffersResponseSchema>;

export const PairItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number().int(),
  source: z.string(),
  url: z.string().optional(),
  image: z.string().optional(),
});
export type PairItem = z.infer<typeof PairItemSchema>;

const WorkspaceStateSchema = z.object({
  generation: z.string(),
  handle: z.string().nullable().optional(),
  sort: z.string().optional().default("best"),
  q: z.string().optional().default(""),
  pair: z.array(PairItemSchema).optional().default([]),
});
export type WorkspaceState = z.infer<typeof WorkspaceStateSchema>;

const SourcesSchema = z.object({
  live: z.boolean(),
  cloud: z.boolean(),
});
export type SourcesState = z.infer<typeof SourcesSchema>;

const IdentifySchema = z.object({
  name: z.string(),
});

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof payload === "object" && payload && "error" in payload && typeof payload.error === "string"
        ? payload.error
        : "Request failed. Please retry.";
    throw new ApiError(msg, res.status);
  }
  return payload as T;
}

export async function fetchSources(signal?: AbortSignal): Promise<SourcesState> {
  const raw = await fetchJson<unknown>("/api/v1/sources", { signal });
  return SourcesSchema.parse(raw);
}

export async function fetchOffers(q: string, live = false, signal?: AbortSignal): Promise<OffersResponse> {
  const raw = await fetchJson<unknown>("/api/v1/offers", {
    method: "POST",
    body: JSON.stringify({ q, live }),
    signal,
  });
  return OffersResponseSchema.parse(raw);
}

export async function identifyWithCloud(cropDataUrl: string, signal?: AbortSignal): Promise<string> {
  const raw = await fetchJson<unknown>("/api/v1/identify", {
    method: "POST",
    body: JSON.stringify({ consent: true, crop: cropDataUrl }),
    signal,
  });
  return IdentifySchema.parse(raw).name;
}

export async function fetchWorkspaceState(signal?: AbortSignal): Promise<WorkspaceState> {
  const raw = await fetchJson<unknown>("/api/v1/workspace", { signal });
  return WorkspaceStateSchema.parse(raw);
}

export async function patchWorkspaceState(
  generation: string,
  patch: Record<string, unknown>
): Promise<WorkspaceState> {
  const raw = await fetchJson<unknown>("/api/v1/workspace", {
    method: "PATCH",
    headers: { "X-Workspace": generation },
    body: JSON.stringify(patch),
  });
  return WorkspaceStateSchema.parse(raw);
}
