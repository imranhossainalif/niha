'use client';
import { useState } from 'react';
import { Users, X } from 'lucide-react';
import { api, type Bot } from './api';

// window.confirm would block the page for browser automation; a second click is the confirmation instead.
let armed = '';
export function confirmDelete(name: string) {
  if (armed === name) { armed = ''; return true; }
  armed = name;
  setTimeout(() => { if (armed === name) armed = ''; }, 4000);
  return false;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(20,22,18,.35)', display: 'grid', placeItems: 'center', zIndex: 50, padding: 16 }} onClick={onClose}>
      <div className="cc-card" style={{ width: 'min(560px, 100%)', maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div className="cc-card-head"><h2>{title}</h2><button className="cc-btn sm" onClick={onClose} aria-label="Close"><X /></button></div>
        {children}
      </div>
    </div>
  );
}

const input: React.CSSProperties = { width: '100%', border: '1px solid var(--cc-line)', borderRadius: 12, padding: '10px 12px', font: 'inherit', background: 'var(--cc-panel)', color: 'inherit' };

export function TeamDialog({ bots, onClose, onSaved }: { bots: Bot[]; onClose: () => void; onSaved: () => void }) {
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
