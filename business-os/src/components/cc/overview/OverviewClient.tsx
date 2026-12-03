'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bot, ListChecks, Zap, ShieldCheck, Wallet, Plus, Upload, Workflow, Activity, Server as ServerIc, RefreshCw, MessageSquare, AlertTriangle, Database, CheckCircle2 } from 'lucide-react';
import type { Overview } from '@/lib/cc/overview';
import { ActivityChart } from './ActivityChart';
import { ConnectionMap, ConnectionList } from './ConnectionMap';
import { Spark, Donut, Badge } from '../ui';

type HVps = { vm: { id: number; hostname: string; state: string; plan: string | null; cpus: number | null; memory_mb: number | null; disk_mb: number | null }; latest: { at: string | null; cpu: number | null; ram_mb: number | null; disk_gb: number | null; uptime_s: number | null } } | { error: string } | null;
type Server = {
  hostinger?: HVps;
  cpu: number; cores: number; load: number[]; mem: { total: number; used: number }; disk: { total: number; used: number }; uptime: number; healthy: boolean;
  services: { id: string; name: string; status: 'ok' | 'warn' | 'bad' | 'off'; ms: number | null; detail: string }[];
};
const TONE = { ok: 'green', warn: 'amber', bad: 'red', off: 'grey' } as const;
const gb = (b: number) => (b / 1024 ** 3).toFixed(b > 100 * 1024 ** 3 ? 0 : 1);
const ago = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago';
};
const MODEL_COLORS = ['#d97757', '#e9a17f', '#b85c3c', '#f2c4ae', '#8a4128'];

function useJson<T>(url: string, everyMs: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [at, setAt] = useState<number>(0);
  const load = useCallback(async () => {
    try {
      const r = await fetch(url, { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error?.message || 'HTTP ' + r.status);
      setData(j); setError(null); setAt(Date.now());
    } catch (e) { setError(String((e as Error).message)); }
  }, [url]);
  useEffect(() => { load(); const t = setInterval(load, everyMs); return () => clearInterval(t); }, [load, everyMs]);
  return { data, error, at, load };
}

function Gauge({ v, label, sub, color }: { v: number; label: string; sub: string; color: string }) {
  const c = Math.PI * 46;
  const warn = v >= 85 ? 'var(--cc-red)' : v >= 70 ? 'var(--cc-amber)' : color;
  return (
    <div style={{ textAlign: 'center', minWidth: 110 }}>
      <svg width="120" height="70" viewBox="0 0 120 70" aria-hidden>
        <path d="M14 62 A46 46 0 0 1 106 62" fill="none" stroke="var(--cc-soft)" strokeWidth="9" strokeLinecap="round" />
        <path d="M14 62 A46 46 0 0 1 106 62" fill="none" stroke={warn} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(Math.min(100, v) / 100) * c} ${c}`} style={{ transition: 'stroke-dasharray .8s ease, stroke .3s' }} />
      </svg>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: -26 }}>{Math.round(v)}%</div>
      <div style={{ fontSize: 13, fontWeight: 600 }}>{label}</div>
      <div className="cc-muted" style={{ fontSize: 11.5 }}>{sub}</div>
    </div>
  );
}

function Stat({ href, icon: Icon, label, value, sub, tone, spark }: { href: string; icon: typeof Bot; label: string; value: string; sub: string; tone: string; spark?: number[] }) {
  return (
    <Link href={href} className="cc-card cc-stat" style={{ transition: 'transform .15s, box-shadow .15s' }}>
      <div className={'cc-stat-ic t-' + tone}><Icon strokeWidth={1.8} /></div>
      <div style={{ minWidth: 0 }}>
        <div className="cc-stat-l">{label}</div>
        <div className="cc-stat-v">{value}</div>
        <div className="cc-muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>
      </div>
      {spark && spark.some((x) => x > 0) && <Spark data={spark} tone={tone as 'green'} />}
    </Link>
  );
}

export function OverviewClient() {
  const ov = useJson<Overview>('/api/cc/overview', 30000);
  const sv = useJson<Server>('/api/cc/server', 10000);
  const [range, setRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [checking, setChecking] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 5000); return () => clearInterval(t); }, []);
  const d = ov.data;
  const s = sv.data;
  const hv = s?.hostinger && !('error' in s.hostinger) ? s.hostinger : null;
  const hvErr = s?.hostinger && 'error' in s.hostinger ? s.hostinger.error : null;

  const runChecks = async () => {
    setChecking(true);
    try { await fetch('/api/health', { method: 'POST' }); await ov.load(); } finally { setChecking(false); }
  };

  return (
    <>
      <div className="cc-head">
        <div>
          <h1>Command Center</h1>
          <p><span className="cc-live-dot" />Live · updated {ov.at ? ago(new Date(ov.at).toISOString()) : '…'}{ov.error && <span style={{ color: 'var(--cc-red)' }}> · {ov.error}</span>}</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="cc-btn" onClick={() => { ov.load(); sv.load(); }}><RefreshCw />Refresh</button>
          <Link href="/tasks" className="cc-btn dark"><Plus />New Task</Link>
        </div>
      </div>

      <div className="cc-g4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
        <Stat href="/agents" icon={Bot} label="Active Agents" tone="green" value={d ? String(d.stats.agents.count) : '…'}
          sub={!d ? '' : d.stats.agents.connected ? `${d.stats.agents.working} working now` : 'bot server key not added'} spark={d?.stats.agents.spark} />
        <Stat href="/tasks" icon={ListChecks} label="Tasks Running" tone="blue" value={d ? String(d.stats.tasks.running) : '…'}
          sub={d ? `${d.stats.tasks.open} open in Task list` : ''} spark={d?.stats.tasks.spark} />
        <Stat href="/automations" icon={Zap} label="Automations" tone="violet" value={d ? String(d.stats.automations.active) : '…'}
          sub={d ? `${d.stats.automations.runs7} runs · ${d.stats.automations.failed7} failed (7d)` : ''} spark={d?.stats.automations.spark} />
        <Stat href="/tasks" icon={ShieldCheck} label="Waiting for you" tone="amber" value={d ? String(d.stats.approvals.waiting) : '…'}
          sub="bots asking a question" />
        <Stat href="/usage" icon={Wallet} label={'Claude cost · ' + (d?.stats.ai.month ?? '')} tone="grey" value={d ? '$' + d.stats.ai.usd.toFixed(2) : '…'}
          sub={d ? `${d.stats.ai.calls} calls · ${(d.stats.ai.tokens / 1000).toFixed(0)}k tokens (est.)` : ''} />
      </div>

      <div className="cc-split-r">
        <section className="cc-card">
          <div className="cc-card-head">
            <div><h2>Agent Activity</h2><div className="cc-row-s">{range === 'daily' ? 'Today by hour' : range === 'weekly' ? 'Last 7 days' : 'Last 30 days'} · Asia/Dhaka</div></div>
            <div className="cc-tabs plain">{(['daily', 'weekly', 'monthly'] as const).map((r) => <button key={r} className={range === r ? 'on' : ''} onClick={() => setRange(r)}>{r[0].toUpperCase() + r.slice(1)}</button>)}</div>
          </div>
          {d ? (
            <ActivityChart labels={d.activity.labels[range]} series={[
              { key: 'done', label: 'Tasks completed', color: '#22a55a', data: d.activity.completed[range] },
              { key: 'agent', label: 'Agent runs', color: '#3266d6', data: d.activity.agentRuns[range] },
              { key: 'auto', label: 'Automation runs', color: '#8b6ef0', data: d.activity.automationRuns[range] },
              { key: 'data', label: 'Data updates', color: '#e0a613', data: d.activity.dataUpdates[range] },
            ]} />
          ) : <div className="cc-empty">Loading…</div>}
        </section>

        <section className="cc-card">
          <div className="cc-card-head">
            <div><h2>Server Status</h2><div className="cc-row-s">{!s ? 'checking…' : hv ? `Hostinger · ${hv.vm.plan ?? hv.vm.hostname} · ${hv.vm.state} · ${hv.latest.at ? 'data ' + ago(hv.latest.at) : ''}` : `Live from the server · ${s.cores} cores · up ${Math.floor(s.uptime / 86400)}d ${Math.floor((s.uptime % 86400) / 3600)}h`}</div></div>
            {s && <Badge tone={s.healthy ? 'green' : 'amber'} dot>{s.healthy ? 'Healthy' : 'Check'}</Badge>}
          </div>
          {s ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-around', gap: 6, flexWrap: 'wrap' }}>
                {hv && hv.latest.cpu !== null ? <Gauge v={hv.latest.cpu} label="CPU" sub={`now ${Math.round(s.cpu)}% · ${hv.vm.cpus ?? s.cores} vCPU`} color="#3fae5c" /> : <Gauge v={s.cpu} label="CPU" sub={`load ${s.load[0]}`} color="#3fae5c" />}
                {hv && hv.latest.ram_mb !== null && hv.vm.memory_mb ? <Gauge v={(hv.latest.ram_mb / hv.vm.memory_mb) * 100} label="RAM" sub={`${(hv.latest.ram_mb / 1024).toFixed(1)} / ${(hv.vm.memory_mb / 1024).toFixed(0)} GB`} color="#3266d6" />
                  : <Gauge v={(s.mem.used / s.mem.total) * 100} label="RAM" sub={`${gb(s.mem.used)} / ${gb(s.mem.total)} GB`} color="#3266d6" />}
                {hv && hv.latest.disk_gb !== null && hv.vm.disk_mb ? <Gauge v={(hv.latest.disk_gb / (hv.vm.disk_mb / 1024)) * 100} label="Storage" sub={`${hv.latest.disk_gb.toFixed(0)} / ${(hv.vm.disk_mb / 1024).toFixed(0)} GB`} color="#8b6ef0" />
                  : <Gauge v={s.disk.total ? (s.disk.used / s.disk.total) * 100 : 0} label="Storage" sub={`${gb(s.disk.used)} / ${gb(s.disk.total)} GB`} color="#8b6ef0" />}
              </div>
              {!s.hostinger && <div className="cc-row-s" style={{ textAlign: 'center', marginTop: 6 }}>Hostinger er hisab dekhte <Link href="/admin" style={{ textDecoration: 'underline' }}>Admin → Hostinger API token</Link> din.</div>}
              {hvErr && <div className="cc-row-s" style={{ textAlign: 'center', marginTop: 6, color: 'var(--cc-red)' }}>{hvErr}</div>}
              <hr className="cc-hr" style={{ margin: '12px 0 4px' }} />
              {s.services.map((x) => (
                <div key={x.id} className="cc-row" style={{ padding: '7px 4px' }} title={x.detail}>
                  {x.id === 'db' ? <Database size={15} /> : <ServerIc size={15} />}
                  <span style={{ flex: 1, fontWeight: 600, fontSize: 13 }}>{x.name}</span>
                  {x.ms !== null && x.ms > 0 && <span className="cc-muted" style={{ fontSize: 11.5 }}>{x.ms} ms</span>}
                  <Badge tone={TONE[x.status]} dot>{x.status === 'ok' ? 'Online' : x.status === 'warn' ? 'Slow' : x.status === 'bad' ? 'Down' : 'Off'}</Badge>
                </div>
              ))}
            </>
          ) : <div className="cc-empty">{sv.error ?? 'Reading the server…'}</div>}
        </section>
      </div>

      <div className="cc-split-r">
        <section className="cc-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="cc-card-head" style={{ padding: '18px 20px 0', marginBottom: 0 }}><div><h2>Connections</h2><div className="cc-row-s">Live</div></div>
            <button className="cc-btn sm" onClick={runChecks} disabled={checking}><RefreshCw />{checking ? 'Checking…' : 'Check now'}</button></div>
          {d ? <ConnectionMap connections={d.connections} bots={d.bots} brain={d.brain} icons={d.icons} /> : <div className="cc-empty">Loading…</div>}
        </section>
        <section className="cc-card">
          <div className="cc-card-head"><div><h2>Connection status</h2><div className="cc-row-s">{d?.health_checked_at ? 'checked ' + ago(d.health_checked_at) : 'not checked yet'}</div></div></div>
          {d ? <ConnectionList connections={d.connections} /> : <div className="cc-empty">Loading…</div>}
        </section>
      </div>

      <div className="cc-g2">
        <section className="cc-card">
          <div className="cc-card-head"><h2>AI Cost</h2><span className="cc-muted" style={{ fontSize: 13 }}>{d?.stats.ai.month}</span></div>
          {d && d.costs.length > 0 ? (
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <Donut size={140} parts={d.costs.map((c, i) => ({ v: Math.max(c.usd, 0.0001), color: MODEL_COLORS[i % MODEL_COLORS.length] }))} center={<div><div style={{ fontSize: 18, fontWeight: 700 }}>${d.stats.ai.usd.toFixed(2)}</div><div className="cc-muted" style={{ fontSize: 11 }}>est.</div></div>} />
              <div style={{ display: 'grid', gap: 6, flex: 1, minWidth: 140 }}>
                {d.costs.map((c, i) => (
                  <div key={c.model} style={{ fontSize: 12.5 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><span style={{ width: 9, height: 9, borderRadius: 3, background: MODEL_COLORS[i % MODEL_COLORS.length] }} /><span style={{ flex: 1, fontWeight: 600 }}>{c.model}</span><b>${c.usd.toFixed(2)}</b></div>
                    <div className="cc-muted" style={{ fontSize: 11, paddingLeft: 15 }}>{c.calls} calls · {(c.input / 1000).toFixed(0)}k in · {(c.output / 1000).toFixed(0)}k out</div>
                  </div>
                ))}
              </div>
            </div>
          ) : <div className="cc-empty">No Claude calls from EasyFounder this month yet.</div>}
          <div className="cc-row-s" style={{ marginTop: 10, fontSize: 11.5 }}>FACT: token counts from EasyFounder's own Claude calls. HYPOTHESIS: $ is estimated from Anthropic list prices. Bot server models (DeepSeek etc.) are billed on their providers' dashboards.</div>
        </section>


        <section className="cc-card">
          <div className="cc-card-head"><h2>Live Activity</h2><Activity size={18} className="cc-muted" /></div>
          {d?.live.length === 0 && <div className="cc-empty">Nothing yet today.</div>}
          <div style={{ display: 'grid', maxHeight: 360, overflowY: 'auto' }}>
            {d?.live.map((l, i) => (
              <div key={i} className="cc-row" style={{ alignItems: 'flex-start', padding: '9px 4px' }}>
                <span className={'cc-row-ic t-' + (l.kind === 'agent' ? 'blue' : l.kind === 'auto' ? 'violet' : l.kind === 'alert' ? 'amber' : 'green')} style={{ width: 30, height: 30 }}>
                  {l.kind === 'agent' ? <Bot size={15} /> : l.kind === 'auto' ? <Zap size={15} /> : l.kind === 'alert' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
                </span>
                <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 13 }}>{l.text}</div><div className="cc-row-s">{ago(l.at)}</div></div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="cc-g2">
        <section className="cc-card">
          <div className="cc-card-head"><div><h2>Connected Tools</h2><div className="cc-row-s">{d?.health_checked_at ? 'checked ' + ago(d.health_checked_at) : 'not checked yet'}</div></div><Link href="/integrations" className="cc-btn sm">Manage</Link></div>
          <div className="cc-g2" style={{ gap: 8 }}>
            {[...(d?.tools ?? [])].sort((a, b) => ({ ok: 0, warn: 1, bad: 2, off: 3 } as Record<string, number>)[a.status] - ({ ok: 0, warn: 1, bad: 2, off: 3 } as Record<string, number>)[b.status]).map((t) => (
              <div key={t.id} title={t.summary} style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1.5px solid ' + (t.status === 'ok' ? '#8fcb93' : t.status === 'warn' ? '#f0c87a' : t.status === 'bad' ? '#ee9a9e' : 'var(--cc-line)'), background: t.status === 'ok' ? 'var(--cc-green-soft)' : t.status === 'warn' ? 'var(--cc-amber-soft)' : t.status === 'bad' ? 'var(--cc-red-soft)' : 'transparent', borderRadius: 12, padding: '9px 12px' }}>
                <span style={{ width: 9, height: 9, borderRadius: 9, flex: 'none', background: t.status === 'ok' ? 'var(--cc-green)' : t.status === 'warn' ? 'var(--cc-amber)' : t.status === 'bad' ? 'var(--cc-red)' : '#b9bdb5' }} />
                <span style={{ flex: 1, fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="cc-card">
          <div className="cc-card-head"><h2>Quick Actions</h2></div>
          <div className="cc-g2" style={{ gap: 10 }}>
            {[
              { href: '/chat', label: 'Chat with Brain', icon: MessageSquare },
              { href: '/tasks', label: 'Give a team a task', icon: ListChecks },
              { href: '/agents', label: 'Bots & teams', icon: Bot },
              { href: '/workflows', label: 'Workflows (n8n)', icon: Workflow },
              { href: '/knowledge', label: 'Upload knowledge', icon: Upload },
              { href: '/records/money', label: 'Money & loans', icon: Wallet },
            ].map((q) => <Link key={q.href} href={q.href} className="cc-btn" style={{ justifyContent: 'flex-start', padding: '13px 16px' }}><q.icon />{q.label}</Link>)}
          </div>
        </section>
      </div>
    </>
  );
}
