import { fetchChecked, imageHostAllowed } from "./safe-url";

const MAX_IMAGE_BYTES = 500_000;

export { imageHostAllowed };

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
    kind: "image",
    maxBytes: MAX_IMAGE_BYTES,
    timeoutMs: 2_500,
    fetchImpl,
    lookupImpl,
  });
  if (!result || !result.contentType.startsWith("image/")) return null;
  return result.body;
}
