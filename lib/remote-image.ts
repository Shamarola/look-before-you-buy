import { isIP } from "node:net";
import { isBlockedHost } from "./blocked-host";
import { fetchChecked } from "./safe-url";

const IMAGE_EXACT = new Set([
  "assets.coingecko.com",
  "coin-images.coingecko.com",
  "ipfs.io",
  "arweave.net",
  "cloudflare-ipfs.com",
  "gateway.pinata.cloud",
  "static.jup.ag",
  "metadata.jup.ag",
]);

const MAX_IMAGE_BYTES = 500_000;

export function imageHostAllowed(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host || isIP(host) || isBlockedHost(host)) return false;
  if (IMAGE_EXACT.has(host)) return true;
  if (host.endsWith(".arweave.net")) return true;
  if (host.endsWith(".nftstorage.link")) return true;
  if (host.endsWith(".ipfs.dweb.link")) return true;
  return false;
}

/** https image URL on a known host, with no credentials and no private address. */
export function allowedImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  if (!imageHostAllowed(url.hostname)) return null;
  return url.toString();
}

export async function fetchAllowedImage(
  value: string,
  fetchImpl: typeof fetch = fetch,
  lookupImpl?: typeof import("node:dns/promises").lookup,
): Promise<Uint8Array | null> {
  const url = allowedImageUrl(value);
  if (!url) return null;
  const result = await fetchChecked(url, {
    allowHost: imageHostAllowed,
    maxBytes: MAX_IMAGE_BYTES,
    timeoutMs: 2_500,
    fetchImpl,
    lookupImpl,
  });
  if (!result || !result.contentType.startsWith("image/")) return null;
  return result.body;
}
