export type PriceGap = { gap: number; percent: number; lowest: number | null };

/**
 * Price difference for a compared pair, or null when it would mislead.
 * The server decides whether both listings are the same product.
 */
export function priceGap(pair: { price: number | null }[], comparable: boolean): PriceGap | null {
  const [a, b] = pair.map((item) => item.price);
  if (!comparable || pair.length !== 2 || a == null || b == null) return null;
  const gap = Math.abs(a - b), high = Math.max(a, b);
  return { gap, percent: high ? Math.round((gap / high) * 100) : 0, lowest: gap ? Math.min(a, b) : null };
}

export const NOT_COMPARABLE = "Different products, so their prices are not compared.";
