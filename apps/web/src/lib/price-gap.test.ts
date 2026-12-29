import { describe, expect, it } from "vitest";
import { priceGap } from "./price-gap";

const pair = [{ price: 79900 }, { price: 69900 }];

describe("priceGap", () => {
  it("never reports a gap or a lowest price for different products", () => {
    expect(priceGap(pair, false)).toBeNull();
  });
  it("reports the gap for the same product", () => {
    expect(priceGap(pair, true)).toEqual({ gap: 10000, percent: 13, lowest: 69900 });
  });
  it("marks no listing as lowest when prices are equal", () => {
    expect(priceGap([{ price: 500 }, { price: 500 }], true)).toEqual({ gap: 0, percent: 0, lowest: null });
  });
  it("needs two recorded prices", () => {
    expect(priceGap([{ price: 500 }], true)).toBeNull();
    expect(priceGap([{ price: 500 }, { price: null }], true)).toBeNull();
  });
});
