'use client';
import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { AVATARS, BotAvatar } from './avatars';
import { api } from './api';

/** The icon library: pick a cute icon for one bot. */
export function IconPicker({ bot, current, onClose, onSaved }: { bot: { id: string; name: string }; current: string; onClose: () => void; onSaved: () => void }) {
  const [pick, setPick] = useState(current);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    try { await api.setIcon(bot.id, pick); onSaved(); } catch (e) { setErr(String((e as Error).message)); setBusy(false); }
  };
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(20,22,18,.35)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 16 }} onClick={onClose}>
      <div className="cc-card" style={{ width: 'min(640px, 100%)', maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div className="cc-card-head"><h2>Icon library · {bot.name}</h2><button className="cc-btn sm" onClick={onClose} aria-label="Close"><X /></button></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 10 }}>
          {AVATARS.map((a) => (
            <button key={a.id} onClick={() => setPick(a.id)} title={a.name}
              style={{ border: '2px solid ' + (pick === a.id ? 'var(--cc-dark)' : 'var(--cc-line)'), background: pick === a.id ? 'var(--cc-soft)' : 'var(--cc-panel)', borderRadius: 14, padding: '10px 6px 8px', display: 'grid', justifyItems: 'center', gap: 4, cursor: 'pointer', font: 'inherit', color: 'inherit', position: 'relative' }}>
              <BotAvatar preset={a} size={52} />
              <span style={{ fontSize: 12, fontWeight: 600 }}>{a.name}</span>
              {pick === a.id && <span style={{ position: 'absolute', top: 6, right: 6, background: 'var(--cc-dark)', color: 'var(--cc-dark-fg)', borderRadius: 99, width: 18, height: 18, display: 'grid', placeItems: 'center' }}><Check size={12} /></span>}
            </button>
          ))}
        </div>
        {err && <div className="cc-row-s" style={{ color: 'var(--cc-red)', marginTop: 10 }}>{err}</div>}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 14 }}>
          <button className="cc-btn" onClick={onClose}>Cancel</button>
          <button className="cc-btn dark" disabled={busy} onClick={save}><Check />{busy ? 'Saving…' : 'Use this icon'}</button>
        </div>
      </div>
    </div>
  );
}
