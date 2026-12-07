import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isBlockedHost } from "./blocked-host";
import { readBodyLimited } from "./limited-fetch";

export { isBlockedHost };

type LookupFn = typeof lookup;

function bareHost(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
}

const METADATA_HOSTS = ["ipfs.io", "cloudflare-ipfs.com", "gateway.pinata.cloud", "arweave.net", "nftstorage.link", "dweb.link"] as const;

const IMAGE_HOSTS = [
  ...METADATA_HOSTS,
  "assets.coingecko.com",
  "coin-images.coingecko.com",
  "static.jup.ag",
  "metadata.jup.ag",
] as const;

const HOST_SUFFIXES = [".arweave.net", ".nftstorage.link", ".ipfs.dweb.link"] as const;

/** A host string taken from the allowlist, never the raw caller hostname. */
export function pinnedHost(hostname: string, kind: "metadata" | "image"): string | null {
  const host = bareHost(hostname);
  if (!host || isIP(host) || isBlockedHost(host)) return null;
  const exact = kind === "image" ? IMAGE_HOSTS : METADATA_HOSTS;
  for (const candidate of exact) {
    if (host === candidate) return candidate;
  }
  for (const suffix of HOST_SUFFIXES) {
    if (!host.endsWith(suffix) || host.length <= suffix.length) continue;
    const label = host.slice(0, -suffix.length);
    if (!/^[a-z0-9-]+$/.test(label)) continue;
    return `${label}${suffix}`;
  }
  return null;
}

export function metadataHostAllowed(hostname: string): boolean {
  return pinnedHost(hostname, "metadata") !== null;
}

export function imageHostAllowed(hostname: string): boolean {
  return pinnedHost(hostname, "image") !== null;
}

export async function hostResolvesPublic(hostname: string, lookupImpl: LookupFn = lookup): Promise<boolean> {
  const host = bareHost(hostname);
  if (!host) return false;
  if (isIP(host)) return !isBlockedHost(host);
  try {
    const records = await lookupImpl(host, { all: true, verbatim: true });
    if (records.length === 0) return false;
    return records.every((record) => !isBlockedHost(record.address));
  } catch {
    return false;
  }
}

export async function fetchChecked(
  start: string,
  options: {
    kind: "metadata" | "image";
    maxBytes: number;
    timeoutMs?: number;
    maxHops?: number;
    lookupImpl?: LookupFn;
    fetchImpl?: typeof fetch;
  },
): Promise<{ contentType: string; body: Uint8Array } | null> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const lookupImpl = options.lookupImpl ?? lookup;
  let current = start;
  const hops = options.maxHops ?? 2;
  for (let hop = 0; hop <= hops; hop += 1) {
    let url: URL;
    try {
      url = new URL(current);
    } catch {
      return null;
    }
    const safeHost = pinnedHost(url.hostname, options.kind);
    if (!safeHost || url.protocol !== "https:" || url.username || url.password) return null;
    if (!(await hostResolvesPublic(safeHost, lookupImpl))) return null;
    const target = new URL("https://example.invalid/");
    target.protocol = "https:";
    target.hostname = safeHost;
    target.pathname = url.pathname;
    target.search = url.search;
    target.username = "";
    target.password = "";
    let response: Response;
    try {
      response = await fetchImpl(target.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(options.timeoutMs ?? 2_000),
      });
    } catch {
      return null;
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || hop === hops) return null;
      current = new URL(location, url).toString();
      continue;
    }
    if (!response.ok) return null;
    try {
      const body = await readBodyLimited(response, options.maxBytes);
      return { contentType: (response.headers.get("content-type") || "").toLowerCase(), body };
    } catch {
      return null;
    }
  }
  return null;
}

