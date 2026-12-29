import { afterEach, expect, it, vi } from "vitest";
import { fetchSavedIds } from "./api";

afterEach(() => vi.unstubAllGlobals());

it("uses the new session after a sign-in made the old one stale", async () => {
  let current = "guest";
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("/workspace")) return Response.json({ generation: current });
    const sent = new Headers(init?.headers).get("X-Workspace");
    return sent === current ? Response.json({ saved: [{ id: "a" }], bag: [] }) : Response.json({ error: "changed" }, { status: 409 });
  }));
  expect(await fetchSavedIds()).toEqual(new Set(["a"]));
  current = "account";
  await expect(fetchSavedIds()).rejects.toThrow();
  expect(await fetchSavedIds()).toEqual(new Set(["a"]));
});
