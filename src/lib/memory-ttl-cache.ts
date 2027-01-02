import 'server-only';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const GLOBAL_STORE_KEY = '__eduexpress_ttl_cache__';

function getStore(): Map<string, CacheEntry<unknown>> {
  const g = globalThis as unknown as Record<string, Map<string, CacheEntry<unknown>> | undefined>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = new Map();
  }
  return g[GLOBAL_STORE_KEY]!;
}

const inflight = new Map<string, Promise<unknown>>();

/**
 * Lightweight in-process TTL cache for large datasets (>2 MB, such as the full
 * university catalog) that exceed Next.js `unstable_cache`'s 2 MB serialization cap.
 * Deduplicates concurrent cold misses and avoids repeated JSON parse/stringify overhead.
 */
export async function getOrSetMemoryCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const store = getStore();
  const now = Date.now();
  const existing = store.get(key) as CacheEntry<T> | undefined;
  if (existing && existing.expiresAt > now) {
    return existing.value;
  }

  const running = inflight.get(key) as Promise<T> | undefined;
  if (running) return running;

  const promise = loader()
    .then((value) => {
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      inflight.delete(key);
      return value;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });

  inflight.set(key, promise);
  return promise;
}

export function invalidateMemoryCache(prefix?: string): void {
  const store = getStore();
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of Array.from(store.keys())) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}
