import type { MarketFacts, OnchainFacts } from "./types";
import { EMPTY_EXTENSIONS } from "./types";

/** A fictional mint used only by the made-up high-risk example. */
export const EXAMPLE_MINT = "ExampleRiskyMint111111111111111111111111111";

const TWO_HOURS = 2 * 60 * 60 * 1000;

export function exampleOnchain(): OnchainFacts {
  return {
    found: true,
    isMint: true,
    program: "spl",
    decimals: 6,
    supplyRaw: "1000000000000000",
    mintAuthority: "CreatorWallet111111111111111111111111111111",
    freezeAuthority: "CreatorWallet111111111111111111111111111111",
    extensions: { ...EMPTY_EXTENSIONS },
    holders: [
      { owner: "WalletA", pct: 30, isBurn: false },
      { owner: "WalletB", pct: 25, isBurn: false },
      { owner: "WalletC", pct: 15, isBurn: false },
      { owner: "WalletD", pct: 4, isBurn: false },
    ],
  };
}

export function exampleMarket(now = Date.now()): MarketFacts {
  return {
    available: true,
    name: "Moonbag",
    symbol: "MOON",
    imageUrl: null,
    decimals: 6,
    priceUsd: 0.00042,
    marketCapUsd: 42_000,
    fdvUsd: 420_000,
    liquidityUsd: 4_000,
    volume24hUsd: 800,
    priceChange24hPct: -60,
    priceChange7dPct: null,
    liquidityChange7dPct: null,
    holderChange7dPct: null,
    sellTaxPct: null,
    buyTaxPct: null,
    isMintable: null,
    lpLock: "unknown",
    trade: null,
    poolCreatedAt: new Date(now - TWO_HOURS).toISOString(),
    pools: [
      {
        address: "FakePool11111111111111111111111111111111111",
        name: "MOON / SOL",
        dex: "Example DEX",
        reserveUsd: 4_000,
        volume24hUsd: 800,
        createdAt: new Date(now - TWO_HOURS).toISOString(),
        priceChange24hPct: -60,
      },
    ],
    candles: Array.from({ length: 24 }, (_, index) => ({
      t: Math.floor((now - (23 - index) * 3_600_000) / 1000),
      c: 0.00105 * Math.pow(0.96, index),
    })),
    coingeckoCoinId: null,
    description: null,
    honeypot: null,
    developerHoldingPct: 22,
    holderCount: 180,
    holderLabels: {},
    topHolders: [],
    launchpad: null,
    resolvedMint: EXAMPLE_MINT,
  };
}
