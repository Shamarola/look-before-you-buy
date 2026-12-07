type Entry = { expires: number; value: unknown };

const MAX_ENTRIES = 400;
const store = new Map<string, Entry>();

export function normalizeCacheKey(key: string): string {
  return key.trim().replace(/\s+/g, " ");
}

export function cacheGet<T>(key: string): T | undefined {
  const id = normalizeCacheKey(key);
  const hit = store.get(id);
  if (!hit) return undefined;
  if (hit.expires <= Date.now()) {
    store.delete(id);
    return undefined;
  }
  store.delete(id);
  store.set(id, hit);
  return hit.value as T;
}

export function cacheSet(key: string, value: unknown, ttlMs: number) {
  const id = normalizeCacheKey(key);
  if (store.has(id)) store.delete(id);
  while (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
  store.set(id, { expires: Date.now() + ttlMs, value });
}

export async function cached<T>(key: string, ttlMs: number | ((value: T) => number), load: () => Promise<T>): Promise<T> {
  const hit = cacheGet<T>(key);
  if (hit !== undefined) return hit;
  const value = await load();
  const ttl = typeof ttlMs === "function" ? ttlMs(value) : ttlMs;
  if (ttl > 0) cacheSet(key, value, ttl);
  return value;
}
