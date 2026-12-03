'use client';
import { useState } from 'react';
import { Zap, CheckCircle2, XCircle, Play, ExternalLink, RefreshCw, Workflow } from 'lucide-react';
import type { Automations } from '@/lib/cc/automations';
import { BarChart, Badge } from '../ui';
import { useJson, post, ago } from './useJson';

const RUNNABLE = new Set(['nuport_sync', 'sheets_sync', 'backup', 'inbox_web_sync', 'health_check', 'social_sync', 'social_ideas', 'growth_weekly', 'competitor_weekly']);
const tone = (s: string | null) => (s === 'done' || s === 'success' ? 'green' : s === 'failed' || s === 'error' ? 'red' : s === 'running' || s === 'queued' ? 'blue' : 'grey');

export function AutomationsClient() {
  const a = useJson<Automations>('/api/cc/automations', 30000);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const d = a.data;
  const act = async (key: string, f: () => Promise<unknown>, done: string) => {
    setBusy(key); setMsg(null);
    try { await f(); setMsg(done); await a.load(); } catch (e) { setMsg(String((e as Error).message)); } finally { setBusy(null); }
  };
  return (
    <>
      <div className="cc-head">
        <div><h1>Automations</h1><p><span className="cc-live-dot" />Scheduled jobs on the server + n8n workflows. Live.</p></div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="cc-btn" onClick={a.load}><RefreshCw />Refresh</button>
          <a className="cc-btn dark" href={d?.n8n.url ?? 'https://n8n.easyfounder.si'} target="_blank" rel="noreferrer"><Workflow />Open n8n</a>
        </div>
      </div>
      {a.error && <div className="cc-empty">{a.error}</div>}
      {msg && <div className="cc-empty" style={{ color: msg.includes('fail') || msg.includes('nei') ? 'var(--cc-red)' : 'var(--cc-green)' }}>{msg}</div>}
      <div className="cc-g4">
        {[
          { icon: Zap, l: 'Active', v: d?.stats.active, t: 'green' },
          { icon: CheckCircle2, l: 'Runs (7 days)', v: d?.stats.runs7, t: 'blue' },
          { icon: XCircle, l: 'Failed (7 days)', v: d?.stats.failed7, t: 'red' },
          { icon: Workflow, l: 'n8n workflows', v: d ? (d.n8n.configured ? d.workflows.length : '—') : undefined, t: 'violet' },
        ].map((s) => (
          <div key={s.l} className="cc-card cc-stat"><div className={'cc-stat-ic t-' + s.t}><s.icon strokeWidth={1.8} /></div><div><div className="cc-stat-l">{s.l}</div><div className="cc-stat-v">{s.v ?? '…'}</div></div></div>
        ))}
      </div>
      <div className="cc-split-r">
        <section className="cc-card">
          <div className="cc-card-head"><h2>Server schedule</h2><span className="cc-muted" style={{ fontSize: 13 }}>Asia/Dhaka</span></div>
          <table className="cc-table">
            <thead><tr><th>Automation</th><th>When</th><th>Last run</th><th className="num">7d</th><th /></tr></thead>
            <tbody>
              {d?.worker.map((w) => (
                <tr key={w.kind}>
                  <td><div className="cc-row-t">{w.name}</div><div className="cc-row-s">{w.desc}{w.needs ? ` · needs ${w.needs}` : ''}</div></td>
                  <td className="cc-muted" style={{ fontSize: 13 }}>{w.when}</td>
                  <td>{w.last_status ? <Badge tone={tone(w.last_status)} dot>{w.last_status}</Badge> : <Badge tone="grey">never</Badge>}<div className="cc-row-s" title={w.last_error ?? ''}>{ago(w.last_at)}{w.avg_s !== null ? ` · ~${w.avg_s}s` : ''}</div></td>
                  <td className="num">{w.runs7}{w.failed7 > 0 && <div style={{ color: 'var(--cc-red)', fontSize: 12 }}>{w.failed7} failed</div>}</td>
                  <td style={{ textAlign: 'right' }}>{RUNNABLE.has(w.kind) && <button className="cc-btn sm" disabled={busy === w.kind} onClick={() => act(w.kind, () => post('/api/jobs', { kind: w.kind }), `${w.name}: queued, the worker starts it within seconds`)}><Play />{busy === w.kind ? '…' : 'Run now'}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <section className="cc-card"><div className="cc-card-head"><h2>Runs per day</h2><span className="cc-muted" style={{ fontSize: 13 }}>last 7 days</span></div>
            {d && <BarChart data={d.week.labels.map((l, i) => ({ label: l, v: d.week.data[i] }))} />}</section>
          <section className="cc-card"><div className="cc-card-head"><h2>Recent failures</h2></div>
            {d?.failures.length === 0 && <div className="cc-empty">No failures 🎉</div>}
            {d?.failures.map((f, i) => (
              <div key={i} className="cc-row" style={{ padding: '9px 4px', alignItems: 'flex-start' }}><XCircle size={17} color="var(--cc-red)" style={{ flex: 'none', marginTop: 2 }} />
                <div style={{ flex: 1, minWidth: 0 }}><div className="cc-row-t" style={{ fontSize: 13.5 }}>{f.name}</div><div className="cc-row-s" style={{ wordBreak: 'break-word' }}>{f.error}</div></div><span className="cc-row-s">{ago(f.at)}</span></div>
            ))}
          </section>
        </div>
      </div>
      <section className="cc-card">
        <div className="cc-card-head"><h2>n8n workflows</h2>{d?.n8n.connected && <Badge tone="green" dot>Connected</Badge>}</div>
        {d && !d.n8n.configured && (
          <div className="cc-empty" style={{ textAlign: 'left' }}>
            n8n connect kora nai. <b>n8n.easyfounder.si → Settings → n8n API → Create an API key</b>, tarpor <a href="/admin" style={{ textDecoration: 'underline' }}>Admin → Integrations → n8n</a> e paste korun. Tahole workflow gulo ekhane on/off kora jabe.
          </div>
        )}
        {d?.n8n.error && <div className="cc-empty" style={{ color: 'var(--cc-red)' }}>{d.n8n.error}</div>}
        {d?.n8n.connected && d.workflows.length === 0 && <div className="cc-empty">n8n e ekhono kono workflow nai.</div>}
        {d && d.workflows.length > 0 && (
          <table className="cc-table">
            <thead><tr><th>Workflow</th><th>Last run</th><th className="num">Runs</th><th>On</th><th /></tr></thead>
            <tbody>
              {d.workflows.map((w) => (
                <tr key={w.id}>
                  <td><b>{w.name}</b></td>
                  <td>{w.last_status ? <Badge tone={tone(w.last_status)} dot>{w.last_status}</Badge> : <span className="cc-muted">—</span>} <span className="cc-row-s">{ago(w.last_at)}</span></td>
                  <td className="num">{w.runs}{w.failed > 0 && <span style={{ color: 'var(--cc-red)' }}> ({w.failed} failed)</span>}</td>
                  <td><button className={'cc-toggle green' + (w.active ? ' on' : '')} role="switch" aria-checked={w.active} disabled={busy === w.id} onClick={() => act(w.id, () => post('/api/cc/automations', { id: w.id, active: !w.active }), `${w.name} ${w.active ? 'paused' : 'turned on'}`)} /></td>
                  <td style={{ textAlign: 'right' }}><a className="cc-btn sm" href={w.url} target="_blank" rel="noreferrer"><ExternalLink />Edit</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
