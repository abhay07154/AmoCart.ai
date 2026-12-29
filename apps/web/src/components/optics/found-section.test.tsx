import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DiscoverItem } from "@/lib/api";
import { FoundSection, ResultRow } from "./found-section";

const item: DiscoverItem = { id: "DEMO-AUD-001", name: "Over-Ear Wireless Headphones", kind: "Headphones", tags: "", art: 8, source: "Studio demo", reason: "Matches headphones", price_paise: 249900, price_kind: "demo", image: "" };
const row = (props: Partial<Parameters<typeof ResultRow>[0]> = {}) =>
  render(<ul><ResultRow item={item} index={0} saved={false} onToggle={() => {}} {...props} /></ul>);

describe("ResultRow", () => {
  it("shows the price with its provenance label", () => {
    row();
    expect(screen.getByText("₹2,499")).toBeInTheDocument();
    expect(screen.getByText("Demo price")).toHaveAttribute("data-kind", "demo");
  });
  it("never labels a historical price as live", () => {
    row({ item: { ...item, price_kind: "historical" } });
    expect(screen.getByText("Historical price")).toBeInTheDocument();
    expect(screen.queryByText("Live price")).not.toBeInTheDocument();
  });
  it("saves through the callback and exposes pressed state", async () => {
    const onToggle = vi.fn();
    row({ onToggle });
    await userEvent.click(screen.getByRole("button", { name: /save over-ear/i }));
    expect(onToggle).toHaveBeenCalledWith("DEMO-AUD-001", true);
  });
  it("reflects the saved state", () => {
    row({ saved: true });
    expect(screen.getByRole("button", { name: /remove over-ear/i })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("FoundSection", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("lists the scene products the backend owns, so their IDs can be saved", async () => {
    const scene = [{ ...item, id: "DEMO-CAP-001", name: "Flat Cap", art: null, source: "Scene demo", image: "/assets/peaky/peaky-flat-cap.jpg" }];
    const fetcher = vi.fn(async (url: string) => Response.json(
      url.includes("/scene") ? scene : url.includes("/workspace") ? { generation: "g" } : { saved: [], bag: [] },
    ));
    vi.stubGlobal("fetch", fetcher);
    render(<QueryClientProvider client={new QueryClient()}><FoundSection query="" onQuery={() => {}} /></QueryClientProvider>);
    expect(await screen.findByRole("heading", { name: "Flat Cap" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Flat Cap" })).toHaveAttribute("src", "/assets/peaky/peaky-flat-cap.jpg");
    expect(fetcher.mock.calls.some(([url]) => String(url).includes("/api/v2/discover"))).toBe(false);
  });
});
