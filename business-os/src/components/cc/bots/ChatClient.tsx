'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowUp, Brain, Bot as BotIc, ExternalLink, Square, Copy, Sparkles, Trash2, KeyRound } from 'lucide-react';
import { api, useLoad, type Bot } from './api';
import { BotAvatar, avatarOf } from './avatars';

type Msg = { role: 'user' | 'assistant'; text: string; who?: string; error?: boolean };
type Provider = { id: string; name: string; color: string; configured: boolean; models: string[]; error: string | null };
type Target = { kind: 'bot'; id: string } | { kind: 'model'; provider: string; model: string };
const keyOf = (t: Target | null) => (!t ? '' : t.kind === 'bot' ? 'bot:' + t.id : 'model:' + t.provider + ':' + t.model);

/** Read an OpenAI-style SSE stream and call onText with each content piece. */
async function readStream(body: ReadableStream<Uint8Array>, onText: (t: string) => void) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      let j: { choices?: { delta?: { content?: string } }[]; error?: { message?: string } };
      try { j = JSON.parse(data); } catch { continue; }
      if (j.error) throw new Error(j.error.message || 'Error');
      const t = j.choices?.[0]?.delta?.content;
      if (t) onText(t);
    }
  }
}

function ModelDot({ color, size = 34, label }: { color: string; size?: number; label: string }) {
  return <span style={{ width: size, height: size, borderRadius: '50%', background: color, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: size * 0.42, flex: 'none' }}>{label[0]}</span>;
}

export function ChatClient() {
  const params = useSearchParams();
  const bots = useLoad(useCallback(() => api.bots(), []));
  const models = useLoad(useCallback(() => fetch('/api/models', { cache: 'no-store' }).then((r) => r.json()).then((j) => (j.providers ?? []) as Provider[]), []));
  const s = bots.data;
  const providers = (models.data ?? []).filter((p) => p.configured);
  const [target, setTarget] = useState<Target | null>(null);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [msgs, setMsgs] = useState<Record<string, Msg[]>>({});
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  // first target: ?bot= → Brain → first bot → first model
  useEffect(() => {
    if (target || !bots.data || !models.data) return;
    const want = params.get('bot');
    const list = s?.connected ? s.bots : [];
    const b = (want && list.find((x) => x.id === want || x.name === want)) || list.find((x) => x.name.toLowerCase() === s?.brain.toLowerCase()) || list[0];
    if (b) { setTarget({ kind: 'bot', id: b.id }); return; }
    const p = providers.find((x) => x.models.length);
    if (p) setTarget({ kind: 'model', provider: p.id, model: p.models[0] });
  }, [bots.data, models.data, params, target, s, providers]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, target]);

  const key = keyOf(target);
  const list = msgs[key] ?? [];
  const bot: Bot | undefined = target?.kind === 'bot' ? s?.bots.find((b) => b.id === target.id) : undefined;
  const prov = target?.kind === 'model' ? providers.find((p) => p.id === target.provider) : undefined;
  const name = bot?.name ?? (prov && target?.kind === 'model' ? `${prov.name} · ${target.model}` : '—');
  const push = (k: string, f: (m: Msg[]) => Msg[]) => setMsgs((all) => ({ ...all, [k]: f(all[k] ?? []) }));

  const send = async () => {
    const q = text.trim();
    if (!q || !target || busy) return;
    const k = key;
    const history = list.filter((m) => !m.error && m.text);
    setText('');
    setBusy(true);
    push(k, (m) => [...m, { role: 'user', text: q }, { role: 'assistant', text: '', who: name }]);
    const ctl = new AbortController();
    abort.current = ctl;
    const add = (t: string, error = false) => push(k, (m) => { const c = [...m]; const last = c[c.length - 1]; c[c.length - 1] = { ...last, text: last.text + t, error: error || last.error }; return c; });
    try {
      const r = target.kind === 'bot'
        ? await fetch('/api/bots/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bot: target.id, text: q }), signal: ctl.signal })
        : await fetch('/api/models/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: ctl.signal,
          body: JSON.stringify({ provider: target.provider, model: target.model, messages: [...history.map((m) => ({ role: m.role, content: m.text })), { role: 'user', content: q }] }) });
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { error?: { message?: string } }).error?.message || 'Error ' + r.status);
      }
      await readStream(r.body, (t) => add(t));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') add('⚠ ' + String((e as Error).message || e), true);
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };

  const sideBtn = (on: boolean): React.CSSProperties => ({ border: 0, background: on ? undefined : 'transparent', cursor: 'pointer', textAlign: 'left', width: '100%' });
  const noBots = s && !s.connected;
  const noModels = models.data && providers.length === 0;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '280px minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
      <section className="cc-card" style={{ display: 'grid', gap: 4 }}>
        <div className="cc-sec" style={{ paddingTop: 0, paddingLeft: 4 }}>Bots</div>
        {!s && <div className="cc-row-s">Loading…</div>}
        {noBots && <div className="cc-row-s" style={{ padding: '0 6px 6px' }}>Bot server connect hoy nai — <a href="/agents" style={{ textDecoration: 'underline' }}>setup</a></div>}
        {s?.connected && s.bots.map((b) => {
          const on = target?.kind === 'bot' && target.id === b.id;
          const isBrain = b.name.toLowerCase() === s.brain.toLowerCase();
          return (
            <button key={b.id} className={'cc-nav' + (on ? ' on' : '')} style={sideBtn(on)} onClick={() => setTarget({ kind: 'bot', id: b.id })}>
              <BotAvatar icon={avatarOf(s, b)} size={24} />{b.name}{isBrain && <Brain size={14} strokeWidth={1.8} style={{ opacity: 0.6 }} />}
              {(msgs['bot:' + b.id]?.length ?? 0) > 0 && <span className="cc-count">{Math.ceil((msgs['bot:' + b.id]?.length ?? 0) / 2)}</span>}
            </button>
          );
        })}
        <div className="cc-sec" style={{ paddingLeft: 4 }}>Models (direct)</div>
        {!models.data && <div className="cc-row-s">Loading…</div>}
        {noModels && <div className="cc-row-s" style={{ padding: '0 6px 6px' }}>Kono model key nai. <a href="/admin" style={{ textDecoration: 'underline' }}>Admin → Integrations → &quot;AI models&quot;</a></div>}
        {providers.map((p) => {
          const on = target?.kind === 'model' && target.provider === p.id;
          const chosen = pick[p.id] ?? (target?.kind === 'model' && target.provider === p.id ? target.model : p.models[0]);
          return (
            <div key={p.id} className={'cc-nav' + (on ? ' on' : '')} style={{ display: 'grid', gap: 6, cursor: 'pointer' }} onClick={() => chosen && setTarget({ kind: 'model', provider: p.id, model: chosen })}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><ModelDot color={p.color} size={24} label={p.name} />{p.name}</div>
              {p.error ? <div style={{ fontSize: 11.5, color: 'var(--cc-red)', fontWeight: 500 }}>{p.error.slice(0, 80)}</div> : p.models.length > 0 && (
                <select value={chosen} onClick={(e) => e.stopPropagation()} onChange={(e) => { setPick((x) => ({ ...x, [p.id]: e.target.value })); setTarget({ kind: 'model', provider: p.id, model: e.target.value }); }}
                  style={{ font: 'inherit', fontSize: 12, fontWeight: 500, padding: '4px 6px', borderRadius: 8, border: '1px solid var(--cc-line)', background: 'var(--cc-panel)', color: 'var(--cc-fg)', maxWidth: '100%' }}>
                  {p.models.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              )}
            </div>
          );
        })}
        <a className="cc-btn sm" style={{ marginTop: 10, justifyContent: 'center' }} href="/admin"><KeyRound />Add model keys</a>
        {s?.connected && <a className="cc-btn sm" style={{ justifyContent: 'center' }} href={s.url} target="_blank" rel="noreferrer"><ExternalLink />Bot server</a>}
      </section>

      <section className="cc-card" style={{ display: 'grid', gap: 16, minHeight: 600, alignContent: 'space-between' }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {bot && s ? <BotAvatar icon={avatarOf(s, bot)} size={44} /> : prov ? <ModelDot color={prov.color} size={44} label={prov.name} /> : <span className="cc-row-ic"><Sparkles /></span>}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="cc-row-t">{name}</div>
              <div className="cc-row-s">{bot ? 'Bot: its own model, memory and computer (set on the bot server). Same chat as there.' : prov ? 'Direct model chat. History stays on this page until you reload.' : 'Pick a bot or a model on the left.'}</div>
            </div>
            {list.length > 0 && target?.kind === 'model' && <button className="cc-btn sm" onClick={() => setMsgs((a) => ({ ...a, [key]: [] }))}><Trash2 />New chat</button>}
          </div>
          {list.length === 0 && target && <div className="cc-empty">{name} ke kichu bolun.{bot ? ' Lomba kaj hole Tasks page theke task din — progress track hobe.' : ''}</div>}
          {list.map((m, i) => m.role === 'user' ? (
            <div key={i} className="cc-chat-msg" style={{ justifyContent: 'flex-end' }}><div className="cc-bubble" style={{ whiteSpace: 'pre-wrap', maxWidth: '80%' }}>{m.text}</div></div>
          ) : (
            <div key={i} className="cc-chat-msg">
              {bot && s ? <BotAvatar icon={avatarOf(s, bot)} size={34} /> : prov ? <ModelDot color={prov.color} label={prov.name} /> : <span className="cc-row-ic"><BotIc size={16} /></span>}
              <div style={{ flex: 1, display: 'grid', gap: 6, minWidth: 0 }}>
                <b>{m.who}</b>
                <div className="cc-answer" style={{ whiteSpace: 'pre-wrap', color: m.error ? 'var(--cc-red)' : undefined }}>{m.text || (busy && i === list.length - 1 ? 'Likhche…' : '')}</div>
                {m.text && !m.error && <div><button className="cc-btn sm" onClick={() => navigator.clipboard?.writeText(m.text)}><Copy />Copy</button></div>}
              </div>
            </div>
          ))}
          <div ref={end} />
        </div>
        <div className="cc-compose">
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder={target ? `Message ${name}…` : 'Bot ba model select korun'} disabled={!target} />
          {busy
            ? <button className="cc-send" aria-label="Stop" style={{ background: 'var(--cc-red)' }} onClick={() => abort.current?.abort()}><Square size={16} /></button>
            : <button className="cc-send" aria-label="Send" onClick={send} disabled={!text.trim() || !target}><ArrowUp size={18} /></button>}
        </div>
      </section>
    </div>
  );
}
