import { describe, expect, it } from "vitest";
import { formatPaise, spriteStyle } from "./format";

describe("formatPaise", () => {
  it("formats integer paise as INR", () => {
    expect(formatPaise(249900)).toBe("₹2,499");
    expect(formatPaise(0)).toBe("₹0");
  });
  it("never invents a price", () => {
    expect(formatPaise(null)).toBe("Price unavailable");
    expect(formatPaise(undefined)).toBe("Price unavailable");
    expect(formatPaise(Number.NaN)).toBe("Price unavailable");
    expect(formatPaise(-5)).toBe("Price unavailable");
  });
});

describe("spriteStyle", () => {
  it("returns null without art", () => expect(spriteStyle(null)).toBeNull());
  it("maps coast art to the 4x2 sheet", () => {
    const sprite = spriteStyle(5);
    expect(sprite?.backgroundSize).toBe("400% 200%");
    expect(sprite?.backgroundPosition).toMatch(/^33\.3\d*% 100%$/);
  });
  it("maps studio art to the 3x2 sheet", () => {
    expect(spriteStyle(8)).toMatchObject({ backgroundImage: "url(/assets/products.jpg)", backgroundPosition: "0% 0%" });
    expect(spriteStyle(11)).toMatchObject({ backgroundPosition: "0% 100%" });
  });
});
