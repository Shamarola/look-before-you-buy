const MAX_RATE_KEYS = 2_000;
const hits = new Map<string, number[]>();

export const RATE_LIMIT_MESSAGE = "Too many checks. Wait a minute and try again.";

/**
 * Prefer the address Vercel attaches. A caller can spoof `x-forwarded-for`,
 * so that header is not used for the limit.
 */
export function clientIp(request: Request): string {
  const stamped = request.headers.get("x-sts-client-ip")?.trim();
  if (stamped) return stamped;
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) return vercelForwarded.split(",")[0]?.trim() || "vercel";
  return "local";
}

type SharedLimiter = { limit: (key: string) => Promise<{ success: boolean }> };

const sharedLimiters = new Map<string, SharedLimiter>();

export function rateLimitBackend(): "memory" | "upstash" {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  return url && token ? "upstash" : "memory";
}

function allowMemory(ip: string, limit: number, windowMs: number, bucket: string): boolean {
  const now = Date.now();
  const key = `${bucket}:${ip}`;
  if (!hits.has(key) && hits.size >= MAX_RATE_KEYS) {
    const oldest = hits.keys().next().value;
    if (oldest !== undefined) hits.delete(oldest);
  }
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

async function allowShared(ip: string, limit: number, windowMs: number, bucket: string): Promise<boolean | null> {
  if (rateLimitBackend() !== "upstash") return null;
  try {
    const cacheKey = `${bucket}:${limit}:${windowMs}`;
    let limiter = sharedLimiters.get(cacheKey);
    if (!limiter) {
      const { Ratelimit } = await import("@upstash/ratelimit");
      const { Redis } = await import("@upstash/redis");
      const redis = new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL!.trim(),
        token: process.env.UPSTASH_REDIS_REST_TOKEN!.trim(),
      });
      const seconds = Math.max(1, Math.round(windowMs / 1000));
      limiter = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(limit, `${seconds} s`),
        prefix: `sts:${cacheKey}`,
      });
      sharedLimiters.set(cacheKey, limiter);
    }
    const result = await limiter.limit(`${bucket}:${ip}`);
    return result.success;
  } catch {
    return null;
  }
}

export async function allowRequest(ip: string, limit = 40, windowMs = 60_000, bucket = "check"): Promise<boolean> {
  const shared = await allowShared(ip, limit, windowMs, bucket);
  if (shared !== null) return shared;
  return allowMemory(ip, limit, windowMs, bucket);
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
