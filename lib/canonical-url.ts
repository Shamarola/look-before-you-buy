/** Drop unknown query params so caches cannot be fragmented. */
export function canonicalUrl(url: URL): URL {
  const next = new URL(url);
  const path = next.pathname;
  if (path.startsWith("/api/market/")) {
    const lookup = url.searchParams.get("lookup");
    next.search = "";
    if (lookup === "pool" || lookup === "auto") next.searchParams.set("lookup", lookup);
    return next;
  }
  if (path.startsWith("/api/onchain/") || path.startsWith("/api/identity/") || path.includes("/opengraph-image")) {
    next.search = "";
    return next;
  }
  if (path === "/api/image" || path === "/api/image/") {
    const image = url.searchParams.get("url");
    next.search = "";
    if (image) next.searchParams.set("url", image);
    return next;
  }
  return next;
}
