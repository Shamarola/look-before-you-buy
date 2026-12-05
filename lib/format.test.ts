import { describe, expect, it } from "vitest";
import { compactUsd, formatMoney, formatSupply, formatTinyPrice } from "./format";

const FX = { usd: 1, eur: 0.92, sek: 10.5 };

describe("money formatting", () => {
  it("compacts huge dollar amounts so they fit on a phone", () => {
    const text = formatMoney(68_360_032_780, "usd", FX);
    expect(text.includes("68,360,032,780")).toBe(false);
    expect(text).toMatch(/68/);
    expect(text.toLowerCase()).toMatch(/b/);
  });

  it("does not round a tiny price down to $0.00", () => {
    const text = formatTinyPrice(6e-8, "usd");
    expect(text).not.toBe("$0.00");
    expect(text.startsWith("$0.0")).toBe(true);
    expect(text).toContain("₇");
  });

  it("says $71 for a small pool", () => {
    expect(compactUsd(71)).toBe("$71");
    expect(compactUsd(4000)).toBe("$4k");
  });

  it("compacts a huge coin supply", () => {
    expect(formatSupply("8147808579000000", 6)).toBe("8.1B");
  });
});
