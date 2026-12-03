// Automations = the worker's own schedule (worker/index.ts) + n8n workflows. Live run history from the jobs table
// and n8n executions. n8n workflows can be switched on/off from here (n8n public API).
import { prisma } from '../prisma';
import { cfg } from '../config';
import { bucket, bucketLabels } from './overview';

// Keep in step with worker/index.ts.
export const WORKER_SCHEDULE = [
  { kind: 'nuport_sync', name: 'Nuport order sync', when: 'Daily 08:50, 13:50, 20:50', desc: 'Kids Care orders from Nuport → sales_daily', needs: 'NUPORT_API_KEY' },
  { kind: 'sheets_sync', name: 'Google Sheets sync', when: 'Daily 08:55, 13:55, 20:55', desc: 'Call system / sales team sheets', needs: 'Service account' },
  { kind: 'backup', name: 'Database backup', when: 'Daily 03:10', desc: 'pg_dump to the backups volume', needs: '' },
  { kind: 'inbox_web_sync', name: 'Website re-read (InboxPilot)', when: 'Daily 06:30', desc: 'AI re-reads the website + shop prices', needs: '' },
  { kind: 'health_check', name: 'Connection health check', when: 'Every hour at :17', desc: 'Checks every API and service', needs: '' },
  { kind: 'social_sync', name: 'Social media sync', when: 'Every 3 hours', desc: 'Posts, insights, followers, competitors', needs: '' },
  { kind: 'social_watch', name: 'Social watchdog', when: 'Every 15 minutes', desc: 'Account login check, next-3-hour pre-flight, overdue/failed post alerts → n8n', needs: '' },
  { kind: 'social_publish', name: 'Scheduled posts', when: 'Every minute (when due)', desc: 'Publishes scheduled social posts', needs: '' },
  { kind: 'social_ideas', name: 'AI social plan', when: 'Wed + Sat 07:35', desc: 'Claude plans Kids Care posts', needs: 'ANTHROPIC_API_KEY' },
  { kind: 'growth_weekly', name: 'Weekly growth report', when: 'Sat 11:47 (AI_JOBS=on)', desc: 'Kids Care growth engine', needs: 'AI_JOBS' },
  { kind: 'competitor_weekly', name: 'Competitor research', when: 'Sat 09:41 (AI_JOBS=on)', desc: 'Weekly competitor scan', needs: 'AI_JOBS' },
] as const;

export async function n8n() {
  const key = await cfg('N8N_API_KEY');
  const base = ((await cfg('N8N_URL')) || 'https://n8n.easyfounder.si').replace(/\/+$/, '');
  return { key, base };
}
export async function n8nCall(path: string, init: RequestInit = {}) {
  const { key, base } = await n8n();
  if (!key) throw Object.assign(new Error('n8n API key nei (Admin → Integrations → n8n)'), { status: 400, code: 'not_configured' });
  const r = await fetch(base + path, { ...init, headers: { 'X-N8N-API-KEY': key, accept: 'application/json', 'content-type': 'application/json' }, signal: AbortSignal.timeout(10000), cache: 'no-store' });
  if (!r.ok) throw Object.assign(new Error('n8n ' + r.status + ': ' + (await r.text()).slice(0, 200)), { status: 502, code: 'n8n_error' });
  return r.json();
}

export async function setWorkflowActive(id: string, active: boolean) {
  return n8nCall(`/api/v1/workflows/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`, { method: 'POST' });
}

export async function automations() {
  const now = Date.now();
  const since = new Date(now - 31 * 86400e3);
  const jobs = await prisma.job.findMany({ where: { createdAt: { gte: since } }, select: { id: true, kind: true, status: true, createdAt: true, startedAt: true, finishedAt: true, error: true }, orderBy: { createdAt: 'desc' }, take: 5000 });
  const { key, base } = await n8n();
  let wf: { id: string; name: string; active: boolean; updatedAt?: string }[] = [];
  let ex: { id: string; workflowId: string; status?: string; startedAt: string; stoppedAt?: string }[] = [];
  let n8nError: string | null = null;
  if (key) {
    try {
      wf = ((await n8nCall('/api/v1/workflows?limit=250')) as { data: typeof wf }).data;
      ex = ((await n8nCall('/api/v1/executions?limit=250')) as { data: typeof ex }).data;
    } catch (e) { n8nError = String((e as Error).message); }
  }
  const worker = WORKER_SCHEDULE.map((s) => {
    const mine = jobs.filter((j) => j.kind === s.kind);
    const last = mine[0];
    const w7 = mine.filter((j) => j.createdAt.getTime() > now - 7 * 86400e3);
    return {
      ...s, last_at: last ? (last.finishedAt ?? last.createdAt).toISOString() : null, last_status: last?.status ?? null,
      last_error: last?.status === 'failed' ? last.error : null, runs7: w7.length,
      failed7: w7.filter((j) => j.status === 'failed' && j.error !== 'Worker restarted').length,
      avg_s: (() => { const d = w7.filter((j) => j.startedAt && j.finishedAt).map((j) => (j.finishedAt!.getTime() - j.startedAt!.getTime()) / 1000); return d.length ? Math.round(d.reduce((a, b) => a + b, 0) / d.length) : null; })(),
    };
  });
  const workflows = wf.map((w) => {
    const mine = ex.filter((e) => e.workflowId === w.id);
    return { id: w.id, name: w.name, active: w.active, last_at: mine[0]?.startedAt ?? null, last_status: mine[0]?.status ?? null, runs: mine.length, failed: mine.filter((e) => e.status === 'error').length, url: `${base}/workflow/${w.id}` };
  });
  const times = jobs.map((j) => j.createdAt.getTime()).concat(ex.map((e) => new Date(e.startedAt).getTime()));
  const failures = [
    ...jobs.filter((j) => j.status === 'failed' && j.error !== 'Worker restarted').slice(0, 10).map((j) => ({ name: WORKER_SCHEDULE.find((s) => s.kind === j.kind)?.name ?? j.kind, error: String(j.error || '').slice(0, 160), at: (j.finishedAt ?? j.createdAt).toISOString() })),
    ...ex.filter((e) => e.status === 'error').slice(0, 10).map((e) => ({ name: 'n8n: ' + (wf.find((w) => w.id === e.workflowId)?.name ?? e.workflowId), error: 'execution ' + e.id + ' failed', at: e.stoppedAt || e.startedAt })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  const week = bucket(times, now).weekly;
  return {
    worker, workflows, n8n: { connected: !!key && !n8nError, configured: !!key, error: n8nError, url: base },
    stats: { active: worker.length + workflows.filter((w) => w.active).length, runs7: week.reduce((a, b) => a + b, 0), failed7: worker.reduce((a, w) => a + w.failed7, 0) + ex.filter((e) => e.status === 'error' && new Date(e.startedAt).getTime() > now - 7 * 86400e3).length },
    week: { labels: bucketLabels(now).weekly, data: week },
    failures,
  };
}
export type Automations = Awaited<ReturnType<typeof automations>>;
