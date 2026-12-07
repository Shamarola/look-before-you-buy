import { readBodyLimited } from "./limited-fetch";
import { fetchChecked, metadataHostAllowed } from "./safe-url";
import { parseJupiterSearch, parseOffchainMetadata, toHttpUrl, type TokenIdentity } from "./token-identity";

const MAX_JSON_BYTES = 200_000;

export async function fetchOffchainMetadata(uri: string): Promise<TokenIdentity | null> {
  const url = toHttpUrl(uri);
  if (!url) return null;
  const result = await fetchChecked(url, {
    allowHost: metadataHostAllowed,
    maxBytes: MAX_JSON_BYTES,
    timeoutMs: 2_000,
    maxHops: 2,
  });
  if (!result) return null;
  try {
    const parsed = parseOffchainMetadata(JSON.parse(new TextDecoder().decode(result.body)));
    if (!parsed) return null;
    return { name: parsed.name, symbol: parsed.symbol, imageUrl: parsed.imageUrl };
  } catch {
    return null;
  }
}

export async function fetchJupiterIdentity(mint: string): Promise<TokenIdentity | null> {
  try {
    const response = await fetch(`https://lite-api.jup.ag/tokens/v2/search?query=${encodeURIComponent(mint)}`, {
      signal: AbortSignal.timeout(2_000),
      redirect: "error",
      headers: { accept: "application/json" },
    });
    if (!response.ok) return null;
    return parseJupiterSearch(JSON.parse(new TextDecoder().decode(await readBodyLimited(response, MAX_JSON_BYTES))), mint);
  } catch {
    return null;
  }
}
