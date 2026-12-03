// VPS numbers straight from Hostinger's API (the same source as hPanel): plan size, state and the metrics series.
// Token: Admin → Integrations → Hostinger VPS. 60 s cache so the dashboard's polling does not hit their rate limit.
import { cfg } from '../config';

const API = 'https://developers.hostinger.com/api/vps/v1';
const SERVER_IP = '189.31.42.82';

type Metric = { unit?: string; usage?: Record<string, number> };
export type HostingerVps = {
  vm: { id: number; hostname: string; state: string; plan: string | null; cpus: number | null; memory_mb: number | null; disk_mb: number | null; ip: string | null };
  latest: { at: string | null; cpu: number | null; ram_mb: number | null; disk_gb: number | null; uptime_s: number | null; in_bytes: number | null; out_bytes: number | null };
  series: { t: number; cpu: number | null; ram_mb: number | null }[];
  error?: undefined;
};

let cache: { at: number; key: string; data: HostingerVps | { error: string } } | null = null;

const toMb = (m: Metric | undefined, v: number) => (/^b/i.test(m?.unit || '') ? v / 1048576 : /^kb/i.test(m?.unit || '') ? v / 1024 : /^gb/i.test(m?.unit || '') ? v * 1024 : v);
const toGb = (m: Metric | undefined, v: number) => (/^b/i.test(m?.unit || '') ? v / 1073741824 : /^mb/i.test(m?.unit || '') ? v / 1024 : v);
const last = (m: Metric | undefined): [number, number] | null => {
  const e = Object.entries(m?.usage ?? {}).map(([k, v]) => [Number(k), Number(v)] as [number, number]).filter(([, v]) => Number.isFinite(v)).sort((a, b) => a[0] - b[0]);
  return e.length ? e[e.length - 1] : null;
};

/** null when no token is set; {error} when Hostinger refuses. */
export async function hostingerVps(): Promise<HostingerVps | { error: string } | null> {
  const token = await cfg('HOSTINGER_API_TOKEN');
  if (!token) return null;
  if (cache && cache.key === token.slice(-6) && Date.now() - cache.at < 60e3) return cache.data;
  const get = async (path: string) => {
    const r = await fetch(API + path, { headers: { authorization: 'Bearer ' + token, accept: 'application/json' }, signal: AbortSignal.timeout(12000), cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('Hostinger ' + r.status + ': ' + ((j as { message?: string }).message || ''));
    return j;
  };
  let data: HostingerVps | { error: string };
  try {
    const list = (await get('/virtual-machines')) as Record<string, unknown>[] | { data?: Record<string, unknown>[] };
    const vms = Array.isArray(list) ? list : list.data ?? [];
    const want = await cfg('HOSTINGER_VM_ID');
    const ipOf = (v: Record<string, unknown>) => {
      const a = v.ipv4 as { address?: string }[] | string | undefined;
      return Array.isArray(a) ? a[0]?.address ?? null : typeof a === 'string' ? a : null;
    };
    const vm = vms.find((v) => want && String(v.id) === want) ?? vms.find((v) => ipOf(v) === SERVER_IP || JSON.stringify(v).includes(SERVER_IP)) ?? vms[0];
    if (!vm) throw new Error('No VPS found on this Hostinger account');
    const to = new Date();
    const from = new Date(to.getTime() - 24 * 3600e3);
    const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
    const m = (await get(`/virtual-machines/${vm.id}/metrics?date_from=${encodeURIComponent(iso(from))}&date_to=${encodeURIComponent(iso(to))}`)) as Record<string, Metric>;
    const cpuL = last(m.cpu_usage), ramL = last(m.ram_usage), diskL = last(m.disk_space), upL = last(m.uptime), inL = last(m.incoming_traffic), outL = last(m.outgoing_traffic);
    const ts = Array.from(new Set([...Object.keys(m.cpu_usage?.usage ?? {}), ...Object.keys(m.ram_usage?.usage ?? {})])).map(Number).sort((a, b) => a - b);
    data = {
      vm: {
        id: Number(vm.id), hostname: String(vm.hostname ?? ''), state: String(vm.state ?? 'unknown'),
        plan: (vm.plan as string) ?? null, cpus: Number(vm.cpus) || null, memory_mb: Number(vm.memory) || null, disk_mb: Number(vm.disk) || null, ip: ipOf(vm),
      },
      latest: {
        at: cpuL ? new Date(cpuL[0] * 1000).toISOString() : null,
        cpu: cpuL ? Math.round(cpuL[1] * 10) / 10 : null,
        ram_mb: ramL ? Math.round(toMb(m.ram_usage, ramL[1])) : null,
        disk_gb: diskL ? Math.round(toGb(m.disk_space, diskL[1]) * 10) / 10 : null,
        uptime_s: upL ? upL[1] : null, in_bytes: inL ? inL[1] : null, out_bytes: outL ? outL[1] : null,
      },
      series: ts.map((t) => ({ t: t * 1000, cpu: m.cpu_usage?.usage?.[t] ?? null, ram_mb: m.ram_usage?.usage?.[t] != null ? Math.round(toMb(m.ram_usage, m.ram_usage.usage[t])) : null })),
    };
  } catch (e) {
    data = { error: String((e as Error).message) };
  }
  cache = { at: Date.now(), key: token.slice(-6), data };
  return data;
}
