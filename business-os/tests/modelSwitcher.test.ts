import { describe, expect, it } from 'vitest';
import { presetPicks, type MProvider } from '../src/components/cc/bots/ModelSwitcher';

const P = (id: string, models: string[], configured = true): MProvider => ({ id, name: id, color: '#000', configured, models, error: null });

describe('presetPicks', () => {
  it('picks the newest matching model of a connected provider', () => {
    const out = presetPicks([P('anthropic', ['claude-opus-4-1', 'claude-opus-5-5', 'claude-haiku-5-5', 'claude-sonnet-5-5'])]);
    expect(out.find((x) => x.id === 'code')?.pick).toEqual({ provider: 'anthropic', model: 'claude-opus-5-5' });
    expect(out.find((x) => x.id === 'fast')?.pick?.model).toBe('claude-haiku-5-5');
  });
  it('picks the plain GPT model, not a special edition', () => {
    const out = presetPicks([P('openai', ['gpt-6.2-sol-healthcare', 'gpt-6.2', 'gpt-6.1', 'gpt-6.2-mini'])]);
    expect(out.find((x) => x.id === 'second')?.pick?.model).toBe('gpt-6.2');
  });
  it('falls back to OpenRouter and hides presets with no model', () => {
    const out = presetPicks([P('anthropic', ['claude-opus-5-5'], false), P('openrouter', ['amazon/ergo-1.0', 'meta/muse-spark-1.3', 'meta/muse-spark-1.2', 'meta/muse-spark-1.3-contributor'])]);
    expect(out.find((x) => x.id === 'ergo')?.pick?.model).toBe('amazon/ergo-1.0');
    expect(out.find((x) => x.id === 'muse')?.pick?.model).toBe('meta/muse-spark-1.3');
    expect(out.find((x) => x.id === 'code')).toBeUndefined();
  });
});
