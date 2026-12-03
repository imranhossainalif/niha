'use client';
import { useMemo, useState } from 'react';
import { Plus, Copy, Check, Search, X, Pencil, Trash2, Eye } from 'lucide-react';
import { useJson, post } from './useJson';

type P = { id: string; title: string; category: string; body: string; uses?: number; updated_at?: string };
const PALETTE = ['#3266d6', '#22a55a', '#d98a14', '#8b6ef0', '#d8434a', '#0891b2', '#c9661c', '#6b6f68'];
const colorOf = (cats: string[], c: string) => PALETTE[Math.max(0, cats.indexOf(c)) % PALETTE.length];

export function PromptsClient() {
  const r = useJson<{ prompts: P[] }>('/api/cc/prompts');
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [view, setView] = useState<P | null>(null);
  const [edit, setEdit] = useState<Partial<P> | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const all = r.data?.prompts ?? [];
  const cats = useMemo(() => [...new Set(all.map((p) => p.category))].sort(), [all]);
  const list = all.filter((p) => (cat === 'All' || p.category === cat) && (!q || (p.title + ' ' + p.body + ' ' + p.category).toLowerCase().includes(q.toLowerCase())));

  const copy = async (p: P) => {
    try { await navigator.clipboard.writeText(p.body); } catch { /* clipboard blocked: the text is still selectable in View */ }
    setCopied(p.id);
    setTimeout(() => setCopied((c) => (c === p.id ? null : c)), 1600);
    post('/api/cc/prompts', { id: p.id, used: true }).catch(() => {});
  };

  return (
    <>
      <div className="cc-head">
        <div><h1>Prompts</h1><p>Your prompt library. Pick one, copy it, fill the [brackets] and use it anywhere — Universal Chat, a bot, or another app.</p></div>
        <button className="cc-btn dark" onClick={() => setEdit({ category: cat !== 'All' ? cat : '' })}><Plus />New prompt</button>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <label className="cc-search" style={{ maxWidth: 320, boxShadow: 'none' }}><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search prompts…" /></label>
        <div className="cc-tabs" style={{ flexWrap: 'wrap' }}>
          <button className={cat === 'All' ? 'on' : ''} onClick={() => setCat('All')}>All ({all.length})</button>
          {cats.map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 9, background: colorOf(cats, c), marginRight: 6 }} />{c} ({all.filter((p) => p.category === c).length})</button>)}
        </div>
      </div>
      {r.error && <div className="cc-empty">{r.error}</div>}
      {!r.data && !r.error && <div className="cc-empty">Loading…</div>}
      {r.data && list.length === 0 && <div className="cc-empty">No prompt here yet. Click “New prompt”.</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
        {list.map((p) => (
          <article key={p.id} className="cc-card" style={{ display: 'grid', gridTemplateRows: 'auto auto 1fr auto', gap: 10, borderTop: '4px solid ' + colorOf(cats, p.category), cursor: 'pointer' }} onClick={() => setView(p)}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="cc-b" style={{ background: colorOf(cats, p.category) + '1a', color: colorOf(cats, p.category) }}>{p.category}</span>
              {(p.uses ?? 0) > 0 && <span className="cc-row-s" style={{ marginLeft: 'auto' }}>used {p.uses}×</span>}
            </div>
            <h2 style={{ fontSize: 16.5, lineHeight: 1.3 }}>{p.title}</h2>
            <div className="cc-muted" style={{ fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 5, WebkitBoxOrient: 'vertical' }}>{p.body}</div>
            <div style={{ display: 'flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
              <button className={'cc-btn sm' + (copied === p.id ? '' : ' dark')} onClick={() => copy(p)} style={copied === p.id ? { color: 'var(--cc-green)', borderColor: 'var(--cc-green)' } : undefined}>{copied === p.id ? <><Check />Copied</> : <><Copy />Copy</>}</button>
              <button className="cc-btn sm" onClick={() => setView(p)}><Eye />View</button>
              <button className="cc-btn sm" onClick={() => setEdit(p)} style={{ marginLeft: 'auto' }} aria-label="Edit"><Pencil /></button>
            </div>
          </article>
        ))}
      </div>

      {view && (
        <Modal onClose={() => setView(null)} title={view.title} sub={view.category}>
          <pre style={{ whiteSpace: 'pre-wrap', font: 'inherit', fontSize: 14, lineHeight: 1.6, background: 'var(--cc-soft)', borderRadius: 12, padding: 16, margin: 0, maxHeight: '55vh', overflow: 'auto', userSelect: 'text' }}>{view.body}</pre>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button className="cc-btn" onClick={() => { setEdit(view); setView(null); }}><Pencil />Edit</button>
            <button className="cc-btn dark" onClick={() => copy(view)}>{copied === view.id ? <><Check />Copied</> : <><Copy />Copy prompt</>}</button>
          </div>
        </Modal>
      )}
      {edit && <Editor p={edit} cats={cats} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); r.load(); }} />}
    </>
  );
}

function Modal({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(20,22,18,.35)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 16 }} onClick={onClose}>
      <div className="cc-card" style={{ width: 'min(720px, 100%)', maxHeight: '92vh', overflow: 'auto', display: 'grid', gap: 14 }} onClick={(e) => e.stopPropagation()}>
        <div className="cc-card-head" style={{ marginBottom: 0 }}><div><h2>{title}</h2>{sub && <div className="cc-row-s">{sub}</div>}</div><button className="cc-btn sm" onClick={onClose} aria-label="Close"><X /></button></div>
        {children}
      </div>
    </div>
  );
}

const field: React.CSSProperties = { width: '100%', border: '1px solid var(--cc-line)', borderRadius: 12, padding: '10px 12px', font: 'inherit', background: 'var(--cc-panel)', color: 'inherit' };

function Editor({ p, cats, onClose, onSaved }: { p: Partial<P>; cats: string[]; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(p.title ?? '');
  const [category, setCategory] = useState(p.category ?? '');
  const [body, setBody] = useState(p.body ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [armed, setArmed] = useState(false);
  const save = async () => {
    setBusy(true); setErr(null);
    try { await post('/api/cc/prompts', { id: p.id, title, category, body }); onSaved(); } catch (e) { setErr(String((e as Error).message)); setBusy(false); }
  };
  const del = async () => {
    if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 4000); return; }
    setBusy(true);
    try { await fetch('/api/cc/prompts?id=' + encodeURIComponent(p.id!), { method: 'DELETE' }); onSaved(); } catch (e) { setErr(String((e as Error).message)); setBusy(false); }
  };
  return (
    <Modal onClose={onClose} title={p.id ? 'Edit prompt' : 'New prompt'}>
      <input style={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (e.g. Kids Care Eid offer post)" autoFocus />
      <div>
        <input style={field} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category (pick below or type a new one)" list="prompt-cats" />
        <datalist id="prompt-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{cats.map((c) => <button key={c} type="button" className="cc-btn sm" style={category === c ? { background: 'var(--cc-dark)', color: 'var(--cc-dark-fg)' } : undefined} onClick={() => setCategory(c)}>{c}</button>)}</div>
      </div>
      <textarea style={{ ...field, minHeight: 240, resize: 'vertical', lineHeight: 1.55 }} value={body} onChange={(e) => setBody(e.target.value)} placeholder={'Prompt text. Use [brackets] for the parts you fill in each time.'} />
      {err && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</div>}
      <div style={{ display: 'flex', gap: 8 }}>
        {p.id && <button className="cc-btn" style={{ color: 'var(--cc-red)' }} onClick={del} disabled={busy}><Trash2 />{armed ? 'Click again to delete' : 'Delete'}</button>}
        <span style={{ flex: 1 }} />
        <button className="cc-btn" onClick={onClose}>Cancel</button>
        <button className="cc-btn dark" disabled={busy || !title.trim() || !category.trim() || !body.trim()} onClick={save}><Check />{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </Modal>
  );
}
