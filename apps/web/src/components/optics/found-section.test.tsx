import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DiscoverItem } from "@/lib/api";
import { ResultRow } from "./found-section";

const item: DiscoverItem = { id: "DEMO-AUD-001", name: "Over-Ear Wireless Headphones", kind: "Headphones", tags: "", art: 8, source: "Studio demo", reason: "Matches headphones", price_paise: 249900, price_kind: "demo" };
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
