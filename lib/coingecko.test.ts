import { describe, expect, it } from "vitest";
import { resolveCoinGeckoTier } from "./coingecko";

describe("resolveCoinGeckoTier", () => {
  it("sends a Pro key to the Pro host and header", () => {
    const resolved = resolveCoinGeckoTier("pro");
    expect(resolved.tier).toBe("pro");
    expect(resolved.base).toBe("https://pro-api.coingecko.com/api/v3");
    expect(resolved.header).toBe("x-cg-pro-api-key");
    expect(resolved.tryTopHolders).toBe(true);
  });

  it("accepts analyst, lite, and enterprise as the same Pro host", () => {
    for (const name of ["analyst", "LITE", "Enterprise"]) {
      const resolved = resolveCoinGeckoTier(name);
      expect(resolved.base).toBe("https://pro-api.coingecko.com/api/v3");
      expect(resolved.header).toBe("x-cg-pro-api-key");
    }
  });

  it("keeps a free Demo key on the demo host", () => {
    const resolved = resolveCoinGeckoTier("demo");
    expect(resolved.tier).toBe("demo");
    expect(resolved.base).toBe("https://api.coingecko.com/api/v3");
    expect(resolved.header).toBe("x-cg-demo-api-key");
    expect(resolved.tryTopHolders).toBe(false);
  });

  it("defaults to demo when the tier is unset", () => {
    expect(resolveCoinGeckoTier(undefined).tier).toBe("demo");
    expect(resolveCoinGeckoTier("").tier).toBe("demo");
  });
});
