'use client';
// AI hub = Universal Chat + AI Agents in one place. Both pages render this component; /chat opens the chat view,
// /agents the directory. One composer talks to a bot, a team or a model, in two modes: "Chat" (quick answer, streamed)
// or "Task" (a tracked job on the bot server; its status, question and result appear in the same thread).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowUp, Brain, ChevronDown, Copy, ExternalLink, KeyRound, ListChecks, MessageSquare, Monitor, Palette, Plus,
  RefreshCw, Search, Send, Square, Trash2, Users, Zap,
} from 'lucide-react';
import { api, ago, useLoad, STATUS_LABEL, type Bot, type BotsState, type Task, type Team } from './api';
import { BotAvatar, avatarOf } from './avatars';
import { IconPicker } from './IconPicker';
import { Setup } from './Setup';
import { TeamDialog, confirmDelete } from './dialogs';
import { GROUP_ORDER, groupName, groupOf } from './groups';
import { readStream } from './stream';
import { ModelSwitcher } from './ModelSwitcher';
import './hub.css';

type Provider = { id: string; name: string; color: string; configured: boolean; models: string[]; error: string | null };
type Target = { kind: 'bot'; id: string } | { kind: 'team'; id: string } | { kind: 'model'; provider: string; model: string };
type Msg =
  | { role: 'user' | 'assistant'; text: string; who?: string; error?: boolean; at: number }
  | { role: 'task'; taskId: string; text: string; at: number };
type Mode = 'chat' | 'task';

// All direct models share ONE thread ('model:all'), so switching model mid-chat keeps the conversation.
const keyOf = (t: Target | null) => (!t ? '' : t.kind === 'model' ? 'model:all' : t.kind + ':' + t.id);
const LAST_MODEL = 'ef-hub-model';
const STORE = 'ef-hub-v1';
const loadStore = (): Record<string, Msg[]> => {
  try {
    const all: Record<string, Msg[]> = JSON.parse(localStorage.getItem(STORE) || '{}');
    // older per-provider model threads ('model:openai', …) are merged into the shared one, nothing is dropped
    const old = Object.keys(all).filter((k) => k.startsWith('model:') && k !== 'model:all');
    if (old.length) {
      all['model:all'] = [...(all['model:all'] ?? []), ...old.flatMap((k) => all[k])].sort((a, b) => a.at - b.at);
      for (const k of old) delete all[k];
    }
    return all;
  } catch { return {}; }
};
const saveStore = (m: Record<string, Msg[]>) => { try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.slice(-80)])))); } catch { /* storage full or blocked */ } };

const PILL: Record<Task['status'], string> = { working: 'work', needs_input: 'ask', completed: 'done', failed: 'fail', cancelled: 'idle' };
const STARTERS = {
  brain: ['Ajke ki ki kaj pending ache?', 'Kon bot ke diye ki kaj korabo, plan dao', 'Ei shoptaher top 3 priority ki?'],
  bot: ['Tumi ki ki korte paro?', 'Ajker jonno 3 ta kaj suggest koro', 'Tomar shesh kaj er update dao'],
  model: ['Ekta Facebook post er caption likho', 'Ei lekha ta sohoj Bangla te koro', 'Ekta idea niye brainstorm korbo'],
  team: ['Brief: ki output chai, kobe lagbe, kothay rakhbe'],
};

function MDot({ p, size = 26 }: { p: Provider; size?: number }) {
  return <span className="hub-mdot" style={{ background: p.color, width: size, height: size, fontSize: size * 0.42 }}>{p.name[0]}</span>;
}
function TeamIc({ size = 26 }: { size?: number }) {
  return <span className="hub-mdot" style={{ background: 'var(--cc-violet)', width: size, height: size }}><Users size={size * 0.5} /></span>;
}

export function AIHub({ view }: { view: 'chat' | 'agents' }) {
  const router = useRouter();
  const params = useSearchParams();
  const bots = useLoad(useCallback(() => api.bots(), []));
  const teams = useLoad(useCallback(() => api.teams(), []));
  const tasks = useLoad(useCallback(() => api.tasks(), []), 10000);
  const models = useLoad(useCallback(() => fetch('/api/models', { cache: 'no-store' }).then((r) => r.json()).then((j) => (j.providers ?? []) as Provider[]), []));
  const s = bots.data;
  const allProviders = models.data ?? [];
  const providers = allProviders.filter((p) => p.configured);
  const botList = useMemo(() => (s?.connected ? s.bots : []), [s]);
  const brain = botList.find((b) => b.name.toLowerCase() === (s?.brain ?? '').toLowerCase());
  const [newTeam, setNewTeam] = useState(false);
  const [iconFor, setIconFor] = useState<Bot | null>(null);

  // live state per bot from the task list
  const state = useMemo(() => {
    const m = new Map<string, { work: number; ask: number; last?: Task }>();
    for (const t of tasks.data ?? []) {
      const x = m.get(t.bot_id) ?? { work: 0, ask: 0 };
      if (t.status === 'working') x.work++;
      if (t.status === 'needs_input') x.ask++;
      if (!x.last || t.created_at > x.last.created_at) x.last = t;
      m.set(t.bot_id, x);
    }
    return m;
  }, [tasks.data]);

  const reload = () => { bots.reload(); teams.reload(); tasks.reload(); models.reload(); };
  const head = (
    <div className="hub-top">
      <div>
        <h1>{view === 'chat' ? 'Universal Chat' : 'AI Agents'}</h1>
        <p>{s?.connected ? <><span className="cc-live-dot" />{botList.length} bots · {providers.length} model · {(teams.data ?? []).length} team</> : 'Bots, teams ar model, ek jaygay.'}</p>
      </div>
      <div className="hub-acts">
        <div className="cc-tabs plain">
          <button className={view === 'chat' ? 'on' : ''} onClick={() => router.push('/chat')}><MessageSquare size={14} /> Chat</button>
          <button className={view === 'agents' ? 'on' : ''} onClick={() => router.push('/agents')}><Users size={14} /> Agents</button>
        </div>
        <button className="cc-btn" onClick={reload}><RefreshCw />Refresh</button>
        {s?.connected && <button className="cc-btn" onClick={() => setNewTeam(true)}><Users />New Team</button>}
        {s && <a className="cc-btn dark" href={s.url} target="_blank" rel="noreferrer"><Plus />Create Bot</a>}
      </div>
    </div>
  );

  return (
    <div className="hub">
      {head}
      {bots.error && <div className="cc-empty">{bots.error}</div>}
      {s && !s.connected && <Setup s={s} />}
      {view === 'chat'
        ? <ChatView s={s} botList={botList} brain={brain} teams={teams.data ?? []} providers={providers} modelsLoaded={!!models.data} tasks={tasks.data ?? []} reloadTasks={tasks.reload} state={state} params={params} onIcon={setIconFor} onDeleteTeam={async (t) => { await api.deleteTeam(t.id); teams.reload(); }} />
        : <AgentsView s={s} botList={botList} brain={brain} teams={teams.data ?? []} providers={allProviders} tasks={tasks.data ?? []} state={state} onIcon={setIconFor} onNewTeam={() => setNewTeam(true)} onDeleteTeam={async (t) => { await api.deleteTeam(t.id); teams.reload(); }} />}
      {iconFor && s && <IconPicker bot={iconFor} current={avatarOf(s, iconFor)} onClose={() => setIconFor(null)} onSaved={() => { setIconFor(null); bots.reload(); }} />}
      {newTeam && s && <TeamDialog bots={s.bots} onClose={() => setNewTeam(false)} onSaved={() => { setNewTeam(false); teams.reload(); }} />}
    </div>
  );
}

/* ───────────────────────── chat view ───────────────────────── */

type ChatProps = {
  s: BotsState | null; botList: Bot[]; brain?: Bot; teams: Team[]; providers: Provider[]; modelsLoaded: boolean;
  tasks: Task[]; reloadTasks: () => void; state: Map<string, { work: number; ask: number; last?: Task }>; params: ReturnType<typeof useSearchParams>;
  onIcon: (b: Bot) => void; onDeleteTeam: (t: Team) => Promise<void>;
};

function ChatView({ s, botList, brain, teams, providers, modelsLoaded, tasks, reloadTasks, state, params, onIcon, onDeleteTeam }: ChatProps) {
  const [target, setTarget] = useState<Target | null>(null);
  const [model, setModel] = useState<Record<string, string>>({});
  const [msgs, setMsgs] = useState<Record<string, Msg[]>>({});
  const [mode, setMode] = useState<Mode>('chat');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  // Live progress of the reply being streamed: when it started and how much the model has "thought".
  // Reasoning models (Ergo, DeepSeek V4.1, Grok) send thinking first, so without this the chat looks frozen.
  const [live, setLive] = useState<{ t0: number; think: number } | null>(null);
  const [, setClock] = useState(0);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { setMsgs(loadStore()); }, []);
  // tick once a second while a reply streams, so the elapsed counter moves even when no token has arrived
  useEffect(() => { if (!busy) return; const id = setInterval(() => setClock((n) => n + 1), 1000); return () => clearInterval(id); }, [busy]);
  useEffect(() => { if (Object.keys(msgs).length) saveStore(msgs); }, [msgs]);

  // first target from the URL (?bot= ?team= ?model= ?mode=task), else the Brain bot, else the first model
  useEffect(() => {
    if (target || !s || !modelsLoaded) return;
    const want = params.get('bot'), team = params.get('team'), mdl = params.get('model');
    if (params.get('mode') === 'task') setMode('task');
    const tm = team && teams.find((t) => t.id === team);
    if (tm) { setTarget({ kind: 'team', id: tm.id }); setMode('task'); return; }
    const pv = mdl && providers.find((p) => p.id === mdl);
    const last = (() => { try { return JSON.parse(localStorage.getItem(LAST_MODEL) || 'null') as { provider: string; model: string } | null; } catch { return null; } })();
    if (pv && pv.models[0]) { const m = last?.provider === pv.id && pv.models.includes(last.model) ? last.model : pv.models[0]; setTarget({ kind: 'model', provider: pv.id, model: m }); return; }
    const b = (want && botList.find((x) => x.id === want || x.name === want)) || brain || botList[0];
    if (b) { setTarget({ kind: 'bot', id: b.id }); return; }
    const lp = last && providers.find((x) => x.id === last.provider && x.models.includes(last.model));
    if (lp && last) { setTarget({ kind: 'model', provider: lp.id, model: last.model }); return; }
    const p = providers.find((x) => x.models.length);
    if (p) setTarget({ kind: 'model', provider: p.id, model: p.models[0] });
  }, [s, modelsLoaded, params, target, teams, providers, botList, brain]);

  const key = keyOf(target);
  const list = msgs[key] ?? [];
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [list.length, key, busy]);
  useEffect(() => { if (ta.current) { ta.current.style.height = 'auto'; ta.current.style.height = Math.min(ta.current.scrollHeight, 160) + 'px'; } }, [text]);

  const bot = target?.kind === 'bot' ? botList.find((b) => b.id === target.id) : undefined;
  const team = target?.kind === 'team' ? teams.find((t) => t.id === target.id) : undefined;
  const prov = target?.kind === 'model' ? providers.find((p) => p.id === target.provider) : undefined;
  const curModel = target?.kind === 'model' ? (model[target.provider] ?? target.model) : '';
  const name = bot?.name ?? team?.name ?? (prov ? prov.name : '—');
  const isBrain = !!bot && bot.id === brain?.id;
  const canTask = target?.kind === 'bot' || target?.kind === 'team';
  const canChat = target?.kind === 'bot' || target?.kind === 'model';
  const effMode: Mode = !canChat ? 'task' : !canTask ? 'chat' : mode;

  const pick = (t: Target) => {
    setTarget(t); if (t.kind === 'team') setMode('task');
    if (t.kind === 'model') { setModel((x) => ({ ...x, [t.provider]: t.model })); try { localStorage.setItem(LAST_MODEL, JSON.stringify({ provider: t.provider, model: t.model })); } catch { /* blocked */ } }
    setTimeout(() => ta.current?.focus(), 30);
  };
  const push = (k: string, f: (m: Msg[]) => Msg[]) => setMsgs((all) => ({ ...all, [k]: f(all[k] ?? []) }));

  const send = async (raw?: string) => {
    const qText = (raw ?? text).trim();
    if (!qText || !target || busy) return;
    const k = key;
    setText('');
    if (effMode === 'task') {
      setBusy(true);
      push(k, (m) => [...m, { role: 'user', text: qText, at: Date.now() }]);
      try {
        const t = await api.startTask(target.kind === 'team' ? { team: target.id, text: qText } : { bot: (target as { id: string }).id, text: qText });
        push(k, (m) => [...m, { role: 'task', taskId: t.id, text: qText, at: Date.now() }]);
        reloadTasks();
      } catch (e) {
        push(k, (m) => [...m, { role: 'assistant', text: '⚠ ' + String((e as Error).message || e), error: true, who: name, at: Date.now() }]);
      } finally { setBusy(false); }
      return;
    }
    const history = list.filter((m): m is Extract<Msg, { role: 'user' | 'assistant' }> => m.role !== 'task' && !(m as { error?: boolean }).error && !!m.text);
    setBusy(true);
    const who = target.kind === 'model' ? `${prov?.name ?? ''} · ${curModel}` : name;
    push(k, (m) => [...m, { role: 'user', text: qText, at: Date.now() }, { role: 'assistant', text: '', who, at: Date.now() }]);
    const ctl = new AbortController();
    abort.current = ctl;
    setLive({ t0: Date.now(), think: 0 });
    const add = (t: string, error = false) => push(k, (m) => {
      const c = [...m]; const last = c[c.length - 1];
      if (last && last.role === 'assistant') c[c.length - 1] = { ...last, text: last.text + t, error: error || last.error };
      return c;
    });
    const think = (t: string) => setLive((l) => (l ? { ...l, think: l.think + t.length } : l));
    try {
      const r = target.kind === 'bot'
        ? await fetch('/api/bots/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bot: target.id, text: qText }), signal: ctl.signal })
        : await fetch('/api/models/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
          body: JSON.stringify({ provider: (target as { provider: string }).provider, model: curModel, messages: [...history.slice(-30).map((m) => ({ role: m.role, content: m.text })), { role: 'user', content: qText }] }) });
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { error?: { message?: string } }).error?.message || 'Error ' + r.status);
      }
      await readStream(r.body, (t) => add(t), think);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') add('⚠ ' + String((e as Error).message || e), true);
    } finally { setBusy(false); setLive(null); abort.current = null; }
  };

  // rail data
  const ql = q.trim().toLowerCase();
  const hit = (n: string) => !ql || n.toLowerCase().includes(ql);
  const groups = useMemo(() => {
    const g = new Map<string, Bot[]>();
    for (const b of botList) { if (b.id === brain?.id) continue; const id = groupOf(b.name); g.set(id, [...(g.get(id) ?? []), b]); }
    return GROUP_ORDER.filter((id) => g.has(id)).map((id) => ({ id, name: groupName(id), bots: g.get(id)! }));
  }, [botList, brain]);
  const curGroup = bot ? groupOf(bot.name) : '';
  const asksIn = (id: string) => groups.find((g) => g.id === id)?.bots.some((b) => state.get(b.id)?.ask) ?? false;
  const isOpen = (id: string) => !!ql || (open[id] ?? (id === curGroup || id === 'core' || asksIn(id)));
  const dot = (id: string) => { const x = state.get(id); return x?.ask ? <span className="hub-dot ask" title="Tomar uttor lagbe" /> : x?.work ? <span className="hub-dot work" title="Kaj cholche" /> : null; };
  const unread = (k: string) => { const n = (msgs[k] ?? []).filter((m) => m.role === 'user').length; return n ? <span className="hub-cnt">{n}</span> : null; };

  const myTasks = tasks.filter((t) => (bot && t.bot_id === bot.id) || (team && (t.team === team.id || t.team === team.name))).slice(0, 8);
  const starters = isBrain ? STARTERS.brain : bot ? STARTERS.bot : team ? STARTERS.team : STARTERS.model;
  // "24s · vabche" under the dots — so a reasoning model that thinks for a minute never looks frozen.
  const waitInfo = (i: number) => {
    if (!busy || !live || i !== list.length - 1) return null;
    const sec = Math.max(0, Math.round((Date.now() - live.t0) / 1000));
    const th = live.think >= 1000 ? (live.think / 1000).toFixed(1) + 'k' : String(live.think);
    return { sec, label: live.think > 0 ? `vabche · ${th}` : 'model er opekkhay' };
  };

  return (
    <div className="hub-chat">
      {/* rail */}
      <aside className="hub-pane hub-rail">
        <label className="hub-find"><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bot, team ba model khujun…" /></label>
        <div className="hub-scroll" style={{ paddingBottom: 10 }}>
          {!s && <div className="cc-row-s" style={{ padding: 16 }}>Loading…</div>}
          {brain && s && hit(brain.name) && (
            <button className={'hub-brain' + (bot?.id === brain.id ? ' on' : '')} onClick={() => pick({ kind: 'bot', id: brain.id })} style={{ width: 'calc(100% - 24px)' }}>
              <BotAvatar icon={avatarOf(s, brain)} size={34} />
              <span style={{ flex: 1, minWidth: 0 }}><b>{brain.name}</b><small>Main Brain · shob bot control kore</small></span>
              {dot(brain.id)}
            </button>
          )}
          {groups.map((g) => {
            const shown = g.bots.filter((b) => hit(b.name));
            if (!shown.length) return null;
            const asks = g.bots.some((b) => state.get(b.id)?.ask);
            return (
              <div key={g.id}>
                <button className={'hub-grp' + (isOpen(g.id) ? '' : ' shut')} onClick={() => setOpen((o) => ({ ...o, [g.id]: !isOpen(g.id) }))}>
                  <ChevronDown />{g.name}{asks && <span className="hub-dot ask" />}<span className="n">{shown.length}</span>
                </button>
                {isOpen(g.id) && shown.map((b) => (
                  <button key={b.id} className={'hub-item' + (bot?.id === b.id ? ' on' : '')} onClick={() => pick({ kind: 'bot', id: b.id })}>
                    {s && <BotAvatar icon={avatarOf(s, b)} size={26} />}<span className="nm">{b.name}</span>{dot(b.id)}{unread('bot:' + b.id)}
                  </button>
                ))}
              </div>
            );
          })}
          {teams.filter((t) => hit(t.name)).length > 0 && <div className="hub-grp" style={{ cursor: 'default' }}>Teams<span className="n">{teams.length}</span></div>}
          {teams.filter((t) => hit(t.name)).map((t) => (
            <button key={t.id} className={'hub-item' + (team?.id === t.id ? ' on' : '')} onClick={() => pick({ kind: 'team', id: t.id })}>
              <TeamIc /><span className="nm">{t.name}</span><span className="hub-cnt">{t.members.length}</span>
            </button>
          ))}
          <div className="hub-grp" style={{ cursor: 'default' }}>Models (direct)<span className="n">{providers.length}</span></div>
          {modelsLoaded && providers.length === 0 && <div className="cc-row-s" style={{ padding: '0 16px 6px' }}>Kono model key nai. <a href="/admin" style={{ textDecoration: 'underline' }}>Key add korun</a></div>}
          {providers.filter((p) => hit(p.name)).map((p) => (
            <button key={p.id} className={'hub-item' + (prov?.id === p.id ? ' on' : '')} onClick={() => p.models[0] && pick({ kind: 'model', provider: p.id, model: model[p.id] ?? p.models[0] })} title={p.error ?? ''}>
              <MDot p={p} /><span className="nm">{p.name}</span>{p.error ? <span className="hub-dot" style={{ background: 'var(--cc-red)' }} /> : <span className="hub-cnt">{p.models.length}</span>}
            </button>
          ))}
        </div>
      </aside>

      {/* thread */}
      <section className="hub-pane hub-thread">
        <div className="hub-th">
          {bot && s ? <BotAvatar icon={avatarOf(s, bot)} size={40} /> : team ? <TeamIc size={40} /> : prov ? <MDot p={prov} size={40} /> : <span className="cc-row-ic"><Brain /></span>}
          <div className="t">
            <b>{name}</b>
            <span>{isBrain ? 'Main Brain · team task gulo eke diye cholbe' : bot ? groupName(groupOf(bot.name)) + ' · nijer model, memory ar computer ache' : team ? team.members.length + ' member · Brain bot lead kore' : prov ? 'Direct model · model bodlale chat ta ek thake' : 'Bam theke kauke select korun'}</span>
          </div>
          {/* always visible: with a bot/team open it reads "Model select" and switches to that model's chat */}
          {providers.length > 0 && (
            <ModelSwitcher providers={providers} value={prov && target?.kind === 'model' ? { provider: prov.id, model: curModel } : null} onChange={(v) => pick({ kind: 'model', ...v })} />
          )}
          {list.length > 0 && <button className="cc-btn sm" onClick={() => setMsgs((a) => ({ ...a, [key]: [] }))} title="Ei browser theke chat muche felun"><Trash2 />Clear</button>}
        </div>

        <div className="hub-scroll" style={{ display: 'flex', flexDirection: 'column' }}>
          {list.length === 0 && target ? (
            <div className="hub-empty">
              {bot && s ? <BotAvatar icon={avatarOf(s, bot)} size={64} /> : team ? <TeamIc size={56} /> : prov ? <MDot p={prov} size={56} /> : null}
              <b>{name} ke ki bolben?</b>
              <p>{canTask && canChat ? 'Chat = shathe shathe uttor. Task = lomba kaj; progress, proshno ar result ekhanei ashbe.' : team ? 'Team ke ekta task din. Brain bot kaj bhag kore member der dibe, ekta result ferot dibe.' : 'Model er sathe direct kotha. Kono bot ba tool nai, shudhu uttor.'}</p>
              <div className="hub-chips">{starters.map((x) => <button key={x} onClick={() => team ? setText(x + '\n') : send(x)}>{x}</button>)}</div>
            </div>
          ) : (
            <div className="hub-msgs">
              {list.map((m, i) => m.role === 'user' ? (
                <div key={i} className="hub-m me"><div className="b">{m.text}</div></div>
              ) : m.role === 'task' ? (
                <TaskCard key={i} task={tasks.find((t) => t.id === m.taskId)} text={m.text} onChanged={reloadTasks} />
              ) : (
                <div key={i} className="hub-m">
                  {bot && s ? <BotAvatar icon={avatarOf(s, bot)} size={30} /> : prov ? <MDot p={prov} size={30} /> : <TeamIc size={30} />}
                  <div className="a">
                    <b>{m.who}</b>
                    {m.text ? <div className={'x' + (m.error ? ' err' : '')}>{m.text}</div> : (
                      <span className="hub-typing">
                        <i /><i /><i />
                        {(() => {
                          const w = waitInfo(i);
                          if (!w) return null;
                          return <em className="hub-wait">{w.sec}s · {w.label}{w.sec > 25 ? ' — onno model e switch korleo ei chat theke jabe' : ''}</em>;
                        })()}
                      </span>
                    )}
                    {m.text && !m.error && <div className="tools">
                      <button className="hub-mini" onClick={() => navigator.clipboard?.writeText(m.text)}><Copy />Copy</button>
                      {bot && <button className="hub-mini" onClick={() => { setMode('task'); setText(m.text.slice(0, 1500)); ta.current?.focus(); }}><ListChecks />Task banao</button>}
                    </div>}
                  </div>
                </div>
              ))}
              <div ref={end} />
            </div>
          )}
        </div>

        <div className="hub-comp">
          <textarea ref={ta} rows={1} value={text} onChange={(e) => setText(e.target.value)} disabled={!target}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={!target ? 'Bam theke bot, team ba model select korun' : effMode === 'task' ? `${name} ke kaj din: ki korte hobe, ki output chai…` : `Message ${name}…`} />
          <div className="row">
            <div className="hub-mode">
              <button className={effMode === 'chat' ? 'on' : ''} disabled={!canChat} onClick={() => setMode('chat')}><MessageSquare />Chat</button>
              <button className={effMode === 'task' ? 'on' : ''} disabled={!canTask} onClick={() => setMode('task')}><Zap />Task</button>
            </div>
            <span className="hub-hint">{effMode === 'task' ? 'Task track hobe · Tasks page eo dekha jabe' : 'Enter = pathan · Shift+Enter = notun line'}</span>
            {busy && effMode === 'chat'
              ? <button className="hub-send" aria-label="Stop" style={{ background: 'var(--cc-red)' }} onClick={() => abort.current?.abort()}><Square size={15} /></button>
              : <button className="hub-send" aria-label="Send" onClick={() => send()} disabled={!text.trim() || !target || busy}>{effMode === 'task' ? <Send size={16} /> : <ArrowUp size={18} />}</button>}
          </div>
        </div>
      </section>

      {/* context */}
      <aside className="hub-pane hub-ctxpane">
        <div className="hub-scroll hub-ctx">
          {bot && s ? (
            <>
              <div className="who">
                <button className="hub-iconbtn" onClick={() => onIcon(bot)} title="Icon bodlao"><BotAvatar icon={avatarOf(s, bot)} size={72} /></button>
                <b>{bot.name}</b>
                <span className={'hub-pill ' + (state.get(bot.id)?.ask ? 'ask' : state.get(bot.id)?.work ? 'work' : 'idle')}>{state.get(bot.id)?.ask ? 'Tomar uttor lagbe' : state.get(bot.id)?.work ? 'Kaj cholche' : 'Ready'}</span>
              </div>
              <div className="acts">
                <a className="cc-btn sm" href={s.url} target="_blank" rel="noreferrer" title="Bot server e er computer ar settings"><Monitor />Computer</a>
                <button className="cc-btn sm" onClick={() => onIcon(bot)}><Palette />Icon</button>
              </div>
              <TaskList tasks={myTasks} />
            </>
          ) : team && s ? (
            <>
              <div className="who"><TeamIc size={64} /><b>{team.name}</b>{team.goal && <span className="cc-row-s">{team.goal}</span>}</div>
              <div><h4>Members</h4>
                <div className="hub-tl" style={{ marginTop: 6 }}>{team.members.map((id) => { const m = botList.find((b) => b.id === id); return m ? <a key={id} onClick={() => pick({ kind: 'bot', id })} style={{ cursor: 'pointer' }}><BotAvatar icon={avatarOf(s, m)} size={24} /><span>{m.name}</span></a> : null; })}</div>
              </div>
              <button className="cc-btn sm" onClick={async () => { if (confirmDelete(team.name)) { await onDeleteTeam(team); setTarget(null); } }} title="Abar click korle delete hobe"><Trash2 />Team delete</button>
              <TaskList tasks={myTasks} />
            </>
          ) : prov ? (
            <>
              <div className="who"><MDot p={prov} size={64} /><b>{prov.name}</b><span className="cc-row-s">{prov.models.length} model</span></div>
              <div className="cc-row-s">Direct chat e bot er memory, tool ba computer nai. Lomba kaj er jonno kono bot select kore Task din.</div>
              <a className="cc-btn sm" href="/admin" style={{ justifyContent: 'center' }}><KeyRound />Model keys</a>
            </>
          ) : <div className="cc-row-s">Kichu select kora nai.</div>}
        </div>
      </aside>
    </div>
  );
}

function TaskList({ tasks }: { tasks: Task[] }) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center' }}><h4 style={{ flex: 1 }}>Recent tasks</h4><Link href="/tasks" className="cc-row-s" style={{ textDecoration: 'underline' }}>Shob</Link></div>
      {tasks.length === 0 ? <div className="cc-row-s" style={{ marginTop: 6 }}>Ekhono kono task nai.</div> : (
        <div className="hub-tl" style={{ marginTop: 6 }}>
          {tasks.map((t) => <Link key={t.id} href="/tasks"><span>{t.input.split('\n')[0]}</span><i className={'hub-pill ' + PILL[t.status]} style={{ fontStyle: 'normal' }}>{STATUS_LABEL[t.status]}</i></Link>)}
        </div>
      )}
    </div>
  );
}

function TaskCard({ task, text, onChanged }: { task?: Task; text: string; onChanged: () => void }) {
  const [ans, setAns] = useState('');
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const st = task?.status ?? 'working';
  const out = task?.output ?? '';
  return (
    <div className="hub-m">
      <span className="hub-mdot" style={{ background: 'var(--cc-dark)', width: 30, height: 30 }}><Zap size={14} /></span>
      <div className="a">
        <div className="hub-task">
          <div className="h"><span style={{ flex: 1 }}>Task{task ? ' · ' + task.bot_name : ''}</span><span className={'hub-pill ' + PILL[st]}>{STATUS_LABEL[st]}</span></div>
          <div className="cc-row-s" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{text.split('\n')[0]}</div>
          {st === 'working' && <span className="hub-typing"><i /><i /><i /></span>}
          {st === 'needs_input' && task?.question && (
            <>
              <div className="q"><b>Proshno:</b> {task.question}</div>
              <div className="reply">
                <input value={ans} onChange={(e) => setAns(e.target.value)} placeholder="Uttor likhun…" onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget.nextSibling as HTMLButtonElement)?.click(); }} />
                <button className="cc-btn sm dark" disabled={!ans.trim() || busy} onClick={async () => { setBusy(true); try { await api.reply(task.id, ans); setAns(''); onChanged(); } finally { setBusy(false); } }}><Send />Pathan</button>
              </div>
            </>
          )}
          {st === 'completed' && out && (
            <>
              <div className="q">{more || out.length <= 600 ? out : out.slice(0, 600) + '…'}</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {out.length > 600 && <button className="hub-mini" onClick={() => setMore(!more)}>{more ? 'Kom dekhao' : 'Puro dekhao'}</button>}
                <button className="hub-mini" onClick={() => navigator.clipboard?.writeText(out)}><Copy />Copy</button>
              </div>
            </>
          )}
          {(st === 'failed' || st === 'cancelled') && <div className="q" style={{ color: 'var(--cc-red)' }}>{task?.error || 'Task shesh hoy nai.'}</div>}
          {task && <div className="cc-row-s" style={{ fontSize: 11.5 }}>{ago(task.updated_at)} update · <Link href="/tasks" style={{ textDecoration: 'underline' }}>Tasks page</Link></div>}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── agents view ───────────────────────── */

function AgentsView({ s, botList, brain, teams, providers, tasks, state, onIcon, onNewTeam, onDeleteTeam }: {
  s: ChatProps['s']; botList: Bot[]; brain?: Bot; teams: Team[]; providers: Provider[]; tasks: Task[];
  state: ChatProps['state']; onIcon: (b: Bot) => void; onNewTeam: () => void; onDeleteTeam: (t: Team) => Promise<void>;
}) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const ql = q.trim().toLowerCase();
  const groups = useMemo(() => {
    const g = new Map<string, Bot[]>();
    for (const b of botList) { if (b.id === brain?.id || (ql && !b.name.toLowerCase().includes(ql))) continue; const id = groupOf(b.name); g.set(id, [...(g.get(id) ?? []), b]); }
    return GROUP_ORDER.filter((id) => g.has(id)).map((id) => ({ id, name: groupName(id), bots: g.get(id)! }));
  }, [botList, brain, ql]);
  if (!s?.connected) return null;
  const working = tasks.filter((t) => t.status === 'working').length;
  const asking = tasks.filter((t) => t.status === 'needs_input').length;
  const go = (b: Bot, task = false) => router.push('/chat?bot=' + encodeURIComponent(b.id) + (task ? '&mode=task' : ''));

  return (
    <>
      <section className="hub-hero">
        {brain ? <button className="hub-iconbtn" onClick={() => onIcon(brain)} title="Icon bodlao" style={{ background: 'rgba(255,255,255,.1)', padding: 6 }}><BotAvatar icon={avatarOf(s, brain)} size={54} /></button> : <span className="cc-stat-ic" style={{ background: 'rgba(255,255,255,.12)' }}><Brain /></span>}
        <div className="t">
          <b>{brain ? brain.name : s.brain} · Main Brain</b>
          <span>{brain ? 'Shob bot ar team control kore. Team task eke diye jay: kaj bhag kore, check kore, report dey.' : `"${s.brain}" name e kono bot nai. Bot server e banan, tahole team task cholbe.`}</span>
        </div>
        {brain && <>
          <button className="cc-btn lite" onClick={() => go(brain)}><MessageSquare />Chat</button>
          <button className="cc-btn" onClick={() => go(brain, true)}><Send />Give task</button>
        </>}
      </section>

      <div className="hub-stats">
        <div className="hub-stat"><b>{botList.length}</b><span>Bots live</span></div>
        <div className="hub-stat"><b style={{ color: working ? 'var(--cc-blue)' : undefined }}>{working}</b><span>Kaj cholche</span></div>
        <Link href="/tasks" className="hub-stat"><b style={{ color: asking ? 'var(--cc-amber)' : undefined }}>{asking}</b><span>Tomar uttor lagbe</span></Link>
        <div className="hub-stat"><b>{teams.length}</b><span>Teams</span></div>
        <div className="hub-stat"><b>{providers.filter((p) => p.configured && !p.error).length}/{providers.length}</b><span>Model connected</span></div>
      </div>

      <label className="hub-find" style={{ margin: 0, maxWidth: 360, background: 'var(--cc-panel)' }}><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Bot khujun…" /></label>

      {groups.map((g) => (
        <div key={g.id} style={{ display: 'grid', gap: 12 }}>
          <div className="hub-sec"><h3>{g.name}</h3><span>{g.bots.length}</span></div>
          <div className="hub-cards">
            {g.bots.map((b) => {
              const x = state.get(b.id);
              return (
                <div key={b.id} className="hub-card">
                  <div className="top">
                    <button className="hub-iconbtn" onClick={() => onIcon(b)} title="Icon bodlao"><BotAvatar icon={avatarOf(s, b)} size={42} /></button>
                    <div className="n"><b>{b.name}</b><span className={'hub-pill ' + (x?.ask ? 'ask' : x?.work ? 'work' : 'idle')}>{x?.ask ? 'Uttor lagbe' : x?.work ? 'Kaj cholche' : 'Ready'}</span></div>
                  </div>
                  <div className="last" title={x?.last?.input}>{x?.last ? 'Shesh: ' + x.last.input.split('\n')[0] : 'Ekhono kono task nai'}</div>
                  <div className="btns">
                    <button className="cc-btn sm" onClick={() => go(b)}><MessageSquare />Chat</button>
                    <button className="cc-btn sm" onClick={() => go(b, true)}><Send />Task</button>
                    <a className="cc-btn sm ic" href={s.url} target="_blank" rel="noreferrer" title="Computer ar settings (bot server)"><Monitor /></a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      <div className="hub-sec"><h3>Teams</h3><span>{teams.length}</span><button className="cc-btn sm" style={{ marginLeft: 'auto' }} onClick={onNewTeam}><Plus />New</button></div>
      {teams.length === 0 ? <div className="cc-empty">Ekhono kono team nai. 2–10 ta bot niye team banan; team task Brain bot lead kore.</div> : (
        <div className="hub-cards">
          {teams.map((t) => (
            <div key={t.id} className="hub-card">
              <div className="top"><TeamIc size={42} /><div className="n"><b>{t.name}</b><span className="cc-row-s">{t.members.length} member</span></div></div>
              <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>{t.members.map((id) => { const m = botList.find((b) => b.id === id); return m ? <span key={id} title={m.name}><BotAvatar icon={avatarOf(s, m)} size={24} /></span> : null; })}</div>
              {t.goal && <div className="last">{t.goal}</div>}
              <div className="btns">
                <button className="cc-btn sm" onClick={() => router.push('/chat?team=' + encodeURIComponent(t.id))}><Send />Task</button>
                <button className="cc-btn sm ic" title="Delete (abar click korun)" onClick={async () => { if (confirmDelete(t.name)) await onDeleteTeam(t); }}><Trash2 /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="hub-sec"><h3>Models (direct)</h3><span>{providers.length}</span><a className="cc-btn sm" style={{ marginLeft: 'auto' }} href="/admin"><KeyRound />Keys</a></div>
      <div className="hub-cards">
        {providers.map((p) => (
          <div key={p.id} className="hub-card">
            <div className="top"><MDot p={p} size={42} /><div className="n"><b>{p.name}</b>
              <span className={'hub-pill ' + (!p.configured ? 'idle' : p.error ? 'fail' : 'done')}>{!p.configured ? 'Key nai' : p.error ? 'Error' : p.models.length + ' model'}</span></div></div>
            {p.error && <div className="last" title={p.error}>{p.error}</div>}
            <div className="btns">
              {p.configured && !p.error ? <button className="cc-btn sm" onClick={() => router.push('/chat?model=' + p.id)}><MessageSquare />Chat</button>
                : <a className="cc-btn sm" href="/admin"><KeyRound />Key add</a>}
              {p.configured && <a className="cc-btn sm ic" href="/admin" title="Key bodlao"><ExternalLink /></a>}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
