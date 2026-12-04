import { describe, expect, it } from 'vitest';
import { kpiStatus } from '../src/lib/cc/kpi';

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
