const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export type InputSource =
  | "address"
  | "pump"
  | "dexscreener"
  | "geckoterminal"
  | "birdeye"
  | "jupiter"
  | "unknown-url";

export type ParsedInput =
  | {
      ok: true;
      address: string;
      kind: "mint" | "pool" | "ambiguous";
      source: InputSource;
    }
  | { ok: false; error: string };

const KEY_RE = /(?<![1-9A-HJ-NP-Za-km-z])([1-9A-HJ-NP-Za-km-z]{32,44})(?![1-9A-HJ-NP-Za-km-z])/g;

export function decodeBase58(value: string): Uint8Array | null {
  if (!value || value.length > 64) return null;
  let zeros = 0;
  while (zeros < value.length && value[zeros] === "1") zeros += 1;
  const bytes: number[] = [0];
  for (let i = zeros; i < value.length; i += 1) {
    const carry0 = ALPHABET.indexOf(value[i]);
    if (carry0 < 0) return null;
    let carry = carry0;
    for (let j = 0; j < bytes.length; j += 1) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (let i = 0; i < zeros; i += 1) bytes.push(0);
  return Uint8Array.from(bytes.reverse());
}

export function isPubkey(value: string): boolean {
  if (typeof value !== "string" || value.length < 32 || value.length > 44) return false;
  for (let index = 0; index < value.length; index += 1) {
    if (!ALPHABET.includes(value[index])) return false;
  }
  const decoded = decodeBase58(value);
  return decoded?.length === 32;
}

export function extractPubkeys(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(KEY_RE)) {
    const candidate = match[1];
    if (candidate && isPubkey(candidate) && !found.includes(candidate)) found.push(candidate);
  }
  return found;
}

const PASTE_HELP =
  "That doesn't look like a Solana token address or a supported link. Paste the address, or a pump.fun, DexScreener, GeckoTerminal, Birdeye, or Jupiter link.";

export function parseMintInput(raw: string): ParsedInput {
  const text = raw.trim().replace(/^['"]+|['"]+$/g, "").trim();
  if (!text) return { ok: false, error: "Paste a token address or a link." };

  const looksLikeUrl = /^https?:\/\//i.test(text) || /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(text);
  if (!looksLikeUrl) {
    const keys = extractPubkeys(text);
    if (keys.length === 1) return { ok: true, address: keys[0], kind: "mint", source: "address" };
    if (keys.length > 1) {
      return { ok: false, error: "That text has more than one address. Paste a single token address or link." };
    }
    return { ok: false, error: PASTE_HELP };
  }

  const href = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    const keys = extractPubkeys(text);
    if (keys.length === 1) return { ok: true, address: keys[0], kind: "mint", source: "address" };
    return { ok: false, error: PASTE_HELP };
  }

  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  const pathAndQuery = `${url.pathname}${url.search}`;
  const keys = extractPubkeys(pathAndQuery);
  if (keys.length === 0) {
    return {
      ok: false,
      error: "That link doesn't include a Solana address. Paste the token address itself.",
    };
  }

  if (host === "pump.fun" || host.endsWith(".pump.fun")) {
    const coin = url.pathname.match(/\/coin\/([1-9A-HJ-NP-Za-km-z]{32,44})/);
    const address = coin && isPubkey(coin[1]) ? coin[1] : keys[0];
    return { ok: true, address, kind: "mint", source: "pump" };
  }

  if (host === "birdeye.so" || host.endsWith(".birdeye.so")) {
    return { ok: true, address: keys[0], kind: "mint", source: "birdeye" };
  }

  if (host === "geckoterminal.com" || host.endsWith(".geckoterminal.com")) {
    const kind = url.pathname.includes("/pools/") ? "pool" : "mint";
    return { ok: true, address: keys[0], kind, source: "geckoterminal" };
  }

  if (host === "dexscreener.com" || host.endsWith(".dexscreener.com")) {
    return { ok: true, address: keys[keys.length - 1], kind: "ambiguous", source: "dexscreener" };
  }

  if (host === "jup.ag" || host.endsWith(".jup.ag")) {
    return { ok: true, address: keys[keys.length - 1], kind: "mint", source: "jupiter" };
  }

  return { ok: true, address: keys[0], kind: "mint", source: "unknown-url" };
}
