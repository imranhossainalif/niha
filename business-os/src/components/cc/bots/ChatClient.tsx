'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowUp, Brain, Bot as BotIc, ExternalLink, Square, Copy } from 'lucide-react';
import { api, useLoad, type Bot } from './api';
import { Setup } from './Setup';
import { BotAvatar, avatarOf } from './avatars';

type Msg = { role: 'user' | 'bot'; text: string; bot?: string; error?: boolean };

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
      try {
        const j = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; error?: { message?: string } };
        if (j.error) throw new Error(j.error.message || 'Bot error');
        const t = j.choices?.[0]?.delta?.content;
        if (t) onText(t);
      } catch (e) { if ((e as Error).message && !(e instanceof SyntaxError)) throw e; }
    }
  }
}

export function ChatClient() {
  const params = useSearchParams();
  const bots = useLoad(useCallback(() => api.bots(), []));
  const s = bots.data;
  const [botId, setBotId] = useState<string>('');
  const [msgs, setMsgs] = useState<Record<string, Msg[]>>({});
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!s?.connected || botId) return;
    const want = params.get('bot');
    const brain = s.bots.find((b) => b.name.toLowerCase() === s.brain.toLowerCase());
    setBotId((want && s.bots.find((b) => b.id === want || b.name === want)?.id) || brain?.id || s.bots[0]?.id || '');
  }, [s, params, botId]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, botId]);

  const bot: Bot | undefined = s?.bots.find((b) => b.id === botId);
  const list = msgs[botId] ?? [];
  const push = (id: string, f: (m: Msg[]) => Msg[]) => setMsgs((all) => ({ ...all, [id]: f(all[id] ?? []) }));

  const send = async () => {
    const q = text.trim();
    if (!q || !bot || busy) return;
    const id = bot.id;
    setText('');
    setBusy(true);
    push(id, (m) => [...m, { role: 'user', text: q }, { role: 'bot', text: '', bot: bot.name }]);
    const ctl = new AbortController();
    abort.current = ctl;
    const add = (t: string, error = false) => push(id, (m) => { const c = [...m]; const last = c[c.length - 1]; c[c.length - 1] = { ...last, text: last.text + t, error: error || last.error }; return c; });
    try {
      const r = await fetch('/api/bots/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ bot: id, text: q }), signal: ctl.signal });
      if (!r.ok || !r.body) {
        const j = await r.json().catch(() => ({}));
        throw new Error((j as { error?: { message?: string } }).error?.message || 'Bot server error ' + r.status);
      }
      await readStream(r.body, (t) => add(t));
    } catch (e) {
      if ((e as Error).name !== 'AbortError') add((list.length ? '\n' : '') + '⚠ ' + String((e as Error).message || e), true);
    } finally {
      setBusy(false);
      abort.current = null;
    }
  };

  if (bots.error) return <div className="cc-empty">{bots.error}</div>;
  if (s && !s.connected) return <Setup s={s} />;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '260px minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
      <section className="cc-card" style={{ display: 'grid', gap: 4 }}>
        <div className="cc-sec" style={{ paddingTop: 0, paddingLeft: 4 }}>Bots</div>
        {!s && <div className="cc-row-s">Loading…</div>}
        {s?.bots.map((b) => {
          const isBrain = b.name.toLowerCase() === s.brain.toLowerCase();
          return (
            <button key={b.id} className={'cc-nav' + (b.id === botId ? ' on' : '')} style={{ border: 0, background: b.id === botId ? undefined : 'transparent', cursor: 'pointer', textAlign: 'left', width: '100%' }} onClick={() => setBotId(b.id)}>
              <BotAvatar preset={avatarOf(s, b)} size={24} />{b.name}{isBrain && <Brain size={14} strokeWidth={1.8} style={{ opacity: .6 }} />}{(msgs[b.id]?.length ?? 0) > 0 && <span className="cc-count">{Math.ceil((msgs[b.id]?.length ?? 0) / 2)}</span>}
            </button>
          );
        })}
        {s?.connected && <a className="cc-btn sm" style={{ marginTop: 10, justifyContent: 'center' }} href={s.url} target="_blank" rel="noreferrer"><ExternalLink />Full history & computer</a>}
      </section>

      <section className="cc-card" style={{ display: 'grid', gap: 16, minHeight: 600, alignContent: 'space-between' }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {bot && s ? <BotAvatar preset={avatarOf(s, bot)} size={44} /> : <span className="cc-row-ic"><BotIc /></span>}
            <div><div className="cc-row-t">{bot?.name ?? '—'}</div><div className="cc-row-s">Model, memory and computer are set on the bot server. This chat is the same chat as there.</div></div>
          </div>
          {list.length === 0 && bot && <div className="cc-empty">{bot.name} ke kichu bolun. Lomba kaj hole Tasks page theke task din — progress track hobe.</div>}
          {list.map((m, i) => m.role === 'user' ? (
            <div key={i} className="cc-chat-msg" style={{ justifyContent: 'flex-end' }}><div className="cc-bubble" style={{ whiteSpace: 'pre-wrap', maxWidth: '80%' }}>{m.text}</div></div>
          ) : (
            <div key={i} className="cc-chat-msg">
              {bot && s ? <BotAvatar preset={avatarOf(s, bot)} size={34} /> : <span className="cc-row-ic" style={{ width: 34, height: 34 }}><BotIc size={16} /></span>}
              <div style={{ flex: 1, display: 'grid', gap: 6, minWidth: 0 }}>
                <b>{m.bot}</b>
                <div className="cc-answer" style={{ whiteSpace: 'pre-wrap', color: m.error ? 'var(--cc-red)' : undefined }}>{m.text || (busy && i === list.length - 1 ? 'Kaj korche…' : '')}</div>
                {m.text && !m.error && <div><button className="cc-btn sm" onClick={() => navigator.clipboard?.writeText(m.text)}><Copy />Copy</button></div>}
              </div>
            </div>
          ))}
          <div ref={end} />
        </div>
        <div className="cc-compose">
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder={bot ? `Message ${bot.name}…` : 'Bot select korun'} disabled={!bot} />
          {busy
            ? <button className="cc-send" aria-label="Stop" style={{ background: 'var(--cc-red)' }} onClick={() => abort.current?.abort()}><Square size={16} /></button>
            : <button className="cc-send" aria-label="Send" onClick={send} disabled={!text.trim() || !bot}><ArrowUp size={18} /></button>}
        </div>
      </section>
    </div>
  );
}
