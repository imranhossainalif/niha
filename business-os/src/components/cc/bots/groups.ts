// Bots on the bot server have no department field, so the AI hub groups them by name. First matching rule wins;
// anything unmatched lands in "Other". Add a rule here when a new kind of bot is created.
export const GROUPS: { id: string; name: string; test: RegExp }[] = [
  { id: 'lshq', name: 'LocalServiceHQ', test: /^lshq\b|local ?service/i },
  { id: 'social', name: 'Social & content', test: /social|twitter|content|video|reel/i },
  { id: 'seo', name: 'SEO & web', test: /seo|aeo|site audit|domain|web ops|website/i },
  { id: 'sales', name: 'Outreach & sales', test: /prospect|niche|list builder|email|call writer|reply|relationship|closer|sell|sales|outreach|lead/i },
  { id: 'freelance', name: 'Freelance', test: /fiverr|upwork|freelanc/i },
  { id: 'ops', name: 'Compliance & ops', test: /legal|compliance|quality|token|finance|support/i },
  { id: 'core', name: 'Core team', test: /research|morning|briefing|assistant|planner/i },
];
export const GROUP_ORDER = ['core', 'sales', 'social', 'seo', 'lshq', 'freelance', 'ops', 'other'];
export const groupName = (id: string) => GROUPS.find((g) => g.id === id)?.name ?? 'Other';
export const groupOf = (name: string) => GROUPS.find((g) => g.test.test(name))?.id ?? 'other';
