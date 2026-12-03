import { describe, expect, it } from 'vitest';
import { bucket, bucketLabels, costUsd } from '../src/lib/cc/overview';

describe('overview buckets (Asia/Dhaka)', () => {
  const now = Date.UTC(2026, 11, 3, 8, 0); // 14:00 in Dhaka
  it('puts events into today/7d/30d buckets in Dhaka time', () => {
    const b = bucket([
      Date.UTC(2026, 11, 3, 7, 30), // 13:30 BD today
      Date.UTC(2026, 11, 2, 19, 0), // 01:00 BD today (still yesterday in UTC)
      Date.UTC(2026, 11, 2, 17, 0), // 23:00 BD yesterday
      Date.UTC(2026, 10, 1, 0, 0),  // older than 30 days
    ], now);
    expect(b.daily[13]).toBe(1);
    expect(b.daily[1]).toBe(1);
    expect(b.daily.reduce((a, c) => a + c, 0)).toBe(2);
    expect(b.weekly[6]).toBe(2);
    expect(b.weekly[5]).toBe(1);
    expect(b.monthly.reduce((a, c) => a + c, 0)).toBe(3);
  });
  it('labels', () => {
    const l = bucketLabels(now);
    expect(l.daily).toHaveLength(24);
    expect(l.weekly[6]).toBe('12/03');
    expect(l.monthly).toHaveLength(30);
  });
  it('estimates cost from list prices', () => {
    expect(costUsd('claude-haiku-5-5', { input: 1e6, output: 1e6 })).toBeCloseTo(0.6);
    expect(costUsd('claude-opus-5-5', { input: 1e6, output: 0, cache_read: 1e6 })).toBeCloseTo(4.2);
  });
});
