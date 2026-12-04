'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Wallet, TrendingUp, TrendingDown, Landmark, Banknote, Clock, Send, X, Check, Plus, Trash2, Pencil, MessageCircle } from 'lucide-react';
import { useJson, post, ago } from './useJson';
import { Scorecard } from '../kpi/Scorecard';
import type { CeoView } from '@/lib/cc/ceo';
import './pages.css';

type Row = CeoView['rows'][number];
type Brief = { text: string; settings: { on: boolean; time: string; last_status?: string | null; last_error?: string | null; last_at?: string | null }; whatsapp: { ok: boolean; provider: string; why: string } };
const tk = (n: number | null | undefined) => (n == null ? '—' : (n < 0 ? '-৳' : '৳') + Math.abs(Math.round(n)).toLocaleString('en-IN'));
const tkS = (n: number | null | undefined) => { if (n == null) return '—'; const a = Math.abs(n); const s = a >= 1e7 ? (a / 1e7).toFixed(1) + 'cr' : a >= 1e5 ? (a / 1e5).toFixed(1) + 'L' : a >= 1e3 ? Math.round(a / 1e3) + 'k' : String(Math.round(a)); return (n < 0 ? '-৳' : '৳') + s; };
const mname = (m: string) => new Date(m + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

function Spark({ r }: { r: Row }) {
  const v = r.trend.map((t) => t.profit ?? 0);
  const max = Math.max(1, ...v.map(Math.abs));
  return (
    <svg viewBox="0 0 96 30" width="96" height="30" aria-label="6 masher profit">
      <line x1="0" x2="96" y1="15" y2="15" stroke="var(--cc-line)" />
      {v.map((x, i) => <rect key={i} x={i * 16 + 2} width="12" rx="2" y={x >= 0 ? 15 - (x / max) * 14 : 15} height={Math.max(1, (Math.abs(x) / max) * 14)} fill={x >= 0 ? '#3fae5c' : '#d8434a'} opacity={i === v.length - 1 ? 1 : 0.55} />)}
    </svg>
  );
}

export function CeoClient() {
  const r = useJson<CeoView & { kpis: never[] }>('/api/cc/ceo');
  const b = useJson<Brief>('/api/cc/brief');
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const d = r.data;
  const sel = d?.rows.find((x) => x.id === open) ?? null;

  const timeShare = useMemo(() => {
    if (!d) return [];
    const h = d.rows.reduce((a, x) => a + (x.hours || 0), 0);
    const pos = d.rows.reduce((a, x) => a + Math.max(0, x.profit || 0), 0);
    return d.rows.filter((x) => x.hours || (x.profit && x.profit > 0)).map((x) => ({ id: x.id, name: x.name, color: x.color, h: h ? ((x.hours || 0) / h) * 100 : 0, p: pos ? (Math.max(0, x.profit || 0) / pos) * 100 : 0, hours: x.hours, perHour: x.perHour }));
  }, [d]);

  const sendNow = async () => {
    setBusy(true); setMsg(null);
    try { const x = await post('/api/cc/brief', { action: 'send' }) as { provider: string; parts: number; note?: string }; setMsg('WhatsApp e pathano holo (' + x.provider + (x.parts > 1 ? ', ' + x.parts + ' bhag' : '') + ')' + (x.note ? ' — ' + x.note : '')); b.load(); } catch (e) { setMsg(String((e as Error).message)); } finally { setBusy(false); }
  };
  const saveBrief = async (on: boolean, time: string) => { try { await post('/api/cc/brief', { action: 'settings', on, time }); b.load(); } catch (e) { setMsg(String((e as Error).message)); } };

  const T = d?.totals;
  return (
    <div className="cp">
      <div className="cc-head">
        <div><h1>CEO view</h1><p><span className="cc-live-dot" />Shob business pashapashi: ay, khoroch, profit, cash, asset, loan ar tomar shomoy. {d ? mname(d.month) + ' ' + d.month.slice(0, 4) : ''}</p></div>
        <div className="cp-row"><a className="cc-btn" href="#brief"><MessageCircle />Daily Brief</a><a className="cc-btn" href="#scorecard"><TrendingUp />Scorecard</a></div>
      </div>
      {r.error && <div className="cc-empty">{r.error}</div>}
      {msg && <div className="cc-empty" style={{ textAlign: 'left' }}>{msg}</div>}

      <div className="ceo-tot">
        {[[TrendingUp, 'Ay (ei mash)', T?.revenue, 't-green'], [TrendingDown, 'Khoroch', T?.expense, 't-amber'], [Wallet, 'Profit', T?.profit, (T?.profit ?? 0) >= 0 ? 't-green' : 't-red'], [Banknote, 'Cash + bank', T?.cash, 't-blue'],
          [Landmark, 'Mot asset', T?.assets, 't-violet'], [Landmark, 'Loan baki', T?.loanOut, 't-red'], [Wallet, 'Net (asset − loan − dena)', T?.netWorth, (T?.netWorth ?? 0) >= 0 ? 't-green' : 't-red']].map(([Ic, l, v, t]) => {
          const I = Ic as typeof Wallet;
          return <div key={String(l)} className="cc-card cc-stat"><div className={'cc-stat-ic ' + t}><I strokeWidth={1.8} /></div><div><div className="cc-stat-l">{String(l)}</div><div className="cc-stat-v" style={{ fontSize: 20 }}>{d ? tkS(v as number) : '…'}</div></div></div>;
        })}
      </div>

      <section className="cc-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="cc-card-head" style={{ padding: '16px 18px 0' }}><h2>Business by business</h2><span className="cc-row-s">Row e click kore number, shomoy ar asset bosao</span></div>
        <div style={{ overflowX: 'auto' }}>
          <table className="cc-table ceo-tbl">
            <thead><tr><th>Business</th><th className="n">Ay</th><th className="n">Khoroch</th><th className="n">Profit</th><th>6 mash</th><th className="n">Cash</th><th className="n">Asset</th><th className="n">Loan baki</th><th className="n">Shomoy/soptaho</th><th className="n">৳/ghonta</th><th className="n">Kaj (30d)</th></tr></thead>
            <tbody>{d?.rows.map((x) => (
              <tr key={x.id} onClick={() => setOpen(x.id)} className="click">
                <td><span className="ceo-biz"><i style={{ background: x.color }} />{x.name}</span><div className="cc-row-s" style={{ fontSize: 11 }}>{x.manual.revenue || x.manual.expense ? 'hate lekha' : x.src}</div></td>
                <td className="n">{tk(x.revenue)}</td><td className="n">{tk(x.expense)}</td>
                <td className="n" style={{ fontWeight: 800, color: x.profit == null ? undefined : x.profit >= 0 ? 'var(--cc-green)' : 'var(--cc-red)' }}>{tk(x.profit)}{x.prevProfit != null && x.profit != null && <div className="cc-row-s" style={{ fontWeight: 500, fontSize: 11 }}>{x.profit >= x.prevProfit ? '▲' : '▼'} gato mash {tkS(x.prevProfit)}</div>}</td>
                <td><Spark r={x} /></td>
                <td className="n">{x.cash ? tkS(x.cash) : '—'}</td><td className="n">{x.assets ? tkS(x.assets) : '—'}</td>
                <td className="n">{x.loanOut ? tkS(x.loanOut) : '—'}{x.nextDue && <div className="cc-row-s" style={{ fontSize: 11, color: x.dueSoon ? 'var(--cc-red)' : undefined }}>due {x.nextDue.slice(5)}</div>}</td>
                <td className="n">{x.hours != null ? x.hours + 'h' : <span className="cc-row-s">bosao</span>}</td>
                <td className="n">{x.perHour != null ? tk(x.perHour) : '—'}</td>
                <td className="n">{x.done30}{x.bot30 ? <span className="cc-row-s"> · {x.bot30} bot</span> : null}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <div className="cc-g2">
        <section className="cc-card">
          <div className="cc-card-head"><h2>Shomoy vs taka</h2><span className="cc-row-s">tomar shomoyer bhag ◼ vs profit er bhag ◼</span></div>
          {timeShare.length === 0 ? <div className="cc-empty">Protita business e soptahe koto ghonta dao, seta bosale ekhane tulona dekhabe.</div> : (
            <div style={{ display: 'grid', gap: 12 }}>{timeShare.map((x) => (
              <div key={x.id} style={{ display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', fontSize: 13, fontWeight: 700 }}><span style={{ flex: 1 }}>{x.name}</span><span className="cc-row-s">{x.hours ?? 0}h/soptaho{x.perHour != null ? ' · ' + tk(x.perHour) + '/h' : ''}</span></div>
                <div className="ceo-bar"><i style={{ width: x.h + '%', background: '#8b6ef0' }} /></div>
                <div className="ceo-bar"><i style={{ width: x.p + '%', background: '#3fae5c' }} /></div>
              </div>
            ))}</div>
          )}
          <div className="cp-note" style={{ marginTop: 10 }}>HYPOTHESIS: beguni dag sobuj dager cheye onek boro hole oi business e shomoy beshi jacche, taka kom ashche.</div>
        </section>
        <section className="cc-card">
          <div className="cc-card-head"><h2>Samner 30 din e loan due</h2><span className="cc-row-s">{d?.loansDue.length ?? 0} ta</span></div>
          {d && d.loansDue.length === 0 ? <div className="cc-empty">30 din e kono due nai.</div> : (
            <table className="cc-table"><tbody>{d?.loansDue.map((l, i) => <tr key={i}><td><b>{l.lender}</b><div className="cc-row-s">{d.rows.find((x) => x.id === l.business)?.name ?? l.business}</div></td><td className="cc-muted">{l.next_due}</td><td className="n" style={{ textAlign: 'right' }}>{tk(l.outstanding)} baki</td></tr>)}</tbody></table>
          )}
          <div className="cp-note" style={{ marginTop: 8 }}>Loan add/edit: <Link href="/records/money?tab=loans" style={{ textDecoration: 'underline' }}>Records → Money → Loans</Link></div>
        </section>
      </div>

      <section className="cc-card" id="scorecard"><Scorecard /></section>

      <section className="cc-card" id="brief" style={{ display: 'grid', gap: 12 }}>
        <div className="cc-card-head" style={{ marginBottom: 0 }}><h2>Daily Brief · WhatsApp</h2>
          <div className="cp-row">
            <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontWeight: 700, cursor: 'pointer' }}><input type="checkbox" checked={!!b.data?.settings.on} onChange={(e) => b.data && saveBrief(e.target.checked, b.data.settings.time)} />Protidin pathao</label>
            <input type="time" className="cp-in" style={{ width: 120, padding: '6px 8px' }} value={b.data?.settings.time ?? '09:00'} onChange={(e) => b.data && saveBrief(b.data.settings.on, e.target.value)} />
            <button className="cc-btn dark" onClick={sendNow} disabled={busy || !b.data?.whatsapp.ok}><Send />{busy ? 'Pathacchi…' : 'Ekhon pathao'}</button>
          </div>
        </div>
        {b.data && !b.data.whatsapp.ok && (
          <div className="ceo-warn">
            <b>WhatsApp ekhono set kora nai ({b.data.whatsapp.why}).</b> Shobcheye shohoj: CallMeBot (free, nijer number e).
            <ol>
              <li><a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>CallMeBot er page</a> e je bot number dewa ache (number ta majhe majhe bodlay), seta phone e save koro. Tarpor WhatsApp e oi number e likho: <code>I allow callmebot to send me messages</code></li>
              <li>Kichukkhoner moddhe reply e ekta <b>apikey</b> ashbe.</li>
              <li><Link href="/admin" style={{ textDecoration: 'underline' }}>Admin → Integrations → WhatsApp (Daily Brief)</Link>: provider <code>callmebot</code>, number <code>8801…</code>, ar apikey bosao.</li>
            </ol>
            <span className="cc-row-s">CallMeBot ekta baire er service: brief er lekha (taka, kaj) oder server diye jay. Official chaile provider <code>cloud</code> (Meta WhatsApp Cloud API) — business number ar template lage.</span>
          </div>
        )}
        {b.data?.settings.last_at && <div className="cc-row-s">Shesh: {ago(b.data.settings.last_at)} · {b.data.settings.last_status}{b.data.settings.last_error ? ' — ' + b.data.settings.last_error : ''}</div>}
        <pre className="ceo-pre">{b.data?.text ?? 'Loading…'}</pre>
      </section>

      {sel && d && <EditBiz row={sel} month={d.month} kinds={d.kinds} onClose={() => setOpen(null)} onSaved={() => { r.load(); b.load(); }} />}
    </div>
  );
}

function EditBiz({ row, month, kinds, onClose, onSaved }: { row: Row; month: string; kinds: CeoView['kinds']; onClose: () => void; onSaved: () => void }) {
  const [rev, setRev] = useState<string>(row.manual.revenue ? String(row.revenue ?? '') : '');
  const [exp, setExp] = useState<string>(row.manual.expense ? String(row.expense ?? '') : '');
  const [hrs, setHrs] = useState<string>(row.hours != null ? String(row.hours) : '');
  const [note, setNote] = useState(row.note || '');
  const [asset, setAsset] = useState<{ id?: string; name: string; kind: string; value: string; note?: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const autoRow = row.trend[row.trend.length - 1];
  const num = (s: string) => (s.trim() === '' ? null : Number(s));

  const saveMonth = async () => {
    setErr(null);
    try { await post('/api/cc/ceo', { kind: 'month', business: row.id, month, revenue: num(rev), expense: num(exp), hours_week: num(hrs), note }); onSaved(); onClose(); } catch (e) { setErr(String((e as Error).message)); }
  };
  const saveAsset = async () => {
    if (!asset) return;
    try { await post('/api/cc/ceo', { kind: 'asset', id: asset.id, business: row.id, name: asset.name, asset_kind: asset.kind, value: Number(asset.value) || 0, note: asset.note }); setAsset(null); onSaved(); } catch (e) { setErr(String((e as Error).message)); }
  };
  const delAsset = async (id: string) => { await fetch('/api/cc/ceo?asset=' + id, { method: 'DELETE' }); onSaved(); };

  return (
    <div className="sc-modal" onClick={onClose}>
      <div className="cc-card sc-form" style={{ width: 'min(640px, 100%)', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div className="cc-card-head" style={{ marginBottom: 0 }}><h2><span className="ceo-biz"><i style={{ background: row.color }} />{row.name}</span> · {mname(month)}</h2><button className="cp-ic" onClick={onClose}><X /></button></div>
        <div className="cp-note">Faka rakhle auto number thakbe ({autoRow.src}: ay {tk(row.manual.revenue ? null : autoRow.revenue)}, khoroch {tk(row.manual.expense ? null : autoRow.expense)}). Lekha number auto er upore boshe.</div>
        <div className="sc-row">
          <label>Ay ei mash (৳)<input className="cp-in" type="number" min={0} value={rev} onChange={(e) => setRev(e.target.value)} placeholder="auto" /></label>
          <label>Khoroch ei mash (৳)<input className="cp-in" type="number" min={0} value={exp} onChange={(e) => setExp(e.target.value)} placeholder="auto" /></label>
          <label>Tomar shomoy (ghonta/soptaho)<input className="cp-in" type="number" min={0} max={168} value={hrs} onChange={(e) => setHrs(e.target.value)} placeholder="jemon 15" /></label>
        </div>
        <label>Note<input className="cp-in" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <div className="cp-row"><div style={{ flex: 1 }} /><button className="cc-btn dark" onClick={saveMonth}><Check />Save</button></div>

        <div className="cc-card-head" style={{ margin: '8px 0 0' }}><h2 style={{ fontSize: 15 }}>Asset · {tk(row.assets)}</h2><button className="cc-btn sm" onClick={() => setAsset({ name: '', kind: 'bank', value: '' })}><Plus />Asset add</button></div>
        {row.assetList.length === 0 && !asset && <div className="cc-row-s">Ekhono kono asset nai. Bank, cash, stock, jontropati, pawna taka, website — ja ache add koro.</div>}
        <div className="cp-list">{row.assetList.map((a) => (
          <div key={a.id} className="cp-item" style={{ padding: '8px 12px', alignItems: 'center' }}>
            <div className="main"><b>{a.name}</b><div className="meta"><span>{kinds.find((k) => k.id === a.kind)?.label ?? a.kind}</span>{a.updated_at && <span>· {ago(a.updated_at)}</span>}</div></div>
            <b>{tk(a.value)}</b>
            <button className="cp-ic" onClick={() => setAsset({ id: a.id, name: a.name, kind: a.kind, value: String(a.value), note: a.note })}><Pencil /></button>
            <button className="cp-ic" onClick={() => a.id && delAsset(a.id)} title="Delete"><Trash2 /></button>
          </div>
        ))}</div>
        {asset && (
          <div className="sc-row" style={{ alignItems: 'end' }}>
            <label>Nam<input className="cp-in" value={asset.name} onChange={(e) => setAsset({ ...asset, name: e.target.value })} placeholder="jemon: City Bank" /></label>
            <label>Dhoron<select className="cp-sel" value={asset.kind} onChange={(e) => setAsset({ ...asset, kind: e.target.value })}>{kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
            <label>Dam (৳)<input className="cp-in" type="number" min={0} value={asset.value} onChange={(e) => setAsset({ ...asset, value: e.target.value })} /></label>
            <button className="cc-btn dark" disabled={!asset.name.trim()} onClick={saveAsset}><Check />Save</button>
          </div>
        )}
        {err && <div className="cc-row-s" style={{ color: 'var(--cc-red)' }}>{err}</div>}
        <div className="cp-row"><Link className="cc-btn sm" href={`/workspace/${row.id}`}>Workspace kholo</Link><span className="cc-row-s"><Clock size={12} /> Kaj (30 din): {row.done30} task{row.bot30 ? ', ' + row.bot30 + ' bot task' : ''}</span></div>
      </div>
    </div>
  );
}
