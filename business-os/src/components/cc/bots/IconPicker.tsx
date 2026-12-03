'use client';
import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { BEAN_COLORS, BEAN_PROPS, BEAN_TOPS, BotAvatar, beanKey, type Bean } from './avatars';
import { api } from './api';

const PROP_LABEL: Record<string, string> = { none: 'Nothing', chat: 'Chat', mail: 'Mail', chart: 'Chart', code: 'Code', receipt: 'Receipt', search: 'Search', pencil: 'Pencil', calendar: 'Calendar', money: 'Money', heart: 'Heart', bulb: 'Idea', megaphone: 'Megaphone', camera: 'Camera' };
const TOP_LABEL: Record<string, string> = { sprout: 'Sprout', crown: 'Crown', antenna: 'Antenna', bow: 'Bow', none: 'Nothing' };

/** The Bean family icon library: pick colour, the tool it holds and what it wears on top. */
export function IconPicker({ bot, current, onClose, onSaved }: { bot: { id: string; name: string }; current: Bean; onClose: () => void; onSaved: () => void }) {
  const [b, setB] = useState<Bean>(current);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    try { await api.setIcon(bot.id, beanKey(b)); onSaved(); } catch (e) { setErr(String((e as Error).message)); setBusy(false); }
  };
  const tile = (on: boolean): React.CSSProperties => ({ border: '2px solid ' + (on ? 'var(--cc-dark)' : 'transparent'), background: on ? 'var(--cc-soft)' : 'transparent', borderRadius: 14, padding: 4, cursor: 'pointer', display: 'grid', justifyItems: 'center', gap: 2, font: 'inherit', color: 'inherit', fontSize: 11.5, fontWeight: 600 });
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(20,22,18,.35)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 16 }} onClick={onClose}>
      <div className="cc-card" style={{ width: 'min(760px, 100%)', maxHeight: '92vh', overflow: 'auto', display: 'grid', gap: 14 }} onClick={(e) => e.stopPropagation()}>
        <div className="cc-card-head" style={{ marginBottom: 0 }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}><BotAvatar icon={b} size={96} /><div><h2>Bean family</h2><div className="cc-row-s">Icon for {bot.name}</div></div></div>
          <button className="cc-btn sm" onClick={onClose} aria-label="Close"><X /></button>
        </div>
        <div className="cc-sec" style={{ padding: 0 }}>Colour</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {Object.keys(BEAN_COLORS).map((c) => <button key={c} title={c} onClick={() => setB({ ...b, color: c })} style={tile(b.color === c)}><BotAvatar icon={{ ...b, color: c }} size={52} /></button>)}
        </div>
        <div className="cc-sec" style={{ padding: 0 }}>Holds</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {BEAN_PROPS.map((p) => <button key={p} onClick={() => setB({ ...b, prop: p })} style={tile(b.prop === p)}><BotAvatar icon={{ ...b, prop: p }} size={52} />{PROP_LABEL[p]}</button>)}
        </div>
        <div className="cc-sec" style={{ padding: 0 }}>On top</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {BEAN_TOPS.map((t) => <button key={t} onClick={() => setB({ ...b, top: t })} style={tile(b.top === t)}><BotAvatar icon={{ ...b, top: t }} size={52} />{TOP_LABEL[t]}</button>)}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end' }}>
          {err && <span className="cc-row-s" style={{ color: 'var(--cc-red)', flex: 1 }}>{err}</span>}
          <button className="cc-btn" onClick={onClose}>Cancel</button>
          <button className="cc-btn dark" disabled={busy} onClick={save}><Check />{busy ? 'Saving…' : 'Use this icon'}</button>
        </div>
      </div>
    </div>
  );
}
