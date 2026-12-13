import { describe, expect, it, vi } from 'vitest';
import { TtlCoalescedCache } from '../src/utils/cache.js';

describe('TtlCoalescedCache', () => {
  it('coalesces concurrent in-flight lookups and serves cached value within TTL', async () => {
    const cache = new TtlCoalescedCache<number>(500, 10, () => false);
    const loader = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return 42;
    });

    const [a, b, c] = await Promise.all([
      cache.getOrLoad('k1', loader),
      cache.getOrLoad('k1', loader),
      cache.getOrLoad('k1', loader),
    ]);

    expect([a, b, c]).toEqual([42, 42, 42]);
    expect(loader).toHaveBeenCalledTimes(1);

    const hit = await cache.getOrLoad('k1', loader);
    expect(hit).toBe(42);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('evicts oldest entries when maxEntries is reached and supports deleteWhere', async () => {
    const cache = new TtlCoalescedCache<string>(5000, 2, () => false);
    await cache.getOrLoad('a', async () => 'val-a');
    await cache.getOrLoad('b', async () => 'val-b');
    await cache.getOrLoad('c', async () => 'val-c');

    const reloadA = vi.fn(async () => 'val-a-new');
    expect(await cache.getOrLoad('a', reloadA)).toBe('val-a-new');
    expect(reloadA).toHaveBeenCalledTimes(1);

    cache.deleteWhere((_k, v) => v === 'val-c');
    const reloadC = vi.fn(async () => 'val-c-new');
    expect(await cache.getOrLoad('c', reloadC)).toBe('val-c-new');
    expect(reloadC).toHaveBeenCalledTimes(1);
  });

  it('bypasses caching when bypass predicate returns true', async () => {
    const cache = new TtlCoalescedCache<number>(5000, 10, () => true);
    let count = 0;
    const loader = async () => ++count;

    expect(await cache.getOrLoad('x', loader)).toBe(1);
    expect(await cache.getOrLoad('x', loader)).toBe(2);
  });
});
