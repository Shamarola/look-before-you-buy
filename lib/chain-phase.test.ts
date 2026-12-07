import { describe, expect, it } from "vitest";
import { resolveHolders } from "./holders";
import {
  CHAIN_GIVE_UP_MS,
  CHAIN_SLOW_MS,
  applyChainPendingCopy,
  holderSourceLabel,
  nextChainPhase,
  supplyPendingValue,
} from "./chain-phase";

describe("chain read phase", () => {
  it("moves from loading to slow, then to a timeout, without clobbering a result", () => {
    expect(CHAIN_SLOW_MS).toBeLessThan(CHAIN_GIVE_UP_MS);
    expect(nextChainPhase("loading", "slow")).toBe("slow");
    expect(nextChainPhase("slow", "giveUp")).toBe("timedOut");
    expect(nextChainPhase("ready", "giveUp")).toBe("ready");
    expect(nextChainPhase("ready", "slow")).toBe("ready");
    expect(nextChainPhase("timedOut", "ready")).toBe("ready");
    expect(nextChainPhase("slow", "error")).toBe("error");
    expect(nextChainPhase("ready", "error")).toBe("ready");
  });

  it("keeps the holder chart on a labeled CoinGecko preview until on-chain holders arrive", () => {
    const coingecko = [{ owner: "cg", pct: 24, isBurn: false }];
    const chain = [{ owner: "chain", pct: 11, isBurn: false }];
    expect(resolveHolders(null, { topHolders: coingecko }).source).toBe("coingecko");
    expect(resolveHolders({ holders: chain }, { topHolders: coingecko })).toMatchObject({
      source: "chain",
      holders: [expect.objectContaining({ owner: "chain" })],
    });
    expect(holderSourceLabel("coingecko", "loading")).toContain("CoinGecko preview");
    expect(holderSourceLabel("coingecko", "slow")).toContain("still switches");
    expect(holderSourceLabel("coingecko", "timedOut")).toContain("late chain read");
    expect(holderSourceLabel("chain", "ready")).toBe("on-chain");
    expect(holderSourceLabel("coingecko", "ready")).toBe("via CoinGecko");
  });

  it("replaces the stuck chain-pending card and the supply skeleton", () => {
    const reasons = applyChainPendingCopy(
      [{ id: "chain-pending", title: "Still reading the token on Solana", why: "old", points: 0 }],
      "slow",
    );
    expect(reasons[0]?.title).toBe("Solana is taking longer than usual");
    expect(reasons[0]?.why).toContain("CoinGecko preview");
    expect(applyChainPendingCopy(reasons, "ready")[0]?.title).toBe("Solana is taking longer than usual");
    expect(supplyPendingValue("loading")?.value).toBe("Reading…");
    expect(supplyPendingValue("timedOut")?.value).toBe("Didn't load");
    expect(supplyPendingValue("ready")).toBeNull();
  });
});
