import { describe, expect, it } from "vitest";
import { exampleMarket, exampleOnchain, EXAMPLE_MINT } from "./example-risk";
import { displayRiskScore, scoreToken, POINTS, RISK_DISPLAY, RISK_POINT_CEILING, verdictLabel } from "./scoring";
import { EMPTY_EXTENSIONS, type MarketFacts, type OnchainFacts } from "./types";

const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const NOW = Date.UTC(2026, 11, 4, 18, 0, 0);

function chain(partial: Partial<OnchainFacts> = {}): OnchainFacts {
  return {
    found: true,
    isMint: true,
    program: "spl",
    decimals: 6,
    supplyRaw: "1000000000000",
    mintAuthority: null,
    freezeAuthority: null,
    extensions: { ...EMPTY_EXTENSIONS },
    holders: [
      { owner: "a", pct: 4, isBurn: false },
      { owner: "b", pct: 3, isBurn: false },
      { owner: "c", pct: 2, isBurn: false },
    ],
    ...partial,
  };
}

function market(partial: Partial<MarketFacts> = {}): MarketFacts {
  return {
    available: true,
    name: "Example",
    symbol: "EX",
    imageUrl: null,
    decimals: 6,
    priceUsd: 1,
    marketCapUsd: 50_000_000,
    fdvUsd: 50_000_000,
    liquidityUsd: 2_000_000,
    volume24hUsd: 400_000,
    priceChange24hPct: 0.4,
    priceChange7dPct: null,
    liquidityChange7dPct: null,
    holderChange7dPct: null,
    sellTaxPct: null,
    buyTaxPct: null,
    isMintable: null,
    lpLock: "unknown",
    trade: null,
    poolCreatedAt: new Date(NOW - 400 * 24 * 60 * 60 * 1000).toISOString(),
    pools: [],
    candles: [],
    coingeckoCoinId: null,
    description: null,
    honeypot: null,
    developerHoldingPct: null,
    holderCount: null,
    holderLabels: {},
    topHolders: [],
    launchpad: null,
    resolvedMint: JUP,
    ...partial,
  };
}

describe("scoreToken", () => {
  it("scores a calm, locked, liquid token as looks okay", () => {
    const score = scoreToken({ mint: JUP, onchain: chain(), market: market(), now: NOW });
    expect(score.verdict).toBe("green");
    expect(verdictLabel(score.verdict)).toBe("Looks okay");
    expect(score.reasons.some((reason) => reason.title === "No one can mint more coins")).toBe(true);
    expect(score.reasons.length).toBeGreaterThanOrEqual(4);
    expect(score.reasons.length).toBeLessThanOrEqual(8);
    expect(score.partial).toBe(false);
  });

  it("describes a risky coin in plain language and ranks bad news first", () => {
    const score = scoreToken({
      mint: EXAMPLE_MINT,
      onchain: exampleOnchain(),
      market: exampleMarket(NOW),
      now: NOW,
    });
    expect(score.verdict).toBe("red");
    const titles = score.reasons.map((reason) => reason.title);
    expect(titles).toContain("The creator can still mint more coins");
    expect(titles).toContain("3 wallets hold 70% of the supply");
    expect(titles).toContain("Created 2 hours ago");
    expect(titles).toContain("Only $4k liquidity, so selling could be hard");
    expect(titles).toContain("Price fell 60% in 24h");
    const rank = { bad: 0, warn: 1, info: 2, good: 3 };
    const ranks = score.reasons.map((reason) => rank[reason.severity]);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
    expect(score.reasons.length).toBeLessThanOrEqual(8);
  });

  it("explains issuer powers on a known dollar coin without calling it a random creator", () => {
    const score = scoreToken({
      mint: USDC,
      onchain: chain({
        mintAuthority: "circle-mint",
        freezeAuthority: "circle-freeze",
      }),
      market: market({ name: "USD Coin", symbol: "USDC", priceUsd: 1, priceChange24hPct: 0 }),
      now: NOW,
    });
    expect(score.verdict).not.toBe("red");
    expect(score.recognized?.symbol).toBe("USDC");
    expect(score.summary.toLowerCase()).toContain("usd coin");
    const titles = score.reasons.map((reason) => reason.title).join(" ");
    expect(titles).toContain("The company behind this coin can issue more");
    expect(score.reasons.find((reason) => reason.id === "mint-authority")?.severity).toBe("good");
    expect(titles).not.toContain("The creator can still mint more coins");
  });

  it("treats a non-transferable token as high risk", () => {
    const score = scoreToken({
      mint: "unknownmint",
      onchain: chain({
        program: "token2022",
        extensions: { ...EMPTY_EXTENSIONS, nonTransferable: true },
      }),
      market: market(),
      now: NOW,
    });
    expect(score.points).toBeGreaterThanOrEqual(POINTS.nonTransferable);
    expect(score.verdict).toBe("red");
    expect(score.reasons.some((reason) => reason.title.includes("cannot be sent"))).toBe(true);
  });

  it("does not punish missing market data while it is still loading", () => {
    const score = scoreToken({ mint: JUP, onchain: chain(), market: null, now: NOW });
    expect(score.partial).toBe(true);
    expect(score.verdict).toBe("green");
    expect(score.reasons.some((reason) => reason.id === "liquidity")).toBe(false);
    expect(score.summary.toLowerCase()).toContain("so far");
  });

  it("warns when CoinGecko has no pool, and explains a missing key without inventing a price", () => {
    const missing = scoreToken({
      mint: "unknownmint",
      onchain: chain(),
      market: market({ available: false, reason: "NOT_FOUND", liquidityUsd: null, poolCreatedAt: null, priceChange24hPct: null }),
      now: NOW,
    });
    expect(missing.verdict).not.toBe("green");
    expect(missing.reasons.some((reason) => reason.title.includes("no trading pool"))).toBe(true);

    const noKey = scoreToken({
      mint: JUP,
      onchain: chain(),
      market: market({ available: false, reason: "NO_API_KEY", liquidityUsd: null }),
      now: NOW,
    });
    expect(noKey.reasons.some((reason) => reason.id === "market-key")).toBe(true);
    expect(noKey.points).toBeLessThan(POINTS.noPool);
  });

  it("adds points when the top 10 wallets own most of the supply, and ignores pools and burns", () => {
    const packed = Array.from({ length: 10 }, (_, index) => ({ owner: `w${index}`, pct: 8, isBurn: false }));
    const score = scoreToken({
      mint: "unknownmint",
      onchain: chain({ holders: packed }),
      market: market({ liquidityUsd: 2_000_000, poolCreatedAt: new Date(NOW - 400 * 24 * 60 * 60 * 1000).toISOString() }),
      now: NOW,
    });
    expect(score.reasons.some((reason) => reason.title === "The 10 biggest wallets hold 80% of the supply")).toBe(true);
    expect(score.points).toBeGreaterThanOrEqual(POINTS.top10);

    const poolsAside = scoreToken({
      mint: "unknownmint",
      onchain: chain({
        holders: [
          { owner: "pool", pct: 55, isBurn: false, label: "Raydium pool" },
          { owner: "burn", pct: 20, isBurn: true },
          { owner: "a", pct: 4, isBurn: false },
          { owner: "b", pct: 3, isBurn: false },
        ],
      }),
      market: market(),
      now: NOW,
    });
    const concentration = poolsAside.reasons.find((reason) => reason.id === "concentration");
    expect(concentration?.severity).toBe("good");
    expect(concentration?.title).not.toContain("55%");
  });

  it("scores CoinGecko top holders when the chain read never arrives", () => {
    const score = scoreToken({
      mint: "unknownmint",
      onchain: null,
      market: market({
        topHolders: [
          { owner: "a", pct: 30, isBurn: false },
          { owner: "b", pct: 25, isBurn: false },
          { owner: "c", pct: 15, isBurn: false },
        ],
      }),
      now: NOW,
    });
    expect(score.reasons.some((reason) => reason.title === "3 wallets hold 70% of the supply")).toBe(true);
  });

  it("uses CoinGecko holders when the chain list is empty", () => {
    const score = scoreToken({
      mint: "unknownmint",
      onchain: chain({ holders: [] }),
      market: market({
        topHolders: [
          { owner: "a", pct: 30, isBurn: false },
          { owner: "b", pct: 25, isBurn: false },
          { owner: "c", pct: 15, isBurn: false },
        ],
      }),
      now: NOW,
    });
    expect(score.reasons.some((reason) => reason.title === "3 wallets hold 70% of the supply")).toBe(true);
  });

  it("uses a pool's reserves when the token liquidity field is empty", () => {
    const score = scoreToken({
      mint: "5GTJuS52L3XhukUYrfo7evG5hANvzqQu1Pw5eqKApump",
      onchain: chain({ holders: [] }),
      market: market({
        liquidityUsd: 71,
        poolCreatedAt: new Date(NOW - 2 * 60 * 60 * 1000).toISOString(),
        priceChange24hPct: -10,
        volume24hUsd: 50,
        marketCapUsd: 200,
        fdvUsd: 200,
      }),
      now: NOW,
    });
    expect(score.reasons.some((reason) => reason.title.startsWith("Only $71 of liquidity"))).toBe(true);
    expect(score.reasons.some((reason) => reason.id === "holders-unknown" && reason.severity === "warn")).toBe(true);
    expect(score.verdict).not.toBe("green");
  });

  it("does not treat a missing holder list as a warning on a known coin", () => {
    const score = scoreToken({
      mint: USDC,
      onchain: chain({ holders: [] }),
      market: market(),
      now: NOW,
    });
    const missing = score.reasons.find((reason) => reason.id === "holders-unknown");
    expect(missing?.severity).toBe("info");
    expect(missing?.points).toBe(0);
  });

  it("flags a honeypot, a high sell fee, one-sided selling, and a liquidity drain", () => {
    const score = scoreToken({
      mint: "unknownmint",
      onchain: chain(),
      market: market({
        honeypot: true,
        sellTaxPct: 15,
        liquidityUsd: 20_000,
        volume24hUsd: 900_000,
        liquidityChange7dPct: -70,
        trade: {
          buys24h: 10,
          sells24h: 80,
          buyers24h: 4,
          sellers24h: 20,
          traders24h: 12,
          buys1h: 1,
          sells1h: 20,
        },
      }),
      now: NOW,
    });
    const titles = score.reasons.map((reason) => reason.title);
    expect(titles).toContain("You may not be able to sell");
    expect(titles.some((title) => title.includes("15%") && title.includes("sell"))).toBe(true);
    expect(titles).toContain("Far more people are selling than buying");
    expect(titles.some((title) => title.includes("strangely busy"))).toBe(true);
    expect(titles.some((title) => title.includes("fell about 70%"))).toBe(true);
    expect(score.verdict).toBe("red");
  });

  it("treats an unknown honeypot flag as no signal", () => {
    const score = scoreToken({
      mint: JUP,
      onchain: chain(),
      market: market({ honeypot: null, sellTaxPct: 0 }),
      now: NOW,
    });
    expect(score.reasons.some((reason) => reason.id === "honeypot" || reason.id === "sell-tax")).toBe(false);
  });

  it("never aims the joke at the person reading the verdict", () => {
    const samples = [
      scoreToken({ mint: JUP, onchain: chain(), market: market(), now: NOW }),
      scoreToken({ mint: EXAMPLE_MINT, onchain: exampleOnchain(), market: exampleMarket(NOW), now: NOW }),
      scoreToken({ mint: USDC, onchain: chain({ mintAuthority: "x", freezeAuthority: "y" }), market: market(), now: NOW }),
    ];
    for (const score of samples) {
      const text = `${score.summary} ${score.reasons.map((reason) => `${reason.title} ${reason.why}`).join(" ")}`.toLowerCase();
      expect(text).not.toContain("sucker");
      expect(text).not.toContain("you idiot");
    }
  });
});

describe("displayRiskScore", () => {
  it("maps each verdict band onto the 0–100 ring", () => {
    expect(RISK_POINT_CEILING).toBeGreaterThan(POINTS.yellowMax);
    expect(displayRiskScore(0)).toBe(0);
    expect(displayRiskScore(POINTS.greenMax)).toBe(RISK_DISPLAY.okayMax);
    expect(displayRiskScore(POINTS.greenMax + 1)).toBe(RISK_DISPLAY.okayMax + 1);
    expect(displayRiskScore(POINTS.yellowMax)).toBe(RISK_DISPLAY.carefulMax);
    expect(displayRiskScore(POINTS.yellowMax + 1)).toBe(RISK_DISPLAY.highMin);
    expect(displayRiskScore(RISK_POINT_CEILING)).toBe(RISK_DISPLAY.max);
    expect(displayRiskScore(RISK_POINT_CEILING + 80)).toBe(RISK_DISPLAY.max);
    expect(displayRiskScore(Number.NaN)).toBe(0);
  });

  it("stays inside the band for that point total and never moves backwards", () => {
    let previous = 0;
    for (let points = 0; points <= RISK_POINT_CEILING + 5; points += 1) {
      const shown = displayRiskScore(points);
      expect(shown).toBeGreaterThanOrEqual(previous);
      expect(shown).toBeLessThanOrEqual(100);
      if (points <= POINTS.greenMax) expect(shown).toBeLessThanOrEqual(RISK_DISPLAY.okayMax);
      else if (points <= POINTS.yellowMax) {
        expect(shown).toBeGreaterThanOrEqual(35);
        expect(shown).toBeLessThanOrEqual(RISK_DISPLAY.carefulMax);
      } else expect(shown).toBeGreaterThanOrEqual(RISK_DISPLAY.highMin);
      previous = shown;
    }
  });

  it("shows the high-risk example on the ring without changing its verdict", () => {
    const score = scoreToken({
      mint: EXAMPLE_MINT,
      onchain: exampleOnchain(),
      market: exampleMarket(NOW),
      now: NOW,
    });
    expect(score.verdict).toBe("red");
    expect(score.points).toBeGreaterThan(100);
    const shown = displayRiskScore(score.points);
    expect(shown).toBeGreaterThanOrEqual(70);
    expect(shown).toBeLessThanOrEqual(100);
    expect(score.points).not.toBe(shown);
  });
});
