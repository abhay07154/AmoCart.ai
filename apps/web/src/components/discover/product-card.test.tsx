import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { DiscoverItem } from "@/lib/api";
import { ProductCard } from "./product-card";

const item: DiscoverItem = { id: "DEMO-AUD-001", name: "Over-Ear Wireless Headphones", kind: "Headphones", tags: "", art: 8, source: "Studio demo", reason: "", price_paise: 249900, price_kind: "demo" };

describe("ProductCard", () => {
  it("shows the price with its provenance label", () => {
    render(<ProductCard item={item} saved={false} onToggleSave={() => {}} />);
    expect(screen.getByText("₹2,499")).toBeInTheDocument();
    expect(screen.getByText("Demo price")).toHaveAttribute("data-kind", "demo");
  });
  it("labels historical prices as historical, never live", () => {
    render(<ProductCard item={{ ...item, price_kind: "historical" }} saved={false} onToggleSave={() => {}} />);
    expect(screen.getByText("Historical price")).toBeInTheDocument();
    expect(screen.queryByText("Live price")).not.toBeInTheDocument();
  });
  it("toggles saved state through the callback", async () => {
    const onToggle = vi.fn();
    render(<ProductCard item={item} saved={false} onToggleSave={onToggle} />);
    await userEvent.click(screen.getByRole("button", { name: /save over-ear/i }));
    expect(onToggle).toHaveBeenCalledWith("DEMO-AUD-001", true);
  });
  it("exposes the pressed state when saved", () => {
    render(<ProductCard item={item} saved onToggleSave={() => {}} />);
    expect(screen.getByRole("button", { name: /remove over-ear/i })).toHaveAttribute("aria-pressed", "true");
  });
});
