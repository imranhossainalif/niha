'use client';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2, KeyRound, Route, Network, ShieldCheck, Gauge } from 'lucide-react';
import { useJson, post, ago } from './useJson';
import './pages.css';

type Pid = 'anthropic' | 'openai' | 'deepseek' | 'gemini' | 'xai' | 'openrouter';
type Prov = { id: Pid; name: string; color: string; configured: boolean; error: string | null; models: string[]; calls: number; tokens: number; usd: number | null; top: { model: string; calls: number }[] };
type Settings = { limits: Partial<Record<Pid, number>>; fallback: { on: boolean; chain: { provider: Pid; model: string }[] } };
type G = { month: string; settings: Settings; providers: Prov[]; events: { kind: string; from: string; to?: string; reason: string; at: string }[] };
const k = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n));

export function GatewayClient() {
  const g = useJson<G>('/api/cc/gateway');
  const [s, setS] = useState<Settings | null>(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [add, setAdd] = useState<{ provider: Pid; model: string } | null>(null);
  useEffect(() => { if (g.data && !dirty) setS(g.data.settings); }, [g.data, dirty]);
  const ch = (f: (x: Settings) => Settings) => { setS((x) => (x ? f(x) : x)); setDirty(true); setMsg(null); };
  const d = g.data;
  const ready = (d?.providers ?? []).filter((p) => p.configured && !p.error);
  const usable = (d?.providers ?? []).filter((p) => p.configured && p.models.length);
  const fallbacks = (d?.events ?? []).filter((e) => e.kind === 'fallback' && e.at.startsWith(d!.month)).length;

  const save = async () => {
    if (!s) return;
    try { await post('/api/cc/gateway', s); setDirty(false); setMsg('Save hoyeche. Porer agent call theke kaj korbe.'); g.load(); } catch (e) { setMsg(String((e as Error).message)); }
  };

  return (
    <div className="cp">
      <div className="cc-head">
        <div><h1>AI Gateway</h1><p><span className="cc-live-dot" />Shob model ek jaygay: kar key kaj korche, koto token gelo, limit ar fallback.</p></div>
        <div className="cp-row"><a className="cc-btn" href="/admin"><KeyRound />Model keys</a><button className="cc-btn dark" onClick={save} disabled={!dirty}><Save />Save</button></div>
      </div>
      {msg && <div className="cc-empty" style={{ textAlign: 'left' }}>{msg}</div>}
      {g.error && <div className="cc-empty">{g.error}</div>}

      <div className="cc-g4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        {[[Network, 'Model connected', d ? ready.length + '/' + d.providers.length : '…', 't-grey'], [Route, 'Call ei mash e', d ? String(d.providers.reduce((a, p) => a + p.calls, 0)) : '…', 't-blue'],
          [Gauge, 'Token ei mash e', d ? k(d.providers.reduce((a, p) => a + p.tokens, 0)) : '…', 't-violet'], [ShieldCheck, 'Fallback kaje laglo', d ? String(fallbacks) : '…', 't-amber']].map(([Ic, l, v, t]) => {
          const I = Ic as typeof Network;
          return <div key={String(l)} className="cc-card cc-stat"><div className={'cc-stat-ic ' + t}><I strokeWidth={1.8} /></div><div><div className="cc-stat-l">{String(l)}</div><div className="cc-stat-v" style={{ fontSize: 22 }}>{String(v)}</div></div></div>;
        })}
      </div>

      <section className="cc-card">
        <div className="cc-card-head"><h2>Providers · {d?.month}</h2><span className="cc-muted" style={{ fontSize: 13 }}>limit = ei mash e shorbochcho token (0 = limit nai)</span></div>
        <table className="cc-table">
          <thead><tr><th>Provider</th><th>Status</th><th>Ei mash e</th><th>Shobcheye beshi</th><th style={{ minWidth: 220 }}>Monthly token limit</th></tr></thead>
          <tbody>{d?.providers.map((p) => {
            const lim = s?.limits[p.id] ?? 0;
            const pct = lim ? Math.min(100, (p.tokens / lim) * 100) : 0;
            return (
              <tr key={p.id}>
                <td><span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', fontWeight: 700 }}><span className="hub-mdot" style={{ width: 24, height: 24, borderRadius: 7, background: p.color, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 800 }}>{p.name[0]}</span>{p.name}</span></td>
                <td>{!p.configured ? <span className="cc-b t-grey">Key nai</span> : p.error ? <span className="cc-b t-red" title={p.error}>Error</span> : <span className="cc-b t-green">{p.models.length} model</span>}{p.error && <div className="cc-row-s" style={{ maxWidth: 260, color: 'var(--cc-red)' }}>{p.error.slice(0, 120)}</div>}</td>
                <td><b>{k(p.tokens)}</b> <span className="cc-muted">token · {p.calls} call{p.usd !== null ? ' · ~$' + p.usd.toFixed(2) : ''}</span></td>
                <td className="cc-muted" style={{ fontSize: 12.5 }}>{p.top.map((t) => t.model + ' (' + t.calls + ')').join(', ') || '—'}</td>
                <td>
                  <div className="cp-row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                    <input className="cp-in" style={{ width: 120, padding: '6px 9px' }} type="number" min={0} step={100000} value={lim || ''} placeholder="0" onChange={(e) => ch((x) => ({ ...x, limits: { ...x.limits, [p.id]: Math.max(0, Number(e.target.value) || 0) } }))} />
                    {lim > 0 && <span className="cc-muted" style={{ fontSize: 12 }}>{Math.round(pct)}%</span>}
                  </div>
                  {lim > 0 && <div style={{ height: 6, background: 'var(--cc-soft)', borderRadius: 6, marginTop: 6, overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', width: pct + '%', background: pct >= 100 ? 'var(--cc-red)' : pct >= 80 ? 'var(--cc-amber)' : 'var(--cc-green)' }} /></div>}
                </td>
              </tr>
            );
          })}</tbody>
        </table>
      </section>

      <div className="cc-g2">
        <section className="cc-card" style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <div className="cc-card-head" style={{ marginBottom: 0 }}><h2>Fallback chain</h2>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontWeight: 600, cursor: 'pointer' }}><input type="checkbox" checked={!!s?.fallback.on} onChange={(e) => ch((x) => ({ ...x, fallback: { ...x.fallback, on: e.target.checked } }))} />Chalu</label></div>
          <div className="cp-note">Kono agent er model kaj na korle (credit shesh, rate limit, server down, key nai ba limit par) EasyFounder ei list er porer model diye kaj ta kore. Universal Chat e eta hoy na, okhane tumi nije model bachho.</div>
          {(s?.fallback.chain ?? []).length === 0 && <div className="cc-empty">Ekhono kono fallback model nai.</div>}
          <div className="cp-list">{s?.fallback.chain.map((c, i) => {
            const p = d?.providers.find((x) => x.id === c.provider);
            return (
              <div key={i} className="cp-item" style={{ alignItems: 'center' }}>
                <b style={{ width: 22 }}>{i + 1}.</b>
                <div className="main"><b>{p?.name ?? c.provider}</b><div className="meta cp-mono">{c.model}</div></div>
                <button className="cp-ic" disabled={i === 0} onClick={() => ch((x) => { const a = [...x.fallback.chain]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; return { ...x, fallback: { ...x.fallback, chain: a } }; })}><ArrowUp /></button>
                <button className="cp-ic" disabled={i === (s?.fallback.chain.length ?? 0) - 1} onClick={() => ch((x) => { const a = [...x.fallback.chain]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; return { ...x, fallback: { ...x.fallback, chain: a } }; })}><ArrowDown /></button>
                <button className="cp-ic" onClick={() => ch((x) => ({ ...x, fallback: { ...x.fallback, chain: x.fallback.chain.filter((_, j) => j !== i) } }))}><Trash2 /></button>
              </div>
            );
          })}</div>
          {add ? (
            <div className="cp-row">
              <select className="cp-sel" style={{ width: 'auto' }} value={add.provider} onChange={(e) => { const pv = usable.find((x) => x.id === e.target.value); setAdd({ provider: e.target.value as Pid, model: pv?.models[0] ?? '' }); }}>
                {usable.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select className="cp-sel" style={{ flex: 1, width: 'auto', minWidth: 160 }} value={add.model} onChange={(e) => setAdd({ ...add, model: e.target.value })}>
                {usable.find((p) => p.id === add.provider)?.models.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <button className="cc-btn sm dark" disabled={!add.model} onClick={() => { ch((x) => ({ ...x, fallback: { ...x.fallback, chain: [...x.fallback.chain, add] } })); setAdd(null); }}>Add</button>
              <button className="cc-btn sm" onClick={() => setAdd(null)}>Cancel</button>
            </div>
          ) : <button className="cc-btn sm" style={{ justifySelf: 'start' }} disabled={!usable.length || (s?.fallback.chain.length ?? 0) >= 6} onClick={() => setAdd({ provider: usable[0].id, model: usable[0].models[0] })}><Plus />Model add koro</button>}
        </section>

        <section className="cc-card">
          <div className="cc-card-head"><h2>Gateway log</h2><span className="cc-muted" style={{ fontSize: 13 }}>fallback, limit, fail</span></div>
          {(d?.events ?? []).length === 0 ? <div className="cc-empty">Ekhono kichu hoy nai.</div> : (
            <div className="cp-list">{d!.events.map((e, i) => (
              <div key={i} className="cp-item" style={{ padding: '9px 12px' }}>
                <span className={'cc-b ' + (e.kind === 'fallback' ? 't-amber' : e.kind === 'limit' ? 't-violet' : 't-red')}>{e.kind === 'fallback' ? 'Fallback' : e.kind === 'limit' ? 'Limit' : 'Failed'}</span>
                <div className="main"><span className="cp-mono">{e.from}{e.to ? ' → ' + e.to : ''}</span><div className="meta"><span>{ago(e.at)}</span><span title={e.reason}>· {e.reason.slice(0, 90)}</span></div></div>
              </div>
            ))}</div>
          )}
        </section>
      </div>
    </div>
  );
}
