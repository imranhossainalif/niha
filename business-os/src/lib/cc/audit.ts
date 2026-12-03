// Audit log: who changed, approved, ran or connected what. New actions are written to audit_log by audit();
// older history is read from the tables that already keep it (API keys, users, settings, manual job runs, bot tasks).
import { prisma } from '../prisma';
import { db } from '../db';
import { SYSTEM, type Principal } from '../access';

export type AuditRow = { at: string; who: string; action: string; target: string; detail?: string; source: string };
const whoOf = (p: Principal | string) => (typeof p === 'string' ? p : p.kind === 'user' ? p.email : 'system');

export async function audit(p: Principal | string, action: string, target: string, detail?: string) {
  await db(SYSTEM).collection('audit_log').add({ at: new Date().toISOString(), who: whoOf(p), action, target: target.slice(0, 200), detail: detail?.slice(0, 400) ?? '' }).catch(() => {});
}

export async function auditHistory(p: Principal, limit = 300): Promise<AuditRow[]> {
  const since = new Date(Date.now() - 90 * 86400e3);
  const [own, keys, users, settings, jobs, tasks] = await Promise.all([
    db(p).collection('audit_log').orderBy('at', 'desc').limit(limit).get().catch(() => []),
    prisma.apiKey.findMany({ select: { name: true, createdAt: true, revokedAt: true, user: { select: { email: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.user.findMany({ select: { email: true, role: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.setting.findMany({ select: { key: true, updatedAt: true, updatedBy: true }, where: { updatedAt: { gte: since } }, orderBy: { updatedAt: 'desc' }, take: 200 }),
    prisma.job.findMany({ where: { createdAt: { gte: since }, createdBy: { not: null } }, select: { kind: true, createdBy: true, createdAt: true, status: true }, orderBy: { createdAt: 'desc' }, take: 200 }),
    db(p).collection('bot_tasks').orderBy('created_at', 'desc').limit(150).get().catch(() => []),
  ]);
  const rows: AuditRow[] = [];
  for (const r of own) { const d = r.data as Record<string, string>; rows.push({ at: d.at, who: d.who, action: d.action, target: d.target, detail: d.detail || undefined, source: 'app' }); }
  for (const k of keys) {
    rows.push({ at: k.createdAt.toISOString(), who: k.user.email, action: 'Created API key', target: k.name, source: 'keys' });
    if (k.revokedAt) rows.push({ at: k.revokedAt.toISOString(), who: k.user.email, action: 'Revoked API key', target: k.name, source: 'keys' });
  }
  for (const u of users) rows.push({ at: u.createdAt.toISOString(), who: 'owner', action: 'Added user', target: `${u.email} (${u.role})`, source: 'users' });
  // setting values are secrets: only the key name is shown, never the value
  for (const s of settings) rows.push({ at: s.updatedAt.toISOString(), who: s.updatedBy || 'system', action: 'Changed setting', target: s.key, source: 'settings' });
  // only jobs a person started; the worker's own schedule (created_by schedule/system/worker) is not an audit event
  for (const j of jobs) if (j.createdBy && j.createdBy.includes('@')) rows.push({ at: j.createdAt.toISOString(), who: j.createdBy, action: 'Ran job', target: j.kind, detail: j.status, source: 'jobs' });
  for (const t of tasks) { const d = t.data as Record<string, string>; if (d.by && d.created_at) rows.push({ at: d.created_at, who: d.by, action: d.team ? 'Gave team task' : 'Gave bot task', target: (d.team ? d.team + ' via ' : '') + d.bot_name, detail: String(d.input || '').split('\n')[0].slice(0, 120), source: 'bots' }); }
  return rows.filter((r) => r.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
