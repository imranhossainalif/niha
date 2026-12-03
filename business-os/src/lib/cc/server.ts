// Live host numbers for the Command Center. Inside the Docker container /proc/stat, /proc/meminfo and statfs('/')
// show the whole VPS (no lxcfs), so these are the server's real CPU, RAM and disk, not just this container's.
import { readFile, statfs } from 'node:fs/promises';
import os from 'node:os';
import { prisma } from '../prisma';
import { cfg } from '../config';
import { hostingerVps } from './hostinger';

async function cpuTimes() {
  const line = (await readFile('/proc/stat', 'utf8')).split('\n')[0].trim().split(/\s+/).slice(1).map(Number);
  const idle = line[3] + (line[4] || 0);
  return { idle, total: line.reduce((a, b) => a + b, 0) };
}

/** CPU busy % over a short sample. */
async function cpuPercent(ms = 1000) {
  try {
    const a = await cpuTimes();
    await new Promise((r) => setTimeout(r, ms));
    const b = await cpuTimes();
    const dt = b.total - a.total;
    return dt > 0 ? Math.round((1 - (b.idle - a.idle) / dt) * 1000) / 10 : 0;
  } catch {
    return Math.min(100, Math.round((os.loadavg()[0] / Math.max(1, os.cpus().length)) * 1000) / 10);
  }
}

async function memory() {
  try {
    const t = await readFile('/proc/meminfo', 'utf8');
    const kb = (k: string) => Number(new RegExp('^' + k + ':\\s+(\\d+)', 'm').exec(t)?.[1] || 0) * 1024;
    const total = kb('MemTotal'), avail = kb('MemAvailable');
    return { total, used: total - avail };
  } catch {
    return { total: os.totalmem(), used: os.totalmem() - os.freemem() };
  }
}

async function disk() {
  try {
    const s = await statfs('/');
    const total = s.blocks * s.bsize;
    return { total, used: total - s.bavail * s.bsize };
  } catch { return { total: 0, used: 0 }; }
}

export type Service = { id: string; name: string; status: 'ok' | 'warn' | 'bad' | 'off'; ms: number | null; detail: string };

async function probe(id: string, name: string, url: string, ok = (s: number) => s < 400): Promise<Service> {
  const t = Date.now();
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000), cache: 'no-store', redirect: 'manual' });
    const ms = Date.now() - t;
    return { id, name, ms, status: ok(r.status) ? (ms > 3000 ? 'warn' : 'ok') : 'bad', detail: 'HTTP ' + r.status };
  } catch (e) {
    return { id, name, ms: null, status: 'bad', detail: String((e as Error).message || e).slice(0, 80) };
  }
}

export async function serverStatus() {
  const [cpu, mem, dsk, db, lastJob, n8nUrl, botUrl, hostinger] = await Promise.all([
    cpuPercent(), memory(), disk(),
    (async (): Promise<Service> => {
      const t = Date.now();
      try { await prisma.$queryRaw`SELECT 1`; return { id: 'db', name: 'Database (PostgreSQL)', status: 'ok', ms: Date.now() - t, detail: 'connected' }; }
      catch (e) { return { id: 'db', name: 'Database (PostgreSQL)', status: 'bad', ms: null, detail: String((e as Error).message).slice(0, 80) }; }
    })(),
    prisma.job.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true, kind: true } }),
    cfg('N8N_URL'), cfg('RAKAZO_URL'), hostingerVps(),
  ]);
  const workerAge = lastJob ? Date.now() - lastJob.createdAt.getTime() : Infinity;
  const worker: Service = {
    id: 'worker', name: 'Worker (scheduled jobs)', ms: null,
    status: workerAge < 2 * 3600e3 ? 'ok' : workerAge < 6 * 3600e3 ? 'warn' : 'bad',
    detail: lastJob ? `last job ${lastJob.kind}, ${Math.round(workerAge / 60000)} min ago` : 'no jobs yet',
  };
  const services = [
    { id: 'web', name: 'EasyFounder (os.easyfounder.si)', status: 'ok' as const, ms: 0, detail: 'serving this page' },
    db, worker,
    ...(await Promise.all([
      probe('n8n', 'n8n (automations)', (n8nUrl || 'https://n8n.easyfounder.si').replace(/\/+$/, '') + '/healthz'),
      probe('bots', 'Bot server (bots.easyfounder.si)', (botUrl || 'https://bots.easyfounder.si').replace(/\/+$/, '') + '/'),
    ])),
  ];
  return {
    cpu, cores: os.cpus().length, load: os.loadavg().map((x) => Math.round(x * 100) / 100),
    mem, disk: dsk, uptime: os.uptime(), services, hostinger,
    healthy: services.every((s) => s.status === 'ok'),
  };
}
