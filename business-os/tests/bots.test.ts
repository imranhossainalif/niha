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
