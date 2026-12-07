export type Severity = "bad" | "warn" | "info" | "good";

export type Reason = {
  id: string;
  severity: Severity;
  title: string;
  why: string;
  points: number;
};

export type VerdictLevel = "green" | "yellow" | "red";

export type Confidence = "low" | "medium" | "high";

export type HolderFact = {
  owner: string;
  pct: number;
  isBurn: boolean;
  label?: string | null;
};

export type ExtensionFacts = {
  transferFeeBps: number | null;
  permanentDelegate: boolean;
  nonTransferable: boolean;
  transferHook: boolean;
  defaultFrozen: boolean;
  pausable: boolean;
  interestBearing: boolean;
  mintCloseAuthority: boolean;
};

export type OnchainFacts = {
  found: boolean;
  isMint: boolean;
  program: "spl" | "token2022" | "other" | null;
  decimals: number | null;
  supplyRaw: string | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  extensions: ExtensionFacts;
  holders: HolderFact[];
};

export type PoolFact = {
  address: string;
  name: string;
  dex: string | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  createdAt: string | null;
  priceChange24hPct: number | null;
};

export type Candle = {
  t: number;
  c: number;
};

export type MarketFailure = "NO_API_KEY" | "NOT_FOUND" | "RATE_LIMIT" | "UPSTREAM";

export type LpLock = "locked" | "unlocked" | "unknown";

export type TradeFlow = {
  buys24h: number;
  sells24h: number;
  buyers24h: number;
  sellers24h: number;
  traders24h: number;
  buys1h: number;
  sells1h: number;
};

export type MarketFacts = {
  available: boolean;
  reason?: MarketFailure;
  message?: string;
  name: string | null;
  symbol: string | null;
  imageUrl: string | null;
  decimals: number | null;
  priceUsd: number | null;
  marketCapUsd: number | null;
  fdvUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  priceChange24hPct: number | null;
  priceChange7dPct: number | null;
  liquidityChange7dPct: number | null;
  holderChange7dPct: number | null;
  sellTaxPct: number | null;
  buyTaxPct: number | null;
  isMintable: boolean | null;
  lpLock: LpLock;
  trade: TradeFlow | null;
  poolCreatedAt: string | null;
  pools: PoolFact[];
  candles: Candle[];
  coingeckoCoinId: string | null;
  description: string | null;
  honeypot: boolean | null;
  developerHoldingPct: number | null;
  holderCount: number | null;
  holderLabels: Record<string, string>;
  topHolders: HolderFact[];
  launchpad: { graduationPct: number | null; completed: boolean } | null;
  resolvedMint: string | null;
};

export type FxRates = {
  usd: number;
  eur: number;
  sek: number;
};

export type ScoreResult = {
  verdict: VerdictLevel;
  points: number;
  summary: string;
  reasons: Reason[];
  confidence: Confidence;
  partial: boolean;
  /** True while a source has not come back yet. False once both requests have settled. */
  waiting: boolean;
  recognized: { name: string; symbol: string; note: string } | null;
};

export type Currency = "usd" | "eur" | "sek";

export const EMPTY_EXTENSIONS: ExtensionFacts = {
  transferFeeBps: null,
  permanentDelegate: false,
  nonTransferable: false,
  transferHook: false,
  defaultFrozen: false,
  pausable: false,
  interestBearing: false,
  mintCloseAuthority: false,
};

export function emptyMarket(partial?: Partial<MarketFacts>): MarketFacts {
  return {
    available: false,
    name: null,
    symbol: null,
    imageUrl: null,
    decimals: null,
    priceUsd: null,
    marketCapUsd: null,
    fdvUsd: null,
    liquidityUsd: null,
    volume24hUsd: null,
    priceChange24hPct: null,
    priceChange7dPct: null,
    liquidityChange7dPct: null,
    holderChange7dPct: null,
    sellTaxPct: null,
    buyTaxPct: null,
    isMintable: null,
    lpLock: "unknown",
    trade: null,
    poolCreatedAt: null,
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
    resolvedMint: null,
    ...partial,
  };
}
