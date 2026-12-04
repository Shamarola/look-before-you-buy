export type TokenIdentity = {
  name: string | null;
  symbol: string | null;
  imageUrl: string | null;
};

export type OnchainName = {
  name: string | null;
  symbol: string | null;
  uri: string | null;
};

const MAX_JSON_BYTES = 200_000;

export function cleanMetaString(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.replace(/\0/g, "").trim();
  return cleaned.length > 0 ? cleaned : null;
}

export function formatTokenTitle(name: string | null, symbol: string | null): string {
  const cleanSymbol = symbol?.replace(/^\$/, "") || null;
  if (name && cleanSymbol) return `${name} $${cleanSymbol}`;
  if (name) return name;
  if (cleanSymbol) return `$${cleanSymbol}`;
  return "This token";
}

function readBorshString(data: Uint8Array, offset: number): { value: string; next: number } | null {
  if (offset + 4 > data.length) return null;
  const length = data[offset] | (data[offset + 1] << 8) | (data[offset + 2] << 16) | (data[offset + 3] << 24);
  if (length < 0 || length > 400 || offset + 4 + length > data.length) return null;
  const bytes = data.slice(offset + 4, offset + 4 + length);
  const value = new TextDecoder().decode(bytes);
  return { value, next: offset + 4 + length };
}

/** Metaplex metadata account: key byte 4, then update authority, mint, name, symbol, uri. */
export function parseMetaplexMetadata(data: Uint8Array): OnchainName | null {
  if (data.length < 70 || data[0] !== 4) return null;
  let offset = 1 + 32 + 32;
  const name = readBorshString(data, offset);
  if (!name) return null;
  offset = name.next;
  const symbol = readBorshString(data, offset);
  if (!symbol) return null;
  offset = symbol.next;
  const uri = readBorshString(data, offset);
  if (!uri) return null;
  return {
    name: cleanMetaString(name.value),
    symbol: cleanMetaString(symbol.value),
    uri: cleanMetaString(uri.value),
  };
}

export function toHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;
  if (raw.startsWith("ipfs://")) {
    const path = raw.slice("ipfs://".length).replace(/^ipfs\//, "");
    if (!path || path.includes("..")) return null;
    return `https://ipfs.io/ipfs/${path}`;
  }
  if (raw.startsWith("ar://")) {
    const id = raw.slice("ar://".length);
    if (!id) return null;
    return `https://arweave.net/${id}`;
  }
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function parseOffchainMetadata(body: unknown): { name: string | null; symbol: string | null; imageUrl: string | null } | null {
  if (!body || typeof body !== "object") return null;
  const row = body as Record<string, unknown>;
  const name = typeof row.name === "string" ? cleanMetaString(row.name) : null;
  const symbol = typeof row.symbol === "string" ? cleanMetaString(row.symbol) : null;
  const image = typeof row.image === "string" ? toHttpUrl(row.image) : null;
  if (!name && !symbol && !image) return null;
  return { name, symbol, imageUrl: image };
}

export function parseJupiterSearch(body: unknown, mint: string): TokenIdentity | null {
  if (!Array.isArray(body)) return null;
  const row = body.find((item) => {
    if (!item || typeof item !== "object") return false;
    const record = item as Record<string, unknown>;
    return record.id === mint || record.address === mint;
  }) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    name: typeof row.name === "string" ? cleanMetaString(row.name) : null,
    symbol: typeof row.symbol === "string" ? cleanMetaString(row.symbol) : null,
    imageUrl: typeof row.icon === "string" ? toHttpUrl(row.icon) : null,
  };
}

export function mergeTokenIdentity(parts: {
  coingecko?: TokenIdentity | null;
  onchain?: TokenIdentity | null;
  jupiter?: TokenIdentity | null;
  recognized?: { name: string; symbol: string } | null;
}): TokenIdentity {
  const chain = [parts.coingecko, parts.onchain, parts.jupiter, parts.recognized ? { ...parts.recognized, imageUrl: null } : null];
  const pick = (key: keyof TokenIdentity) => {
    for (const source of chain) {
      const value = source?.[key];
      if (typeof value === "string" && value.trim()) return value;
    }
    return null;
  };
  return { name: pick("name"), symbol: pick("symbol"), imageUrl: pick("imageUrl") };
}

export async function fetchOffchainMetadata(uri: string): Promise<TokenIdentity | null> {
  const url = toHttpUrl(uri);
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(800), redirect: "follow" });
    if (!response.ok) return null;
    if (response.url && !response.url.startsWith("https://")) return null;
    const declared = Number(response.headers.get("content-length") || 0);
    if (declared > MAX_JSON_BYTES) return null;
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > MAX_JSON_BYTES) return null;
    const parsed = parseOffchainMetadata(JSON.parse(new TextDecoder().decode(bytes)));
    if (!parsed) return null;
    return { name: parsed.name, symbol: parsed.symbol, imageUrl: parsed.imageUrl };
  } catch {
    return null;
  }
}

export async function fetchJupiterIdentity(mint: string): Promise<TokenIdentity | null> {
  try {
    const response = await fetch(`https://lite-api.jup.ag/tokens/v2/search?query=${encodeURIComponent(mint)}`, {
      signal: AbortSignal.timeout(800),
      headers: { accept: "application/json" },
    });
    if (!response.ok) return null;
    return parseJupiterSearch(await response.json(), mint);
  } catch {
    return null;
  }
}
