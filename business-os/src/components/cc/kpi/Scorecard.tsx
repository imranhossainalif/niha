'use client';
// Goal & scorecard: 3-5 key numbers per business with a target. Green = on target (or on pace for week/month), amber = within 20%,
// red = behind. Auto KPIs are counted from our records; the rest are typed in here.
import { useState } from 'react';
import { Plus, Trash2, X, Check, Zap, Hand } from 'lucide-react';
import { BIZ, bizName } from '@/lib/business';
import { useJson, post, ago } from '../pages/useJson';
import '../pages/pages.css';

type K = { id: string; business: string; name: string; unit: '৳' | '#' | '%' | 'h'; period: 'day' | 'week' | 'month'; direction: 'up' | 'down'; target: number | null; current: number | null; auto: string | null; note?: string; value: number | null; expected: number | null; asof: string | null; source: string; status: 'good' | 'warn' | 'bad' | 'none' };
type Auto = Record<string, { label: string; unit: string; period: string }>;
const PER: Record<K['period'], string> = { day: 'protidin', week: '7 din', month: 'ei mash' };
export const fmtKpi = (v: number | null, u: K['unit']) => (v == null ? '—' : u === '৳' ? '৳' + Math.round(v).toLocaleString('en-IN') : u === '%' ? Math.round(v) + '%' : u === 'h' ? v + 'h' : Math.round(v).toLocaleString('en-IN'));
const TONE = { good: 'var(--cc-green)', warn: 'var(--cc-amber)', bad: 'var(--cc-red)', none: '#b3b7af' };

export function Scorecard({ business, kpis: given, onChanged, title = true }: { business?: string; kpis?: K[]; onChanged?: () => void; title?: boolean }) {
  const r = useJson<{ kpis: K[]; auto: Auto }>('/api/cc/kpis' + (business ? '?business=' + business : ''));
  const [edit, setEdit] = useState<Partial<K> | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const kpis = given ?? r.data?.kpis ?? [];
  const auto = r.data?.auto ?? {};
  const reload = () => { r.load(); onChanged?.(); };

  const save = async () => {
    if (!edit) return;
    setErr(null);
    try {
      await post('/api/cc/kpis', { id: edit.id, business: edit.business, name: edit.name, unit: edit.unit, period: edit.period, direction: edit.direction ?? 'up', target: edit.target ?? null, current: edit.auto ? undefined : edit.current ?? null, auto: edit.auto ?? null, note: edit.note });
      setEdit(null); reload();
    } catch (e) { setErr(String((e as Error).message)); }
  };
  const del = async (id: string) => {
    if (armed !== id) { setArmed(id); setTimeout(() => setArmed((a) => (a === id ? null : a)), 4000); return; }
    await fetch('/api/cc/kpis?id=' + id, { method: 'DELETE' }); setArmed(null); setEdit(null); reload();
  };

  const groups = business ? [business] : BIZ.map((b) => b.id).filter((b) => kpis.some((k) => k.business === b));
  const card = (k: K) => {
    const pct = k.expected && k.value != null ? Math.min(100, (k.direction === 'up' ? k.value / k.expected : k.expected / Math.max(k.value, 1e-9)) * 100) : 0;
    return (
      <button key={k.id} className="sc-card" onClick={() => setEdit(k)} title="Click kore target ba number bodlao">
        <div className="sc-top"><span className="sc-name">{k.name}</span>{k.auto ? <Zap size={13} color="var(--cc-green)" /> : <Hand size={13} color="var(--cc-muted)" />}</div>
        <div className="sc-val" style={{ color: k.status === 'none' ? undefined : TONE[k.status] }}>{fmtKpi(k.value, k.unit)}</div>
        <div className="sc-tgt">{k.target != null ? <>Target {fmtKpi(k.target, k.unit)} · {PER[k.period]}{k.direction === 'down' ? ' (kom bhalo)' : ''}</> : <b style={{ color: 'var(--cc-amber)' }}>Target set koro</b>}</div>
        <div className="sc-bar"><i style={{ width: pct + '%', background: TONE[k.status] }} /></div>
        <div className="sc-src">{k.value == null && !k.auto ? 'Number lekha hoyni' : (k.auto ? 'Auto' : 'Hate lekha') + (k.asof ? ' · ' + (k.asof.length > 10 ? ago(k.asof) : k.asof) : '')}{k.period !== 'day' && k.expected != null && k.target != null && k.expected !== k.target ? ' · aj porjonto lagto ' + fmtKpi(k.expected, k.unit) : ''}</div>
      </button>
    );
  };

  return (
    <div className="sc">
      {title && <div className="sc-head"><h2>Goal & scorecard</h2><span className="cc-row-s">Sobuj = target e · holud = 20% er moddhe · lal = pichone. ⚡ auto, ✋ hate lekha.</span></div>}
      {r.error && !given && <div className="cc-empty">{r.error}</div>}
      {groups.map((b) => (
        <div key={b} className="sc-biz">
          {!business && <div className="sc-bizh"><span style={{ background: BIZ.find((x) => x.id === b)?.color }} />{bizName(b)}<span className="cc-row-s" style={{ marginLeft: 'auto' }}>{kpis.filter((k) => k.business === b && k.status === 'good').length}/{kpis.filter((k) => k.business === b && k.target != null).length} target e</span></div>}
          <div className="sc-grid">
            {kpis.filter((k) => k.business === b).map(card)}
            <button className="sc-card sc-add" onClick={() => setEdit({ business: b, unit: '#', period: 'week', direction: 'up', target: null, current: null, auto: null, name: '' })}><Plus size={18} />KPI add</button>
          </div>
        </div>
      ))}
      {!r.data && !given && !r.error && <div className="cc-empty">Loading…</div>}

      {edit && (
        <div className="sc-modal" onClick={() => setEdit(null)}>
          <div className="cc-card sc-form" onClick={(e) => e.stopPropagation()}>
            <div className="cc-card-head" style={{ marginBottom: 0 }}><h2>{edit.id ? 'KPI edit' : 'Notun KPI'} · {bizName(edit.business || '')}</h2><button className="cp-ic" onClick={() => setEdit(null)}><X /></button></div>
            <label>Nam<input className="cp-in" value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="jemon: Daily order" /></label>
            <div className="sc-row">
              <label>Target<input className="cp-in" type="number" min={0} value={edit.target ?? ''} onChange={(e) => setEdit({ ...edit, target: e.target.value === '' ? null : Number(e.target.value) })} placeholder="tomar target" /></label>
              <label>Kon shomoyer<select className="cp-sel" value={edit.period} onChange={(e) => setEdit({ ...edit, period: e.target.value as K['period'] })}><option value="day">Protidin</option><option value="week">7 din</option><option value="month">Mash</option></select></label>
              <label>Ekok<select className="cp-sel" value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value as K['unit'] })}><option value="#">Shongkha (#)</option><option value="৳">Taka (৳)</option><option value="%">Percent (%)</option><option value="h">Ghonta (h)</option></select></label>
              <label>Bhalo kon dike<select className="cp-sel" value={edit.direction} onChange={(e) => setEdit({ ...edit, direction: e.target.value as K['direction'] })}><option value="up">Beshi bhalo</option><option value="down">Kom bhalo</option></select></label>
            </div>
            <label>Number kothay theke<select className="cp-sel" value={edit.auto ?? ''} onChange={(e) => setEdit({ ...edit, auto: e.target.value || null })}><option value="">Ami hate likhbo</option>{Object.entries(auto).map(([k, a]) => <option key={k} value={k}>Auto: {a.label}</option>)}</select></label>
            {!edit.auto && <label>Ekhon koto (current)<input className="cp-in" type="number" value={edit.current ?? ''} onChange={(e) => setEdit({ ...edit, current: e.target.value === '' ? null : Number(e.target.value) })} /></label>}
            <label>Note<input className="cp-in" value={edit.note ?? ''} onChange={(e) => setEdit({ ...edit, note: e.target.value })} placeholder="kivabe mapbo, kothay theke number" /></label>
            {err && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</div>}
            <div className="cp-row">
              {edit.id && <button className={'cc-btn sm' + (armed === edit.id ? ' dark' : '')} onClick={() => del(edit.id!)}><Trash2 />{armed === edit.id ? 'Abar click: delete' : 'Delete'}</button>}
              <div style={{ flex: 1 }} />
              <button className="cc-btn dark" disabled={!edit.name?.trim()} onClick={save}><Check />Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
