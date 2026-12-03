'use client';
// One multi-agent task: every agent as a card in dependency columns (parallel agents side by side), live while it runs.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, RotateCcw, SkipForward, Play, Cpu, ChevronDown, ExternalLink } from 'lucide-react';
import { PCOLOR, ST_LABEL, FLOW_LABEL, levels, call, type Flow, type Step } from './shared';
import './flow.css';

const secs = (ms?: number | null) => (ms ? (ms < 60000 ? Math.round(ms / 1000) + 's' : Math.round(ms / 60000) + ' min') : '');

export function FlowView({ id }: { id: string }) {
  const [f, setF] = useState<Flow | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => call<Flow>('/api/agent-flows/' + id).then((x) => { setF(x); setErr(null); }).catch((e) => setErr(String(e.message))), [id]);
  const live = !!f && (f.status === 'running' || f.steps.some((s) => s.status === 'running'));
  useEffect(() => { load(); const t = setInterval(load, live ? 2500 : 10000); return () => clearInterval(t); }, [load, live]);
  const act = async (body: object) => { try { await call('/api/agent-flows/' + id, { method: 'POST', body: JSON.stringify(body) }); setTimeout(load, 600); } catch (e) { setErr(String((e as Error).message)); } };

  if (!f) return <div className="cc-empty">{err ?? 'Loading…'}</div>;
  const cols = levels(f.steps);
  const doneN = f.steps.filter((s) => s.status === 'done').length;
  const models = [...new Set(f.steps.filter((s) => s.provider !== 'system').map((s) => PCOLOR[s.provider]?.name ?? s.provider))];
  return (
    <div className="tf">
      <div style={{ display: 'grid', gap: 8 }}>
        <Link href="/tasks" className="cc-row-s" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}><ArrowLeft size={14} />Team tasks</Link>
        <div className="cc-head" style={{ alignItems: 'flex-start' }}>
          <div>
            <h1>{f.title}</h1>
            <p style={{ maxWidth: 820 }}>{f.goal}</p>
            <div className="tf-meta" style={{ marginTop: 6 }}>
              <span className={'tf-st ' + (f.status === 'done' ? 'done' : f.status === 'failed' ? 'failed' : f.status === 'waiting' ? 'needs_approval' : f.status === 'running' ? 'running' : 'waiting')}>{FLOW_LABEL[f.status]}</span>
              <span>{f.steps.length} agent · {models.length} alada model ({models.join(', ')})</span>
              <span>{doneN}/{f.steps.length} done</span>
              <span>Business: {f.business}</span>
            </div>
          </div>
          {(f.status === 'draft' || f.status === 'failed') && <button className="cc-btn dark" onClick={() => act({ action: 'run' })}><Play />Run</button>}
        </div>
      </div>
      {err && <div className="tf-err">{err}</div>}
      <div className="tf-lanes">
        {cols.map((col, i) => (
          <div key={i} className="tf-col">
            <div className="tf-colh">{i === 0 ? 'Shuru' : col.length > 1 ? `Dhap ${i + 1} · ${col.length} agent eksathe` : `Dhap ${i + 1}`}</div>
            {col.map((s) => <StepCard key={s.id} s={s} f={f} act={act} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

function StepCard({ s, f, act }: { s: Step; f: Flow; act: (b: object) => void }) {
  const pc = PCOLOR[s.provider] ?? PCOLOR.system;
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  const [prov, setProv] = useState(s.provider);
  const [model, setModel] = useState(s.model);
  const needs = s.needs.map((n) => f.steps.find((x) => x.id === n)?.agent).filter(Boolean);
  return (
    <div className={'tf-step ' + s.status} style={{ ['--pc' as string]: pc.color }}>
      <div className="tf-who">
        <span className="tf-av">{pc.short}</span>
        <div style={{ minWidth: 0, flex: 1 }}><b>{s.agent}</b><span>{s.role}</span></div>
        <span className={'tf-st ' + s.status}>{ST_LABEL[s.status]}</span>
      </div>
      <span className="tf-model" title={s.model}><Cpu size={12} />{pc.name} · {s.model || 'model nai'}</span>
      {needs.length > 0 && <span className="cc-row-s">Input: {needs.join(' + ')}</span>}
      {s.status === 'running' && <span className="cc-row-s">{s.progress || (s.kind === 'video' ? 'Video toiri hocche (2-6 min lage)…' : s.kind === 'image' ? 'Chobi akche…' : 'Likhche…')}</span>}
      {s.status === 'needs_approval' && (
        <div className="tf-err" style={{ background: 'var(--cc-amber-soft)', color: '#8a5507' }}>
          Ei step e taka khoroch hoy ({s.kind === 'video' ? 'Grok video ~6 sec' : 'paid model'}). Upore er kaj dekhe OK dile shuru hobe.
        </div>
      )}
      {s.error && <div className="tf-err">{s.error}</div>}
      {s.output?.media?.map((m) => (
        <div key={m.id} className="tf-media">{m.mime.startsWith('video/') ? <video src={m.url} controls playsInline /> : <a href={m.url} target="_blank" rel="noreferrer"><img src={m.url} alt={s.agent} /></a>}</div>
      ))}
      {s.output?.text && (
        <>
          <div className={'tf-out' + (open ? ' open' : '')}>{s.output.text}</div>
          {s.output.text.length > 500 && <button className="cc-btn sm" onClick={() => setOpen(!open)}><ChevronDown />{open ? 'Kom dekhao' : 'Pura dekho'}</button>}
        </>
      )}
      {s.kind === 'social_draft' && s.status === 'done' && <Link className="cc-btn sm" href={`/social/${f.business}`}><ExternalLink />Social Media te draft dekho</Link>}
      <div className="tf-meta">{s.ms ? <span>⏱ {secs(s.ms)}</span> : null}{s.tokens ? <span>{s.tokens.input + s.tokens.output} token</span> : null}</div>
      {edit && (
        <div style={{ display: 'grid', gap: 6 }}>
          <select value={prov} onChange={(e) => setProv(e.target.value)}>{Object.entries(PCOLOR).filter(([k]) => k !== 'system').map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select>
          <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="model id" />
          <div className="tf-act"><button className="cc-btn sm dark" onClick={() => { act({ action: 'model', step: s.id, provider: prov, model }); setEdit(false); }}><Check />Save</button><button className="cc-btn sm" onClick={() => setEdit(false)}>Cancel</button></div>
        </div>
      )}
      <div className="tf-act">
        {s.status === 'needs_approval' && <button className="cc-btn sm dark" onClick={() => act({ action: 'approve', step: s.id })}><Check />OK, chalao</button>}
        {(s.status === 'failed' || s.status === 'done') && <button className="cc-btn sm" onClick={() => act({ action: 'retry', step: s.id })}><RotateCcw />{s.status === 'done' ? 'Abar' : 'Retry'}</button>}
        {(s.status === 'needs_approval' || s.status === 'failed' || s.status === 'waiting') && <button className="cc-btn sm" onClick={() => act({ action: 'skip', step: s.id })}><SkipForward />Skip</button>}
        {s.provider !== 'system' && s.status !== 'running' && !edit && <button className="cc-btn sm" onClick={() => setEdit(true)}><Cpu />Model bodlao</button>}
      </div>
    </div>
  );
}
