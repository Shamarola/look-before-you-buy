import { cacheGet, cacheSet } from "@/lib/cache";
import { cgConfig, cgGet, loadFx } from "@/lib/coingecko";
import { allowRequest, clientIp, json } from "@/lib/http";
import { readBodyLimited } from "@/lib/limited-fetch";
import { normalizeTokenMarket } from "@/lib/normalize-market";
import { isPubkey } from "@/lib/parse-mint";
import { scoreToken } from "@/lib/scoring";
import { getConnection, scanWallet } from "@/lib/solana";
import { emptyMarket, type MarketFacts } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await allowRequest(clientIp(request), 20, 60_000, "wallet"))) {
    return json({ ok: false, error: "rate", message: "Too many wallet scans. Wait a minute and try again." }, 429, 0);
  }
  let owner = "";
  try {
    const bytes = await readBodyLimited(request, 2_048);
    const body = JSON.parse(new TextDecoder().decode(bytes)) as { owner?: string };
    owner = body.owner?.trim() ?? "";
  } catch {
    return json({ ok: false, error: "bad-body", message: "Send the wallet address to scan." }, 400, 0);
  }
  if (!isPubkey(owner)) {
    return json({ ok: false, error: "bad-address", message: "That isn't a Solana wallet address." }, 400, 0);
  }

  const started = Date.now();
  const cached = cacheGet<Record<string, unknown>>(`wallet:${owner}`);
  if (cached) return json(cached, 200, 90);
  try {
    const scanned = await scanWallet(getConnection(), owner);
    const fx = await loadFx();
    const markets = await quickMarkets(scanned.holdings.map((row) => row.mint));
    const holdings = scanned.holdings.map((row) => {
      const market = markets.get(row.mint) ?? emptyMarket({ reason: "NOT_FOUND", message: "No CoinGecko price for this token." });
      const score = scoreToken({ mint: row.mint, onchain: row.onchain, market, scope: "quick" });
      const priceUsd = market.priceUsd;
      return {
        mint: row.mint,
        symbol: market.symbol,
        name: market.name,
        imageUrl: market.imageUrl,
        decimals: row.decimals,
        uiAmount: row.uiAmount,
        priceUsd,
        valueUsd: priceUsd == null ? null : priceUsd * row.uiAmount,
        verdict: score.verdict,
        summary: score.summary,
        partial: score.partial,
      };
    });
    holdings.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));
    const payload = {
      ok: true,
      tookMs: Date.now() - started,
      fx,
      hidden: scanned.hidden,
      coingecko: cgConfig().configured,
      holdings,
    };
    cacheSet(`wallet:${owner}`, payload, 90_000);
    return json(payload, 200, 90);
  } catch {
    return json(
      { ok: false, error: "rpc", message: "We couldn't read that wallet on Solana. Try again in a moment." },
      502,
      0,
    );
  }
}

async function quickMarkets(mints: string[]): Promise<Map<string, MarketFacts>> {
  const map = new Map<string, MarketFacts>();
  if (!cgConfig().configured || mints.length === 0) return map;
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += 25) chunks.push(mints.slice(i, i + 25));
  await Promise.all(
    chunks.map(async (chunk) => {
      const result = await cgGet(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`, 90_000);
      if (!result.ok) return;
      const data = (result.body as { data?: unknown }).data;
      const rows = Array.isArray(data) ? data : data ? [data] : [];
      for (const row of rows) {
        const market = normalizeTokenMarket({ tokenBody: { data: row } });
        if (market.resolvedMint) map.set(market.resolvedMint, market);
      }
    }),
  );
  return map;
}
