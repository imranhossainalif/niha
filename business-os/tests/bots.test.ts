import { describe, expect, it } from 'vitest';
import { teamBrief } from '../src/lib/bots/rakazo';

describe('teamBrief', () => {
  it('names the team, its members and the task, and keeps the approval rule', () => {
    const b = teamBrief({ name: 'Content Team', members: ['Writer', 'Designer'], goal: 'Kids Care posts' }, 'Make 3 posts');
    expect(b).toContain('team "Content Team"');
    expect(b).toContain('Writer, Designer');
    expect(b).toContain('Team purpose: Kids Care posts');
    expect(b).toMatch(/ask for approval/);
    expect(b.trim().endsWith('Make 3 posts')).toBe(true);
  });
  it('skips the purpose line when there is no goal', () => {
    expect(teamBrief({ name: 'T', members: ['A', 'B'] }, 'x')).not.toContain('Team purpose');
  });
});

import { beanKey, beanSvg, defaultBean, parseBean } from '../src/lib/bots/bean';
describe('bean icons', () => {
  it('round-trips keys and rejects unknown parts', () => {
    const b = { color: 'pink', prop: 'mail', top: 'sprout' } as const;
    expect(parseBean(beanKey(b))).toEqual(b);
    expect(parseBean('bean:pink:rocket:sprout')).toBeNull();
    expect(parseBean('<script>')).toBeNull();
  });
  it('picks a job tool from the bot name and a crown for the Brain', () => {
    expect(defaultBean('Inbox Manager').prop).toBe('mail');
    expect(defaultBean('Sales Agent').prop).toBe('megaphone');
    expect(defaultBean('Brain', true)).toMatchObject({ top: 'crown', prop: 'bulb' });
  });
  it('renders a complete svg', () => {
    const svg = beanSvg(defaultBean('Research'));
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
  });
});
