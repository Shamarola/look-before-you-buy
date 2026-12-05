import { cached } from "./cache";
import { loadMarket } from "./market";
import { isPubkey } from "./parse-mint";
import { recognizedToken } from "./recognized";
import { cardFromScore, type ShareCard } from "./share";
import { scoreToken } from "./scoring";
import { getConnection, readMint } from "./solana";
import type { MarketFacts, OnchainFacts } from "./types";

const CARD_TTL_MS = 45_000;
const LOAD_MS = 8_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function loadShareCard(mint: string): Promise<ShareCard> {
  return cached(`share-card:${mint}`, CARD_TTL_MS, () => buildShareCard(mint));
}

async function buildShareCard(mint: string): Promise<ShareCard> {
  const known = isPubkey(mint) ? recognizedToken(mint) : null;
  const fallback = cardFromScore(mint, known?.name ?? null, known?.symbol ?? null, null);
  if (!isPubkey(mint)) return fallback;

  let market: MarketFacts | null = null;
  let onchain: OnchainFacts | null = null;
  try {
    const [priced, chain] = await Promise.all([
      withTimeout(loadMarket(mint, "token"), LOAD_MS).catch(() => null),
      withTimeout(readMint(getConnection(), mint), LOAD_MS).catch(() => null),
    ]);
    market = priced?.market ?? null;
    onchain = chain;
  } catch {
    return fallback;
  }

  const name = market?.name || known?.name || null;
  const symbol = market?.symbol || known?.symbol || null;
  const hasFacts = Boolean(onchain?.found) || Boolean(market?.available) || Boolean(known);
  if (!hasFacts) return { ...fallback, name, symbol: symbol?.replace(/^\$/, "") ?? null };

  try {
    const score = scoreToken({ mint, onchain, market, scope: "full" });
    return cardFromScore(mint, name, symbol, score);
  } catch {
    return { ...fallback, name, symbol: symbol?.replace(/^\$/, "") ?? null };
  }
}
