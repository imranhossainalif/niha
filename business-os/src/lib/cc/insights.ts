// Data for the Logs, Cost & Usage, Notifications and Team pages. All live, owner/admin only.
import { prisma } from '../prisma';
import { db } from '../db';
import type { Principal } from '../access';
import { latestHealth } from '../health';
import { costUsd } from './overview';
import { WORKER_SCHEDULE } from './automations';

const jobName = (k: string) => WORKER_SCHEDULE.find((s) => s.kind === k)?.name ?? k.replace(/_/g, ' ');
type BT = { status: string; created_at: string; updated_at: string; bot_name: string; input: string; team?: string | null; error?: string | null; question?: string | null };

export async function logs(p: Principal) {
  const [jobs, tasks] = await Promise.all([
    prisma.job.findMany({ orderBy: { createdAt: 'desc' }, take: 300, select: { id: true, kind: true, status: true, createdAt: true, startedAt: true, finishedAt: true, error: true, createdBy: true } }),
    db(p).collection('bot_tasks').orderBy('created_at', 'desc').limit(200).get(),
  ]);
  const rows = [
    ...jobs.map((j) => ({
      id: 'job:' + j.id, source: 'automation' as const, name: jobName(j.kind), event: j.error ? String(j.error).slice(0, 200) : j.createdBy === 'schedule' ? 'scheduled run' : 'started by ' + (j.createdBy || 'system'),
      status: j.status, at: j.createdAt.toISOString(), duration_s: j.startedAt && j.finishedAt ? Math.round((j.finishedAt.getTime() - j.startedAt.getTime()) / 1000) : null,
    })),
    ...tasks.map((s) => {
      const t = s.data as BT;
      return { id: 'task:' + s.id, source: 'agent' as const, name: t.team ? `${t.team} → ${t.bot_name}` : t.bot_name, event: t.input.split('\n')[0].slice(0, 200), status: t.status, at: t.created_at,
        duration_s: t.status === 'completed' ? Math.round((new Date(t.updated_at).getTime() - new Date(t.created_at).getTime()) / 1000) : null };
    }),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return { rows };
}

export async function usage(p: Principal) {
  const rows = await db(p).collection('system_usage').limit(60).get();
  const months = rows.filter((r) => r.id.startsWith('anthropic_')).map((r) => {
    const models = ((r.data as { models?: Record<string, { calls: number; input: number; output: number; cache_read: number; cache_write: number }> }).models) ?? {};
    const list = Object.entries(models).map(([model, m]) => ({ model, ...m, usd: Math.round(costUsd(model, m) * 100) / 100 }));
    return { month: r.id.slice('anthropic_'.length), models: list, usd: Math.round(list.reduce((a, m) => a + m.usd, 0) * 100) / 100, calls: list.reduce((a, m) => a + m.calls, 0), tokens: list.reduce((a, m) => a + m.input + m.output, 0) };
  }).sort((a, b) => a.month.localeCompare(b.month));
  const tasks = await db(p).collection('bot_tasks').orderBy('created_at', 'desc').limit(1000).get();
  const byBot = new Map<string, { bot: string; tasks: number; done: number; failed: number }>();
  for (const s of tasks) {
    const t = s.data as BT;
    const e = byBot.get(t.bot_name) ?? { bot: t.bot_name, tasks: 0, done: 0, failed: 0 };
    e.tasks++; if (t.status === 'completed') e.done++; if (t.status === 'failed') e.failed++;
    byBot.set(t.bot_name, e);
  }
  return { months, bots: [...byBot.values()].sort((a, b) => b.tasks - a.tasks) };
}

export async function notifications(p: Principal) {
  const [health, tasks, failed] = await Promise.all([
    latestHealth().catch(() => null),
    db(p).collection('bot_tasks').orderBy('created_at', 'desc').limit(300).get(),
    prisma.job.findMany({ where: { status: 'failed', createdAt: { gte: new Date(Date.now() - 3 * 86400e3) }, NOT: { error: 'Worker restarted' } }, orderBy: { createdAt: 'desc' }, take: 20 }),
  ]);
  const items: { level: 'action' | 'error' | 'warn' | 'info'; title: string; detail: string; at: string; href: string }[] = [];
  for (const s of tasks) {
    const t = s.data as BT;
    if (t.status === 'needs_input') items.push({ level: 'action', title: `${t.bot_name} is waiting for your answer`, detail: t.question || t.input.slice(0, 120), at: t.updated_at, href: '/tasks' });
    if (t.status === 'failed' && Date.now() - new Date(t.updated_at).getTime() < 3 * 86400e3) items.push({ level: 'error', title: `${t.bot_name} failed a task`, detail: t.error || t.input.slice(0, 120), at: t.updated_at, href: '/tasks' });
  }
  for (const i of health?.items ?? []) {
    if (i.status === 'bad' || i.status === 'warn') items.push({ level: i.status === 'bad' ? 'error' : 'warn', title: i.name, detail: i.summary, at: health!.checked_at, href: '/integrations' });
  }
  for (const j of failed) items.push({ level: 'error', title: `${jobName(j.kind)} failed`, detail: String(j.error || '').slice(0, 160), at: (j.finishedAt ?? j.createdAt).toISOString(), href: '/automations' });
  const order = { action: 0, error: 1, warn: 2, info: 3 };
  return { items: items.sort((a, b) => order[a.level] - order[b.level] || b.at.localeCompare(a.at)) };
}

export async function team() {
  const users = await prisma.user.findMany({ orderBy: { createdAt: 'asc' }, select: { id: true, email: true, name: true, role: true, businesses: true, active: true, createdAt: true, apiKeys: { select: { id: true } } } });
  return { users: users.map((u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, businesses: u.businesses, active: u.active, since: u.createdAt.toISOString(), api_keys: u.apiKeys.length })) };
}
