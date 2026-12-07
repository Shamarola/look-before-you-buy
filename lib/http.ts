const hits = new Map<string, number[]>();

export const RATE_LIMIT_MESSAGE = "Too many checks. Wait a minute and try again.";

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

export function allowRequest(ip: string, limit = 40, windowMs = 60_000, bucket = "check"): boolean {
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function rateLimited(message = RATE_LIMIT_MESSAGE): Response {
  return Response.json(
    { ok: false, error: "rate", message },
    { status: 429, headers: { "cache-control": "no-store", "retry-after": "60" } },
  );
}

export function json(body: unknown, status = 200, cacheSeconds = 90): Response {
  return Response.json(body, {
    status,
    headers: {
      "cache-control":
        cacheSeconds > 0 ? `public, max-age=${cacheSeconds}, s-maxage=${cacheSeconds}` : "no-store",
    },
  });
}
