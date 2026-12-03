'use client';
import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Bot as BotIc, Brain, MessageSquare, Monitor, Plus, RefreshCw, Send, Trash2, Users, X } from 'lucide-react';
import { api, useLoad, type Bot, type Team } from './api';
import { Setup } from './Setup';
import { BotAvatar, avatarOf } from './avatars';
import { IconPicker } from './IconPicker';

export function AgentsClient() {
  const bots = useLoad(useCallback(() => api.bots(), []));
  const teams = useLoad(useCallback(() => api.teams(), []));
  const [assign, setAssign] = useState<{ bot?: Bot; team?: Team } | null>(null);
  const [newTeam, setNewTeam] = useState(false);
  const [iconFor, setIconFor] = useState<Bot | null>(null);
  const s = bots.data;
  const brain = s?.bots.find((b) => b.name.toLowerCase() === s.brain.toLowerCase());
  const others = s?.bots.filter((b) => b !== brain) ?? [];

  return (
    <>
      <div className="cc-head">
        <div>
          <h1>AI Agents</h1>
          <p>{s?.connected ? <><span className="cc-live-dot" />{s.bots.length} bots live on {s.url.replace('https://', '')}</> : 'Bots, teams and the Brain bot that controls them.'}</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="cc-btn" onClick={() => { bots.reload(); teams.reload(); }}><RefreshCw />Refresh</button>
          {s?.connected && <button className="cc-btn" onClick={() => setNewTeam(true)}><Users />New Team</button>}
          {s && <a className="cc-btn dark" href={s.url} target="_blank" rel="noreferrer"><Plus />Create Bot</a>}
        </div>
      </div>
      {bots.error && <div className="cc-empty">{bots.error}</div>}
      {s && !s.connected && <Setup s={s} />}

      {s?.connected && (
        <>
          <section className="cc-card" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', background: 'var(--cc-dark)', color: 'var(--cc-dark-fg)', borderColor: 'var(--cc-dark)' }}>
            {brain ? <button onClick={() => setIconFor(brain)} title="Change icon" style={{ border: 0, background: 'rgba(255,255,255,.12)', borderRadius: 16, padding: 6, cursor: 'pointer' }}><BotAvatar preset={avatarOf(s, brain)} size={52} /></button> : <span className="cc-stat-ic" style={{ background: 'rgba(255,255,255,.12)' }}><Brain /></span>}
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{brain ? brain.name : s.brain} · Main Brain</div>
              <div style={{ opacity: 0.75, fontSize: 13.5 }}>{brain ? 'Controls every bot and team. Team tasks go through this bot; it splits the work, checks it and reports back.' : `No bot named "${s.brain}" yet. Create it on the bot server (see the setup note in Prompts) to run team tasks.`}</div>
            </div>
            {brain && <>
              <Link className="cc-btn" href={'/chat?bot=' + encodeURIComponent(brain.id)}><MessageSquare />Chat</Link>
              <button className="cc-btn" onClick={() => setAssign({ bot: brain })}><Send />Give task</button>
            </>}
          </section>

          <div className="cc-split-r">
            <section className="cc-card">
              <div className="cc-card-head"><h2>Bots</h2><span className="cc-muted" style={{ fontSize: 13 }}>{others.length} bots</span></div>
              {others.length === 0 && <div className="cc-empty">Kono bot nai. "Create Bot" chape bot server e bot banan — tarpor Refresh.</div>}
              <table className="cc-table">
                <tbody>
                  {others.map((b) => (
                    <tr key={b.id}>
                      <td><div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><button onClick={() => setIconFor(b)} title="Change icon (icon library)" style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}><BotAvatar preset={avatarOf(s, b)} size={44} /></button><div><div className="cc-row-t">{b.name}</div><div className="cc-row-s">{b.space}</div></div></div></td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <Link className="cc-btn sm" href={'/chat?bot=' + encodeURIComponent(b.id)}><MessageSquare />Chat</Link>{' '}
                        <button className="cc-btn sm" onClick={() => setAssign({ bot: b })}><Send />Task</button>{' '}
                        <a className="cc-btn sm" href={s.url} target="_blank" rel="noreferrer" title="Open its computer and settings on the bot server"><Monitor />Computer</a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="cc-card">
              <div className="cc-card-head"><h2>Teams</h2><button className="cc-btn sm" onClick={() => setNewTeam(true)}><Plus />New</button></div>
              {teams.data?.length === 0 && <div className="cc-empty">Ekhono kono team nai. 2–10 ta bot niye team banan.</div>}
              {teams.data?.map((t) => (
                <div key={t.id} className="cc-row" style={{ alignItems: 'flex-start' }}>
                  <span className="cc-row-ic"><Users /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="cc-row-t">{t.name}</div>
                    <div style={{ display: 'flex', gap: 4, margin: '4px 0', flexWrap: 'wrap' }}>{t.members.map((id) => { const m = s.bots.find((b) => b.id === id); return m ? <span key={id} title={m.name}><BotAvatar preset={avatarOf(s, m)} size={26} /></span> : null; })}</div>
                    <div className="cc-row-s">{t.members.map((id) => s.bots.find((b) => b.id === id)?.name ?? '?').join(' · ')}</div>
                    {t.goal && <div className="cc-row-s" style={{ marginTop: 2 }}>{t.goal}</div>}
                  </div>
                  <button className="cc-btn sm" onClick={() => setAssign({ team: t })}><Send />Task</button>
                  <button className="cc-btn sm" title="Delete team" onClick={async () => { if (confirmDelete(t.name)) { await api.deleteTeam(t.id); teams.reload(); } }}><Trash2 /></button>
                </div>
              ))}
              <div className="cc-row-s" style={{ marginTop: 10 }}>A team task goes to the Brain bot with the member list; it hands parts to each member and returns one result. For a live group chat with the same bots, use <b>New group chat</b> on the bot server.</div>
            </section>
          </div>
        </>
      )}

      {assign && s && <AssignDialog target={assign} bots={s.bots} brainMissing={!brain} onClose={() => setAssign(null)} />}
      {iconFor && s && <IconPicker bot={iconFor} current={avatarOf(s, iconFor).id} onClose={() => setIconFor(null)} onSaved={() => { setIconFor(null); bots.reload(); }} />}
      {newTeam && s && <TeamDialog bots={s.bots} onClose={() => setNewTeam(false)} onSaved={() => { setNewTeam(false); teams.reload(); }} />}
    </>
  );
}

// window.confirm would block the page for browser automation; a second click is the confirmation instead.
let armed = '';
function confirmDelete(name: string) {
  if (armed === name) { armed = ''; return true; }
  armed = name;
  setTimeout(() => { if (armed === name) armed = ''; }, 4000);
  return false;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(20,22,18,.35)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 16 }} onClick={onClose}>
      <div className="cc-card" style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div className="cc-card-head"><h2>{title}</h2><button className="cc-btn sm" onClick={onClose} aria-label="Close"><X /></button></div>
        {children}
      </div>
    </div>
  );
}

const area: React.CSSProperties = { width: '100%', minHeight: 140, border: '1px solid var(--cc-line)', borderRadius: 12, padding: 12, font: 'inherit', background: 'var(--cc-panel)', color: 'inherit', resize: 'vertical' };
const input: React.CSSProperties = { width: '100%', border: '1px solid var(--cc-line)', borderRadius: 12, padding: '10px 12px', font: 'inherit', background: 'var(--cc-panel)', color: 'inherit' };

function AssignDialog({ target, bots, brainMissing, onClose }: { target: { bot?: Bot; team?: Team }; bots: Bot[]; brainMissing: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const name = target.bot?.name ?? target.team?.name ?? '';
  const send = async () => {
    setBusy(true); setMsg(null);
    try {
      await api.startTask(target.bot ? { bot: target.bot.id, text } : { team: target.team!.id, text });
      setMsg('ok');
    } catch (e) { setMsg(String((e as Error).message)); } finally { setBusy(false); }
  };
  return (
    <Modal title={'Task → ' + name} onClose={onClose}>
      {target.team && <div className="cc-row-s" style={{ marginBottom: 8 }}>Members: {target.team.members.map((id) => bots.find((b) => b.id === id)?.name ?? '?').join(', ')}. The Brain bot leads.</div>}
      {target.team && brainMissing && <div className="cc-empty" style={{ marginBottom: 8 }}>Brain bot nai — age bot server e Brain bot banan.</div>}
      {msg === 'ok' ? (
        <div style={{ display: 'grid', gap: 12 }}>
          <div className="cc-empty" style={{ borderColor: '#8fcb93', color: 'var(--cc-green)' }}>Task deya hoyeche. Progress Tasks page e dekhben.</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button className="cc-btn" onClick={onClose}>Close</button><Link className="cc-btn dark" href="/tasks">Open Tasks</Link></div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          <textarea style={area} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ki korte hobe? Ki output chai, kobe, kothay save korbe…" autoFocus />
          {msg && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{msg}</div>}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button className="cc-btn" onClick={onClose}>Cancel</button>
            <button className="cc-btn dark" disabled={busy || !text.trim()} onClick={send}><Send />{busy ? 'Sending…' : 'Send task'}</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function TeamDialog({ bots, onClose, onSaved }: { bots: Bot[]; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [members, setMembers] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const toggle = (id: string) => setMembers((m) => (m.includes(id) ? m.filter((x) => x !== id) : m.length >= 10 ? m : [...m, id]));
  const save = async () => {
    try { await api.saveTeam({ name, goal, members }); onSaved(); } catch (e) { setErr(String((e as Error).message)); }
  };
  return (
    <Modal title="New Team" onClose={onClose}>
      <div style={{ display: 'grid', gap: 12 }}>
        <input style={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name (e.g. Kids Care Content Team)" autoFocus />
        <input style={input} value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Team er kaj (optional)" />
        <div className="cc-row-s">Members (2–10): {members.length} selected</div>
        <div className="cc-g2" style={{ gap: 8 }}>
          {bots.map((b) => (
            <label key={b.id} style={{ display: 'flex', gap: 8, alignItems: 'center', border: '1px solid ' + (members.includes(b.id) ? 'var(--cc-dark)' : 'var(--cc-line)'), borderRadius: 10, padding: '8px 10px', cursor: 'pointer', fontWeight: 600 }}>
              <input type="checkbox" checked={members.includes(b.id)} onChange={() => toggle(b.id)} />{b.name}
            </label>
          ))}
        </div>
        {err && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="cc-btn" onClick={onClose}>Cancel</button>
          <button className="cc-btn dark" disabled={!name.trim() || members.length < 2} onClick={save}><Users />Save team</button>
        </div>
      </div>
    </Modal>
  );
}
