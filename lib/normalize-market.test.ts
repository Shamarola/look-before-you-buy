import { describe, expect, it } from "vitest";
import { candlesFromOhlcv, normalizeTokenMarket, pickMintFromPoolPayload } from "./normalize-market";

const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const WSOL = "So11111111111111111111111111111111111111112";

const tokenBody = {
  data: {
    id: `solana_${JUP}`,
    type: "token",
    attributes: {
      address: JUP,
      name: "Jupiter",
      symbol: "JUP",
      decimals: 6,
      image_url: "https://coin-images.coingecko.com/coins/images/34188/large/jup.png",
      coingecko_coin_id: "jupiter-exchange-solana",
      price_usd: "0.22",
      fdv_usd: "1500000000",
      total_reserve_in_usd: "3000000",
      market_cap_usd: "730000000",
      volume_usd: { h24: "7000000" },
    },
    relationships: { top_pools: { data: [{ id: "solana_pool", type: "pool" }] } },
  },
  included: [
    {
      id: "solana_pool",
      type: "pool",
      attributes: {
        address: "C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg",
        name: "JUP / SOL",
        pool_created_at: "2024-03-19T03:11:43Z",
        reserve_in_usd: "2500000",
        volume_usd: { h24: "4000000" },
        price_change_percentage: { h24: "-1.31" },
      },
    },
  ],
};

describe("normalizeTokenMarket", () => {
  it("reads a CoinGecko onchain token payload", () => {
    const market = normalizeTokenMarket({
      tokenBody,
      infoBody: {
        data: {
          attributes: {
            description: "Jupiter aggregator token",
            is_honeypot: "false",
            developer_holding_percentage: "2.5",
            holders: { count: 800000 },
          },
        },
      },
      ohlcvBody: {
        data: {
          attributes: {
            ohlcv_list: [
              [1796410800, 0.21, 0.23, 0.2, 0.22, 1000],
              [1796407200, 0.2, 0.22, 0.19, 0.21, 900],
            ],
          },
        },
      },
      holdersBody: {
        data: {
          attributes: {
            holders: [{ address: "WalletA", label: "Jupiter community", percentage: 4 }],
          },
        },
      },
    });
    expect(market.available).toBe(true);
    expect(market.symbol).toBe("JUP");
    expect(market.priceUsd).toBeCloseTo(0.22);
    expect(market.liquidityUsd).toBe(3_000_000);
    expect(market.volume24hUsd).toBe(7_000_000);
    expect(market.priceChange24hPct).toBeCloseTo(-1.31);
    expect(market.poolCreatedAt).toBe("2024-03-19T03:11:43.000Z");
    expect(market.pools[0]?.name).toBe("JUP / SOL");
    expect(market.honeypot).toBe(false);
    expect(market.holderCount).toBe(800000);
    expect(market.holderLabels.WalletA).toBe("Jupiter community");
    expect(market.topHolders[0]).toMatchObject({ owner: "WalletA", pct: 4, label: "Jupiter community" });
    expect(market.coingeckoCoinId).toBe("jupiter-exchange-solana");
    expect(candlesFromOhlcv(tokenBody)).toEqual([]);
    expect(market.candles.map((candle) => candle.c)).toEqual([0.21, 0.22]);
    expect(market.launchpad).toBeNull();
  });

  it("falls back to pool reserves when token liquidity is empty", () => {
    const market = normalizeTokenMarket({
      tokenBody: {
        data: {
          attributes: {
            address: JUP,
            name: "KFC",
            symbol: "KFC",
            price_usd: "0.00000006",
            total_reserve_in_usd: null,
            launchpad_details: { graduation_percentage: 18.51, completed: false },
          },
        },
        included: [
          {
            type: "pool",
            attributes: {
              address: "Pool111111111111111111111111111111111111111",
              name: "KFC / SOL",
              reserve_in_usd: "71.4",
              pool_created_at: "2026-12-04T19:00:00Z",
            },
          },
        ],
      },
    });
    expect(market.liquidityUsd).toBeCloseTo(71.4);
    expect(market.launchpad).toEqual({ graduationPct: 18.51, completed: false });
  });

  it("picks the non-quote token from a pool payload", () => {
    const picked = pickMintFromPoolPayload({
      data: {
        relationships: {
          base_token: { data: { id: "solana_jup", type: "token" } },
          quote_token: { data: { id: "solana_sol", type: "token" } },
        },
      },
      included: [
        { id: "solana_jup", type: "token", attributes: { address: JUP, symbol: "JUP", name: "Jupiter" } },
        { id: "solana_sol", type: "token", attributes: { address: WSOL, symbol: "SOL", name: "Wrapped SOL" } },
      ],
    });
    expect(picked).toEqual({ mint: JUP, symbol: "JUP", name: "Jupiter" });
  });
});
