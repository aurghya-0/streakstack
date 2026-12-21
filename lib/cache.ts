const CONTRIBUTIONS_TTL_MS = 60 * 60 * 1000; // 1 hour
const LANGUAGES_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_ENTRIES_PER_CACHE = 250;

export const CACHE_TTLS = {
  contributions: CONTRIBUTIONS_TTL_MS,
  languages: LANGUAGES_TTL_MS,
} as const;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();

  constructor(private readonly maxEntries = MAX_ENTRIES_PER_CACHE) {}

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

interface CacheNamespace {
  contributions: TtlCache<unknown>;
  languages: TtlCache<unknown>;
  inflight: Map<string, Promise<unknown>>;
}

const globalCache = globalThis as typeof globalThis & {
  __streakstackCache?: CacheNamespace;
};

function getStore(): CacheNamespace {
  if (!globalCache.__streakstackCache) {
    globalCache.__streakstackCache = {
      contributions: new TtlCache<unknown>(),
      languages: new TtlCache<unknown>(),
      inflight: new Map<string, Promise<unknown>>(),
    };
  }
  return globalCache.__streakstackCache;
}

/**
 * Returns a cached value, deduplicating concurrent loads for the same key.
 * Only successful results are cached.
 */
export async function cached<T>(
  namespace: 'contributions' | 'languages',
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const store = getStore();
  const cache = store[namespace] as TtlCache<T>;
  const cachedValue = cache.get(key);
  if (cachedValue !== undefined) return cachedValue;

  const inflightKey = `${namespace}:${key}`;
  const pending = store.inflight.get(inflightKey) as Promise<T> | undefined;
  if (pending) return pending;

  const promise = (async () => {
    try {
      const value = await loader();
      cache.set(key, value, ttlMs);
      return value;
    } finally {
      store.inflight.delete(inflightKey);
    }
  })();

  store.inflight.set(inflightKey, promise);
  return promise;
}

/** Test helper: wipes all in-memory caches and in-flight entries. */
export function clearWidgetCache(): void {
  const store = getStore();
  store.contributions.clear();
  store.languages.clear();
  store.inflight.clear();
}
