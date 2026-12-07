import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { isBlockedHost } from "./blocked-host";
import { readBodyLimited } from "./limited-fetch";

export { isBlockedHost };

type LookupFn = typeof lookup;

function bareHost(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
}

export function metadataHostAllowed(hostname: string): boolean {
  const host = bareHost(hostname);
  if (!host || isIP(host) || isBlockedHost(host)) return false;
  if (host === "ipfs.io" || host === "cloudflare-ipfs.com" || host === "gateway.pinata.cloud") return true;
  if (host === "arweave.net" || host.endsWith(".arweave.net")) return true;
  if (host === "nftstorage.link" || host.endsWith(".nftstorage.link")) return true;
  if (host.endsWith(".ipfs.dweb.link") || host === "dweb.link") return true;
  return false;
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
    allowHost: (hostname: string) => boolean;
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
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (!options.allowHost(url.hostname) || !(await hostResolvesPublic(url.hostname, lookupImpl))) return null;
    let response: Response;
    try {
      response = await fetchImpl(url.toString(), {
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

