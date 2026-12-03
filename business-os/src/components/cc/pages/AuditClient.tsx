'use client';
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import './pages.css';

type Row = { at: string; who: string; action: string; target: string; detail?: string; source: string };
const SRC: Record<string, string> = { app: 'Command Center', keys: 'API keys', users: 'Users', settings: 'Settings', jobs: 'Jobs', bots: 'Bots' };
const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function AuditClient({ rows }: { rows: Row[] }) {
  const [src, setSrc] = useState('all');
  const [q, setQ] = useState('');
  const list = useMemo(() => rows.filter((r) => (src === 'all' || r.source === src) && (!q || (r.who + ' ' + r.action + ' ' + r.target + ' ' + (r.detail ?? '')).toLowerCase().includes(q.toLowerCase()))), [rows, src, q]);
  const sources = [...new Set(rows.map((r) => r.source))];
  return (
    <div className="cp">
      <div className="cc-head"><div><h1>Audit Log</h1><p><span className="cc-live-dot" />Ke ki bodleche, chaliyeche, approve ba connect koreche. Shesh 90 din.</p></div></div>
      <div className="cp-row">
        <div className="cp-chips">
          <button className={src === 'all' ? 'on' : ''} onClick={() => setSrc('all')}>Shob ({rows.length})</button>
          {sources.map((s) => <button key={s} className={src === s ? 'on' : ''} onClick={() => setSrc(s)}>{SRC[s] ?? s} ({rows.filter((r) => r.source === s).length})</button>)}
        </div>
        <label className="cp-search" style={{ marginLeft: 'auto', minWidth: 240 }}><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Khujun…" /></label>
      </div>
      <section className="cc-card">
        {list.length === 0 ? <div className="cc-empty">Kichu pawa jay nai.</div> : (
          <table className="cc-table cp-tbl">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Where</th></tr></thead>
            <tbody>{list.map((r, i) => (
              <tr key={i}>
                <td style={{ whiteSpace: 'nowrap' }} className="cc-muted">{fmt(r.at)}</td>
                <td><b>{r.who}</b></td>
                <td>{r.action}</td>
                <td><span className={r.source === 'settings' ? 'cp-mono' : ''}>{r.target}</span>{r.detail && <div className="cc-row-s">{r.detail}</div>}</td>
                <td><span className="cc-b t-grey">{SRC[r.source] ?? r.source}</span></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
      <div className="cp-note">FACT: Settings e shudhu key er nam dekhay, value kokhono na. Ajker por theke team, memory, workflow on/off, Team task approve/retry ar bot task "Command Center" hisebe log hoy; ager history API keys, users, settings, jobs ar bot task table theke newa.</div>
    </div>
  );
}
