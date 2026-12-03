// Analytics: how much work bots, team tasks and automations did, and how well. All from our own tables:
// bot_tasks, agent_flows, the worker's jobs table and the monthly token counters (system_usage).
import { prisma } from '../prisma';
import { db } from '../db';
import type { Principal } from '../access';
import { JOB_LABEL, costUsd } from './overview';

const DAY = 86400e3, BD = 6 * 3600e3;
const weekIdx = (t: number, now: number) => Math.floor((now + BD - (t + BD)) / (7 * DAY)); // 0 = this week (last 7 days)

export async function analytics(p: Principal) {
  const now = Date.now();
  const since = new Date(now - 56 * DAY);
  const month = new Date(now).toISOString().slice(0, 7);
  const store = db(p);
  const [tasksSnap, flowsSnap, jobs, usage] = await Promise.all([
    store.collection('bot_tasks').orderBy('created_at', 'desc').limit(2000).get(),
    store.collection('agent_flows').limit(500).get().catch(() => []),
    prisma.job.findMany({ where: { createdAt: { gte: since } }, select: { kind: true, status: true, createdAt: true, startedAt: true, finishedAt: true, error: true }, take: 20000 }),
    prisma.doc.findMany({ where: { collection: 'system_usage', id: { endsWith: '_' + month } }, select: { id: true, data: true } }),
  ]);
  type T = { status: string; created_at: string; updated_at: string; bot_name: string; team?: string | null };
  type F = { status: string; created_at: string; updated_at: string; steps?: { status: string; provider: string; tokens?: { input: number; output: number } }[] };
  const tasks = tasksSnap.map((s) => s.data as T);
  const flows = flowsSnap.map((s) => s.data as F);
  const ms = (s: string | Date) => new Date(s).getTime();
  const in30 = (t: number) => now - t < 30 * DAY;

  // weekly done / failed over 8 weeks (bot tasks + team tasks + worker jobs)
  const done = Array(8).fill(0), failed = Array(8).fill(0);
  const add = (arr: number[], t: number) => { const w = weekIdx(t, now); if (w >= 0 && w < 8) arr[7 - w]++; };
  for (const t of tasks) { if (t.status === 'completed') add(done, ms(t.updated_at)); if (t.status === 'failed') add(failed, ms(t.updated_at)); }
  for (const f of flows) { if (f.status === 'done') add(done, ms(f.updated_at)); if (f.status === 'failed') add(failed, ms(f.updated_at)); }
  const realJobs = jobs.filter((j) => j.error !== 'Worker restarted');
  for (const j of realJobs) { if (j.status === 'done') add(done, (j.finishedAt ?? j.createdAt).getTime()); if (j.status === 'failed') add(failed, (j.finishedAt ?? j.createdAt).getTime()); }
  const labels = Array.from({ length: 8 }, (_, i) => new Date(now + BD - (7 - i) * 7 * DAY).toISOString().slice(5, 10).replace('-', '/'));

  const t30 = tasks.filter((t) => in30(ms(t.created_at)));
  const f30 = flows.filter((f) => in30(ms(f.created_at)));
  const j30 = realJobs.filter((j) => in30(j.createdAt.getTime()));
  const ok = t30.filter((t) => t.status === 'completed').length + f30.filter((f) => f.status === 'done').length + j30.filter((j) => j.status === 'done').length;
  const bad = t30.filter((t) => t.status === 'failed').length + f30.filter((f) => f.status === 'failed').length + j30.filter((j) => j.status === 'failed').length;
  const durs = t30.filter((t) => t.status === 'completed').map((t) => (ms(t.updated_at) - ms(t.created_at)) / 60000).filter((m) => m > 0 && m < 24 * 60).sort((a, b) => a - b);

  const count = <K extends string>(keys: K[]) => Object.entries(keys.reduce((m, k) => ((m[k] = (m[k] || 0) + 1), m), {} as Record<string, number>)).sort((a, b) => b[1] - a[1]);
  const byBot = count(t30.map((t) => (t.team ? t.team + ' (team)' : t.bot_name))).slice(0, 8).map(([label, v]) => ({ label, v, ok: t30.filter((t) => (t.team ? t.team + ' (team)' : t.bot_name) === label && t.status === 'completed').length }));
  const byJob = count(j30.map((j) => j.kind)).slice(0, 10).map(([kind, v]) => ({ label: JOB_LABEL[kind] ?? kind.replace(/_/g, ' '), v, ok: j30.filter((j) => j.kind === kind && j.status === 'done').length }));

  const providers = usage.map((u) => {
    const d = u.data as { models?: Record<string, { calls: number; input: number; output: number; cache_read?: number; cache_write?: number }> };
    const pid = u.id.replace('_' + month, '');
    const m = Object.entries(d.models ?? {});
    const calls = m.reduce((a, [, x]) => a + x.calls, 0), tokens = m.reduce((a, [, x]) => a + x.input + x.output, 0);
    const usd = pid === 'anthropic' ? m.reduce((a, [name, x]) => a + costUsd(name, { input: x.input, output: x.output, cache_read: x.cache_read, cache_write: x.cache_write }), 0) : null;
    return { provider: pid, calls, tokens, usd };
  }).filter((x) => x.calls > 0).sort((a, b) => b.tokens - a.tokens);

  return {
    stats: {
      done30: ok, failed30: bad, rate: ok + bad ? Math.round((ok / (ok + bad)) * 100) : null,
      tasks30: t30.length, flows30: f30.length, jobs30: j30.length,
      waiting: tasks.filter((t) => t.status === 'needs_input').length + flows.filter((f) => f.status === 'waiting').length,
      medianMin: durs.length ? Math.round(durs[Math.floor(durs.length / 2)]) : null,
    },
    weekly: { labels, done, failed }, byBot, byJob, providers, month,
  };
}
