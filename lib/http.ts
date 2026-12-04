const hits = new Map<string, number[]>();

/**
 * Prefer the address Vercel attaches. A caller can spoof `x-forwarded-for`,
 * so that header is not used for the limit.
 */
export function clientIp(request: Request): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) return vercelForwarded.split(",")[0]?.trim() || "vercel";
  if (request.headers.get("x-vercel-id")) {
    const real = request.headers.get("x-real-ip");
    if (real) return real.trim();
  }
  return "local";
}

export function allowRequest(ip: string, limit = 80, windowMs = 60_000): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

export function json(body: unknown, status = 200, cacheSeconds = 20): Response {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}`,
    },
  });
}
