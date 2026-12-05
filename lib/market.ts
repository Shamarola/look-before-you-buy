import { cgConfig, cgGet, loadFx } from "./coingecko";
import { candlesFromOhlcv, normalizeTokenMarket, pickMintFromPoolPayload } from "./normalize-market";
import { emptyMarket, type FxRates, type MarketFacts } from "./types";

export type MarketPayload = {
  ok: boolean;
  tookMs: number;
  fx: FxRates;
  market: MarketFacts;
};

const FX_FALLBACK: FxRates = { usd: 1, eur: 0.92, sek: 10.5 };

export async function loadMarket(address: string, lookup: "token" | "pool"): Promise<MarketPayload> {
  const started = Date.now();
  const cfg = cgConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      tookMs: Date.now() - started,
      fx: FX_FALLBACK,
      market: emptyMarket({
        reason: "NO_API_KEY",
        message: "Price and pools need a CoinGecko key on the server. Set COINGECKO_API_TIER=pro for a Pro key.",
      }),
    };
  }

  if (lookup === "pool") {
    const pool = await cgGet(`/onchain/networks/solana/pools/${address}?include=base_token,quote_token,dex`, 60_000);
    if (!pool.ok) {
      return fail(started, pool.code, pool.message);
    }
    const picked = pickMintFromPoolPayload(pool.body);
    if (!picked) {
      return fail(started, "NOT_FOUND", "That pool link didn't include a token address.");
    }
    const loaded = await loadToken(picked.mint, cfg.tryTopHolders);
    loaded.market.resolvedMint = picked.mint;
    if (!loaded.market.name) loaded.market.name = picked.name;
    if (!loaded.market.symbol) loaded.market.symbol = picked.symbol;
    loaded.tookMs = Date.now() - started;
    return loaded;
  }

  return loadToken(address, cfg.tryTopHolders, started);
}

async function loadToken(mint: string, tryTopHolders: boolean, started = Date.now()): Promise<MarketPayload> {
  const [token, info, fx] = await Promise.all([
    cgGet(`/onchain/networks/solana/tokens/${mint}?include=top_pools`, 45_000),
    cgGet(`/onchain/networks/solana/tokens/${mint}/info`, 5 * 60_000),
    loadFx(),
  ]);

  if (!token.ok) {
    return {
      ok: false,
      tookMs: Date.now() - started,
      fx,
      market: emptyMarket({ reason: token.code, message: token.message, resolvedMint: mint }),
    };
  }

  const preview = normalizeTokenMarket({ tokenBody: token.body, infoBody: info.ok ? info.body : null, resolvedMint: mint });
  const topPool = [...preview.pools].sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0))[0];

  const [ohlcv, holders, coin, holderChart] = await Promise.all([
    topPool
      ? cgGet(`/onchain/networks/solana/pools/${topPool.address}/ohlcv/hour?aggregate=1&limit=48&currency=usd`, 60_000)
      : Promise.resolve(null),
    tryTopHolders
      ? cgGet(`/onchain/networks/solana/tokens/${mint}/top_holders`, 5 * 60_000)
      : Promise.resolve(null),
    preview.coingeckoCoinId
      ? cgGet(
          `/coins/${encodeURIComponent(preview.coingeckoCoinId)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`,
          5 * 60_000,
        )
      : Promise.resolve(null),
    tryTopHolders
      ? cgGet(`/onchain/networks/solana/tokens/${mint}/holders_chart?timeframe=7d`, 10 * 60_000)
      : Promise.resolve(null),
  ]);

  const market = normalizeTokenMarket({
    tokenBody: token.body,
    infoBody: info.ok ? info.body : null,
    ohlcvBody: ohlcv && ohlcv.ok ? ohlcv.body : null,
    holdersBody: holders && holders.ok ? holders.body : null,
    holdersChartBody: holderChart && holderChart.ok ? holderChart.body : null,
    coinBody: coin && coin.ok ? coin.body : null,
    resolvedMint: mint,
  });

  if (!market.candles.length && ohlcv && !ohlcv.ok && topPool) {
    market.candles = candlesFromOhlcv(null);
  }

  return { ok: true, tookMs: Date.now() - started, fx, market };
}

function fail(started: number, code: MarketFacts["reason"], message: string): MarketPayload {
  return {
    ok: false,
    tookMs: Date.now() - started,
    fx: FX_FALLBACK,
    market: emptyMarket({ reason: code, message }),
  };
}
