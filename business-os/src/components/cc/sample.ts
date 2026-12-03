// SAMPLE data for the Command Center visual pass (Dec 2026). Every page that uses it shows a "SAMPLE DATA" chip.
// Replace one block at a time with real data (agents, tasks, runs, usage) as each option gets wired.

export const MODELS = {
  chatgpt: { name: 'ChatGPT', full: 'OpenAI GPT-4.1', short: 'G', color: '#10a37f', provider: 'OpenAI' },
  claude: { name: 'Claude', full: 'Claude', short: 'C', color: '#d97757', provider: 'Anthropic' },
  gemini: { name: 'Gemini', full: 'Gemini', short: 'G', color: '#4285f4', provider: 'Google' },
  grok: { name: 'Grok', full: 'Grok', short: 'X', color: '#1c1d1b', provider: 'xAI' },
  deepseek: { name: 'DeepSeek', full: 'DeepSeek', short: 'D', color: '#4d6bfe', provider: 'DeepSeek' },
  muse: { name: 'Muse AI', full: 'Muse AI', short: 'M', color: '#7c3aed', provider: 'Meta' },
  hermes: { name: 'Hermes', full: 'Hermes Agent', short: 'H', color: '#9a6b2f', provider: 'Self-hosted' },
} as const;
export type ModelId = keyof typeof MODELS;

export const AGENTS = [
  { id: 'research', name: 'Research Agent', desc: 'Finds, analyzes, and summarizes information.', model: 'chatgpt', status: 'Working', success: 94, tasks: 8, icon: 'layers' },
  { id: 'content', name: 'Content Agent', desc: 'Creates, edits, and optimizes content.', model: 'claude', status: 'Review', success: 88, tasks: 5, icon: 'pen' },
  { id: 'support', name: 'Support Agent', desc: 'Answers questions and resolves user issues.', model: 'gemini', status: 'Working', success: 96, tasks: 6, icon: 'headphones' },
  { id: 'sales', name: 'Sales Agent', desc: 'Supports outreach, leads, and deal updates.', model: 'grok', status: 'Waiting', success: 79, tasks: 3, icon: 'chart' },
  { id: 'finance', name: 'Finance Agent', desc: 'Tracks spend, invoices, and financial insights.', model: 'deepseek', status: 'Working', success: 90, tasks: 4, icon: 'db' },
  { id: 'ops', name: 'Ops Agent', desc: 'Handles operational workflows and tools.', model: 'gemini', status: 'Idle', success: 91, tasks: 1, icon: 'box' },
] as const;

export const AGENT_ACTIVITY = [
  { text: 'Research Agent completed 3 tasks', at: '2 min ago', on: true },
  { text: 'Content Agent started a new task', at: '6 min ago', on: true },
  { text: 'Finance Agent updated spend analysis', at: '12 min ago', on: true },
  { text: 'Support Agent is now idle', at: '18 min ago', on: false },
];

export const MODEL_USAGE = [
  { label: 'Claude', v: 7 }, { label: 'GPT-4.1', v: 4 }, { label: 'Gemini', v: 5 }, { label: 'Grok', v: 2.6 }, { label: 'DeepSeek', v: 4 },
];

export const COSTS = [
  { id: 'chatgpt', label: 'OpenAI GPT-4.1', pct: 52, usd: 1477 },
  { id: 'claude', label: 'Claude', pct: 18, usd: 511 },
  { id: 'gemini', label: 'Gemini', pct: 11, usd: 312 },
  { id: 'grok', label: 'Grok', pct: 8, usd: 227 },
  { id: 'deepseek', label: 'DeepSeek', pct: 7, usd: 199 },
  { id: 'muse', label: 'Muse AI', pct: 4, usd: 114 },
] as const;

export const ACTIVITY_HOURS = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '23:59'];
export const ACTIVITY_SERIES = {
  a: [15, 15, 20, 60, 110, 128, 150, 150],
  b: [15, 15, 30, 45, 120, 118, 100, 75],
  c: [60, 60, 50, 30, 40, 90, 110, 120],
};

export const LIVE = [
  { kind: 'agent', text: 'Agent "Lead Qualifier" completed a task.', at: '2 min ago' },
  { kind: 'auto', text: 'Automation "Daily Sync" ran successfully.', at: '8 min ago' },
  { kind: 'server', text: 'App Server health check passed.', at: '15 min ago' },
];

export const TOOLS = [
  { name: 'OpenAI', on: true }, { name: 'Claude', on: false }, { name: 'Stripe', on: true }, { name: 'Slack', on: true },
];

export const TASKS = [
  { id: 't1', title: 'Design, Build and Deploy Landing Page', ws: 'Kids Care BD', agents: 3, due: 'Due Dec 5', pri: 'High', status: 'In Progress' },
  { id: 't2', title: 'Create 10 SEO Blog Posts', ws: 'Local Revenue Flow', agents: 2, due: '', pri: 'Medium', status: 'Queued' },
  { id: 't3', title: 'Competitor Research & Report', ws: 'Itevs Digital', agents: 1, due: '', pri: 'Medium', status: 'In Progress' },
  { id: 't4', title: 'Generate Product Ad Videos (3)', ws: 'SaaSplainer', agents: 2, due: '', pri: 'High', status: 'In Review' },
  { id: 't5', title: 'Email Outreach Campaign Setup', ws: 'LocalServiceHQ', agents: 3, due: '', pri: 'Medium', status: 'In Progress' },
  { id: 't6', title: 'Monthly Performance Report', ws: 'Kids Care BD', agents: 1, due: '', pri: 'Low', status: 'Completed' },
];
export const TASK_STEPS = [
  { model: 'chatgpt', title: 'ChatGPT (GPT-4.1)', desc: 'Design the landing page (UI, layout, copy, sections)', status: 'Completed' },
  { model: 'claude', title: 'Claude', desc: 'Refine content, UX and conversion flow', status: 'Completed' },
  { model: null, title: 'Code Agent', desc: 'Build the landing page (WordPress / Next.js)', status: 'In Progress' },
  { model: null, title: 'Deploy Agent', desc: 'Deploy to live server, test and share the URL', status: 'Queued' },
] as const;

export const RUNS = [
  { id: '#WR-1042', status: 'Completed', at: 'Dec 1, 2026, 10:24 AM', dur: '4m 32s', cost: '$0.42' },
  { id: '#WR-1041', status: 'Completed', at: 'Nov 30, 2026, 9:18 PM', dur: '4m 28s', cost: '$0.39' },
  { id: '#WR-1040', status: 'Failed', at: 'Nov 30, 2026, 3:07 PM', dur: '1m 12s', cost: '$0.08' },
  { id: '#WR-1039', status: 'Completed', at: 'Nov 29, 2026, 11:02 AM', dur: '4m 51s', cost: '$0.44' },
];

export const AUTOMATIONS = [
  { name: 'Blog to Video Pipeline', desc: 'Turn blog posts into video and publish', on: true, last: '2h ago', next: 'In 6h', icon: 'drive' },
  { name: 'Lead Response Automation', desc: 'Auto-reply, qualify lead and create task', on: true, last: '30m ago', next: 'In 1h', icon: 'mail' },
  { name: 'Content Publishing', desc: 'Generate, review and publish to WordPress', on: true, last: '1h ago', next: 'In 12h', icon: 'wp' },
  { name: 'Weekly SEO Report', desc: 'Collect data, analyze and send report', on: true, last: '5h ago', next: 'In 7d', icon: 'sheet' },
  { name: 'Ad Performance Monitor', desc: 'Track ads, analyze and send insights', on: true, last: '2h ago', next: 'In 1d', icon: 'meta' },
  { name: 'Team Task Summary', desc: 'Daily task summary to team on Slack', on: false, last: '1d ago', next: '—', icon: 'slack' },
  { name: 'Knowledge Base Updater', desc: 'Convert new content to KB and sync', on: true, last: '3h ago', next: 'In 6h', icon: 'notion' },
  { name: 'Market Research Agent', desc: 'Research, summarize and save to Notion', on: false, last: '2d ago', next: '—', icon: 'ai' },
];
export const AUTO_WEEK = [
  { label: 'Nov 24', v: 7 }, { label: 'Nov 25', v: 8.5 }, { label: 'Nov 26', v: 11.5 }, { label: 'Nov 27', v: 7.8 }, { label: 'Nov 28', v: 11 }, { label: 'Nov 29', v: 16 }, { label: 'Nov 30', v: 11.5 },
];

export const APPROVALS = [
  { title: 'Deploy Website to Live Server', desc: 'Build completed. Ready to deploy to production.', ws: 'Local Revenue Flow', at: '12 min ago', pri: 'High', icon: 'code' },
  { title: 'Approve Generated Creative (3)', desc: 'AI generated 3 social media images.', ws: 'Kids Care BD', at: '36 min ago', pri: 'Medium', icon: 'image' },
  { title: 'Publish Blog Post', desc: 'Draft blog post ready for review and publish.', ws: 'LocalServiceHQ', at: '1 hour ago', pri: 'Medium', icon: 'file' },
  { title: 'Update Automation Workflow', desc: 'New workflow for lead follow-up is ready.', ws: 'Itevs Digital', at: '2 hours ago', pri: 'Low', icon: 'gear' },
  { title: 'Add New Knowledge Base (8 Files)', desc: 'AI processed and organized 8 new documents.', ws: 'SaaSplainer', at: '3 hours ago', pri: 'Low', icon: 'db' },
  { title: 'Merge Code Changes', desc: 'Update landing page UI and tracking script.', ws: 'Local Revenue Flow', at: '4 hours ago', pri: 'High', icon: 'code' },
  { title: 'Generate Video (Final Output)', desc: 'Video rendering completed. Approve to download.', ws: 'Kids Care BD', at: '5 hours ago', pri: 'Medium', icon: 'play' },
  { title: 'Import & Sync Data', desc: 'Sync 1,248 customer records to CRM.', ws: 'Kids Care BD', at: '6 hours ago', pri: 'Low', icon: 'db' },
];
export const CHANGED_FILES = [
  { f: 'index.html', a: 142, d: 16 }, { f: 'styles/main.css', a: 87, d: 4 }, { f: 'js/app.js', a: 56, d: 0 }, { f: 'config/production.env', a: 4, d: 1 },
];

export const CHATS = ['Improve onboarding flow', 'Marketing campaign ideas', 'Summarize a PDF', 'Product requirements (PRD)', 'Setup for Kids Care BD'];
