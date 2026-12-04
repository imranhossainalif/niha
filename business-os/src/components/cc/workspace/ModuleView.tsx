// One module of a business workspace: live numbers, chart, table, FACT/HYPOTHESIS notes, actions,
// and every tool of the old screen in full below.
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Wrench } from 'lucide-react';
import type { Module } from '@/lib/cc/workspace/kidscare';
import type { WsCenter } from './WorkspaceHome';
import { LegacyFrame } from '@/components/cc/LegacyFrame';
import { ModIcon, Status, when, Bars } from './parts';
import { RunNow, AskBot } from './Actions';
import './ws.css';

export function ModuleView({ d, m }: { d: WsCenter; m: Module }) {
  const dep = d.depts.find((x) => x.id === m.dept)!;
  const biz = d.business.id;
  return (
    <div className="ws" style={{ ['--biz' as string]: d.business.color, ['--d' as string]: dep.color }}>
      <div style={{ display: 'grid', gap: 10 }}>
        <Link href={`/workspace/${biz}`} className="ws-crumb"><ArrowLeft size={14} />{d.business.name} · {dep.name}</Link>
        <div className="ws-mhead">
          <span className="ws-mod-ic"><ModIcon name={m.icon} size={26} /></span>
          <div>
            <h1>{m.name}</h1>
            <div className="ws-meta"><Status m={m} /><span>{m.sub}</span><span>Source: {m.source}</span><span>Updated: {when(m.updated)}</span></div>
          </div>
          <div className="ws-actions" style={{ position: 'relative' }}>
            {m.job && <RunNow job={m.job} />}
            {m.fix && <Link className="cc-btn" href={m.fix.href}><Wrench />{m.fix.label}</Link>}
            {m.href && <Link className="cc-btn" href={m.href}><ArrowUpRight />Open</Link>}
            <AskBot module={m.id} name={m.name} context={m.summary} />
          </div>
        </div>
        <div className="ws-pills">{dep.modules.map((x) => <Link key={x.id} href={`/workspace/${biz}/m/${x.id}`} className={x.id === m.id ? 'on' : ''} prefetch={false}>{x.name}</Link>)}</div>
      </div>

      <div className="cc-card" style={{ fontSize: 14.5, lineHeight: 1.55 }}>{m.summary}</div>

      {m.kpis.length > 0 && (
        <div className="ws-kpis">
          {m.kpis.map((k) => <div key={k.l} className={'ws-kpi ' + (k.tone ?? '')}><div className="ws-kpi-l">{k.l}</div><div className="ws-kpi-v">{k.v}</div>{k.s && <div className="ws-kpi-s">{k.s}</div>}</div>)}
        </div>
      )}

      {(m.chart && m.chart.values.length > 0) || m.notes?.length ? (
        <div className="cc-g2" style={{ gridTemplateColumns: m.chart && m.chart.values.length && m.notes?.length ? 'minmax(0, 2fr) minmax(0, 1fr)' : '1fr' }}>
          {m.chart && m.chart.values.length > 0 && <div className="cc-card"><div className="cc-card-head"><h2>{m.chart.title}</h2></div><Bars labels={m.chart.labels} values={m.chart.values} unit={m.chart.unit} /></div>}
          {!!m.notes?.length && <div className="cc-card" style={{ display: 'grid', gap: 8, alignContent: 'start' }}><div className="cc-card-head"><h2>Ki bujhlam</h2></div>{m.notes.map((n, i) => <div key={i} className={'ws-note ' + n.kind}><b>{n.kind}</b><span>{n.text}</span></div>)}</div>}
        </div>
      ) : null}

      {m.table && m.table.rows.length > 0 && (
        <div className="cc-card">
          <div className="cc-card-head"><h2>{m.table.title}</h2><span className="cc-row-s">{m.table.rows.length} row</span></div>
          <div className="ws-tablewrap"><table className="ws-table"><thead><tr>{m.table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{m.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>
        </div>
      )}

      <section className="ws-full">
        <div className="ws-full-h"><h2>Sob tool · {m.name}</h2><span className="cc-row-s">Entry, edit, import, report — shob ekhane</span></div>
        <LegacyFrame route={`biz:${biz}/${m.tab}`} title={`${d.business.name} · ${m.name}`} />
      </section>
    </div>
  );
}
