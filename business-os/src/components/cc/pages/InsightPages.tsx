'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, Bot, Zap, AlertTriangle, XCircle, HelpCircle, Info, Users, Wallet, Coins, TrendingUp, Server as ServerIc, Database, ExternalLink, Cpu, MemoryStick, HardDrive, CheckCircle2 } from 'lucide-react';
import { useJson, ago } from './useJson';
import { Badge, BarChart, SBadge } from '../ui';

const statusTone = (s: string) => (['done', 'completed', 'success'].includes(s) ? 'green' : ['failed', 'error'].includes(s) ? 'red' : ['running', 'working', 'queued'].includes(s) ? 'blue' : s === 'needs_input' ? 'amber' : 'grey');
function Head({ title, sub, onRefresh, children }: { title: string; sub: string; onRefresh: () => void; children?: React.ReactNode }) {
  return (
    <div className="cc-head">
      <div><h1>{title}</h1><p><span className="cc-live-dot" />{sub}</p></div>
      <div style={{ display: 'flex', gap: 10 }}>{children}<button className="cc-btn" onClick={onRefresh}><RefreshCw />Refresh</button></div>
    </div>
  );
}
const StatCard = ({ icon: I, l, v, t }: { icon: typeof Bot; l: string; v: string | number; t: string }) => (
  <div className="cc-card cc-stat"><div className={'cc-stat-ic t-' + t}><I strokeWidth={1.8} /></div><div><div className="cc-stat-l">{l}</div><div className="cc-stat-v">{v}</div></div></div>
);

// ---------------- Logs
type LogRow = { id: string; source: 'automation' | 'agent'; name: string; event: string; status: string; at: string; duration_s: number | null };
export function LogsClient() {
  const r = useJson<{ rows: LogRow[] }>('/api/cc/insights?view=logs', 20000);
  const [f, setF] = useState<'all' | 'agent' | 'automation' | 'failed'>('all');
  const [q, setQ] = useState('');
  const rows = useMemo(() => (r.data?.rows ?? []).filter((x) => (f === 'all' || (f === 'failed' ? ['failed', 'error'].includes(x.status) : x.source === f)) && (!q || (x.name + ' ' + x.event).toLowerCase().includes(q.toLowerCase()))), [r.data, f, q]);
  return (
    <>
      <Head title="Logs" sub="Every bot task and server job, newest first. Refreshes every 20 s." onRefresh={r.load} />
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="cc-tabs">{(['all', 'agent', 'automation', 'failed'] as const).map((k) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{{ all: 'All', agent: 'Agents', automation: 'Automations', failed: 'Failed' }[k]}</button>)}</div>
        <label className="cc-search" style={{ boxShadow: 'none', maxWidth: 320 }}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter…" /></label>
      </div>
      {r.error && <div className="cc-empty">{r.error}</div>}
      <section className="cc-card">
        {r.data && rows.length === 0 && <div className="cc-empty">Nothing to show.</div>}
        <table className="cc-table">
          <thead><tr><th>Time</th><th>Source</th><th>Event</th><th className="num">Took</th><th>Status</th></tr></thead>
          <tbody>
            {rows.slice(0, 300).map((x) => (
              <tr key={x.id}>
                <td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>{new Date(x.at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}<div className="cc-row-s">{ago(x.at)}</div></td>
                <td><div style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 600 }}>{x.source === 'agent' ? <Bot size={15} /> : <Zap size={15} />}{x.name}</div></td>
                <td className="cc-muted" style={{ fontSize: 13, maxWidth: 460, wordBreak: 'break-word' }}>{x.event}</td>
                <td className="num" style={{ fontSize: 13 }}>{x.duration_s === null ? '—' : x.duration_s < 90 ? x.duration_s + 's' : Math.round(x.duration_s / 60) + 'm'}</td>
                <td><Badge tone={statusTone(x.status) as 'green'} dot>{x.status.replace('_', ' ')}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

// ---------------- Cost & Usage
type Usage = { months: { month: string; usd: number; calls: number; tokens: number; models: { model: string; calls: number; input: number; output: number; usd: number }[] }[]; bots: { bot: string; tasks: number; done: number; failed: number }[] };
export function UsageClient() {
  const r = useJson<Usage>('/api/cc/insights?view=usage', 60000);
  const m = r.data?.months ?? [];
  const cur = m[m.length - 1];
  const prev = m[m.length - 2];
  return (
    <>
      <Head title="Cost & Usage" sub="EasyFounder's own Claude usage by month, and work done by each bot." onRefresh={r.load} />
      {r.error && <div className="cc-empty">{r.error}</div>}
      <div className="cc-g4">
        <StatCard icon={Wallet} l={'This month (est.)'} v={cur ? '$' + cur.usd.toFixed(2) : '$0.00'} t="grey" />
        <StatCard icon={TrendingUp} l="vs last month" v={cur && prev && prev.usd > 0 ? (cur.usd >= prev.usd ? '+' : '') + Math.round(((cur.usd - prev.usd) / prev.usd) * 100) + '%' : '—'} t="amber" />
        <StatCard icon={Zap} l="Claude calls" v={cur?.calls ?? 0} t="blue" />
        <StatCard icon={Coins} l="Tokens" v={cur ? (cur.tokens / 1000).toFixed(0) + 'k' : '0'} t="violet" />
      </div>
      <div className="cc-g2">
        <section className="cc-card"><div className="cc-card-head"><h2>Cost by month ($)</h2></div>
          {m.length ? <BarChart data={m.slice(-8).map((x) => ({ label: x.month.slice(2), v: x.usd }))} color="#e9a17f" /> : <div className="cc-empty">No usage recorded yet.</div>}
        </section>
        <section className="cc-card"><div className="cc-card-head"><h2>This month by model</h2></div>
          {cur?.models.length ? (
            <table className="cc-table"><thead><tr><th>Model</th><th className="num">Calls</th><th className="num">In</th><th className="num">Out</th><th className="num">$ est.</th></tr></thead>
              <tbody>{cur.models.map((x) => <tr key={x.model}><td><b>{x.model}</b></td><td className="num">{x.calls}</td><td className="num">{(x.input / 1000).toFixed(0)}k</td><td className="num">{(x.output / 1000).toFixed(0)}k</td><td className="num">${x.usd.toFixed(2)}</td></tr>)}</tbody></table>
          ) : <div className="cc-empty">No Claude calls this month.</div>}
        </section>
      </div>
      <section className="cc-card"><div className="cc-card-head"><h2>Work by bot</h2><span className="cc-muted" style={{ fontSize: 13 }}>tasks given from the Command Center</span></div>
        {r.data?.bots.length ? (
          <table className="cc-table"><thead><tr><th>Bot</th><th className="num">Tasks</th><th className="num">Done</th><th className="num">Failed</th></tr></thead>
            <tbody>{r.data.bots.map((b) => <tr key={b.bot}><td><b>{b.bot}</b></td><td className="num">{b.tasks}</td><td className="num">{b.done}</td><td className="num">{b.failed}</td></tr>)}</tbody></table>
        ) : <div className="cc-empty">No bot tasks yet.</div>}
        <div className="cc-row-s" style={{ marginTop: 10 }}>FACT: tokens are counted on every Claude call EasyFounder makes. HYPOTHESIS: $ uses Anthropic list prices. Bots' own model bills (DeepSeek, OpenAI…) are on each provider's dashboard.</div>
      </section>
    </>
  );
}

// ---------------- Notifications
type Note = { level: 'action' | 'error' | 'warn' | 'info'; title: string; detail: string; at: string; href: string };
export function NotificationsClient() {
  const r = useJson<{ items: Note[] }>('/api/cc/insights?view=notifications', 30000);
  const ic = { action: <HelpCircle size={18} color="var(--cc-amber)" />, error: <XCircle size={18} color="var(--cc-red)" />, warn: <AlertTriangle size={18} color="var(--cc-amber)" />, info: <Info size={18} /> };
  return (
    <>
      <Head title="Notifications" sub="Things that need you: bot questions, failures and connection problems." onRefresh={r.load} />
      {r.error && <div className="cc-empty">{r.error}</div>}
      <section className="cc-card">
        {r.data?.items.length === 0 && <div className="cc-empty"><CheckCircle2 size={18} style={{ verticalAlign: -3 }} /> All clear.</div>}
        {r.data?.items.map((n, i) => (
          <Link key={i} href={n.href} className="cc-row" style={{ alignItems: 'flex-start' }}>
            <span style={{ marginTop: 2 }}>{ic[n.level]}</span>
            <div style={{ flex: 1, minWidth: 0 }}><div className="cc-row-t">{n.title}</div><div className="cc-row-s" style={{ wordBreak: 'break-word' }}>{n.detail}</div></div>
            <span className="cc-row-s" style={{ whiteSpace: 'nowrap' }}>{ago(n.at)}</span>
          </Link>
        ))}
      </section>
    </>
  );
}

// ---------------- Team
type Member = { id: string; email: string; name: string | null; role: string; businesses: string[]; active: boolean; since: string; api_keys: number };
export function TeamClient() {
  const r = useJson<{ users: Member[] }>('/api/cc/insights?view=team');
  return (
    <>
      <Head title="Team" sub="Who can use EasyFounder and which workspaces they see." onRefresh={r.load}><Link href="/admin" className="cc-btn dark"><Users />Add / edit in Admin</Link></Head>
      {r.error && <div className="cc-empty">{r.error}</div>}
      <section className="cc-card">
        <table className="cc-table">
          <thead><tr><th>Member</th><th>Role</th><th>Workspaces</th><th className="num">API keys</th><th>Since</th><th>Status</th></tr></thead>
          <tbody>{r.data?.users.map((u) => (
            <tr key={u.id}><td><b>{u.name || u.email.split('@')[0]}</b><div className="cc-row-s">{u.email}</div></td><td><Badge tone={u.role === 'owner' ? 'violet' : u.role === 'admin' ? 'blue' : 'grey'}>{u.role}</Badge></td>
              <td className="cc-muted" style={{ fontSize: 13 }}>{u.role === 'staff' ? u.businesses.join(', ') || '—' : 'All'}</td><td className="num">{u.api_keys}</td><td className="cc-muted" style={{ fontSize: 13 }}>{new Date(u.since).toLocaleDateString('en-GB')}</td>
              <td><SBadge s={u.active ? 'Active' : 'Paused'} dot /></td></tr>
          ))}</tbody>
        </table>
      </section>
    </>
  );
}

// ---------------- Servers
type HV = { vm: { id: number; hostname: string; state: string; plan: string | null; cpus: number | null; memory_mb: number | null; disk_mb: number | null; ip: string | null }; latest: { at: string | null; cpu: number | null; ram_mb: number | null; disk_gb: number | null; uptime_s: number | null; in_bytes: number | null; out_bytes: number | null }; series: { t: number; cpu: number | null; ram_mb: number | null }[] };
type Srv = { hostinger?: HV | { error: string } | null; cpu: number; cores: number; load: number[]; mem: { total: number; used: number }; disk: { total: number; used: number }; uptime: number; healthy: boolean; services: { id: string; name: string; status: 'ok' | 'warn' | 'bad' | 'off'; ms: number | null; detail: string }[] };
const gb = (b: number) => (b / 1024 ** 3).toFixed(1);
export function ServersClient() {
  const r = useJson<Srv>('/api/cc/server', 5000);
  const [hist, setHist] = useState<{ cpu: number; ram: number }[]>([]);
  const s = r.data;
  useEffect(() => { if (s) setHist((h) => [...h.slice(-59), { cpu: s.cpu, ram: (s.mem.used / s.mem.total) * 100 }]); }, [s]);
  const line = (k: 'cpu' | 'ram', color: string) => {
    const W = 600, H = 120;
    if (hist.length < 2) return null;
    const d = hist.map((p, i) => `${i ? 'L' : 'M'}${(i / 59) * W},${H - (p[k] / 100) * H}`).join(' ');
    return <path d={d} fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" />;
  };
  return (
    <>
      <Head title="Servers" sub="Hostinger VPS (Dokploy). Live, every 5 seconds." onRefresh={r.load}><a className="cc-btn dark" href="http://189.31.42.82:3000" target="_blank" rel="noreferrer"><ExternalLink />Open Dokploy</a></Head>
      {r.error && <div className="cc-empty">{r.error}</div>}
      <div className="cc-g4">
        <StatCard icon={Cpu} l={`CPU now · ${s?.cores ?? '…'} cores`} v={s ? s.cpu.toFixed(0) + '%' : '…'} t="green" />
        <StatCard icon={MemoryStick} l="RAM" v={s ? `${gb(s.mem.used)} / ${gb(s.mem.total)} GB` : '…'} t="blue" />
        <StatCard icon={HardDrive} l="Disk" v={s ? `${gb(s.disk.used)} / ${gb(s.disk.total)} GB` : '…'} t="violet" />
        <StatCard icon={ServerIc} l="Uptime" v={s ? `${Math.floor(s.uptime / 86400)}d ${Math.floor((s.uptime % 86400) / 3600)}h` : '…'} t="grey" />
      </div>
      <HostingerCard h={s?.hostinger} />
      <div className="cc-split-r">
        <section className="cc-card"><div className="cc-card-head"><h2>CPU & RAM (live, last 5 min)</h2><div style={{ display: 'flex', gap: 12, fontSize: 12.5 }}><span><b style={{ color: '#3fae5c' }}>●</b> CPU</span><span><b style={{ color: '#3266d6' }}>●</b> RAM</span></div></div>
          <svg viewBox="0 0 600 120" style={{ width: '100%', height: 'auto', background: 'var(--cc-soft)', borderRadius: 12 }} preserveAspectRatio="none">
            {[25, 50, 75].map((g) => <line key={g} x1="0" x2="600" y1={120 - g * 1.2} y2={120 - g * 1.2} stroke="var(--cc-line)" strokeDasharray="3 4" />)}
            {line('ram', '#3266d6')}{line('cpu', '#3fae5c')}
          </svg>
          <div className="cc-row-s" style={{ marginTop: 6 }}>Load average: {s?.load.join(' · ')} · RAM above ~85% means the bot computer or a site may slow down — time to upgrade the VPS.</div>
        </section>
        <section className="cc-card"><div className="cc-card-head"><h2>Services</h2>{s && <Badge tone={s.healthy ? 'green' : 'amber'} dot>{s.healthy ? 'All online' : 'Check'}</Badge>}</div>
          {s?.services.map((x) => (
            <div key={x.id} className="cc-row" style={{ padding: '9px 4px' }}>{x.id === 'db' ? <Database size={16} /> : <ServerIc size={16} />}
              <div style={{ flex: 1 }}><div style={{ fontWeight: 600, fontSize: 13.5 }}>{x.name}</div><div className="cc-row-s">{x.detail}{x.ms ? ` · ${x.ms} ms` : ''}</div></div>
              <Badge tone={x.status === 'ok' ? 'green' : x.status === 'warn' ? 'amber' : x.status === 'bad' ? 'red' : 'grey'} dot>{x.status === 'ok' ? 'Online' : x.status === 'warn' ? 'Slow' : x.status === 'bad' ? 'Down' : 'Off'}</Badge></div>
          ))}
        </section>
      </div>
    </>
  );
}

function HostingerCard({ h }: { h: HV | { error: string } | null | undefined }) {
  if (h === undefined) return null;
  if (h === null) return (
    <section className="cc-card" style={{ background: 'var(--cc-amber-soft)', borderColor: '#f0d49a' }}>
      <b>Hostinger er hisab ekhono connect kora nai.</b>
      <div className="cc-row-s" style={{ marginTop: 6 }}>hPanel → VPS → <b>API</b> (left menu) → Generate token → copy → <Link href="/admin" style={{ textDecoration: 'underline' }}>Admin → Integrations → Hostinger VPS</Link> e paste kore Save. Tahole hPanel er moto CPU/RAM/disk/traffic ekhane dekhabe.</div>
    </section>
  );
  if ('error' in h) return <section className="cc-card"><b>Hostinger API</b><div className="cc-row-s" style={{ color: 'var(--cc-red)', marginTop: 6 }}>{h.error}</div></section>;
  const W = 600, H = 140, n = h.series.length;
  const x = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * W);
  const memMax = h.vm.memory_mb || Math.max(1, ...h.series.map((p) => p.ram_mb ?? 0));
  const path = (f: (p: HV['series'][number]) => number | null) => h.series.map((p, i) => { const v = f(p); return v === null ? '' : `${i && h.series[i - 1] && f(h.series[i - 1]) !== null ? 'L' : 'M'}${x(i)},${H - (Math.min(100, v) / 100) * H}`; }).join(' ');
  const mb = (b: number | null) => (b === null ? '—' : b > 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : (b / 1048576).toFixed(0) + ' MB');
  return (
    <section className="cc-card">
      <div className="cc-card-head">
        <div><h2>Hostinger · {h.vm.plan ?? h.vm.hostname}</h2><div className="cc-row-s">{h.vm.hostname} · {h.vm.ip ?? ''} · {h.vm.cpus ?? '?'} vCPU · {h.vm.memory_mb ? (h.vm.memory_mb / 1024).toFixed(0) + ' GB RAM' : ''} · {h.vm.disk_mb ? (h.vm.disk_mb / 1024).toFixed(0) + ' GB disk' : ''}</div></div>
        <Badge tone={h.vm.state === 'running' ? 'green' : 'amber'} dot>{h.vm.state}</Badge>
      </div>
      <div className="cc-g4" style={{ marginBottom: 12 }}>
        {[['CPU', h.latest.cpu !== null ? h.latest.cpu + '%' : '—'], ['RAM', h.latest.ram_mb !== null ? (h.latest.ram_mb / 1024).toFixed(1) + ' GB' : '—'], ['Disk', h.latest.disk_gb !== null ? h.latest.disk_gb + ' GB' : '—'], ['Traffic in / out', mb(h.latest.in_bytes) + ' / ' + mb(h.latest.out_bytes)]].map(([k, v]) => (
          <div key={k} style={{ background: 'var(--cc-soft)', borderRadius: 12, padding: '10px 12px' }}><div className="cc-row-s">{k}</div><b style={{ fontSize: 18 }}>{v}</b></div>
        ))}
      </div>
      <div className="cc-row-s" style={{ marginBottom: 6 }}>Last 24 hours (Hostinger) · <b style={{ color: '#3fae5c' }}>CPU %</b> · <b style={{ color: '#3266d6' }}>RAM % of plan</b> · data {ago(h.latest.at)}</div>
      {n > 1 ? (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', background: 'var(--cc-soft)', borderRadius: 12 }} preserveAspectRatio="none">
          {[25, 50, 75].map((g) => <line key={g} x1="0" x2={W} y1={H - (g / 100) * H} y2={H - (g / 100) * H} stroke="var(--cc-line)" strokeDasharray="3 4" />)}
          <path d={path((p) => (p.ram_mb === null ? null : (p.ram_mb / memMax) * 100))} fill="none" stroke="#3266d6" strokeWidth="2.2" />
          <path d={path((p) => p.cpu)} fill="none" stroke="#3fae5c" strokeWidth="2.2" />
        </svg>
      ) : <div className="cc-empty">Hostinger ekhono kono data pathay nai.</div>}
    </section>
  );
}
