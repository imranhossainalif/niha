'use client';
import { useCallback, useMemo, useState } from 'react';
import { Plus, Send, Users, Bot as BotIc, RefreshCw, CheckCircle2, Loader2, AlertCircle, HelpCircle, XCircle } from 'lucide-react';
import { api, useLoad, ago, STATUS_LABEL, type Task } from './api';
import { Setup } from './Setup';
import { SBadge } from '../ui';
import { BotAvatar, avatarOf } from './avatars';

const FILTERS: [string, (t: Task) => boolean][] = [
  ['All', () => true], ['In Progress', (t) => t.status === 'working'], ['Needs answer', (t) => t.status === 'needs_input'],
  ['Completed', (t) => t.status === 'completed'], ['Failed', (t) => t.status === 'failed' || t.status === 'cancelled'],
];
const icon = (s: Task['status']) => s === 'completed' ? <CheckCircle2 size={18} color="var(--cc-green)" /> : s === 'working' ? <Loader2 size={18} color="var(--cc-blue)" /> : s === 'needs_input' ? <HelpCircle size={18} color="var(--cc-amber)" /> : s === 'failed' ? <AlertCircle size={18} color="var(--cc-red)" /> : <XCircle size={18} className="cc-muted" />;
const box: React.CSSProperties = { width: '100%', border: '1px solid var(--cc-line)', borderRadius: 12, padding: '10px 12px', font: 'inherit', background: 'var(--cc-panel)', color: 'inherit' };

export function TasksClient({ initialFilter = 'All', title = 'Tasks', sub }: { initialFilter?: string; title?: string; sub?: string } = {}) {
  const bots = useLoad(useCallback(() => api.bots(), []));
  const teams = useLoad(useCallback(() => api.teams(), []));
  const tasks = useLoad(useCallback(() => api.tasks(), []), 10000);
  const [filter, setFilter] = useState(initialFilter);
  const [sel, setSel] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const s = bots.data;
  const list = useMemo(() => (tasks.data ?? []).filter(FILTERS.find((f) => f[0] === filter)![1]), [tasks.data, filter]);
  const cur = (tasks.data ?? []).find((t) => t.id === sel) ?? list[0];

  if (s && !s.connected) return <><Head title={title} sub={sub} onNew={() => {}} onRefresh={() => {}} /><Setup s={s} /></>;
  return (
    <>
      <Head title={title} sub={sub} onNew={() => setCreating(true)} onRefresh={tasks.reload} />
      <div className="cc-tabs">
        {FILTERS.map(([f, fn]) => <button key={f} className={f === filter ? 'on' : ''} onClick={() => setFilter(f)}>{f} ({(tasks.data ?? []).filter(fn).length})</button>)}
      </div>
      {tasks.error && <div className="cc-empty">{tasks.error}</div>}
      {creating && s && <NewTask bots={s.bots} teams={teams.data ?? []} onDone={(id) => { setCreating(false); tasks.reload(); if (id) setSel(id); }} />}
      <div className="cc-split">
        <section className="cc-card">
          <div className="cc-card-head"><h2>Tasks</h2><span className="cc-muted" style={{ fontSize: 13 }}>auto-refresh 10s</span></div>
          {tasks.data && list.length === 0 && <div className="cc-empty">Kono task nai. "New Task" diye bot ba team ke kaj din.</div>}
          {list.map((t) => (
            <button key={t.id} className={'cc-row' + (cur?.id === t.id ? ' sel' : '')} style={{ width: '100%', border: 0, background: cur?.id === t.id ? undefined : 'transparent', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }} onClick={() => setSel(t.id)}>
              <BotAvatar icon={avatarOf(s, { id: t.bot_id, name: t.bot_name })} size={34} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="cc-row-t" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.input.split('\n')[0]}</div>
                <div className="cc-row-s" style={{ display: 'flex', gap: 10 }}>
                  <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>{t.team ? <Users size={12} /> : <BotIc size={12} />}{t.team ? t.team + ' (via ' + t.bot_name + ')' : t.bot_name}</span>
                  <span>{ago(t.created_at)}</span>
                </div>
              </div>
              {icon(t.status)}
            </button>
          ))}
        </section>
        {cur ? <Detail t={cur} onChanged={tasks.reload} url={s?.url} /> : <section className="cc-card"><div className="cc-empty">Task select korun</div></section>}
      </div>
    </>
  );
}

function Head({ title, sub, onNew, onRefresh }: { title: string; sub?: string; onNew: () => void; onRefresh: () => void }) {
  return (
    <div className="cc-head">
      <div><h1>{title}</h1><p>{sub ?? 'Give a bot or a whole team a job; follow it here until it is done.'}</p></div>
      <div style={{ display: 'flex', gap: 10 }}><button className="cc-btn" onClick={onRefresh}><RefreshCw />Refresh</button><button className="cc-btn dark" onClick={onNew}><Plus />New Task</button></div>
    </div>
  );
}

function NewTask({ bots, teams, onDone }: { bots: { id: string; name: string }[]; teams: { id: string; name: string }[]; onDone: (id?: string) => void }) {
  const [to, setTo] = useState(teams[0] ? 'team:' + teams[0].id : bots[0] ? 'bot:' + bots[0].id : '');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setErr(null);
    try {
      const [kind, id] = [to.slice(0, to.indexOf(':')), to.slice(to.indexOf(':') + 1)];
      const t = await api.startTask(kind === 'team' ? { team: id, text } : { bot: id, text });
      onDone(t.id);
    } catch (e) { setErr(String((e as Error).message)); } finally { setBusy(false); }
  };
  return (
    <section className="cc-card" style={{ display: 'grid', gap: 12 }}>
      <div className="cc-card-head" style={{ marginBottom: 0 }}><h2>New Task</h2><button className="cc-btn sm" onClick={() => onDone()}>Cancel</button></div>
      <select style={box} value={to} onChange={(e) => setTo(e.target.value)}>
        {teams.length > 0 && <optgroup label="Teams (Brain bot leads)">{teams.map((t) => <option key={t.id} value={'team:' + t.id}>{t.name}</option>)}</optgroup>}
        <optgroup label="Bots">{bots.map((b) => <option key={b.id} value={'bot:' + b.id}>{b.name}</option>)}</optgroup>
      </select>
      <textarea style={{ ...box, minHeight: 130, resize: 'vertical' }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ki korte hobe, ki output chai, kothay rakhbe…" />
      {err && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="cc-btn dark" disabled={busy || !text.trim() || !to} onClick={go}><Send />{busy ? 'Sending…' : 'Start task'}</button></div>
    </section>
  );
}

function Detail({ t, onChanged, url }: { t: Task; onChanged: () => void; url?: string }) {
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const reply = async () => {
    setBusy(true); setErr(null);
    try { await api.reply(t.rakazo_id, answer); setAnswer(''); onChanged(); } catch (e) { setErr(String((e as Error).message)); } finally { setBusy(false); }
  };
  return (
    <section className="cc-card" style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
      <div className="cc-card-head" style={{ marginBottom: 0 }}>
        <div><h2 style={{ whiteSpace: 'pre-wrap' }}>{t.input.length > 140 ? t.input.slice(0, 140) + '…' : t.input}</h2><div className="cc-row-s" style={{ marginTop: 4 }}>{t.team ? `Team ${t.team} · led by ${t.bot_name}` : t.bot_name} · started {ago(t.created_at)} · updated {ago(t.updated_at)}</div></div>
        <SBadge s={STATUS_LABEL[t.status]} />
      </div>
      {t.question && t.status === 'needs_input' && (
        <div style={{ background: 'var(--cc-amber-soft)', borderRadius: 12, padding: 14, display: 'grid', gap: 10 }}>
          <b>Bot asks:</b><div style={{ whiteSpace: 'pre-wrap' }}>{t.question}</div>
          <div className="cc-compose" style={{ boxShadow: 'none' }}>
            <input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Your answer…" onKeyDown={(e) => { if (e.key === 'Enter' && answer.trim()) reply(); }} />
            <button className="cc-send" onClick={reply} disabled={busy || !answer.trim()} aria-label="Send"><Send size={16} /></button>
          </div>
          <div className="cc-row-s">Approve/decline buttons for actions (publish, pay, deploy) are on the bot server{url ? <> — <a href={url} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>open</a></> : null}.</div>
          {err && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</div>}
        </div>
      )}
      {t.error && <div className="cc-empty" style={{ color: 'var(--cc-red)' }}>{t.error}</div>}
      <div>
        <div className="cc-muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>OUTPUT</div>
        <div className="cc-answer" style={{ whiteSpace: 'pre-wrap', maxHeight: 520, overflow: 'auto' }}>{t.output || (t.status === 'working' ? 'Bot kaj korche… (10 second por por update hobe)' : '—')}</div>
      </div>
      {t.status !== 'needs_input' && t.status !== 'working' && (
        <div className="cc-compose" style={{ boxShadow: 'none' }}>
          <input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Follow-up (starts a new task in the same chat)…" onKeyDown={(e) => { if (e.key === 'Enter' && answer.trim()) reply(); }} />
          <button className="cc-send" onClick={reply} disabled={busy || !answer.trim()} aria-label="Send"><Send size={16} /></button>
        </div>
      )}
    </section>
  );
}
