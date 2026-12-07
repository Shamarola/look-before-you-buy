import { describe, expect, it } from "vitest";
import { resolveHolders, summarizeHolders, TOP10_WALLET_WARN } from "./holders";
import type { HolderFact } from "./types";

function holder(partial: Partial<HolderFact> & Pick<HolderFact, "owner" | "pct">): HolderFact {
  return { isBurn: false, ...partial };
}

describe("resolveHolders", () => {
  it("keeps on-chain holders and falls back to CoinGecko when the chain list is empty", () => {
    const chain = [holder({ owner: "chain", pct: 12 })];
    const coingecko = [holder({ owner: "cg", pct: 24, label: "Exchange" })];
    expect(resolveHolders({ holders: chain }, { topHolders: coingecko }).source).toBe("chain");
    expect(resolveHolders({ holders: chain }, { topHolders: coingecko }).holders[0]?.owner).toBe("chain");
    expect(resolveHolders({ holders: [] }, { topHolders: coingecko })).toMatchObject({
      source: "coingecko",
      holders: [expect.objectContaining({ owner: "cg", pct: 24 })],
    });
    expect(resolveHolders(null, { topHolders: coingecko }).source).toBe("coingecko");
    expect(resolveHolders({ holders: [] }, { topHolders: [] }).source).toBeNull();
  });
});

describe("summarizeHolders", () => {
  it("labels burns and pools and sums only wallets", () => {
    const summary = summarizeHolders(
      [
        holder({ owner: "pool-account", pct: 40, label: "Orca pool" }),
        holder({ owner: "burn", pct: 15, isBurn: true }),
        holder({ owner: "wallet-a", pct: 12 }),
        holder({ owner: "wallet-b", pct: 8 }),
        holder({ owner: "known-pool", pct: 6 }),
      ],
      ["known-pool"],
    );
    expect(summary.display.map((row) => row.role)).toEqual(["pool", "burn", "wallet", "wallet", "pool"]);
    expect(summary.walletCount).toBe(2);
    expect(summary.walletPct).toBe(20);
    expect(summary.walletPct).toBeLessThan(TOP10_WALLET_WARN);
  });

  it("uses the ten largest wallets even when pools sit above them", () => {
    const holders = [
      holder({ owner: "amm", pct: 30, label: "Raydium AMM" }),
      ...Array.from({ length: 10 }, (_, index) => holder({ owner: `w${index}`, pct: 5 })),
    ];
    const summary = summarizeHolders(holders);
    expect(summary.display[0]?.role).toBe("pool");
    expect(summary.walletCount).toBe(10);
    expect(summary.walletPct).toBe(50);
  });
});
