import { describe, it, expect } from 'vitest';
import { section } from '../src/lib/agents/flow';
import { levels, type Step } from '../src/components/cc/agents/shared';

const script = `**1) CAPTION:**
শীতে আপুর বাবুর জন্য গরম খাবার।

#KidsCareBD

**2) REEL SCRIPT:**
Scene 1 — kitchen.

**3) IMAGE PROMPT:**
A mother feeding her baby in a warm Bangladeshi kitchen.

**4) VIDEO PROMPT:**
Slow push-in, steam rising.`;

describe('agent flow', () => {
  it('pulls each heading out of a script', () => {
    expect(section(script, 'IMAGE PROMPT')).toBe('A mother feeding her baby in a warm Bangladeshi kitchen.');
    expect(section(script, 'VIDEO PROMPT')).toBe('Slow push-in, steam rising.');
    expect(section(script, 'CAPTION')).toContain('#KidsCareBD');
    expect(section(script, 'CAPTION')).not.toContain('Scene 1');
    expect(section('VERDICT: PASS\nFINAL CAPTION: হ্যালো আপু', 'FINAL CAPTION')).toBe('হ্যালো আপু');
  });
  it('puts parallel agents in the same column', () => {
    const s = (id: string, needs: string[]) => ({ id, needs } as unknown as Step);
    const cols = levels([s('strategy', []), s('script', ['strategy']), s('image', ['script']), s('review', ['script']), s('video', ['script', 'image']), s('draft', ['review', 'image'])]);
    expect(cols.map((c) => c.map((x) => x.id))).toEqual([['strategy'], ['script'], ['image', 'review'], ['video', 'draft']]);
  });
});
