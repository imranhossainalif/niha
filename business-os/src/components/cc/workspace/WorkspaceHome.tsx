// Business workspace home: today's brief, every module grouped by department, decisions waiting for the owner.
import Link from 'next/link';
import type { KidsCareCenter, Decision } from '@/lib/cc/workspace/kidscare';
import { Scorecard } from '../kpi/Scorecard';
import { WorkspaceTeam } from './WorkspaceTeam';
import { ModIcon, Status, when } from './parts';
import { RunNow, AnswerBot } from './Actions';
import './ws.css';

const KIND: Record<Decision['kind'], { label: string; color: string }> = {
  bot: { label: 'Bot proshno korche', color: '#8b6ef0' },
  data: { label: 'Data thik koro', color: '#d98a14' },
  goal: { label: 'Kaj pichiye', color: '#d8434a' },
};

export type WsCenter = Pick<KidsCareCenter, 'business' | 'today' | 'brief' | 'counts' | 'total' | 'depts' | 'decisions' | 'health_at'> & { money?: { revenue: number | null; expense: number | null; profit: number | null; cash: number; loanOut: number; hours: number | null } | null };
const tk = (n: number | null | undefined) => (n == null ? '—' : (n < 0 ? '-৳' : '৳') + Math.abs(Math.round(n)).toLocaleString('en-IN'));

export function WorkspaceHome({ d, owner = true }: { d: WsCenter; owner?: boolean }) {
  const live = d.counts.live + d.counts.manual;
  const R = 62, C = 2 * Math.PI * R;
  const dateLabel = new Date(d.today + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <div className="ws" style={{ ['--biz' as string]: d.business.color }}>
      <section className="ws-hero">
        <div>
          <div className="ws-eyebrow">Workspace · ajker brief</div>
          <h1>{d.business.name}</h1>
          <div className="ws-brief">{d.brief}</div>
          <div className="ws-date"><i />{dateLabel}</div>
          <div className="ws-tiles">
            <div className="ws-tile"><b>{d.counts.live}</b><span><em style={{ background: '#b7f5c8' }} />Live data</span></div>
            <div className="ws-tile"><b>{d.counts.manual}</b><span><em style={{ background: '#bcd0ff' }} />Manual / hate lekha</span></div>
            <div className="ws-tile"><b>{d.counts.stale + d.counts.off}</b><span><em style={{ background: '#ffd27a' }} />Purono / connect baki</span></div>
            <div className="ws-tile"><b>{d.decisions.length}</b><span><em style={{ background: '#ffb3b3' }} />Tomar decision</span></div>
          </div>
        </div>
        <div className="ws-ring">
          <svg viewBox="0 0 150 150" width="150" height="150"><circle cx="75" cy="75" r={R} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="11" /><circle cx="75" cy="75" r={R} fill="none" stroke="#ffd27a" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(live / d.total) * C} ${C}`} /></svg>
          <div><b>{live}/{d.total}</b><span>module e data cholche</span></div>
        </div>
      </section>

      {d.money && (
        <div className="ws-money">
          {([['Ay (ei mash)', tk(d.money.revenue)], ['Khoroch', tk(d.money.expense)], ['Profit', tk(d.money.profit)], ['Cash + bank', d.money.cash ? tk(d.money.cash) : '—'], ['Loan baki', d.money.loanOut ? tk(d.money.loanOut) : '—'], ['Tomar shomoy', d.money.hours != null ? d.money.hours + 'h/soptaho' : '—']] as [string, string][]).map(([l, v]) => <Link key={l} href="/workspace/ceo" className="ws-money-c"><span>{l}</span><b>{v}</b></Link>)}
        </div>
      )}
      {owner && <section className="cc-card" id="scorecard"><Scorecard business={d.business.id} /></section>}

      <div className="ws-body">
        <div>
          {d.depts.map((dep) => (
            <section key={dep.id} className="ws-dept" style={{ ['--d' as string]: dep.color }}>
              <div className="ws-dept-h">
                <h2>{dep.name}</h2><p>{dep.blurb}</p>
                <span className="ws-dept-n">{dep.modules.filter((m) => m.status === 'live').length}/{dep.modules.length} live</span>
              </div>
              <div className="ws-grid">
                {dep.modules.map((m) => (
                  <Link key={m.id} href={`/workspace/${d.business.id}/m/${m.id}`} className="ws-mod" prefetch={false}>
                    <div className="ws-mod-top"><span className="ws-mod-ic"><ModIcon name={m.icon} /></span><span className="ws-mod-n">{String(m.n).padStart(2, '0')}</span></div>
                    <h3>{m.name}</h3>
                    <div className="ws-mod-sub">{m.sub}</div>
                    <div className="ws-mod-sum">{m.summary}</div>
                    <div className="ws-mod-foot"><Status m={m} />{m.kpis[0] && <span className="ws-mod-big" title={m.kpis[0].l}>{m.kpis[0].v}</span>}</div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="ws-side">
          {owner && (
            <div className="ws-panel">
              <div className="ws-panel-h"><h2>AI team · {d.business.name}</h2><span>Brain lead kore</span></div>
              <WorkspaceTeam business={d.business.id} name={d.business.name} />
            </div>
          )}
          <div className="ws-panel">
            <div className="ws-panel-h"><h2>Tomar decision lagbe · {d.decisions.length}</h2><span>sob ekhane</span></div>
            {d.decisions.length === 0 && <div className="ws-empty">Ekhon kichu baki nai ✓</div>}
            {d.decisions.map((x) => (
              <div key={x.id} className="ws-dec" style={{ ['--k' as string]: KIND[x.kind].color }}>
                <span className="ws-dec-k">{KIND[x.kind].label}{x.at ? ' · ' + when(x.at) : ''}</span>
                <b>{x.title}</b>
                <p>{x.text}</p>
                {x.task && <AnswerBot task={x.task} />}
                <div className="ws-dec-act">
                  {x.action?.job && <RunNow job={x.action.job} small />}
                  {x.action?.href && <Link className="cc-btn sm dark" href={x.action.href}>{x.action.label}</Link>}
                  {x.module && <Link className="cc-btn sm" href={`/workspace/${d.business.id}/m/${x.module}`}>Dekho</Link>}
                </div>
              </div>
            ))}
          </div>
          <div className="ws-panel">
            <div className="ws-panel-h"><h2>Shortcut</h2></div>
            <div style={{ padding: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link className="cc-btn sm" href={`/social/${d.business.id}`}>Social Media</Link>
              {d.business.id === 'kidscare' && <Link className="cc-btn sm" href={`/workspace/${d.business.id}/m/inbox`}>InboxPilot</Link>}
              {d.business.id === 'lrf' && <Link className="cc-btn sm dark" href="/workspace/lrf/outreach">Outreach HQ</Link>}
              <Link className="cc-btn sm" href={`/workspace/${d.business.id}/m/${d.business.id === 'kidscare' ? 'pl' : 'finance'}`}>P&amp;L</Link>
              <Link className="cc-btn sm" href="/workspace/ceo">CEO view</Link>
              <Link className="cc-btn sm" href="/chat">Universal Chat</Link>
              <Link className="cc-btn sm" href="/tasks">Bot tasks</Link>
            </div>
            {d.health_at && <div className="cc-row-s" style={{ padding: '0 14px 14px' }}>Connection check: {when(d.health_at)}</div>}
          </div>
        </aside>
      </div>
    </div>
  );
}
