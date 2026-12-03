'use client';
import { useRef, useState } from 'react';
import { BookOpen, Globe, FileText, Search, RefreshCw, Upload, Trash2, StickyNote, ExternalLink } from 'lucide-react';
import { useJson, ago } from './useJson';
import './pages.css';

type K = {
  store: { source: string; docs: number; chunks: number }[]; notes: { total: number; by: Record<string, number> };
  sites: { host: string; url: string; pages: number; last: string | null; products: number }[];
  files: { id: string; title: string; ext: string; size: number; status: string; chars?: number; error?: string; uploaded: string }[];
  sync: { status: string; at: string; error: string | null } | null;
};
type S = { q: string; store: { source: string; pages: string; kind: string; text: string }[]; web: { title: string; url: string; text: string }[] };
const kb = (n: number) => (n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.round(n / 1e3) + ' KB');

export function KnowledgeClient() {
  const r = useJson<K>('/api/cc/knowledge', 15000);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<S | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const d = r.data;
  const chunks = d?.store.reduce((a, s) => a + s.chunks, 0) ?? 0;

  const search = async () => {
    if (!q.trim()) return setRes(null);
    setBusy('search');
    try { const x = await fetch('/api/cc/knowledge?q=' + encodeURIComponent(q.trim()), { cache: 'no-store' }); setRes(await x.json()); } finally { setBusy(''); }
  };
  const upload = async (f: File) => {
    setBusy('upload'); setMsg(null);
    try {
      const fd = new FormData(); fd.append('file', f);
      const x = await fetch('/api/inbox/files', { method: 'POST', body: fd });
      const j = await x.json().catch(() => ({}));
      if (!x.ok) throw new Error(j?.error?.message || 'Upload hoy nai');
      setMsg(f.name + ' upload hoyeche — porte 1-2 minute lagbe.'); r.load();
    } catch (e) { setMsg(String((e as Error).message)); } finally { setBusy(''); if (fileIn.current) fileIn.current.value = ''; }
  };
  const sync = async () => {
    setBusy('sync'); setMsg(null);
    try { const x = await fetch('/api/inbox/sources', { method: 'POST' }); const j = await x.json(); setMsg(j.note || 'Website abar pora shuru hoyeche.'); r.load(); } finally { setBusy(''); }
  };
  const del = async (id: string) => {
    if (armed !== id) { setArmed(id); setTimeout(() => setArmed((a) => (a === id ? null : a)), 4000); return; }
    await fetch('/api/inbox/files?id=' + id, { method: 'DELETE' }); setArmed(null); r.load();
  };

  return (
    <div className="cp">
      <div className="cc-head">
        <div><h1>Knowledge Base</h1><p><span className="cc-live-dot" />Agent ra uttor dewar age ja pore: course library, nijer note, website ar upload kora file.</p></div>
        <div className="cp-row">
          <button className="cc-btn" onClick={sync} disabled={busy === 'sync'}><RefreshCw />{busy === 'sync' ? 'Shuru hocche…' : 'Website abar poro'}</button>
          <button className="cc-btn dark" onClick={() => fileIn.current?.click()} disabled={busy === 'upload'}><Upload />{busy === 'upload' ? 'Upload hocche…' : 'Upload'}</button>
          <input ref={fileIn} type="file" accept=".pdf,.txt,.md,.csv" hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>
      </div>
      {msg && <div className="cc-empty" style={{ textAlign: 'left' }}>{msg}</div>}

      <div className="cc-g4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        {[[BookOpen, 'Course library', d ? d.store.length + ' source · ' + chunks + ' ongsho' : '…', 't-blue'], [StickyNote, 'Nijer note', d ? String(d.notes.total) : '…', 't-violet'],
          [Globe, 'Website page', d ? String(d.sites.reduce((a, s) => a + s.pages, 0)) : '…', 't-green'], [FileText, 'Upload kora file', d ? String(d.files.length) : '…', 't-amber']].map(([Ic, l, v, t]) => {
          const I = Ic as typeof BookOpen;
          return <div key={String(l)} className="cc-card cc-stat"><div className={'cc-stat-ic ' + t}><I strokeWidth={1.8} /></div><div><div className="cc-stat-l">{String(l)}</div><div className="cc-stat-v" style={{ fontSize: 20 }}>{String(v)}</div></div></div>;
        })}
      </div>

      <section className="cc-card" style={{ display: 'grid', gap: 12 }}>
        <div className="cp-row">
          <label className="cp-search" style={{ flex: 1 }}><Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="Test koro: agent ra ei proshner jonno ki pabe? (jemon: offer, delivery charge, Godfather offer)" /></label>
          <button className="cc-btn dark" onClick={search} disabled={busy === 'search'}><Search />{busy === 'search' ? 'Khujchi…' : 'Search'}</button>
        </div>
        {res && (
          <div className="cc-g2">
            <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}><b>Course library + note ({res.store.length})</b>
              {res.store.length === 0 ? <div className="cc-row-s">Kichu mile nai.</div> : res.store.map((h, i) => <div key={i} className="cp-hit" style={{ borderColor: h.kind === 'note' ? 'var(--cc-violet)' : 'var(--cc-blue)' }}><b>{h.source} <span className="cc-muted" style={{ fontWeight: 500 }}>{h.kind === 'note' ? '· note' : '· p.' + h.pages}</span></b><p>{h.text}</p></div>)}
            </div>
            <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}><b>Website + file ({res.web.length})</b>
              {res.web.length === 0 ? <div className="cc-row-s">Kichu mile nai.</div> : res.web.map((h, i) => <div key={i} className="cp-hit" style={{ borderColor: 'var(--cc-green)' }}><b>{h.title}</b><p>{h.text}</p></div>)}
            </div>
          </div>
        )}
      </section>

      <div className="cc-g2">
        <section className="cc-card">
          <div className="cc-card-head"><h2>Website</h2><span className="cc-muted" style={{ fontSize: 13 }}>{d?.sync ? 'shesh sync ' + ago(d.sync.at) + ' · ' + d.sync.status : 'ekhono sync hoy nai'}</span></div>
          {d && d.sites.length === 0 && <div className="cc-empty">Kono website link nai. Kids Care BD → InboxPilot → Knowledge base e link din.</div>}
          <div className="cp-list">{d?.sites.map((s) => (
            <div key={s.host} className="cp-item"><Globe size={18} style={{ marginTop: 2 }} /><div className="main"><b>{s.host}</b><div className="meta"><span>{s.pages} page</span><span>· {s.products} product</span><span>· {s.last ? 'pora hoyeche ' + ago(s.last) : 'ekhono pora hoyni'}</span></div></div><a className="cp-ic" href={s.url} target="_blank" rel="noreferrer"><ExternalLink /></a></div>
          ))}</div>
          {d?.sync?.error && <div className="cc-row-s" style={{ color: 'var(--cc-red)', marginTop: 8 }}>{d.sync.error}</div>}
        </section>
        <section className="cc-card">
          <div className="cc-card-head"><h2>Upload kora file</h2><span className="cc-muted" style={{ fontSize: 13 }}>PDF, TXT, MD, CSV</span></div>
          {d && d.files.length === 0 && <div className="cc-empty">Ekhono kono file nai. Price list, catalogue ba policy upload korun.</div>}
          <div className="cp-list">{d?.files.map((f) => (
            <div key={f.id} className="cp-item"><FileText size={18} style={{ marginTop: 2 }} />
              <div className="main"><b>{f.title}</b><div className="meta"><span className={'cc-b ' + (f.status === 'ready' ? 't-green' : f.status === 'error' ? 't-red' : 't-amber')}>{f.status === 'ready' ? 'Ready' : f.status === 'error' ? 'Error' : 'Porchhe…'}</span><span>{kb(f.size)}</span>{f.chars ? <span>· {Math.round(f.chars / 1000)}k okkhor</span> : null}<span>· {ago(f.uploaded)}</span></div>{f.error && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{f.error}</div>}</div>
              <button className={'cp-ic' + (armed === f.id ? ' armed' : '')} title={armed === f.id ? 'Abar click korle delete' : 'Delete'} onClick={() => del(f.id)}><Trash2 /></button>
            </div>
          ))}</div>
        </section>
      </div>

      <section className="cc-card">
        <div className="cc-card-head"><h2>Course library</h2><span className="cc-muted" style={{ fontSize: 13 }}>{d ? d.store.length + ' source' : ''}</span></div>
        {d && d.store.length === 0 && <div className="cc-empty">Course library khali.</div>}
        <table className="cc-table"><tbody>{d?.store.map((s) => <tr key={s.source}><td><b>{s.source}</b></td><td className="cc-muted">{s.docs} file</td><td className="cc-muted" style={{ textAlign: 'right' }}>{s.chunks} ongsho</td></tr>)}</tbody></table>
        <div className="cp-note" style={{ marginTop: 10 }}>FACT: Business AI assistant protita proshner jonno course library ar note theke shobcheye mil ase emon 4 ta ongsho pore. InboxPilot (Kids Care er customer reply) website ar file gulo pore. Nijer note gulo legacy Knowledge Store e add kora jay (Records → Knowledge Store).</div>
      </section>
    </div>
  );
}
