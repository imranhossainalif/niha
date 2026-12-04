'use client';
// Universal Chat model switcher: "kajer jonno best" quick picks + search across every connected model.
// Switching keeps the same conversation, so one chat can move from a fast model to a strong one mid-way.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, Sparkles } from 'lucide-react';

export type MProvider = { id: string; name: string; color: string; configured: boolean; models: string[]; error: string | null };
export type MPick = { provider: string; model: string };

// Suggestions only (HYPOTHESIS, not a benchmark): the owner can always pick anything from the list below.
const PRESETS: { id: string; label: string; hint: string; want: { p: string; re: RegExp }[] }[] = [
  { id: 'code', label: 'Coding / technical', hint: 'kothin kaj, code, plan', want: [{ p: 'anthropic', re: /^claude-opus/ }, { p: 'openrouter', re: /^anthropic\/claude-opus/ }] },
  { id: 'write', label: 'Lekha · caption · Bangla', hint: 'post, ad copy, email', want: [{ p: 'anthropic', re: /^claude-sonnet/ }, { p: 'openrouter', re: /^anthropic\/claude-sonnet/ }] },
  { id: 'fast', label: 'Druto + sosta', hint: 'choto proshno, summary', want: [{ p: 'anthropic', re: /^claude-haiku/ }, { p: 'openrouter', re: /^amazon\/ergo/ }] },
  { id: 'ergo', label: 'Ergo (AWS)', hint: 'sosta, coding e bhalo bole dabi', want: [{ p: 'openrouter', re: /^amazon\/ergo/ }] },
  { id: 'muse', label: 'Muse Spark (Meta)', hint: 'Meta er model', want: [{ p: 'meta', re: /muse-spark/ }, { p: 'openrouter', re: /^meta\/muse-spark-\d/ }] },
  { id: 'long', label: 'Lomba document / research', hint: 'onek boro lekha porte', want: [{ p: 'gemini', re: /gemini-[\d.]+-pro/ }, { p: 'openrouter', re: /^google\/gemini-[\d.]+-pro/ }] },
  { id: 'second', label: 'Second opinion (GPT)', hint: 'onno chokhe dekhte', want: [{ p: 'openai', re: /^gpt-\d+(\.\d+)?$/ }, { p: 'openrouter', re: /^openai\/gpt-\d+(\.\d+)?$/ }] },
];

/** Newest-looking match: model ids sort so higher versions come first ("claude-opus-5-5" before "claude-opus-4-1"). */
function bestOf(models: string[], re: RegExp) {
  return models.filter((m) => re.test(m) && !/(preview|exp|:free|:batch|contributor|mini|nano|lite|audio|realtime|search|image|tts|transcribe)/i.test(m))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
}
export function presetPicks(providers: MProvider[]) {
  const ok = providers.filter((p) => p.configured && !p.error);
  return PRESETS.map((x) => {
    for (const w of x.want) {
      const p = ok.find((pp) => pp.id === w.p);
      const m = p && bestOf(p.models, w.re);
      if (p && m) return { ...x, pick: { provider: p.id, model: m } as MPick };
    }
    return { ...x, pick: null };
  }).filter((x) => x.pick);
}

/** `value` null = a bot/team is open: the button reads "Model select" and picking one opens that model's chat. */
export function ModelSwitcher({ providers, value, onChange }: { providers: MProvider[]; value: MPick | null; onChange: (v: MPick) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setTimeout(() => inp.current?.focus(), 20);
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const ok = providers.filter((p) => p.configured && !p.error);
  const picks = useMemo(() => presetPicks(providers), [providers]);
  const cur = value ? providers.find((p) => p.id === value.provider) : undefined;
  const ql = q.trim().toLowerCase();
  const found = useMemo(() => {
    const words = ql.split(/\s+/).filter(Boolean);
    return ok.map((p) => ({ p, ms: p.models.filter((m) => words.every((w) => (p.name + ' ' + m).toLowerCase().includes(w))).slice(0, ql ? 40 : 8) }))
      .filter((x) => x.ms.length);
  }, [ok, ql]);
  const choose = (v: MPick) => { onChange(v); setOpen(false); setQ(''); };

  return (
    <div className="hub-ms" ref={box}>
      <button className="hub-ms-btn" onClick={() => setOpen((o) => !o)} title="Model bodlao — chat ta ek thakbe">
        {cur ? <span className="hub-mdot" style={{ background: cur.color, width: 18, height: 18, fontSize: 9 }}>{cur.name[0]}</span> : <Sparkles size={14} />}
        <span className="nm">{value ? value.model : 'Model select'}</span><ChevronDown size={14} />
      </button>
      {open && (
        <div className="hub-ms-pop">
          {picks.length > 0 && !ql && (
            <>
              <div className="hub-ms-h"><Sparkles size={13} />Kajer jonno best (suggestion)</div>
              <div className="hub-ms-presets">
                {picks.map((x) => {
                  const on = !!value && x.pick!.provider === value.provider && x.pick!.model === value.model;
                  return (
                    <button key={x.id} className={'hub-ms-pre' + (on ? ' on' : '')} onClick={() => choose(x.pick!)}>
                      <b>{x.label}</b><span>{x.hint}</span><i>{x.pick!.model}</i>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <label className="hub-ms-find"><Search size={14} /><input ref={inp} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Model khujun: opus, ergo, muse, gemini…" /></label>
          <div className="hub-ms-list">
            {found.length === 0 && <div className="hub-ms-empty">Kono model mile nai.</div>}
            {found.map(({ p, ms }) => (
              <div key={p.id}>
                <div className="hub-ms-h"><span className="hub-mdot" style={{ background: p.color, width: 16, height: 16, fontSize: 8 }}>{p.name[0]}</span>{p.name}<span className="n">{p.models.length}</span></div>
                {ms.map((m) => {
                  const on = !!value && p.id === value.provider && m === value.model;
                  return <button key={m} className={'hub-ms-row' + (on ? ' on' : '')} onClick={() => choose({ provider: p.id, model: m })}><span>{m}</span>{on && <Check size={14} />}</button>;
                })}
                {!ql && p.models.length > ms.length && <div className="hub-ms-more">+{p.models.length - ms.length} aro — upore khujun</div>}
              </div>
            ))}
          </div>
          <div className="hub-ms-foot">Model bodlale ager kotha thake; notun model ager uttor gulo dekhe kaj kore.</div>
        </div>
      )}
    </div>
  );
}
