// Real data for the Command Center Overview (/dashboard). Owner/admin only (it reads every business).
// Sources: Rakazo bots + bot_tasks, the worker's jobs table, n8n (if N8N_API_KEY), docs writes, the hourly health check,
// and the monthly Anthropic token counter. Nothing here is sample data.
import { prisma } from '../prisma';
import { db } from '../db';
import type { Principal } from '../access';
import { cfg } from '../config';
import { latestHealth } from '../health';
import { listBots, rakazoSettings, type RakazoBot } from '../bots/rakazo';

const DAY = 86400e3;
const BD = 6 * 3600e3; // Asia/Dhaka, no DST
const bdDay = (t: number) => Math.floor((t + BD) / DAY);
const bdHour = (t: number) => new Date(t + BD).getUTCHours();

/** Anthropic list prices, USD per million tokens (platform.claude.com, Oct 2026). Unknown models fall back to Opus rates. */
export const PRICES: Record<string, { in: number; out: number; cr: number; cw: number }> = {
  haiku: { in: 0.1, out: 0.5, cr: 0.01, cw: 0.125 },
  sonnet: { in: 2, out: 10, cr: 0.1, cw: 2.5 },
  opus: { in: 4, out: 20, cr: 0.2, cw: 5 },
};
export function costUsd(model: string, m: { input: number; output: number; cache_read?: number; cache_write?: number }) {
  const p = /haiku/i.test(model) ? PRICES.haiku : /sonnet/i.test(model) ? PRICES.sonnet : PRICES.opus;
  return (m.input * p.in + m.output * p.out + (m.cache_read || 0) * p.cr + (m.cache_write || 0) * p.cw) / 1e6;
}

/** Put event times into chart buckets: today by hour, last 7 days, last 30 days (Dhaka time). Pure, tested. */
export function bucket(times: number[], now: number) {
  const today = bdDay(now);
  const daily = Array(24).fill(0), weekly = Array(7).fill(0), monthly = Array(30).fill(0);
  for (const t of times) {
    const d = today - bdDay(t);
    if (d < 0) continue;
    if (d === 0) daily[bdHour(t)]++;
    if (d < 7) weekly[6 - d]++;
    if (d < 30) monthly[29 - d]++;
  }
  return { daily, weekly, monthly };
}
export function bucketLabels(now: number) {
  const day = (back: number) => new Date(now + BD - back * DAY).toISOString().slice(5, 10).replace('-', '/');
  return {
    daily: Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0') + ':00'),
    weekly: Array.from({ length: 7 }, (_, i) => day(6 - i)),
    monthly: Array.from({ length: 30 }, (_, i) => day(29 - i)),
  };
}
const spark = (times: number[], now: number, days = 10) => bucket(times, now).monthly.slice(30 - days);

type N8nExec = { id: string; workflowId: string; status?: string; finished?: boolean; startedAt: string; stoppedAt?: string };
async function n8nData() {
  const key = await cfg('N8N_API_KEY');
  if (!key) return null;
  const base = ((await cfg('N8N_URL')) || 'https://n8n.easyfounder.si').replace(/\/+$/, '');
  const get = async (path: string) => {
    const r = await fetch(base + path, { headers: { 'X-N8N-API-KEY': key, accept: 'application/json' }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (!r.ok) throw new Error('n8n ' + r.status);
    return r.json();
  };
  try {
    const wf = (await get('/api/v1/workflows?limit=250')) as { data: { id: string; name: string; active: boolean }[] };
    const ex = (await get('/api/v1/executions?limit=250')) as { data: N8nExec[] };
    return { workflows: wf.data, executions: ex.data, error: null as string | null };
  } catch (e) {
    return { workflows: [], executions: [], error: String((e as Error).message) };
  }
}

// The worker's fixed schedule (worker/index.ts), counted as automations.
const WORKER_AUTOMATIONS = ['nuport_sync', 'sheets_sync', 'backup', 'inbox_web_sync', 'health_check', 'social_sync', 'social_ideas', 'social_publish'];
export const JOB_LABEL: Record<string, string> = {
  nuport_sync: 'Nuport order sync', sheets_sync: 'Google Sheets sync', backup: 'Database backup', inbox_web_sync: 'Website re-read for InboxPilot',
  health_check: 'Connection health check', social_sync: 'Social media sync', social_ideas: 'AI social plan', social_publish: 'Scheduled post publish',
};

export async function overview(p: Principal) {
  const now = Date.now();
  const since = new Date(now - 31 * DAY);
  const store = db(p);
  const rk = await rakazoSettings();
  const [botsRes, tasksSnap, legacyOpen, jobs, writes, recentWrites, health, usage, n8n] = await Promise.all([
    rk.key ? listBots().then((b) => ({ bots: b, error: null as string | null })).catch((e) => ({ bots: [] as RakazoBot[], error: String((e as Error).message) })) : Promise.resolve({ bots: [] as RakazoBot[], error: 'not_configured' }),
    store.collection('bot_tasks').orderBy('created_at', 'desc').limit(1000).get(),
    store.collection('tasks').where('done', '==', false).limit(5000).get().then((r) => r.length).catch(() => 0),
    prisma.job.findMany({ where: { createdAt: { gte: since } }, select: { kind: true, status: true, createdAt: true, finishedAt: true, error: true }, orderBy: { createdAt: 'desc' }, take: 5000 }),
    prisma.$queryRaw<{ t: Date }[]>`SELECT updated_at AS t FROM docs WHERE updated_at >= ${since} AND collection NOT IN ('system_health','system_usage') ORDER BY updated_at DESC LIMIT 20000`,
    prisma.$queryRaw<{ collection: string; n: bigint; last: Date }[]>`SELECT collection, count(*) AS n, max(updated_at) AS last FROM docs WHERE updated_at >= ${new Date(now - DAY)} AND collection NOT IN ('system_health','system_usage','bot_tasks') GROUP BY collection ORDER BY last DESC LIMIT 6`,
    latestHealth().catch(() => null),
    store.collection('system_usage').doc('anthropic_' + new Date(now).toISOString().slice(0, 7)).get().catch(() => null),
    n8nData(),
  ]);
  const icons = Object.fromEntries((await store.collection('bot_profiles').limit(500).get()).map((r) => [r.id, String(r.data.icon || '')]));

  type T = { status: string; created_at: string; updated_at: string; bot_name: string; input: string; team?: string | null };
  const tasks = tasksSnap.map((s) => s.data as T);
  const ms = (s: string | Date | null | undefined) => (s ? new Date(s).getTime() : 0);
  const taskCreated = tasks.map((t) => ms(t.created_at));
  const taskDone = tasks.filter((t) => t.status === 'completed').map((t) => ms(t.updated_at));
  const jobTimes = jobs.map((j) => j.createdAt.getTime());
  const jobDone = jobs.filter((j) => j.status === 'done').map((j) => (j.finishedAt ?? j.createdAt).getTime());
  const execTimes = (n8n?.executions ?? []).map((e) => ms(e.startedAt));
  const writeTimes = writes.map((w) => new Date(w.t).getTime());

  // --- stats
  const working = tasks.filter((t) => t.status === 'working').length;
  const waiting = tasks.filter((t) => t.status === 'needs_input').length;
  const n8nActive = (n8n?.workflows ?? []).filter((w) => w.active).length;
  const failed7 = jobs.filter((j) => j.status === 'failed' && j.error !== 'Worker restarted' && j.createdAt.getTime() > now - 7 * DAY).length
    + (n8n?.executions ?? []).filter((e) => e.status === 'error' && ms(e.startedAt) > now - 7 * DAY).length;
  const models = ((usage?.data as { models?: Record<string, { calls: number; input: number; output: number; cache_read: number; cache_write: number }> } | undefined)?.models) ?? {};
  const costs = Object.entries(models).map(([model, m]) => ({ model, calls: m.calls, input: m.input, output: m.output, cache_read: m.cache_read, cache_write: m.cache_write, usd: Math.round(costUsd(model, m) * 100) / 100 }))
    .sort((a, b) => b.usd - a.usd);
  const usd = costs.reduce((a, c) => a + c.usd, 0);

  const up = async (url: string) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(4000), cache: 'no-store', redirect: 'manual' }); return r.status < 500; } catch { return false; } };
  const [botUp, n8nUp] = await Promise.all([
    botsRes.error === 'not_configured' ? up(rk.url + '/') : Promise.resolve(true),
    n8n ? Promise.resolve(true) : up(((await cfg('N8N_URL')) || 'https://n8n.easyfounder.si').replace(/\/+$/, '') + '/healthz'),
  ]);
  // --- connections (live map)
  type Conn = { id: string; name: string; kind: 'model' | 'bots' | 'tool' | 'data'; status: 'ok' | 'warn' | 'bad' | 'off'; detail: string };
  const h = new Map((health?.items ?? []).map((i) => [i.id, i]));
  const fromHealth = (id: string, name: string, kind: Conn['kind']): Conn => {
    const i = h.get(id);
    return { id, name, kind, status: (i?.status as Conn['status']) ?? 'off', detail: i?.summary ?? 'not checked yet' };
  };
  const connections: Conn[] = [
    fromHealth('anthropic', 'Claude (Anthropic)', 'model'),
    ...(['openai', 'deepseek', 'gemini', 'xai', 'openrouter', 'meta'] as const)
      .filter((id) => h.get(id) && h.get(id)!.status !== 'off')
      .map((id) => fromHealth(id, { openai: 'ChatGPT', deepseek: 'DeepSeek', gemini: 'Gemini', xai: 'Grok', openrouter: 'OpenRouter', meta: 'Muse (Meta)' }[id], 'model')),
    { id: 'bots', name: 'Bot server', kind: 'bots', status: botsRes.error ? (botsRes.error === 'not_configured' ? (botUp ? 'warn' : 'off') : 'bad') : 'ok', detail: botsRes.error ? (botsRes.error === 'not_configured' ? (botUp ? 'online · add its API key in Admin to see the bots' : 'API key not added yet') : botsRes.error) : `${botsRes.bots.length} bots live` },
    { id: 'n8n', name: 'n8n', kind: 'tool', status: !n8n ? (n8nUp ? 'warn' : 'off') : n8n.error ? 'bad' : 'ok', detail: !n8n ? (n8nUp ? 'online · add its API key in Admin to see workflows' : 'API key not added yet') : n8n.error ?? `${n8nActive} active workflows` },
    fromHealth('meta_page', 'Meta / Messenger', 'tool'),
    fromHealth('social', 'Social media', 'tool'),
    fromHealth('nuport', 'Nuport orders', 'data'),
    fromHealth('sheets', 'Google Sheets', 'data'),
    fromHealth('worker', 'Worker', 'data'),
  ];

  // --- live activity feed
  type Ev = { kind: 'agent' | 'auto' | 'data' | 'alert'; text: string; at: number };
  const ev: Ev[] = [];
  for (const t of tasks.slice(0, 30)) {
    const who = t.team ? `${t.team} team` : t.bot_name;
    ev.push({ kind: 'agent', text: `Task to ${who}: ${t.input.split('\n')[0].slice(0, 70)}`, at: ms(t.created_at) });
    if (t.status === 'completed') ev.push({ kind: 'agent', text: `${t.bot_name} finished: ${t.input.split('\n')[0].slice(0, 60)}`, at: ms(t.updated_at) });
    if (t.status === 'needs_input') ev.push({ kind: 'alert', text: `${t.bot_name} is waiting for your answer`, at: ms(t.updated_at) });
    if (t.status === 'failed') ev.push({ kind: 'alert', text: `${t.bot_name} failed a task`, at: ms(t.updated_at) });
  }
  for (const j of jobs.slice(0, 40)) {
    if (j.status === 'done') ev.push({ kind: 'auto', text: `${JOB_LABEL[j.kind] ?? j.kind} ran successfully`, at: (j.finishedAt ?? j.createdAt).getTime() });
    else if (j.status === 'failed' && j.error !== 'Worker restarted') ev.push({ kind: 'alert', text: `${JOB_LABEL[j.kind] ?? j.kind} failed: ${String(j.error || '').slice(0, 60)}`, at: (j.finishedAt ?? j.createdAt).getTime() });
  }
  const wfName = new Map((n8n?.workflows ?? []).map((w) => [w.id, w.name]));
  for (const e of (n8n?.executions ?? []).slice(0, 20)) ev.push({ kind: e.status === 'error' ? 'alert' : 'auto', text: `n8n "${wfName.get(e.workflowId) ?? 'workflow'}" ${e.status === 'error' ? 'failed' : 'ran'}`, at: ms(e.stoppedAt || e.startedAt) });
  for (const w of recentWrites) ev.push({ kind: 'data', text: `${Number(w.n)} update${Number(w.n) > 1 ? 's' : ''} in ${w.collection.replace(/_/g, ' ')}`, at: new Date(w.last).getTime() });
  if (health) ev.push({ kind: health.bad ? 'alert' : 'data', text: `Health check: ${health.bad} error, ${health.warn} warning`, at: ms(health.checked_at) });
  const live = ev.filter((e) => e.at > 0 && e.at <= now + 60e3).sort((a, b) => b.at - a.at).slice(0, 12).map((e) => ({ ...e, at: new Date(e.at).toISOString() }));

  // --- tools (status pills)
  const tools = (health?.items ?? []).map((i) => ({ id: i.id, name: i.name, status: i.status, summary: i.summary }));

  return {
    generated_at: new Date(now).toISOString(),
    stats: {
      agents: { count: botsRes.bots.length, working, connected: !botsRes.error, spark: spark(taskCreated, now) },
      tasks: { running: working, open: legacyOpen, spark: spark(taskCreated, now) },
      automations: { active: WORKER_AUTOMATIONS.length + n8nActive, worker: WORKER_AUTOMATIONS.length, n8n: n8nActive, n8nConnected: !!n8n && !n8n.error, runs7: bucket(jobTimes.concat(execTimes), now).weekly.reduce((a, b) => a + b, 0), failed7, spark: spark(jobTimes.concat(execTimes), now) },
      approvals: { waiting },
      ai: { usd: Math.round(usd * 100) / 100, calls: costs.reduce((a, c) => a + c.calls, 0), tokens: costs.reduce((a, c) => a + c.input + c.output, 0), month: new Date(now + BD).toISOString().slice(0, 7) },
    },
    activity: {
      labels: bucketLabels(now),
      completed: bucket(taskDone.concat(jobDone), now),
      agentRuns: bucket(taskCreated, now),
      automationRuns: bucket(jobTimes.concat(execTimes), now),
      dataUpdates: bucket(writeTimes, now),
    },
    costs,
    connections,
    bots: botsRes.bots.slice(0, 12),
    brain: rk.brain,
    icons,
    live,
    tools,
    health_checked_at: health?.checked_at ?? null,
  };
}
export type Overview = Awaited<ReturnType<typeof overview>>;
