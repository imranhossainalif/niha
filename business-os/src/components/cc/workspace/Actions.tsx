'use client';
// Buttons that do something: run a background job now, hand the module to a bot, answer a bot that is waiting.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Play, Sparkles, Check, Send, ArrowUpRight } from 'lucide-react';
import { api, type Bot } from '@/components/cc/bots/api';
import { post } from '@/components/cc/pages/useJson';

export function RunNow({ job, small }: { job: string; small?: boolean }) {
  const [st, setSt] = useState<'idle' | 'busy' | 'ok' | 'err'>('idle');
  const [msg, setMsg] = useState('');
  const go = async () => {
    setSt('busy');
    try { await post('/api/jobs', { kind: job }); setSt('ok'); setMsg('Queue te deya hoyeche — 1-2 minute por refresh koro'); }
    catch (e) { setSt('err'); setMsg(String((e as Error).message)); }
  };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <button className={'cc-btn' + (small ? ' sm' : '') + (st === 'ok' ? '' : ' dark')} onClick={go} disabled={st === 'busy' || st === 'ok'}>
        {st === 'ok' ? <Check /> : <Play />}{st === 'busy' ? 'Starting…' : st === 'ok' ? 'Queued' : 'Run now'}
      </button>
      {msg && <span className="cc-row-s" style={{ color: st === 'err' ? 'var(--cc-red)' : undefined }}>{msg}</span>}
    </span>
  );
}

export function AskBot({ module, name, context }: { module: string; name: string; context: string }) {
  const [open, setOpen] = useState(false);
  const [bots, setBots] = useState<Bot[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [bot, setBot] = useState('');
  const [text, setText] = useState(`Kids Care BD · ${name}\nEkhonkar data (FACT): ${context}\n\nKaj: `);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!open || bots) return;
    api.bots().then((s) => {
      if (!s.connected) { setErr(s.message || 'Bot server connect nai'); return; }
      setBots(s.bots);
      const brain = s.bots.find((b) => b.name.toLowerCase() === (s.brain || 'brain').toLowerCase());
      setBot((brain ?? s.bots[0])?.id ?? '');
    }).catch((e) => setErr(String(e.message)));
  }, [open, bots]);
  const send = async () => {
    setErr(null);
    try { await api.startTask({ bot, text, business: 'kidscare', module }); setDone(true); } catch (e) { setErr(String((e as Error).message)); }
  };
  if (!open) return <button className="cc-btn" onClick={() => setOpen(true)}><Sparkles />Bot ke dao</button>;
  return (
    <div className="ws-panel ws-ask" style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 'min(440px, 92vw)', zIndex: 20, padding: 14, display: 'grid', gap: 8 }}>
      {done ? (
        <>
          <b>Task deya hoyeche ✓</b>
          <span className="cc-row-s">Bot kaj korche. Uttor Tasks page e asbe; proshno korle ekhane "Decision" e dekhabe.</span>
          <div style={{ display: 'flex', gap: 8 }}><Link className="cc-btn sm dark" href="/tasks"><ArrowUpRight />Tasks</Link><button className="cc-btn sm" onClick={() => { setOpen(false); setDone(false); }}>Close</button></div>
        </>
      ) : (
        <>
          <b style={{ fontSize: 14 }}>Bot ke ei kaj dao</b>
          {bots ? <select value={bot} onChange={(e) => setBot(e.target.value)}>{bots.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select> : !err && <span className="cc-row-s">Bot list asche…</span>}
          <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} />
          {err && <span className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</span>}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button className="cc-btn sm" onClick={() => setOpen(false)}>Cancel</button>
            <button className="cc-btn sm dark" disabled={!bot || text.trim().length < 10} onClick={send}><Send />Send</button>
          </div>
        </>
      )}
    </div>
  );
}

export function AnswerBot({ task }: { task: string }) {
  const [text, setText] = useState('');
  const [st, setSt] = useState<'idle' | 'busy' | 'ok' | 'err'>('idle');
  const [err, setErr] = useState('');
  if (st === 'ok') return <span className="cc-row-s" style={{ color: 'var(--cc-green)' }}>Uttor pathano hoyeche ✓</span>;
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tomar uttor / approve / change bolo…" />
      <div className="ws-dec-act">
        <button className="cc-btn sm dark" disabled={st === 'busy' || !text.trim()} onClick={async () => { setSt('busy'); try { await api.reply(task, text); setSt('ok'); } catch (e) { setErr(String((e as Error).message)); setSt('err'); } }}><Send />Send</button>
        <button className="cc-btn sm" disabled={st === 'busy'} onClick={async () => { setSt('busy'); try { await api.reply(task, 'Approved. Egiye jao.'); setSt('ok'); } catch (e) { setErr(String((e as Error).message)); setSt('err'); } }}><Check />Approve</button>
      </div>
      {err && <span className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</span>}
    </div>
  );
}
