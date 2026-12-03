'use client';
import { useEffect, useState } from 'react';
import { ExternalLink, Workflow, CheckCircle2, AlertCircle, Loader2, Power } from 'lucide-react';
import { useJson, post, ago } from './useJson';
import './pages.css';

type List = { n8n: { connected: boolean; configured: boolean; error: string | null; url: string }; workflows: { id: string; name: string; active: boolean; last_at: string | null; last_status: string | null; runs: number; failed: number; url: string }[] };
type Detail = { id: string; name: string; active: boolean; updatedAt: string | null; url: string; nodes: { name: string; type: string; x: number; y: number; disabled: boolean }[]; edges: { from: string; to: string }[]; runs: { id: string; status: string; mode: string; at: string; secs: number | null }[] };

// short label + colour for common n8n node types
const kindOf = (type: string) => {
  const t = type.replace(/^@?n8n\/?n8n-nodes-(base|langchain)\./, '').replace(/^n8n-nodes-(base|langchain)\./, '');
  if (/trigger|webhook|cron|schedule/i.test(t)) return { label: t.replace(/Trigger$/i, ' trigger'), c: '#22a55a' };
  if (/openAi|anthropic|lmChat|agent|chain|gemini|ollama|mistral|groq/i.test(t)) return { label: t, c: '#8b6ef0' };
  if (/if|switch|merge|filter|wait|splitInBatches|noOp/i.test(t)) return { label: t, c: '#d98a14' };
  if (/http|code|function|set/i.test(t)) return { label: t, c: '#3266d6' };
  return { label: t, c: '#6b6f68' };
};

function FlowMap({ d }: { d: Detail }) {
  if (!d.nodes.length) return <div className="cc-empty">Ei workflow e kono node nai.</div>;
  const NW = 190, NH = 58;
  const xs = d.nodes.map((n) => n.x), ys = d.nodes.map((n) => n.y);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const W = Math.max(...xs) - minX + NW + 40, H = Math.max(...ys) - minY + NH + 40;
  const pos = (name: string) => { const n = d.nodes.find((x) => x.name === name); return n ? { x: n.x - minX + 20, y: n.y - minY + 20 } : null; };
  return (
    <div className="cc-canvas" style={{ minHeight: 0, padding: 0, overflow: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: Math.min(W, 900), height: 'auto', display: 'block' }}>
        {d.edges.map((e, i) => {
          const a = pos(e.from), b = pos(e.to);
          if (!a || !b) return null;
          const x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2, mx = (x1 + x2) / 2;
          return <path key={i} d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke="#a9ada5" strokeWidth="2" />;
        })}
        {d.nodes.map((n) => {
          const p = pos(n.name)!, k = kindOf(n.type);
          return (
            <g key={n.name} transform={`translate(${p.x} ${p.y})`} opacity={n.disabled ? 0.45 : 1}>
              <rect width={NW} height={NH} rx="12" fill="#fff" stroke="#dfe2dc" strokeWidth="1.5" />
              <rect x="0" y="0" width="6" height={NH} rx="3" fill={k.c} />
              <text x="16" y="24" fontSize="13" fontWeight="700" fill="#1c1d1b">{n.name.length > 22 ? n.name.slice(0, 21) + '…' : n.name}</text>
              <text x="16" y="42" fontSize="11" fill="#6b6f68">{k.label.length > 26 ? k.label.slice(0, 25) + '…' : k.label}{n.disabled ? ' · off' : ''}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function WorkflowsClient() {
  const l = useJson<List>('/api/cc/workflows', 30000);
  const [sel, setSel] = useState<string | null>(null);
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const wfs = l.data?.workflows ?? [];
  const cur = sel ?? wfs[0]?.id ?? null;

  useEffect(() => {
    if (!cur) return;
    let live = true;
    setErr(null);
    fetch('/api/cc/workflows?id=' + encodeURIComponent(cur), { cache: 'no-store' }).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j?.error?.message || 'HTTP ' + r.status); if (live) setD(j); }).catch((e) => live && setErr(String(e.message)));
    return () => { live = false; };
  }, [cur]);

  const toggle = async () => {
    if (!d) return;
    setBusy(true);
    try { await post('/api/cc/automations', { id: d.id, active: !d.active, name: d.name }); setD({ ...d, active: !d.active }); l.load(); } catch (e) { setErr(String((e as Error).message)); } finally { setBusy(false); }
  };

  const n = l.data?.n8n;
  return (
    <div className="cp">
      <div className="cc-head">
        <div><h1>Workflows</h1><p>{n?.connected ? <><span className="cc-live-dot" />n8n ({n.url.replace('https://', '')}) er workflow gulo, live.</> : 'n8n er workflow, ekhane dekhte ar on/off korte.'}</p></div>
        {n && <a className="cc-btn dark" href={n.url} target="_blank" rel="noreferrer"><ExternalLink />n8n e notun workflow</a>}
      </div>
      {l.error && <div className="cc-empty">{l.error}</div>}
      {n && !n.configured && (
        <section className="cc-card" style={{ borderColor: '#f0d49a', background: 'var(--cc-amber-soft)', display: 'grid', gap: 8 }}>
          <b>n8n er API key ekhono deya hoyni</b>
          <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            <li><a href={n.url} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>{n.url}</a> e login korun.</li>
            <li>Nicher bame profile → <b>Settings → n8n API → Create an API key</b>. Key ta copy korun.</li>
            <li>EasyFounder <a href="/admin" style={{ textDecoration: 'underline' }}>Admin → Integrations → n8n</a> e paste kore Save korun. Tarpor ei page refresh korun.</li>
          </ol>
        </section>
      )}
      {n?.configured && n.error && <div className="cc-empty" style={{ color: 'var(--cc-red)' }}>{n.error}</div>}
      {n?.connected && wfs.length === 0 && <div className="cc-empty">n8n e ekhono kono workflow nai. Upore "n8n e notun workflow" diye banan.</div>}

      {wfs.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: '280px minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
          <section className="cc-card" style={{ padding: 8, display: 'grid', gap: 2 }}>
            {wfs.map((w) => (
              <button key={w.id} className={'cc-nav' + (cur === w.id ? ' on' : '')} style={{ border: 0, width: '100%', textAlign: 'left', cursor: 'pointer', background: cur === w.id ? undefined : 'transparent', display: 'grid', gap: 2 }} onClick={() => setSel(w.id)}>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Workflow size={15} /><span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w.name}</span><span style={{ width: 8, height: 8, borderRadius: 8, background: w.active ? 'var(--cc-green)' : '#b3b7af' }} /></span>
                <span style={{ fontSize: 11.5, fontWeight: 500, opacity: 0.75 }}>{w.runs} run{w.failed ? ` · ${w.failed} failed` : ''}{w.last_at ? ' · ' + ago(w.last_at) : ''}</span>
              </button>
            ))}
          </section>
          <div style={{ display: 'grid', gap: 16 }}>
            {err && <div className="cc-empty" style={{ color: 'var(--cc-red)' }}>{err}</div>}
            {!d && !err && <div className="cc-empty">Loading…</div>}
            {d && (
              <>
                <section className="cc-card" style={{ display: 'grid', gap: 12 }}>
                  <div className="cp-row">
                    <div style={{ flex: 1, minWidth: 0 }}><h2 style={{ margin: 0, fontSize: 18 }}>{d.name}</h2><div className="cc-row-s">{d.nodes.length} node{d.updatedAt ? ' · edit ' + ago(d.updatedAt) : ''}</div></div>
                    <span className={'cc-b ' + (d.active ? 't-green' : 't-grey')}>{d.active ? 'Active' : 'Off'}</span>
                    <button className="cc-btn sm" onClick={toggle} disabled={busy}><Power />{d.active ? 'Bondho koro' : 'Chalu koro'}</button>
                    <a className="cc-btn sm dark" href={d.url} target="_blank" rel="noreferrer"><ExternalLink />n8n e edit</a>
                  </div>
                  <FlowMap d={d} />
                </section>
                <section className="cc-card">
                  <div className="cc-card-head"><h2>Shesh run gulo</h2><span className="cc-muted" style={{ fontSize: 13 }}>{d.runs.length}</span></div>
                  {d.runs.length === 0 ? <div className="cc-empty">Ekhono kono run nai.</div> : (
                    <table className="cc-table"><tbody>{d.runs.map((r) => (
                      <tr key={r.id}><td>{r.status === 'success' ? <CheckCircle2 size={17} color="var(--cc-green)" /> : r.status === 'error' || r.status === 'crashed' ? <AlertCircle size={17} color="var(--cc-red)" /> : <Loader2 size={17} color="var(--cc-blue)" />}</td>
                        <td><b>#{r.id}</b> <span className="cc-muted">{r.mode}</span></td><td className="cc-muted">{ago(r.at)}</td><td className="cc-muted" style={{ textAlign: 'right' }}>{r.secs !== null ? r.secs + 's' : '—'}</td></tr>
                    ))}</tbody></table>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      )}
      <div className="cp-note">Workflow banano ar edit n8n e-i hoy (oitar editor shob theke bhalo). Ekhane dekha, on/off ar run er hishab. EasyFounder er nijer schedule kora kaj gulo Automations page e.</div>
    </div>
  );
}
