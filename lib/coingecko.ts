import { cacheGet, cacheSet } from "./cache";
import { readJsonLimited } from "./limited-fetch";
import type { FxRates } from "./types";

export type CgFailure = "NO_API_KEY" | "NOT_FOUND" | "RATE_LIMIT" | "UPSTREAM";

export type CgResult =
  | { ok: true; status: number; body: unknown }
  | { ok: false; status: number; code: CgFailure; message: string };

export type ResolvedTier = {
  /** Wire tier. Paid plans share the Pro host and header. */
  tier: "demo" | "pro";
  /** The env value, lowercased, for display. */
  tierName: string;
  base: string;
  header: "x-cg-demo-api-key" | "x-cg-pro-api-key";
  tryTopHolders: boolean;
};

const PRO_HOST = "https://pro-api.coingecko.com/api/v3";
const DEMO_HOST = "https://api.coingecko.com/api/v3";

/**
 * Pro, Analyst, Lite, and Enterprise keys all use the Pro API host and
 * `x-cg-pro-api-key`. A Pro key is rejected by the demo host.
 * Production for this app is `COINGECKO_API_TIER=pro`.
 */
export function resolveCoinGeckoTier(tierEnv: string | undefined | null): ResolvedTier {
  const tierName = (tierEnv ?? "demo").trim().toLowerCase() || "demo";
  const paid = tierName === "pro" || tierName === "analyst" || tierName === "lite" || tierName === "enterprise";
  if (!paid) {
    return {
      tier: "demo",
      tierName: "demo",
      base: DEMO_HOST,
      header: "x-cg-demo-api-key",
      tryTopHolders: false,
    };
  }
  return {
    tier: "pro",
    tierName,
    base: PRO_HOST,
    header: "x-cg-pro-api-key",
    tryTopHolders: true,
  };
}

export function cgConfig() {
  const key = process.env.COINGECKO_API_KEY?.trim() ?? "";
  const resolved = resolveCoinGeckoTier(process.env.COINGECKO_API_TIER);
  return { ...resolved, key, configured: key.length > 0 };
}

export async function cgGet(pathWithQuery: string, ttlMs = 90_000): Promise<CgResult> {
  const cfg = cgConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      status: 0,
      code: "NO_API_KEY",
      message: "Add COINGECKO_API_KEY on the server. A Pro key needs COINGECKO_API_TIER=pro.",
    };
  }

  const path = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  const cacheKey = `${cfg.base}${path}`;
  const hit = cacheGet<unknown>(cacheKey);
  if (hit !== undefined) return { ok: true, status: 200, body: hit };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(`${cfg.base}${path}`, {
      headers: {
        accept: "application/json",
        [cfg.header]: cfg.key,
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (response.status === 404) {
      return { ok: false, status: 404, code: "NOT_FOUND", message: "CoinGecko has no data for that address." };
    }
    if (response.status === 429) {
      return { ok: false, status: 429, code: "RATE_LIMIT", message: "CoinGecko rate limit reached. Try again in a minute." };
    }
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        code: "UPSTREAM",
        message: `CoinGecko returned ${response.status}.`,
      };
    }
    const body = await readJsonLimited(response, 1_000_000);
    cacheSet(cacheKey, body, ttlMs);
    return { ok: true, status: response.status, body };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    return {
      ok: false,
      status: 0,
      code: "UPSTREAM",
      message: aborted ? "CoinGecko took too long to answer." : "Could not reach CoinGecko.",
    };
  } finally {
    clearTimeout(timer);
  }
}

const FX_FALLBACK: FxRates = { usd: 1, eur: 0.92, sek: 10.5 };

export async function loadFx(): Promise<FxRates> {
  const cached = cacheGet<FxRates>("fx:usd-coin");
  if (cached) return cached;
  const result = await cgGet("/simple/price?ids=usd-coin&vs_currencies=usd,eur,sek&precision=6", 10 * 60_000);
  if (!result.ok) return FX_FALLBACK;
  const root = asRecord(result.body);
  const row = asRecord(root?.["usd-coin"]);
  const usd = numberOr(row?.usd, 1);
  const eur = numberOr(row?.eur, FX_FALLBACK.eur);
  const sek = numberOr(row?.sek, FX_FALLBACK.sek);
  const rates = { usd: usd || 1, eur, sek };
  cacheSet("fx:usd-coin", rates, 10 * 60_000);
  return rates;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function numberOr(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : fallback;
}
