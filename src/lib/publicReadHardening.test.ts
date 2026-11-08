import { describe, expect, it, vi } from 'vitest';
import { APK_RATE_LIMIT, NBG_RATE_LIMIT } from '../../supabase/functions/_shared/publicReadLimits';
import { createRatesCache } from '../../supabase/functions/nbg-rates/cache';
import { timingSafeEqual } from '../../supabase/functions/_shared/timingSafeEqual';

describe('public read hardening', () => {
  it('limits APK downloads to 10 per hour', () => {
    expect(APK_RATE_LIMIT).toEqual({ maxRequests: 10, windowMs: 3600000 });
  });
  it('limits NBG requests to 60 per hour', () => {
    expect(NBG_RATE_LIMIT).toEqual({ maxRequests: 60, windowMs: 3600000 });
  });
  it('caches successful JSON for exactly ten minutes', async () => {
    let now = 0;
    const load = vi.fn(async () => ({ status: 200, body: '[{"rate":2.7}]' }));
    const get = createRatesCache(load, () => now);
    await get();
    now = 599999;
    await get();
    expect(load).toHaveBeenCalledTimes(1);
    now = 600000;
    await get();
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('does not cache upstream failures or invalid JSON', async () => {
    const load = vi.fn().mockResolvedValueOnce({ status: 502, body: 'bad' })
      .mockResolvedValueOnce({ status: 200, body: 'not JSON' })
      .mockResolvedValue({ status: 200, body: '[]' });
    const get = createRatesCache(load);
    await get(); await get(); await get(); await get();
    expect(load).toHaveBeenCalledTimes(3);
  });
  it('coalesces simultaneous requests', async () => {
    const load = vi.fn(async () => ({ status: 200, body: '[]' }));
    const get = createRatesCache(load);
    await Promise.all([get(), get(), get()]);
    expect(load).toHaveBeenCalledTimes(1);
  });
  it('compares service tokens without accepting a different token', async () => {
    expect(await timingSafeEqual('test-token', 'test-token')).toBe(true);
    expect(await timingSafeEqual('test-token', 'test-tokeN')).toBe(false);
    expect(await timingSafeEqual('test-token', '')).toBe(false);
  });
});