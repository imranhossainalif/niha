'use client';
// Team tasks list: one task, many agents on different models. Start a new one from a template.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Sparkles } from 'lucide-react';
import { PCOLOR, FLOW_LABEL, call, type Flow } from './shared';
import './flow.css';

const BIZ = [['kidscare', 'Kids Care BD'], ['insafia', 'Insafia'], ['lrf', 'Local Revenue Flow'], ['localservicehq', 'LocalServiceHQ'], ['personalbrand', 'Imran Hossain Alif'], ['itevs', 'Itevs Digital']];

export function TeamTasks() {
  const [flows, setFlows] = useState<Flow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState(false);
  const load = () => call<{ flows: Flow[] }>('/api/agent-flows').then((j) => setFlows(j.flows)).catch((e) => setErr(String(e.message)));
  useEffect(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, []);
  return (
    <div className="tf">
      <div className="cc-card" style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
        <Sparkles size={22} />
        <div style={{ flex: 1, minWidth: 260 }}><b>Ek task, onek agent, protita alada model e.</b><div className="cc-row-s">Jemon: Claude plan kore → ChatGPT script lekhe → Gemini chobi ake ar DeepSeek rules check kore (eksathe) → Grok video banay (tomar OK er por) → draft toiri.</div></div>
        <button className="cc-btn dark" onClick={() => setForm(!form)}><Plus />Notun team task</button>
      </div>
      {form && <NewForm onDone={() => setForm(false)} />}
      {err && <div className="tf-err">{err}</div>}
      {flows && flows.length === 0 && <div className="cc-empty">Ekhono kono team task nai.</div>}
      <div style={{ display: 'grid', gap: 12 }}>
        {flows?.map((f) => (
          <Link key={f.id} href={`/tasks/team/${f.id}`} className="tf-card" prefetch={false}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}>
              <b style={{ fontSize: 15.5 }}>{f.title}</b>
              <span className={'tf-st ' + (f.status === 'done' ? 'done' : f.status === 'failed' ? 'failed' : f.status === 'waiting' ? 'needs_approval' : f.status === 'running' ? 'running' : 'waiting')}>{FLOW_LABEL[f.status]}</span>
            </div>
            <div className="cc-row-s" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.goal}</div>
            <div className="tf-dots">{f.steps.map((s) => { const pc = PCOLOR[s.provider] ?? PCOLOR.system; return <span key={s.id} className={'tf-dot ' + s.status} style={{ ['--pc' as string]: pc.color }}><i>{pc.short}</i>{s.agent}</span>; })}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function NewForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [business, setBusiness] = useState('kidscare');
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setErr(null);
    try { const f = await call<Flow>('/api/agent-flows', { method: 'POST', body: JSON.stringify({ template: 'social_post', business, title, goal, run: true }) }); onDone(); router.push('/tasks/team/' + f.id); }
    catch (e) { setErr(String((e as Error).message)); setBusy(false); }
  };
  return (
    <div className="cc-card tf-form">
      <b>Notun team task · Social post (5 agent)</b>
      <select value={business} onChange={(e) => setBusiness(e.target.value)}>{BIZ.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (jemon: Winter khichuri post)" />
      <textarea rows={4} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Ki chao? Kar jonno? Kon product? (jemon: 6+ mash er babu der winter e gorom khabar — Kids Care khichuri mix highlight, ma der jonno helpful tips)" />
      {err && <div className="tf-err">{err}</div>}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="cc-btn" onClick={onDone}>Cancel</button><button className="cc-btn dark" disabled={busy || goal.trim().length < 10} onClick={go}><Sparkles />{busy ? 'Starting…' : 'Team ke kaj dao'}</button></div>
    </div>
  );
}
