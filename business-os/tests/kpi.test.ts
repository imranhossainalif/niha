import { describe, expect, it } from 'vitest';
import { dedupeKpis, kpiStatus } from '../src/lib/cc/kpi';

describe('kpiStatus', () => {
  it('is none without a value or target', () => {
    expect(kpiStatus(null, 10, 'up')).toBe('none');
    expect(kpiStatus(5, null, 'up')).toBe('none');
  });
  it('rates higher-is-better numbers', () => {
    expect(kpiStatus(20, 20, 'up')).toBe('good');
    expect(kpiStatus(17, 20, 'up')).toBe('warn');
    expect(kpiStatus(10, 20, 'up')).toBe('bad');
  });
  it('rates lower-is-better numbers', () => {
    expect(kpiStatus(90, 100, 'down')).toBe('good');
    expect(kpiStatus(120, 100, 'down')).toBe('warn');
    expect(kpiStatus(200, 100, 'down')).toBe('bad');
  });
});

describe('dedupeKpis', () => {
  const k = (id: string, business: string, name: string, target: number | null = null, current: number | null = null, updated_at = '2026-12-01') => ({ id, business, name, target, current, updated_at });
  it('shows one KPI per business + name', () => {
    const out = dedupeKpis([k('a', 'kidscare', 'Daily order'), k('b', 'kidscare', 'Daily order'), k('c', 'kidscare', 'daily order '), k('d', 'lrf', 'Daily order')]);
    expect(out.map((x) => x.id).sort()).toEqual(['a', 'd']);
  });
  it('keeps the copy that has a target, then a typed value, then the newest edit', () => {
    expect(dedupeKpis([k('a', 'b', 'X'), k('b', 'b', 'X', 10)])[0].id).toBe('b');
    expect(dedupeKpis([k('a', 'b', 'X', null, 5), k('b', 'b', 'X', null, null, '2026-12-09')])[0].id).toBe('a');
    expect(dedupeKpis([k('a', 'b', 'X', null, null, '2026-12-01'), k('b', 'b', 'X', null, null, '2026-12-03')])[0].id).toBe('b');
  });
});
