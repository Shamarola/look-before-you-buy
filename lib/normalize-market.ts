import { num } from "./format";
import { emptyMarket, type Candle, type HolderFact, type LpLock, type MarketFacts, type PoolFact, type TradeFlow } from "./types";

const QUOTE_MINTS = new Set([
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
]);

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function dataOf(body: unknown): Record<string, unknown> | null {
  return record(record(body)?.data);
}

function attributesOf(body: unknown): Record<string, unknown> | null {
  return record(dataOf(body)?.attributes);
}

function includedOf(body: unknown): Record<string, unknown>[] {
  const list = record(body)?.included;
  if (!Array.isArray(list)) return [];
  return list.map(record).filter((item): item is Record<string, unknown> => Boolean(item));
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function boolish(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "yes" || value === "1") return true;
  if (value === "false" || value === "no" || value === "0") return false;
  return null;
}

/** Taxes arrive as 0–1 fractions or 0–100 percents. Empty and "unknown" stay unknown. */
export function parseTaxPercent(value: unknown): number | null {
  if (value == null || value === "" || value === "unknown") return null;
  const parsed = num(value);
  if (parsed == null || parsed < 0) return null;
  if (parsed <= 1) return parsed * 100;
  if (parsed <= 100) return parsed;
  return null;
}

export function parseHoneypot(value: unknown): boolean | null {
  if (value == null || value === "" || value === "unknown") return null;
  return boolish(value);
}

export function parseLpLock(...values: unknown[]): LpLock {
  for (const value of values) {
    if (value === "locked" || value === "burned" || value === true || value === "true") return "locked";
    if (value === "unlocked" || value === false || value === "false") return "unlocked";
    const parsed = num(value);
    if (parsed == null) continue;
    if (parsed >= 80) return "locked";
    if (parsed === 0) return "unlocked";
  }
  return "unknown";
}

function windowOf(transactions: unknown, key: string) {
  const row = record(record(transactions)?.[key]);
  return {
    buys: num(row?.buys) ?? 0,
    sells: num(row?.sells) ?? 0,
    buyers: num(row?.buyers) ?? 0,
    sellers: num(row?.sellers) ?? 0,
    traders: num(row?.unique_traders) ?? 0,
  };
}

export function tradeFromPoolAttributes(attributes: Record<string, unknown> | null): TradeFlow | null {
  if (!attributes) return null;
  const day = windowOf(attributes.transactions, "h24");
  const hour = windowOf(attributes.transactions, "h1");
  if (day.buys + day.sells + hour.buys + hour.sells === 0) return null;
  return {
    buys24h: day.buys,
    sells24h: day.sells,
    buyers24h: day.buyers,
    sellers24h: day.sellers,
    traders24h: day.traders || day.buyers + day.sellers,
    buys1h: hour.buys,
    sells1h: hour.sells,
  };
}

export function holderChangePercent(body: unknown): number | null {
  const root = record(body);
  const attributes = attributesOf(body);
  const candidates = [attributes?.holders_list, attributes?.token_holders_list, root?.holders_list, attributes?.holders];
  let counts: number[] = [];
  for (const candidate of candidates) {
    if (!Array.isArray(candidate) || candidate.length < 2) continue;
    counts = candidate
      .map((item) => {
        if (Array.isArray(item)) return num(item[1] ?? item[0]);
        return num(record(item)?.count ?? record(item)?.holders ?? item);
      })
      .filter((value): value is number => value != null);
    if (counts.length >= 2) break;
  }
  if (counts.length < 2 || counts[0] <= 0) return null;
  return ((counts[counts.length - 1] - counts[0]) / counts[0]) * 100;
}

function change7d(source: unknown): number | null {
  const row = record(source);
  if (!row) return null;
  return num(row.d7 ?? row.week ?? row["7d"] ?? row.h168);
}

function volume24(value: unknown): number | null {
  const row = record(value);
  return num(row?.h24 ?? row?.h24_usd ?? value);
}

function holderCount(value: unknown): number | null {
  if (typeof value === "number") return value;
  const row = record(value);
  return num(row?.count ?? row?.total ?? row?.holders);
}

export function poolsFromTokenPayload(body: unknown): PoolFact[] {
  return includedOf(body)
    .filter((item) => item.type === "pool")
    .map((item) => {
      const attributes = record(item.attributes) ?? {};
      const change = record(attributes.price_change_percentage);
      return {
        address: str(attributes.address) ?? "",
        name: str(attributes.name) ?? "Pool",
        dex: null,
        reserveUsd: num(attributes.reserve_in_usd),
        volume24hUsd: volume24(attributes.volume_usd),
        createdAt: str(attributes.pool_created_at),
        priceChange24hPct: num(change?.h24),
      } satisfies PoolFact;
    })
    .filter((pool) => pool.address);
}

export function pickMintFromPoolPayload(body: unknown): { mint: string; symbol: string | null; name: string | null } | null {
  const root = dataOf(body);
  const relationships = record(root?.relationships);
  const baseId = str(record(record(relationships?.base_token)?.data)?.id);
  const quoteId = str(record(record(relationships?.quote_token)?.data)?.id);
  const tokens = new Map<string, { mint: string; symbol: string | null; name: string | null }>();
  for (const item of includedOf(body)) {
    if (item.type !== "token") continue;
    const attributes = record(item.attributes) ?? {};
    const mint = str(attributes.address);
    const id = str(item.id);
    if (!mint || !id) continue;
    tokens.set(id, { mint, symbol: str(attributes.symbol), name: str(attributes.name) });
  }
  const base = baseId ? tokens.get(baseId) : undefined;
  const quote = quoteId ? tokens.get(quoteId) : undefined;
  if (base && QUOTE_MINTS.has(base.mint) && quote && !QUOTE_MINTS.has(quote.mint)) return quote;
  if (base) return base;
  if (quote) return quote;
  const first = tokens.values().next().value;
  return first ?? null;
}

export function candlesFromOhlcv(body: unknown): Candle[] {
  const list = attributesOf(body)?.ohlcv_list;
  if (!Array.isArray(list)) return [];
  const candles: Candle[] = [];
  for (const row of list) {
    if (!Array.isArray(row) || row.length < 5) continue;
    const t = num(row[0]);
    const c = num(row[4]);
    if (t == null || c == null) continue;
    candles.push({ t, c });
  }
  candles.sort((a, b) => a.t - b.t);
  return candles.slice(-72);
}

const BURN_OWNERS = new Set([
  "1nc1nerator11111111111111111111111111111111",
  "11111111111111111111111111111111",
]);

function holderRows(body: unknown): Record<string, unknown>[] {
  const attributes = attributesOf(body);
  const candidates = [attributes?.holders, record(body)?.data, attributesOf(body)?.holders];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.map(record).filter((row): row is Record<string, unknown> => Boolean(row));
    }
    const nested = record(candidate);
    if (nested && Array.isArray(nested.holders)) {
      return nested.holders.map(record).filter((row): row is Record<string, unknown> => Boolean(row));
    }
    if (nested && Array.isArray(nested.data)) {
      return nested.data.map(record).filter((row): row is Record<string, unknown> => Boolean(row));
    }
  }
  return [];
}

function holderRecord(row: Record<string, unknown>): Record<string, unknown> {
  return record(row.attributes) ?? row;
}

export function holderLabelsFromPayload(body: unknown): Record<string, string> {
  const labels: Record<string, string> = {};
  for (const row of holderRows(body)) {
    const nested = holderRecord(row);
    const address = str(nested.address ?? nested.wallet_address ?? nested.account);
    const label = str(nested.label ?? nested.wallet_tag ?? nested.name);
    if (address && label) labels[address] = label;
  }
  return labels;
}

export function topHoldersFromPayload(body: unknown): HolderFact[] {
  const raw = holderRows(body).map((row) => {
    const nested = holderRecord(row);
    const owner = str(nested.address ?? nested.wallet_address ?? nested.account) ?? "";
    const pct = num(nested.percentage ?? nested.percent ?? nested.share) ?? 0;
    const label = str(nested.label ?? nested.wallet_tag ?? nested.name);
    return { owner, pct, label };
  }).filter((row) => row.owner && row.pct > 0);

  const sum = raw.reduce((total, row) => total + row.pct, 0);
  const scale = sum > 0 && sum <= 1.5 ? 100 : 1;
  return raw.slice(0, 10).map((row) => ({
    owner: row.owner,
    pct: row.pct * scale,
    isBurn: BURN_OWNERS.has(row.owner),
    label: row.label,
  }));
}

function poolLiquidity(pools: PoolFact[]): number | null {
  const reserves = pools.map((pool) => pool.reserveUsd).filter((value): value is number => value != null && value > 0);
  if (reserves.length === 0) return null;
  return reserves.reduce((total, value) => total + value, 0);
}

function launchpadFrom(...sources: unknown[]): MarketFacts["launchpad"] {
  for (const source of sources) {
    const row = record(source);
    if (!row) continue;
    const graduationPct = num(row.graduation_percentage);
    const completed = boolish(row.completed);
    if (graduationPct == null && completed == null) continue;
    return { graduationPct, completed: completed ?? false };
  }
  return null;
}

function oldestIso(pools: PoolFact[]): string | null {
  const stamps = pools
    .map((pool) => (pool.createdAt ? Date.parse(pool.createdAt) : NaN))
    .filter((stamp) => Number.isFinite(stamp));
  if (stamps.length === 0) return null;
  return new Date(Math.min(...stamps)).toISOString();
}

function bestChange(pools: PoolFact[]): number | null {
  const ranked = [...pools].sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0));
  return ranked.find((pool) => pool.priceChange24hPct != null)?.priceChange24hPct ?? null;
}

function busiestPoolAttributes(body: unknown): Record<string, unknown> | null {
  let best: Record<string, unknown> | null = null;
  let bestReserve = -1;
  for (const item of includedOf(body)) {
    if (item.type !== "pool") continue;
    const attributes = record(item.attributes);
    if (!attributes) continue;
    const reserve = num(attributes.reserve_in_usd) ?? 0;
    if (reserve >= bestReserve) {
      best = attributes;
      bestReserve = reserve;
    }
  }
  return best;
}

export function normalizeTokenMarket(input: {
  tokenBody: unknown;
  infoBody?: unknown | null;
  ohlcvBody?: unknown | null;
  holdersBody?: unknown | null;
  holdersChartBody?: unknown | null;
  coinBody?: unknown | null;
  resolvedMint?: string | null;
}): MarketFacts {
  const attributes = attributesOf(input.tokenBody);
  if (!attributes) return emptyMarket({ reason: "UPSTREAM", message: "CoinGecko returned an unexpected token payload." });

  const info = attributesOf(input.infoBody);
  const coin = record(input.coinBody);
  const coinMarket = record(coin?.market_data);
  const pools = poolsFromTokenPayload(input.tokenBody);
  const coinChange = num(coinMarket?.price_change_percentage_24h);
  const tokenLiquidity = num(attributes.total_reserve_in_usd);
  const summedPools = poolLiquidity(pools);
  const liquidityUsd = tokenLiquidity != null && tokenLiquidity > 0 ? tokenLiquidity : (summedPools ?? tokenLiquidity);
  const busiest = busiestPoolAttributes(input.tokenBody);
  const busiestChange = record(busiest?.price_change_percentage);

  const market = emptyMarket({
    available: true,
    name: str(attributes.name) ?? str(info?.name) ?? str(coin?.name),
    symbol: str(attributes.symbol) ?? str(info?.symbol) ?? str(coin?.symbol),
    imageUrl: str(attributes.image_url) ?? str(info?.image_url) ?? str(record(coin?.image)?.large),
    decimals: num(attributes.decimals) ?? num(info?.decimals),
    priceUsd: num(attributes.price_usd) ?? num(record(coinMarket?.current_price)?.usd),
    marketCapUsd: num(attributes.market_cap_usd) ?? num(record(coinMarket?.market_cap)?.usd),
    fdvUsd: num(attributes.fdv_usd) ?? num(record(coinMarket?.fully_diluted_valuation)?.usd),
    liquidityUsd,
    volume24hUsd: volume24(attributes.volume_usd) ?? num(record(coinMarket?.total_volume)?.usd),
    priceChange24hPct: bestChange(pools) ?? coinChange,
    priceChange7dPct: num(coinMarket?.price_change_percentage_7d) ?? change7d(busiestChange),
    liquidityChange7dPct: change7d(busiest?.reserve_change_percentage) ?? change7d(attributes.reserve_change_percentage),
    holderChange7dPct: input.holdersChartBody ? holderChangePercent(input.holdersChartBody) : null,
    sellTaxPct: parseTaxPercent(info?.sell_tax),
    buyTaxPct: parseTaxPercent(info?.buy_tax),
    isMintable: boolish(info?.is_mintable),
    lpLock: parseLpLock(
      busiest?.locked_liquidity_percentage,
      busiest?.is_lp_locked,
      info?.locked_liquidity_percentage,
      info?.is_lp_locked,
    ),
    trade: tradeFromPoolAttributes(busiest),
    poolCreatedAt: oldestIso(pools),
    pools: pools.slice(0, 4),
    candles: input.ohlcvBody ? candlesFromOhlcv(input.ohlcvBody) : [],
    coingeckoCoinId: str(attributes.coingecko_coin_id) ?? str(info?.coingecko_coin_id) ?? str(coin?.id),
    description: str(info?.description) ?? str(coin?.description),
    honeypot: parseHoneypot(info?.is_honeypot),
    developerHoldingPct: num(info?.developer_holding_percentage),
    holderCount: holderCount(info?.holders),
    holderLabels: input.holdersBody ? holderLabelsFromPayload(input.holdersBody) : {},
    topHolders: input.holdersBody ? topHoldersFromPayload(input.holdersBody) : [],
    launchpad: launchpadFrom(attributes.launchpad_details, info?.launchpad_details),
    resolvedMint: input.resolvedMint ?? str(attributes.address),
  });
  return market;
}
