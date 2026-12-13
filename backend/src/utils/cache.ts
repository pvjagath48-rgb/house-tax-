import { env } from '../config/env.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Bounded short-TTL in-memory cache with in-flight request coalescing.
 * Disabled in `test` environments or when bypassed explicitly so deterministic test stubs run live.
 */
export class TtlCoalescedCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly inflight = new Map<string, Promise<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries = 200,
    private readonly shouldBypass: () => boolean = () => env.NODE_ENV === 'test',
  ) {}

  async getOrLoad(key: string, loader: () => Promise<T>, maxTtlMs?: number): Promise<T> {
    if (this.shouldBypass()) {
      return loader();
    }

    const now = Date.now();
    const cached = this.store.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }

    const existingFlight = this.inflight.get(key);
    if (existingFlight) {
      return existingFlight;
    }

    const effectiveTtl = maxTtlMs !== undefined ? Math.min(this.ttlMs, maxTtlMs) : this.ttlMs;
    const promise = loader()
      .then((value) => {
        if (effectiveTtl > 0) {
          if (this.store.size >= this.maxEntries) {
            const oldestKey = this.store.keys().next().value;
            if (oldestKey !== undefined) this.store.delete(oldestKey);
          }
          this.store.set(key, { value, expiresAt: Date.now() + effectiveTtl });
        }
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  delete(key: string): void {
    this.store.delete(key);
  }

  deleteWhere(predicate: (key: string, value: T) => boolean): void {
    for (const [key, entry] of this.store.entries()) {
      if (predicate(key, entry.value)) {
        this.store.delete(key);
      }
    }
  }

  clear(): void {
    this.store.clear();
  }
}
