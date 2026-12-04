'use client';
// The business's own AI team, on its workspace home: tell the team what to do; the Brain bot splits the work among the
// members, checks it and returns one result. The team is created once per business (ensureWorkspaceTeams).
import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Send, MessageSquare } from 'lucide-react';
import { api, useLoad, STATUS_LABEL, ago, type Task } from '../bots/api';
import { BotAvatar, avatarOf } from '../bots/avatars';

const PILL: Record<Task['status'], string> = { working: 'var(--cc-blue)', needs_input: 'var(--cc-amber)', completed: 'var(--cc-green)', failed: 'var(--cc-red)', cancelled: 'var(--cc-muted)' };

export function WorkspaceTeam({ business, name }: { business: string; name: string }) {
  const bots = useLoad(useCallback(() => api.bots(), []));
  const teams = useLoad(useCallback(() => api.teams(true), []));
  const tasks = useLoad(useCallback(() => api.tasks(), []), 15000);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [ans, setAns] = useState<Record<string, string>>({});
  const s = bots.data;
  const team = (teams.data ?? []).find((t) => t.business === business);
  const mine = (tasks.data ?? []).filter((t) => t.business === business || (team && t.team === team.name)).slice(0, 5);

  const send = async () => {
    if (!team || !text.trim()) return;
    setBusy(true); setMsg(null);
    try { await api.startTask({ team: team.id, text: text.trim(), business }); setText(''); setMsg('Team ke deya holo. Brain kaj bhag kore member der dicche.'); tasks.reload(); } catch (e) { setMsg(String((e as Error).message)); } finally { setBusy(false); }
  };

  if (s && !s.connected) return <div className="ws-empty">Bot server connect nai — Admin → Integrations → AI bots.</div>;
  return (
    <div style={{ padding: 14, display: 'grid', gap: 10 }}>
      {!teams.data && <div className="cc-row-s">Loading…</div>}
      {teams.data && !team && <div className="cc-row-s">Ei business er jonno team banano jay nai (mil ase emon bot kom). <Link href="/agents" style={{ textDecoration: 'underline' }}>AI Agents</Link> theke New Team.</div>}
      {team && s && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
            {team.members.map((id) => { const b = s.bots.find((x) => x.id === id); return b ? <span key={id} title={b.name}><BotAvatar icon={avatarOf(s, b)} size={26} /></span> : null; })}
            <span className="cc-row-s" style={{ marginLeft: 6 }}>{team.members.length} member · lead: {s.brain}</span>
          </div>
          <textarea className="cp-ta" style={{ minHeight: 70, border: '1px solid var(--cc-line)', borderRadius: 12, padding: '9px 11px', font: 'inherit', resize: 'vertical' }} value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(); }} placeholder={`${name} team ke kaj dao: ki korte hobe, ki output chai, kobe lagbe…`} />
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="cc-btn sm dark" onClick={send} disabled={busy || !text.trim()}><Send />{busy ? 'Pathacchi…' : 'Team ke dao'}</button>
            <Link className="cc-btn sm" href={`/chat?team=${encodeURIComponent(team.id)}`}><MessageSquare />AI hub e kholo</Link>
          </div>
          {msg && <div className="cc-row-s">{msg}</div>}
          {mine.length > 0 && (
            <div style={{ display: 'grid', gap: 6 }}>
              {mine.map((t) => (
                <div key={t.id} style={{ border: '1px solid var(--cc-line)', borderRadius: 10, padding: '7px 10px', display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12.5 }}><i style={{ width: 7, height: 7, borderRadius: 7, background: PILL[t.status] }} /><b style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.input.split('\n')[0]}</b><span className="cc-row-s" style={{ fontSize: 11 }}>{STATUS_LABEL[t.status]} · {ago(t.updated_at)}</span></div>
                  {t.status === 'needs_input' && t.question && (
                    <div style={{ display: 'grid', gap: 4 }}>
                      <span style={{ fontSize: 12.5 }}>{t.question}</span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <input className="cp-in" style={{ padding: '5px 8px', border: '1px solid var(--cc-line)', borderRadius: 8, flex: 1, font: 'inherit' }} value={ans[t.id] ?? ''} onChange={(e) => setAns({ ...ans, [t.id]: e.target.value })} placeholder="Uttor…" />
                        <button className="cc-btn sm" onClick={async () => { await api.reply(t.id, ans[t.id] ?? ''); setAns({ ...ans, [t.id]: '' }); tasks.reload(); }} disabled={!(ans[t.id] ?? '').trim()}>Pathao</button>
                      </div>
                    </div>
                  )}
                  {t.status === 'completed' && t.output && <div style={{ fontSize: 12.5, color: 'var(--cc-muted)', whiteSpace: 'pre-wrap', maxHeight: 90, overflow: 'hidden' }}>{t.output.slice(0, 300)}</div>}
                </div>
              ))}
              <Link href="/tasks" className="cc-row-s" style={{ textDecoration: 'underline' }}>Shob task</Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
