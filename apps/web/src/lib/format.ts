/** Money and provenance helpers. Prices are integer paise; nothing here ever produces a price. */

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export type PriceKind = "demo" | "historical" | "live" | "unavailable";

export function formatPaise(paise: number | null | undefined): string {
  return typeof paise === "number" && Number.isFinite(paise) && paise >= 0 ? inr.format(paise / 100) : "Price unavailable";
}

export const PRICE_KIND_LABEL: Record<PriceKind, string> = {
  demo: "Demo price",
  historical: "Historical price",
  live: "Live price",
  unavailable: "No price",
};

/** Sprite sheets used by the bundled demo catalogue (same layout as the legacy app). */
export function spriteStyle(art: number | null): { backgroundImage: string; backgroundSize: string; backgroundPosition: string } | null {
  if (art === null || art < 0) return null;
  const coast = art < 8;
  const n = coast ? art : art - 8;
  const columns = coast ? 4 : 3;
  return {
    backgroundImage: `url(/assets/${coast ? "objects" : "products"}.jpg)`,
    backgroundSize: coast ? "400% 200%" : "300% 200%",
    backgroundPosition: `${((n % columns) * 100) / (columns - 1)}% ${Math.floor(n / columns) * 100}%`,
  };
}
