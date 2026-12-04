// Job registry + queue. The worker runs scheduled jobs and anything queued in the `jobs` table
// (from Admin, POST /api/inbox/import, or the API).
import { prisma } from '../prisma';
import { importHistory } from '../inbox/process';
import { nuportBackfill, nuportRecompute, nuportRefetch, nuportSync } from './nuport';
import { sheetsSync } from './sheets';
import { backup } from './backup';
import { competitorWeekly, growthWeekly, learningNudge, loanPlan } from './ai_jobs';
import { checkAll } from '../health';
import { webSync } from '../inbox/web';
import { processFile } from '../inbox/files';
import { publishDue, socialIdeas, socialSync } from './social';
import { socialWatch } from '../social/watch';
import { runFlow } from '../agents/flow';

import { sendBrief } from '../cc/brief';
export const JOBS: Record<string, (params: any) => Promise<unknown>> = {
  nuport_sync: () => nuportSync(),
  nuport_backfill: (p) => nuportBackfill({ fromDate: String(p?.from_date || '') }),
  nuport_refetch: (p) => nuportRefetch({ days: Number(p?.days) || 120 }),
  nuport_recompute: (p) => nuportRecompute({ fromDate: String(p?.from_date || '') }),
  sheets_sync: () => sheetsSync(),
  inbox_import: (p) => importHistory(Number(p?.days) || 30),
  backup: () => backup(),
  growth_weekly: (p) => growthWeekly(p?.business || 'kidscare'),
  competitor_weekly: () => competitorWeekly(),
  loan_plan: () => loanPlan(),
  learning_nudge: () => learningNudge(),
  social_publish: () => publishDue(),
  social_sync: (p) => socialSync({ days: Number(p?.days) || 90 }),
  social_watch: () => socialWatch(),
  daily_brief: () => sendBrief('schedule'),
  agent_flow: (p) => runFlow(String(p?.id || '')),
  social_ideas: (p) => socialIdeas(p?.business || 'kidscare'),
  inbox_web_sync: () => webSync(),
  inbox_file: (p) => processFile(String(p?.id || '')),
  health_check: async () => { const h = await checkAll(); return { bad: h.bad, warn: h.warn }; },
};

const running = new Set<string>();

/** Run a job now, recording it in the jobs table. One job of a kind at a time. */
export async function runJob(kind: string, params: unknown = {}, existingId?: string) {
  const fn = JOBS[kind];
  if (!fn) throw new Error('Unknown job ' + kind);
  const id = existingId ?? (await prisma.job.create({ data: { kind, params: params as object, createdBy: 'schedule' } })).id;
  // one at a time per kind — except multi-agent tasks, which are one at a time per task
  const lock = kind === 'agent_flow' ? kind + ':' + String((params as { id?: string })?.id || '') : kind;
  if (running.has(lock)) {
    await prisma.job.update({ where: { id }, data: { status: 'failed', error: 'Already running', finishedAt: new Date() } });
    return;
  }
  running.add(lock);
  await prisma.job.update({ where: { id }, data: { status: 'running', startedAt: new Date() } });
  const t0 = Date.now();
  try {
    const result = await fn(params);
    await prisma.job.update({ where: { id }, data: { status: 'done', result: (result ?? {}) as object, finishedAt: new Date() } });
    console.log(`[job] ${kind} done in ${Math.round((Date.now() - t0) / 1000)}s`, JSON.stringify(result).slice(0, 300));
  } catch (e) {
    const msg = (e as Error).message?.slice(0, 2000) || String(e);
    await prisma.job.update({ where: { id }, data: { status: 'failed', error: msg, finishedAt: new Date() } });
    console.error(`[job] ${kind} failed:`, msg);
  } finally {
    running.delete(lock);
  }
}

/** Pick up queued jobs (claimed atomically so two workers never run the same one). */
export async function drainQueue() {
  for (;;) {
    const rows = await prisma.$queryRaw<{ id: string; kind: string; params: unknown }[]>`
      UPDATE jobs SET status = 'claimed' WHERE id = (SELECT id FROM jobs WHERE status = 'queued' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
      RETURNING id, kind, params`;
    if (!rows[0]) return;
    // multi-agent tasks can take minutes (video): run them alongside, so they never hold up the rest of the queue
    if (rows[0].kind === 'agent_flow') { void runJob(rows[0].kind, rows[0].params, rows[0].id).catch((e) => console.error('[job]', e)); continue; }
    await runJob(rows[0].kind, rows[0].params, rows[0].id).catch((e) => console.error('[job]', e));
  }
}
