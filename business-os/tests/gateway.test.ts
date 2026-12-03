import { describe, expect, it } from 'vitest';
import { retryable } from '../src/lib/ai/gateway';

describe('AI gateway retryable()', () => {
  it('retries on no credit, rate limit, outage and missing key', () => {
    for (const status of [402, 429, 500, 503, 529]) expect(retryable(Object.assign(new Error('x'), { status }))).toBe(true);
    expect(retryable(new Error('DeepSeek key nei — Admin → Integrations'))).toBe(true);
    expect(retryable(new Error('fetch failed'))).toBe(true);
    expect(retryable(Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' }))).toBe(true);
  });
  it('does not retry a bad request', () => {
    expect(retryable(Object.assign(new Error('Claude 400: messages: invalid'), { status: 400 }))).toBe(false);
  });
});
