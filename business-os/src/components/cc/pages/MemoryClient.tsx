'use client';
import { useState } from 'react';
import { Plus, Pencil, Trash2, Power, X, Check } from 'lucide-react';
import { BIZ, bizName } from '@/lib/business';
import { useJson, post, ago } from './useJson';
import './pages.css';

type M = { id: string; text: string; business: string; kind: 'rule' | 'fact' | 'preference'; on: boolean; by: string; updated_at: string };
const KIND: Record<M['kind'], { label: string; tone: string }> = { rule: { label: 'Rule', tone: 't-red' }, fact: { label: 'Fact', tone: 't-blue' }, preference: { label: 'Preference', tone: 't-violet' } };
const where = (b: string) => (b === 'all' ? 'All businesses' : bizName(b));

export function MemoryClient() {
  const r = useJson<{ memory: M[] }>('/api/cc/memory');
  const [biz, setBiz] = useState('every');
  const [edit, setEdit] = useState<Partial<M> | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const all = r.data?.memory ?? [];
  const list = all.filter((m) => biz === 'every' || m.business === biz || m.business === 'all');
  const used = [...new Set(all.map((m) => m.business))];

  const save = async (m: Partial<M>) => {
    setErr(null);
    try { await post('/api/cc/memory', { id: m.id, text: m.text, business: m.business ?? 'all', kind: m.kind ?? 'rule', on: m.on ?? true }); setEdit(null); r.load(); } catch (e) { setErr(String((e as Error).message)); }
  };
  const del = async (id: string) => {
    if (armed !== id) { setArmed(id); setTimeout(() => setArmed((a) => (a === id ? null : a)), 4000); return; }
    await fetch('/api/cc/memory?id=' + encodeURIComponent(id), { method: 'DELETE' });
    setArmed(null); r.load();
  };

  return (
    <div className="cp">
      <div className="cc-head">
        <div><h1>Memory</h1><p>Je rule ar fact gulo shob agent shob shomoy mene chole: assistant, team task ar bot task.</p></div>
        <button className="cc-btn dark" onClick={() => setEdit({ kind: 'rule', business: biz === 'every' ? 'all' : biz, on: true, text: '' })}><Plus />Add memory</button>
      </div>

      <div className="cp-chips">
        <button className={biz === 'every' ? 'on' : ''} onClick={() => setBiz('every')}>Shob ({all.length})</button>
        {['all', ...BIZ.map((b) => b.id)].filter((b) => used.includes(b)).map((b) => <button key={b} className={biz === b ? 'on' : ''} onClick={() => setBiz(b)}>{where(b)} ({all.filter((m) => m.business === b).length})</button>)}
      </div>

      {edit && (
        <section className="cc-card" style={{ display: 'grid', gap: 10 }}>
          <div className="cc-card-head" style={{ marginBottom: 0 }}><h2>{edit.id ? 'Memory edit' : 'Notun memory'}</h2><button className="cp-ic" onClick={() => setEdit(null)}><X /></button></div>
          <textarea className="cp-ta" autoFocus value={edit.text ?? ''} onChange={(e) => setEdit({ ...edit, text: e.target.value })} placeholder="Jemon: Kids Care er post e kokhono 'ogrim offer' likhbe na." />
          <div className="cp-row">
            <select className="cp-sel" style={{ width: 'auto' }} value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as M['kind'] })}>
              <option value="rule">Rule (mantei hobe)</option><option value="fact">Fact (jene rakho)</option><option value="preference">Preference (pochhondo)</option>
            </select>
            <select className="cp-sel" style={{ width: 'auto' }} value={edit.business} onChange={(e) => setEdit({ ...edit, business: e.target.value })}>
              <option value="all">All businesses</option>{BIZ.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <div style={{ flex: 1 }} />
            <button className="cc-btn dark" disabled={(edit.text ?? '').trim().length < 3} onClick={() => save(edit)}><Check />Save</button>
          </div>
          {err && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</div>}
        </section>
      )}

      {r.error && <div className="cc-empty">{r.error}</div>}
      {!r.data && !r.error && <div className="cc-empty">Loading…</div>}
      <div className="cp-list">
        {list.map((m) => (
          <div key={m.id} className={'cp-item' + (m.on ? '' : ' off')}>
            <span className={'cc-b ' + KIND[m.kind].tone} style={{ marginTop: 2 }}>{KIND[m.kind].label}</span>
            <div className="main">
              <b>{m.text}</b>
              <div className="meta"><span>{where(m.business)}</span><span>· {m.by}</span><span>· {ago(m.updated_at)}</span>{!m.on && <span>· bondho</span>}</div>
            </div>
            <button className="cp-ic" title={m.on ? 'Bondho koro' : 'Chalu koro'} onClick={() => save({ ...m, on: !m.on })}><Power /></button>
            <button className="cp-ic" title="Edit" onClick={() => setEdit(m)}><Pencil /></button>
            <button className={'cp-ic' + (armed === m.id ? ' armed' : '')} title={armed === m.id ? 'Abar click korle delete' : 'Delete'} onClick={() => del(m.id)}><Trash2 /></button>
          </div>
        ))}
        {r.data && list.length === 0 && <div className="cc-empty">Ei business er jonno kono memory nai.</div>}
      </div>
      <div className="cp-note">FACT: chalu memory gulo assistant (Business AI), Team task er protita step ar bot server e pathano protita task er sathe jay. Bondho kora memory kothao jay na. Bot server er bot der nijer memory alada (Rakazo te).</div>
    </div>
  );
}
